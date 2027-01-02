import {
  Bell,
  BellOff,
  ChevronDown,
  Clock,
  Loader2,
  Radio,
  RotateCw,
  Timer,
  Zap,
} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { cs2capLogo, skinSnipeLogo } from "../../../../../assets/images";
import { SkinsnipeMarketId } from "../../../../shared/types";
import { notificationManager } from "../../../services/notificationManager";
import { useAutoRefreshStore } from "../../../store/useAutoRefreshStore";
import { useDataFreshnessStore } from "../../../store/useDataFreshnessStore";
import { useNotificationStore } from "../../../store/useNotificationStore";
import { MarketScope, useOracleStore } from "../../../store/useOracleStore";
import { isExpiredNow } from "../../../utils/dataFreshness";
import { formatTimeAgo, QuantityIntegrityReport } from "../utils/oracleUtils";
import { AutoRefreshControl, formatInterval } from "./step1/AutoRefreshControl";
import { Cs2capProviderPanel } from "./step1/Cs2capProviderPanel";
import { SkinsnipeProviderPanel } from "./step1/SkinsnipeProviderPanel";
import { resolveMarketCount, resolveMissingQty } from "./step1/Step1Common";
import {
  getAccordionCardStyle,
  getAccordionCollapseStyle,
  getAccordionHeaderStyle,
  getAccordionInnerStyle,
  getAlertSwitchBtnStyle,
  getChevronStyle,
  getHeaderActionContainerStyle,
  getProviderTabStyle,
  step1Styles as styles,
} from "./step1/step1Styles";
import { Step1CacheStatus } from "./step1/types";

export { SKINSNIPE_AVAILABLE_MARKETS } from "./step1/skinsnipeMarkets";

interface Step1MarketCacheProps {
  isOpen: boolean;
  onToggle: () => void;
  cacheStatus: Step1CacheStatus;
  hasApiKey: boolean;
  hasCs2capKey?: boolean;
  pricingProvider?: "skinsnipe" | "cs2cap";
  onChangePricingProvider?: (provider: "skinsnipe" | "cs2cap") => void;
  isCs2capStreaming?: boolean;
  cs2capProgress?: any;
  onStreamCs2cap?: () => void;
  onCancelCs2capStream?: () => void;
  selectedCs2capProviders?: string[];
  onToggleCs2capProvider?: (providerId: string) => void;
  onSoloCs2capProvider?: (providerId: string) => void;
  onSelectAllCs2capProviders?: (providers?: string[]) => void;
  onResetDefaultCs2capProviders?: () => void;
  selectedMarkets: SkinsnipeMarketId[];
  marketCounts: Record<string, number>;
  quantityAudit?: QuantityIntegrityReport;
  fetchProgress: any;
  isBatchEvaluating: boolean;
  isDemoCache?: boolean;
  onToggleMarket: (marketId: SkinsnipeMarketId) => void;
  onSoloMarket: (marketId: SkinsnipeMarketId) => void;
  onSelectAllMarkets?: (markets?: SkinsnipeMarketId[]) => void;
  onDeselectAllMarkets: () => void;
  onFetchPrices: () => void;
  onUploadJsonCache: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onLoadDemoCache: (forceRefresh?: boolean) => void;
  onCancelFetch: () => void;
  hideTradeMarkets?: boolean;
  onToggleHideTrade?: (hide: boolean) => void;
}

export const Step1MarketCache: React.FC<Step1MarketCacheProps> = ({
  isOpen,
  onToggle,
  cacheStatus,
  hasApiKey,
  hasCs2capKey,
  pricingProvider = "skinsnipe",
  onChangePricingProvider,
  isCs2capStreaming,
  cs2capProgress,
  onStreamCs2cap,
  onCancelCs2capStream,
  selectedCs2capProviders = [],
  onToggleCs2capProvider,
  onSoloCs2capProvider,
  onSelectAllCs2capProviders,
  onResetDefaultCs2capProviders,
  selectedMarkets,
  marketCounts,
  quantityAudit,
  fetchProgress,
  isBatchEvaluating,
  isDemoCache,
  onToggleMarket,
  onSoloMarket,
  onSelectAllMarkets,
  onDeselectAllMarkets,
  onFetchPrices,
  onUploadJsonCache,
  onLoadDemoCache,
  onCancelFetch,
  hideTradeMarkets: propHideTradeMarkets,
  onToggleHideTrade: propOnToggleHideTrade,
}) => {
  const storeHideTradeMarkets = useOracleStore((s) => s.hideTradeMarkets);
  const storeSetHideTradeMarkets = useOracleStore((s) => s.setHideTradeMarkets);

  const hideTradeMarkets = propHideTradeMarkets ?? storeHideTradeMarkets;
  const setHideTradeMarkets = propOnToggleHideTrade ?? storeSetHideTradeMarkets;

  // Market Scope: fast wide (Baseline) / narrow (Snipe) switching
  const activeScope = useOracleStore((s) => s.activeScope);
  const setActiveScope = useOracleStore((s) => s.setActiveScope);
  const skinsnipeScopes = useOracleStore((s) => s.skinsnipeScopes);
  const cs2capScopes = useOracleStore((s) => s.cs2capScopes);

  const handleSelectScope = (scope: MarketScope) => {
    setActiveScope(scope);
  };

  // Shortcut: right-click Snipe scope → apply narrow scope + start auto-refresh.
  const handleSnipeScopeShortcut = () => {
    setActiveScope("snipe");
    window.dispatchEvent(new CustomEvent("oracle:auto-refresh-enable"));
  };

  // Shortcut: long-press Baseline scope → apply wide scope + run the active
  // provider's scan immediately.
  const handleBaselineScopeShortcut = () => {
    setActiveScope("baseline");
    window.dispatchEvent(new CustomEvent("oracle:auto-refresh-disable"));

    if (pricingProvider === "cs2cap") {
      if (isCs2capStreaming || !hasCs2capKey) return;
      onStreamCs2cap?.();
    } else {
      if (cacheStatus.isFetching || (!hasApiKey && !isDemoCache)) return;
      onFetchPrices();
    }
  };

  // Header action (Scan / Restream) gestures: right-click enables Snipe +
  // auto-refresh; long-press applies Baseline, stops auto-refresh, and rescans.
  const headerLongPressTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const headerLongPressFired = useRef(false);

  const clearHeaderLongPress = () => {
    if (headerLongPressTimer.current) {
      clearTimeout(headerLongPressTimer.current);
      headerLongPressTimer.current = null;
    }
  };

  useEffect(() => clearHeaderLongPress, []);

  // Clear a stale long-press flag if the release click never arrived because
  // the button became disabled while the scan/stream was starting.
  useEffect(() => {
    if (!cacheStatus.isFetching && !isCs2capStreaming) {
      headerLongPressFired.current = false;
    }
  }, [cacheStatus.isFetching, isCs2capStreaming]);

  const startHeaderLongPress = (event: React.PointerEvent) => {
    // Only left-button presses start a long-press; right-click must not arm
    // the scan shortcut while the context-menu action runs.
    if (event.button !== 0) return;
    clearHeaderLongPress();
    headerLongPressFired.current = false;
    headerLongPressTimer.current = setTimeout(() => {
      headerLongPressFired.current = true;
      headerLongPressTimer.current = null;
      handleBaselineScopeShortcut();
    }, 650);
  };

  const consumeHeaderLongPress = () => {
    if (headerLongPressFired.current) {
      headerLongPressFired.current = false;
      return true;
    }
    return false;
  };

  const headerScanShortcutProps = {
    onContextMenu: (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      clearHeaderLongPress();
      handleSnipeScopeShortcut();
    },
    onPointerDown: startHeaderLongPress,
    onPointerUp: clearHeaderLongPress,
    onPointerLeave: clearHeaderLongPress,
    onPointerCancel: clearHeaderLongPress,
  };

  const scopeLabel = activeScope === "snipe" ? "Snipe Scope" : "Baseline Scope";

  // Notification alert preference for this section
  const { notifyOnCacheComplete, setNotifyOnCacheComplete } =
    useNotificationStore();

  // Data expiry: header badge reflects stale cache based on the trader TTL
  const cacheExpiryMinutes = useDataFreshnessStore((s) => s.cacheExpiryMinutes);
  const freshnessWarningsEnabled = useDataFreshnessStore(
    (s) => s.freshnessWarningsEnabled,
  );
  const cacheExpired = isExpiredNow(
    cacheStatus.lastFetchedAt,
    cacheExpiryMinutes,
    freshnessWarningsEnabled,
    cacheStatus.itemCount > 0,
  );

  // Track completion milestones for notifications & audio alerts
  const wasFetchingRef = useRef(cacheStatus.isFetching);
  const wasStreamingRef = useRef(!!isCs2capStreaming);

  useEffect(() => {
    if (
      wasFetchingRef.current &&
      !cacheStatus.isFetching &&
      cacheStatus.itemCount > 0
    ) {
      if (notifyOnCacheComplete) {
        notificationManager.notifyMilestone({
          title: "Price Cache Updated",
          body: `Price scan finished: ${cacheStatus.itemCount.toLocaleString()} items cached.`,
        });
      }
    }
    wasFetchingRef.current = cacheStatus.isFetching;
  }, [cacheStatus.isFetching, cacheStatus.itemCount, notifyOnCacheComplete]);

  useEffect(() => {
    if (wasStreamingRef.current && !isCs2capStreaming) {
      const itemsCount = cs2capProgress?.receivedItems || cacheStatus.itemCount;
      if (itemsCount > 0 && notifyOnCacheComplete) {
        notificationManager.notifyMilestone({
          title: "CS2CAP Stream Completed",
          body: `Live pricing stream finished: ${itemsCount.toLocaleString()} items updated.`,
        });
      }
    }
    wasStreamingRef.current = !!isCs2capStreaming;
  }, [
    isCs2capStreaming,
    cs2capProgress?.receivedItems,
    cacheStatus.itemCount,
    notifyOnCacheComplete,
  ]);

  // Debug: surface provider/scan errors to the console for diagnostics.
  useEffect(() => {
    if (!fetchProgress) return;
    const status = fetchProgress.status;
    const criticalError = fetchProgress.criticalError;
    const errorCount = fetchProgress.errorCount;
    const lastError = fetchProgress.lastError;
    if (
      status === "error" ||
      criticalError ||
      (typeof errorCount === "number" && errorCount > 0) ||
      lastError
    ) {
      const failedMarkets = fetchProgress?.failedMarkets;
      const lastFailed = Array.isArray(failedMarkets)
        ? failedMarkets[failedMarkets.length - 1]
        : null;
      const reason =
        (typeof criticalError === "string" && criticalError) ||
        (typeof lastError === "string" && lastError) ||
        (typeof fetchProgress?.message === "string" && fetchProgress.message) ||
        (typeof fetchProgress?.error === "string" && fetchProgress.error) ||
        (typeof lastFailed?.error === "string" && lastFailed.error) ||
        (fetchProgress?.error && String(fetchProgress.error)) ||
        "unknown error";
      console.error(
        `[Step1MarketCache] provider/scan error: ${reason}`,
        {
          pricingProvider,
          status,
          currentMarket: fetchProgress?.currentMarket,
          currentMarketIndex: fetchProgress?.currentMarketIndex,
          totalMarkets: fetchProgress?.totalMarkets,
          completedMarkets: fetchProgress?.completedMarkets,
          errorCount,
          criticalError,
          lastError,
          failedMarkets,
          fetchProgress,
        },
      );
    }
  }, [fetchProgress, pricingProvider]);

  // Auto-refresh timer mirror: surface a static badge while collapsed (no
  // live countdown — it is distracting in the header).
  const autoRefreshStatus = useAutoRefreshStore((s) => s.status);
  const showAutoRefreshBadge = !isOpen && !!autoRefreshStatus?.enabled;

  const [, setTicker] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTicker((t) => t + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const getMissingQtyForMarket = (marketId: string): number =>
    resolveMissingQty(quantityAudit, marketId);

  const getMarketCount = (marketId: string): number =>
    resolveMarketCount(marketCounts, marketId);

  return (
    <div className="card" style={getAccordionCardStyle(isOpen)}>
      {/* Accordion Header Bar */}
      <div onClick={onToggle} style={getAccordionHeaderStyle(isOpen)}>
        <div style={styles.headerLeft}>
          <div>
            <div style={styles.headerTitle}>
              <Radio size={18} style={styles.radioIcon} /> Market Data & Price
              Sources
            </div>
            <div style={styles.headerSubtitle}>
              {cacheStatus.lastFetchedAt
                ? `Last synced ${formatTimeAgo(cacheStatus.lastFetchedAt)} • ${
                    pricingProvider === "cs2cap"
                      ? `${selectedCs2capProviders.length} providers`
                      : `${selectedMarkets.length} markets`
                  } · ${scopeLabel} • Real-time price cache`
                : import.meta.env.DEV
                  ? "Select target markets, scan real-time marketplace feeds"
                  : "Select target markets and scan real-time marketplace feeds"}
            </div>
          </div>
        </div>

        <div style={styles.headerRight}>
          <span
            className={`badge ${cacheStatus.itemCount > 0 ? "badge-success" : "badge-cyan"}`}
            style={styles.headerBadge}
          >
            {cacheStatus.itemCount > 0
              ? `✓ ${cacheStatus.itemCount.toLocaleString()} Items Cached`
              : "Cache Empty"}
          </span>

          <span
            className="badge badge-ghost"
            style={
              cacheExpired
                ? { ...styles.timeAgoBadge, ...getExpiredBadgeStyle() }
                : styles.timeAgoBadge
            }
            title={
              cacheStatus.lastFetchedAt
                ? `Last synced: ${cacheStatus.lastFetchedAt}`
                : "No price sync recorded"
            }
          >
            <Clock size={11} style={styles.timeAgoIcon} />
            {formatTimeAgo(cacheStatus.lastFetchedAt)}
          </span>

          {/* Auto-Refresh timer badge — shown only while the section is collapsed */}
          {showAutoRefreshBadge && autoRefreshStatus && (
            <span
              className="badge badge-success"
              style={styles.autoRefreshBadge}
              title={`Auto-refresh cycle active — repeats every ${formatInterval(autoRefreshStatus.intervalMinutes)}. Expand to configure.`}
            >
              <Timer size={11} style={styles.autoRefreshBadgeIcon} />
              Auto-Refresh On
            </span>
          )}

          {/* Section-Specific Alert On/Off Switch */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setNotifyOnCacheComplete(!notifyOnCacheComplete);
            }}
            style={getAlertSwitchBtnStyle(notifyOnCacheComplete)}
            title={
              notifyOnCacheComplete
                ? "Notification chime active: will alert when scan completes (click to mute)"
                : "Notification chime muted: click to alert when scan completes"
            }
          >
            {notifyOnCacheComplete ? (
              <>
                <Bell size={12} style={{ color: "#60a5fa" }} />
                <span>Alert on Sync</span>
              </>
            ) : (
              <>
                <BellOff size={12} style={{ color: "var(--so-text-muted)" }} />
                <span>Muted</span>
              </>
            )}
          </button>

          <div style={getHeaderActionContainerStyle(isOpen)}>
            {pricingProvider === "cs2cap" ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={styles.headerActionBtn}
                {...(isCs2capStreaming ? {} : headerScanShortcutProps)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (consumeHeaderLongPress()) return;
                  if (isCs2capStreaming) {
                    onCancelCs2capStream?.();
                  } else {
                    onStreamCs2cap?.();
                  }
                }}
                disabled={
                  !hasCs2capKey || cacheStatus.isFetching || isBatchEvaluating
                }
                title={
                  !hasCs2capKey
                    ? "CS2Cap API Key required"
                    : isCs2capStreaming
                      ? "Cancel active stream"
                      : "Stream CS2Cap prices — right-click: Snipe + auto-refresh, long-press: Baseline + auto-refresh off + rescan"
                }
              >
                {isCs2capStreaming ? (
                  <>
                    <Loader2 size={13} className="spin" /> Streaming…
                  </>
                ) : (
                  <>
                    <Zap size={13} />{" "}
                    {cacheStatus.itemCount > 0 ? "Restream" : "Stream"}
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={styles.headerActionBtn}
                {...(cacheStatus.isFetching ? {} : headerScanShortcutProps)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (consumeHeaderLongPress()) return;
                  if (cacheStatus.isFetching) {
                    onCancelFetch();
                  } else {
                    onFetchPrices();
                  }
                }}
                disabled={
                  cacheStatus.isFetching ||
                  isBatchEvaluating ||
                  (!hasApiKey && !isDemoCache) ||
                  selectedMarkets.length === 0
                }
                title={
                  !hasApiKey && !isDemoCache
                    ? "Skinsnipe API Key required"
                    : selectedMarkets.length === 0
                      ? "Select at least 1 market"
                      : cacheStatus.isFetching
                        ? "Cancel active market scan"
                        : "Scan prices from selected markets — right-click: Snipe + auto-refresh, long-press: Baseline + auto-refresh off + rescan"
                }
              >
                {cacheStatus.isFetching ? (
                  <>
                    <Loader2 size={13} className="spin" /> Scanning…
                  </>
                ) : (
                  <>
                    <RotateCw size={13} />{" "}
                    {cacheStatus.itemCount > 0 ? "Rescan" : "Scan"}
                  </>
                )}
              </button>
            )}
          </div>

          <ChevronDown size={18} style={getChevronStyle(isOpen)} />
        </div>
      </div>

      <div style={getAccordionCollapseStyle(isOpen)}>
        <div style={getAccordionInnerStyle(isOpen)}>
          <div style={styles.bodyContainer}>
            {/* Pricing Provider Switcher Tab */}
            <div style={styles.providerSwitcher}>
              <button
                type="button"
                onClick={() => onChangePricingProvider?.("cs2cap")}
                style={getProviderTabStyle(
                  pricingProvider === "cs2cap",
                  "cs2cap",
                )}
              >
                <img
                  src={cs2capLogo}
                  alt="CS2Cap"
                  style={styles.providerLogoSmall}
                />
                CS2Cap
                <span className="badge badge-cyan" style={styles.cs2capBadge}>
                  PRO / QUANT
                </span>
              </button>

              <button
                type="button"
                onClick={() => onChangePricingProvider?.("skinsnipe")}
                style={getProviderTabStyle(
                  pricingProvider === "skinsnipe",
                  "skinsnipe",
                )}
              >
                <img
                  src={skinSnipeLogo}
                  alt="Skinsnipe"
                  style={styles.providerLogoSmall}
                />
                Skinsnipe
                <span className="badge" style={styles.skinsnipeBadge}>
                  STD PLAN
                </span>
              </button>
            </div>

            <AutoRefreshControl />

            {pricingProvider === "cs2cap" ? (
              <Cs2capProviderPanel
                cacheStatus={cacheStatus}
                hasCs2capKey={hasCs2capKey}
                isCs2capStreaming={isCs2capStreaming}
                cs2capProgress={cs2capProgress}
                onStreamCs2cap={onStreamCs2cap}
                onCancelCs2capStream={onCancelCs2capStream}
                isBatchEvaluating={isBatchEvaluating}
                selectedCs2capProviders={selectedCs2capProviders}
                onToggleCs2capProvider={onToggleCs2capProvider}
                onSoloCs2capProvider={onSoloCs2capProvider}
                onSelectAllCs2capProviders={onSelectAllCs2capProviders}
                onResetDefaultCs2capProviders={onResetDefaultCs2capProviders}
                hideTradeMarkets={hideTradeMarkets}
                setHideTradeMarkets={setHideTradeMarkets}
                activeScope={activeScope}
                onSelectScope={handleSelectScope}
                onSnipeShortcut={handleSnipeScopeShortcut}
                onBaselineShortcut={handleBaselineScopeShortcut}
                cs2capScopes={cs2capScopes}
                getMarketCount={getMarketCount}
                getMissingQtyForMarket={getMissingQtyForMarket}
              />
            ) : (
              <SkinsnipeProviderPanel
                cacheStatus={cacheStatus}
                hasApiKey={hasApiKey}
                isDemoCache={isDemoCache}
                selectedMarkets={selectedMarkets}
                onToggleMarket={onToggleMarket}
                onSoloMarket={onSoloMarket}
                onSelectAllMarkets={onSelectAllMarkets}
                onDeselectAllMarkets={onDeselectAllMarkets}
                onFetchPrices={onFetchPrices}
                onUploadJsonCache={onUploadJsonCache}
                onLoadDemoCache={onLoadDemoCache}
                onCancelFetch={onCancelFetch}
                fetchProgress={fetchProgress}
                isBatchEvaluating={isBatchEvaluating}
                hideTradeMarkets={hideTradeMarkets}
                setHideTradeMarkets={setHideTradeMarkets}
                activeScope={activeScope}
                onSelectScope={handleSelectScope}
                onSnipeShortcut={handleSnipeScopeShortcut}
                onBaselineShortcut={handleBaselineScopeShortcut}
                skinsnipeScopes={skinsnipeScopes}
                getMarketCount={getMarketCount}
                getMissingQtyForMarket={getMissingQtyForMarket}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Expiry cue: amber border on the time-ago badge only.
const getExpiredBadgeStyle = (): React.CSSProperties => ({
  borderColor: "rgba(245, 158, 11, 0.55)",
});

export default Step1MarketCache;
