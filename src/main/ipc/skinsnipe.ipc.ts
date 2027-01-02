import axios from "axios";
import { app, BrowserWindow, ipcMain, IpcMainInvokeEvent } from "electron";
import * as fs from "fs";
import * as path from "path";
import {
  isBlockedMarket,
  toCanonicalMarketId,
} from "../../shared/canonicalMarkets";
import { MarketScanScope } from "../../shared/types/autoRefresh.types";
import { secureGet, STORAGE_KEYS } from "../../storage/secure-store";
import { SKINSNIPE_LOWEST_PRICES } from "../constants/apiUrls";
import { getAppUserAgent } from "../constants/userAgent";
import { saasAxios } from "../services/saasAxios";
import { trendStore } from "../services/trendStore";
import { priceCache, setPriceCache } from "./oracle.ipc";
import { broadcastTrendStoreUpdated } from "./trendEvents";

// ─────────────────────────────────────────────────────────────────
// Skinsnipe price fetching — runs on the trader's device using the
// trader's own Skinsnipe API key.
// Handles rate-limiting, error reporting, live countdown, & market counts.
// ─────────────────────────────────────────────────────────────────

const DEFAULT_MARKETS = [
  "avanmarket",
  "csmoney_p2p",
  "csgofloat",
  "cstrade",
  "dmarket",
  "exeskins",
  "tradeitgg_store",
  "shadowpay",
  // SkinLand is temporarily unavailable on Skinsnipe.
  // "skinland",
  "skinswap",
  "waxpeer",
  "skinflow",
  "market_csgo",
  "lisskins",
];

type PriceCache = Record<
  string,
  { n: string; l: { m: string; p: number; q?: number }[] }
>;

let localPriceCache: PriceCache = {};
let isFetching = false;
let cancelRequested = false;
let lastFetchedAt: Date | null = null;

export function broadcastCacheStatus() {
  try {
    const active = getActivePriceCache();
    const status = {
      itemCount: Object.keys(active).length,
      isFetching,
      lastFetchedAt: lastFetchedAt?.toISOString() || null,
      marketCounts: getMarketCounts(active),
    };
    BrowserWindow.getAllWindows().forEach((win) => {
      if (!win.isDestroyed()) {
        win.webContents.send("market-cache:status-updated", status);
      }
    });
  } catch (err) {
    console.warn("[Skinsnipe] Failed to broadcast cache status:", err);
  }
}

/**
 * Removes listings belonging to permanently blocked gambling platforms from a
 * cache and drops any item left without valid listings. Applied at every cache
 * ingestion point so blocked markets can never re-enter via live feeds, uploaded
 * JSON, or the demo cache.
 */
function stripBlockedListings(cache: PriceCache): PriceCache {
  const cleaned: PriceCache = {};
  for (const [key, item] of Object.entries(cache || {})) {
    if (!item?.l || !Array.isArray(item.l)) continue;
    const listings = item.l.filter((l) => l && !isBlockedMarket(l.m));
    if (listings.length > 0) {
      cleaned[key] = { n: item.n || key, l: listings };
    }
  }
  return cleaned;
}

export function setLocalPriceCache(cache: PriceCache, fetchedAt?: Date) {
  const sanitized = stripBlockedListings(cache);
  localPriceCache = sanitized;
  lastFetchedAt = fetchedAt || new Date();
  setPriceCache(sanitized);
  broadcastCacheStatus();
}

// ── Progress broadcasting (works for renderer-invoked and scheduler cycles) ──
type SkinsnipeProgressPayload = {
  currentMarket: string;
  currentMarketIndex: number;
  totalMarkets: number;
  completedMarkets: number;
  errorCount: number;
  lastError: string | null;
  criticalError: string | null;
  status: "fetching" | "waiting" | "completed" | "aborted" | "error";
  sleepRemaining?: number;
  marketCounts: Record<string, number>;
  failedMarkets?: Array<{ market: string; error: string; statusCode: number | null }>;
};

function broadcastSkinsnipeProgress(payload: SkinsnipeProgressPayload) {
  try {
    BrowserWindow.getAllWindows().forEach((win) => {
      if (!win.isDestroyed()) {
        win.webContents.send("skinsnipe:fetch-progress", payload);
      }
    });
  } catch (err) {
    console.warn("[Skinsnipe] Failed to broadcast fetch progress:", err);
  }
}

export function getSkinsnipeIsFetching(): boolean {
  return isFetching;
}

export function cancelSkinsnipeFetch(): boolean {
  if (isFetching) {
    cancelRequested = true;
    return true;
  }
  return false;
}

export function getActivePriceCache(): PriceCache {
  if (localPriceCache && Object.keys(localPriceCache).length > 0) {
    return localPriceCache;
  }
  return priceCache || {};
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function extractGenuineQuantity(raw: any): number | undefined {
  if (typeof raw?.q === "number" && Number.isFinite(raw.q) && raw.q > 0) {
    return raw.q;
  }
  if (
    typeof raw?.quantity === "number" &&
    Number.isFinite(raw.quantity) &&
    raw.quantity > 0
  ) {
    return raw.quantity;
  }
  return undefined;
}

function getMarketCounts(cache: PriceCache): Record<string, number> {
  const marketCounts: Record<string, number> = {};
  for (const item of Object.values(cache)) {
    if (item?.l && Array.isArray(item.l)) {
      const marketsSeen = new Set<string>();
      for (const listing of item.l) {
        if (listing.m) {
          const raw = listing.m;
          const canonical = toCanonicalMarketId(raw);
          if (!marketsSeen.has(canonical)) {
            marketsSeen.add(canonical);
            marketCounts[canonical] = (marketCounts[canonical] || 0) + 1;
            if (raw && raw !== canonical) {
              marketCounts[raw] = (marketCounts[raw] || 0) + 1;
            }
          }
        }
      }
    }
  }
  return marketCounts;
}

function parseSkinsnipeError(err: any): {
  statusCode: number | null;
  message: string;
  isCritical: boolean;
} {
  const status = err.response?.status;
  if (!status) {
    return {
      statusCode: null,
      message: err.message || "Network connectivity issue / Request failed",
      isCritical: false,
    };
  }

  switch (status) {
    case 400:
      return {
        statusCode: 400,
        message: "❌ 400 Bad Request: Invalid or missing query parameters.",
        isCritical: true,
      };
    case 401:
      return {
        statusCode: 401,
        message: "❌ 401 Unauthorized: API Key not provided or wrong format.",
        isCritical: true,
      };
    case 403:
      return {
        statusCode: 403,
        message:
          "❌ 403 Forbidden: User does not have access to this specific endpoint.",
        isCritical: true,
      };
    case 404:
      return {
        statusCode: 404,
        message: "❌ 404 Not Found: Endpoint does not exist.",
        isCritical: true,
      };
    case 406:
      return {
        statusCode: 406,
        message:
          '❌ 406 Not Acceptable: Missing "Accept" and/or "Accept-Encoding" headers.',
        isCritical: true,
      };
    case 429:
      return {
        statusCode: 429,
        message:
          "❌ 429 Too Many Requests: Rate limit exceeded (calls per minute limit reached).",
        isCritical: true,
      };
    case 500:
      return {
        statusCode: 500,
        message:
          "❌ 500 Internal Server Error: Skinsnipe servers down or under maintenance.",
        isCritical: true,
      };
    default:
      return {
        statusCode: status,
        message: `❌ HTTP ${status} Error: ${err.response?.data?.message || err.message}`,
        isCritical: status >= 400 && status < 500,
      };
  }
}

async function fetchMarket(apiKey: string, market: string): Promise<any[]> {
  const res = await axios.get(SKINSNIPE_LOWEST_PRICES, {
    params: { game: 730, markets: market, currency: "USD" },
    headers: {
      Accept: "application/json",
      "Accept-Encoding": "br",
      Authorization: `Key ${apiKey}`,
      "User-Agent": getAppUserAgent(),
    },
  });

  const data = res.data;
  if (Array.isArray(data)) return data;
  if (data?.d && Array.isArray(data.d)) return data.d;
  if (typeof data === "object") return Object.values(data);
  return [];
}

async function mergeAndBuild(
  emit: (payload: SkinsnipeProgressPayload) => void,
  apiKey: string,
  targetMarkets?: string[],
) {
  cancelRequested = false;
  const tempCache: PriceCache = {};
  const activeMarkets =
    targetMarkets && targetMarkets.length > 0 ? targetMarkets : DEFAULT_MARKETS;
  const failedMarkets: Array<{
    market: string;
    error: string;
    statusCode: number | null;
  }> = [];
  let criticalError: string | null = null;
  let completedMarkets = 0;

  const sendProgress = (
    currentMarket: string,
    currentMarketIndex: number,
    status: "fetching" | "waiting" | "completed" | "aborted" | "error",
    lastError: string | null = null,
    sleepRemaining?: number,
  ) => {
    const mergedCache = { ...localPriceCache, ...tempCache };
    emit({
      currentMarket,
      currentMarketIndex,
      totalMarkets: activeMarkets.length,
      completedMarkets,
      errorCount: failedMarkets.length,
      lastError,
      criticalError,
      status,
      sleepRemaining,
      marketCounts: getMarketCounts(mergedCache),
      failedMarkets: failedMarkets.map((f) => ({ ...f })),
    });
  };

  for (let i = 0; i < activeMarkets.length; i++) {
    if (cancelRequested) {
      criticalError = "Scan process manually stopped by user.";
      sendProgress(activeMarkets[i], i + 1, "aborted", criticalError);
      break;
    }

    const market = activeMarkets[i];
    sendProgress(market, i + 1, "fetching");

    try {
      const items = await fetchMarket(apiKey, market);
      for (const item of items) {
        const name = item.n || item.market_hash_name || item.name;
        if (!name) continue;

        if (!tempCache[name]) tempCache[name] = { n: name, l: [] };

        if (item.l && Array.isArray(item.l)) {
          const valid = item.l
            .filter((l: any) => l && typeof l.p === "number" && l.p > 0.2)
            .map((l: any) => {
              const q = extractGenuineQuantity(l);
              const listing: any = {
                m: toCanonicalMarketId(l.m || market),
                p: l.p,
              };
              if (q !== undefined) {
                listing.q = q;
              }
              return listing;
            });
          tempCache[name].l.push(...valid);
        }
      }
      completedMarkets++;
    } catch (e: any) {
      const parsedErr = parseSkinsnipeError(e);
      console.error(
        `[Skinsnipe] Failed to fetch ${market} (HTTP ${parsedErr.statusCode}): ${parsedErr.message}`,
      );
      failedMarkets.push({
        market,
        error: parsedErr.message,
        statusCode: parsedErr.statusCode,
      });

      if (parsedErr.isCritical) {
        criticalError = `[Critical Failure on ${market}] ${parsedErr.message}`;
        sendProgress(market, i + 1, "aborted", criticalError);
        break; // IMMEDIATELY STOP FETCHING LOOP ON CRITICAL ERROR (e.g. 429, 401, 403, 500)
      } else {
        sendProgress(market, i + 1, "error", parsedErr.message);
      }
    }

    if (cancelRequested) {
      criticalError = "Scan process manually stopped by user.";
      sendProgress(market, i + 1, "aborted", criticalError);
      break;
    }

    // Respect rate limits between markets (32 seconds)
    // Ticking countdown updates sent every second to keep UI animated & responsive
    if (i < activeMarkets.length - 1) {
      const nextMarket = activeMarkets[i + 1];
      for (let s = 0; s < 32; s++) {
        if (cancelRequested) break;
        sendProgress(nextMarket, i + 2, "waiting", null, 32 - s);
        await sleep(1000);
      }
    }
  }

  if (!criticalError && !cancelRequested) {
    sendProgress(
      activeMarkets[activeMarkets.length - 1],
      activeMarkets.length,
      "completed",
    );
  }

  return {
    cache: tempCache,
    failedMarkets,
    criticalError,
    aborted: cancelRequested || !!criticalError,
  };
}

// ── Runnable cycle: shared by the renderer IPC call and the auto-refresh scheduler ──
export async function runSkinsnipeFetchCycle(
  targetMarkets?: string[],
  emit?: (payload: SkinsnipeProgressPayload) => void,
  scope: MarketScanScope = "baseline",
) {
  const apiKey = secureGet(STORAGE_KEYS.SKINSNIPE);
  if (!apiKey)
    throw new Error("Skinsnipe API key not set. Go to Settings to add it.");
  if (isFetching) throw new Error("Fetch already in progress");

  isFetching = true;
  const progressEmitter = emit || broadcastSkinsnipeProgress;

  try {
    const result = await mergeAndBuild(progressEmitter, apiKey, targetMarkets);

    // Merge fresh market data into localPriceCache (blocked platforms stripped)
    if (Object.keys(result.cache).length > 0) {
      const freshCache = stripBlockedListings(result.cache);
      localPriceCache = stripBlockedListings({
        ...localPriceCache,
        ...result.cache,
      });
      lastFetchedAt = new Date();
      setPriceCache(localPriceCache);
      // Snipe-scope scans are ephemeral execution refreshes over a narrow set
      // of venues; persist trend snapshots only for wide baseline scans.
      if (scope !== "snipe") {
        // Partial cycles (rate limit, auth failure, network drop, manual
        // cancel) produce a biased venue mix. Writing them would replace
        // today's point with a wrong median and carry stale prices forward,
        // so only a fully completed wide cycle may feed trend history.
        const completedWideCycle =
          !result.aborted && result.failedMarkets.length === 0;
        if (completedWideCycle) {
          trendStore
            .saveDailySnapshots(freshCache)
            .then((res) => {
              if (res.inserted > 0) broadcastTrendStoreUpdated();
            })
            .catch((err) =>
              console.warn("[TrendStore] Auto-snapshot error:", err),
            );
        } else {
          console.warn(
            `[TrendStore] Skipping snapshot: wide cycle incomplete (${result.failedMarkets.length} market(s) failed${result.aborted ? ", aborted" : ""}). Live cache updated, trend history left untouched.`,
          );
        }
      }
    } else if (!result.criticalError && !result.aborted) {
      lastFetchedAt = new Date();
    }

    // Clear the busy flag BEFORE broadcasting so the renderer's final
    // cache-status event reports isFetching: false. Broadcasting first would
    // send a stale `isFetching: true` and leave the Scan button permanently
    // disabled after a cancellation (the finally below then never re-broadcasts).
    isFetching = false;
    broadcastCacheStatus();

    return {
      success: !result.criticalError && !result.aborted,
      itemCount: Object.keys(localPriceCache).length,
      fetchedAt: lastFetchedAt?.toISOString() || new Date().toISOString(),
      totalMarkets: targetMarkets?.length || DEFAULT_MARKETS.length,
      errorCount: result.failedMarkets.length,
      failedMarkets: result.failedMarkets,
      aborted: result.aborted,
      criticalError: result.criticalError,
      marketCounts: getMarketCounts(localPriceCache),
    };
  } finally {
    isFetching = false;
  }
}

// ── IPC: Fetch all market prices using trader's Skinsnipe key ──────
ipcMain.handle(
  "skinsnipe:fetch-prices",
  async (
    event: IpcMainInvokeEvent,
    targetMarkets?: string[],
    scope: MarketScanScope = "baseline",
  ) => {
    const emit = (payload: SkinsnipeProgressPayload) => {
      if (event?.sender && !event.sender.isDestroyed()) {
        event.sender.send("skinsnipe:fetch-progress", payload);
      }
    };
    return runSkinsnipeFetchCycle(targetMarkets, emit, scope);
  },
);

// ── IPC: Cancel active fetch cycle ───────────────────────────────
ipcMain.handle("skinsnipe:cancel-fetch", () => {
  if (isFetching) {
    cancelRequested = true;
    return { success: true, message: "Cancel request sent." };
  }
  return { success: false, message: "No fetch currently in progress." };
});

// ── IPC: Global market price cache (populated by any provider) ─────
ipcMain.handle("market-cache:get", () => getActivePriceCache());

ipcMain.handle("market-cache:get-item", (_, itemName: string) => {
  const active = getActivePriceCache();
  if (!itemName || !active) return null;
  return active[itemName] || active[itemName.trim()] || null;
});

ipcMain.handle("market-cache:get-status", () => {
  const active = getActivePriceCache();
  return {
    itemCount: Object.keys(active).length,
    isFetching,
    lastFetchedAt: lastFetchedAt?.toISOString() || null,
    marketCounts: getMarketCounts(active),
  };
});

// ── IPC: Load pricing JSON file directly into the global cache ────
ipcMain.handle("market-cache:load-json", async (_, jsonContent: string) => {
  try {
    const parsed = JSON.parse(jsonContent);
    let cacheData =
      parsed.data?.priceCache ||
      parsed.priceCache ||
      (parsed.data &&
      typeof parsed.data === "object" &&
      !Array.isArray(parsed.data)
        ? parsed.data
        : parsed);

    if (
      cacheData &&
      typeof cacheData === "object" &&
      !Array.isArray(cacheData)
    ) {
      const cleanCache: PriceCache = {};
      for (const [key, val] of Object.entries(cacheData)) {
        if (
          val &&
          typeof val === "object" &&
          ("l" in (val as any) || "n" in (val as any))
        ) {
          const rawItem = val as any;
          cleanCache[key] = {
            n: rawItem.n || key,
            l: (rawItem.l || [])
              .filter((l: any) => l && typeof l.p === "number" && l.p > 0.2)
              .map((l: any) => {
                const q = extractGenuineQuantity(l);
                const listing: any = {
                  m: toCanonicalMarketId(l.m),
                  p: l.p,
                };
                if (q !== undefined) {
                  listing.q = q;
                }
                return listing;
              }),
          };
        }
      }

      localPriceCache = stripBlockedListings(
        Object.keys(cleanCache).length > 0
          ? cleanCache
          : (cacheData as PriceCache),
      );
      lastFetchedAt = new Date();
      setPriceCache(localPriceCache);
      trendStore
        .saveDailySnapshots(localPriceCache)
        .then((res) => {
          if (res.inserted > 0) broadcastTrendStoreUpdated();
        })
        .catch((err) => console.warn("[TrendStore] Auto-snapshot error:", err));
      broadcastCacheStatus();
      return {
        success: true,
        itemCount: Object.keys(localPriceCache).length,
        fetchedAt: lastFetchedAt.toISOString(),
        marketCounts: getMarketCounts(localPriceCache),
      };
    } else {
      throw new Error("Invalid JSON cache format");
    }
  } catch (err: any) {
    throw new Error(`Failed to load JSON cache: ${err.message}`);
  }
});

// ── IPC: Load demo price cache (offline persistent disk cache with cloud delivery) ──
ipcMain.handle(
  "market-cache:load-demo",
  async (_event: IpcMainInvokeEvent, options?: { forceRefresh?: boolean }) => {
    try {
      const localCachePath = path.join(
        app.getPath("userData"),
        "demo-prices-cache.json",
      );
      let cacheData: any = null;
      let source: "local_cache" | "cloud_download" | "cloud_refreshed" =
        "local_cache";

      // 1. Check if local userData cache already exists and forceRefresh is not requested
      if (!options?.forceRefresh && fs.existsSync(localCachePath)) {
        try {
          const jsonContent = fs.readFileSync(localCachePath, "utf-8");
          const parsed = JSON.parse(jsonContent);
          cacheData = parsed.data?.priceCache || parsed.priceCache || parsed;
          console.log(
            `[Skinsnipe] Loaded demo price cache from local disk: ${localCachePath}`,
          );
        } catch (readErr: any) {
          console.warn(
            "[Skinsnipe] Failed reading local demo cache, will re-fetch from cloud:",
            readErr.message,
          );
          cacheData = null;
        }
      }

      // 2. If no local cache found or forceRefresh requested, download from SaaS API
      if (!cacheData) {
        console.log(
          "[Skinsnipe] Downloading demo price dataset from SaaS API (/oracle/demo-cache)...",
        );
        try {
          const res = await saasAxios.get("/oracle/demo-cache", {
            timeout: 60000,
          });
          const parsed = res.data;
          cacheData = parsed?.data?.priceCache || parsed?.priceCache || parsed;
          source = options?.forceRefresh ? "cloud_refreshed" : "cloud_download";

          // Persist to userData directory asynchronously so future loads are instant
          try {
            fs.writeFileSync(
              localCachePath,
              JSON.stringify(cacheData),
              "utf-8",
            );
            console.log(
              `[Skinsnipe] Successfully cached demo price dataset to: ${localCachePath}`,
            );
          } catch (saveErr: any) {
            console.warn(
              "[Skinsnipe] Could not persist demo cache to disk:",
              saveErr.message,
            );
          }
        } catch (networkErr: any) {
          // Fallback: If network failed but an existing local cache is on disk
          if (fs.existsSync(localCachePath)) {
            console.warn(
              "[Skinsnipe] Network fetch failed, falling back to local cache file on disk:",
              networkErr.message,
            );
            const jsonContent = fs.readFileSync(localCachePath, "utf-8");
            const parsed = JSON.parse(jsonContent);
            cacheData = parsed.data?.priceCache || parsed.priceCache || parsed;
            source = "local_cache";
          } else {
            throw new Error(
              `Failed to download demo price cache from server: ${networkErr.message}. Check your internet connection or use "Load Cache JSON File" to upload an offline JSON dataset.`,
            );
          }
        }
      }

      if (
        cacheData &&
        typeof cacheData === "object" &&
        !Array.isArray(cacheData)
      ) {
        const cleanCache: PriceCache = {};
        for (const [key, val] of Object.entries(cacheData)) {
          if (
            val &&
            typeof val === "object" &&
            ("l" in (val as any) || "n" in (val as any))
          ) {
            const rawItem = val as any;
            cleanCache[key] = {
              n: rawItem.n || key,
              l: (rawItem.l || [])
                .filter((l: any) => l && typeof l.p === "number" && l.p > 0.2)
                .map((l: any) => {
                  const q = extractGenuineQuantity(l);
                  const listing: any = {
                    m: toCanonicalMarketId(l.m),
                    p: l.p,
                  };
                  if (q !== undefined) {
                    listing.q = q;
                  }
                  return listing;
                }),
            };
          }
        }

        localPriceCache =
          Object.keys(cleanCache).length > 0
            ? cleanCache
            : (cacheData as PriceCache);
        lastFetchedAt = new Date();
        setPriceCache(localPriceCache);
        trendStore
          .saveDailySnapshots(localPriceCache)
          .then((res) => {
            if (res.inserted > 0) broadcastTrendStoreUpdated();
          })
          .catch((err) =>
            console.warn("[TrendStore] Auto-snapshot error:", err),
          );
        console.log(
          `[Skinsnipe] Loaded demo price cache (${Object.keys(localPriceCache).length} items, source: ${source})`,
        );
        broadcastCacheStatus();
        return {
          success: true,
          itemCount: Object.keys(localPriceCache).length,
          fetchedAt: lastFetchedAt.toISOString(),
          marketCounts: getMarketCounts(localPriceCache),
          source,
        };
      } else {
        throw new Error("Invalid demo JSON cache format received");
      }
    } catch (err: any) {
      console.error("[Skinsnipe] Error loading demo price cache:", err);
      throw new Error(`Failed to load demo price cache: ${err.message}`);
    }
  },
);
