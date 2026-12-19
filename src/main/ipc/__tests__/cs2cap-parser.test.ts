import { describe, expect, it } from "vitest";
import { CS2CAP_PRICES_STREAM } from "../../constants/apiUrls";
import {
  buildCs2CapStreamUrl,
  CS2CAP_PROVIDERS,
  DEFAULT_CS2CAP_PROVIDERS,
  getMarketCounts,
  parseCs2CapLine,
  PriceCache,
} from "../../services/cs2capParser";

describe("CS2Cap NDJSON Line Parser", () => {
  it("should parse a valid CS2Cap line with cents converted to dollars", () => {
    const cache: PriceCache = {};
    const sampleLine = JSON.stringify({
      provider: "buff163",
      item_id: 2,
      market_hash_name: "'Blueberries' Buckshot | NSWC SEAL",
      phase: null,
      lowest_ask: 3187,
      quantity: 84,
      link: "https://cs2c.app/r/buff163/2",
      url: "https://buff.163.com/goods/835687?from=market",
      timestamp: "2026-03-22T00:08:50.544878Z",
      last_updated: "2026-03-22T00:54:22.230624Z",
    });

    const parsed = parseCs2CapLine(sampleLine, cache);
    expect(parsed).toBe(true);

    const item = cache["'Blueberries' Buckshot | NSWC SEAL"];
    expect(item).toBeDefined();
    expect(item.n).toBe("'Blueberries' Buckshot | NSWC SEAL");
    expect(item.l).toHaveLength(1);
    expect(item.l[0].m).toBe("buff163");
    // 3187 cents => $31.87
    expect(item.l[0].p).toBe(31.87);
    expect(item.l[0].q).toBe(84);
  });

  it("should accumulate multiple providers for the same item", () => {
    const cache: PriceCache = {};
    const lineBuff = JSON.stringify({
      provider: "buff163",
      market_hash_name: "AK-47 | Redline (Field-Tested)",
      lowest_ask: 2150,
      quantity: 45,
    });
    const lineC5 = JSON.stringify({
      provider: "c5",
      market_hash_name: "AK-47 | Redline (Field-Tested)",
      lowest_ask: 2200,
      quantity: 12,
    });
    const lineAvan = JSON.stringify({
      provider: "avanmarket",
      market_hash_name: "AK-47 | Redline (Field-Tested)",
      lowest_ask: 2250,
      quantity: 5,
    });

    parseCs2CapLine(lineBuff, cache);
    parseCs2CapLine(lineC5, cache);
    parseCs2CapLine(lineAvan, cache);

    const item = cache["AK-47 | Redline (Field-Tested)"];
    expect(item).toBeDefined();
    expect(item.l).toHaveLength(3);
    expect(item.l.map((l) => l.m)).toEqual(["buff163", "c5", "avanmarket"]);
    expect(item.l.map((l) => l.p)).toEqual([21.5, 22.0, 22.5]);
  });

  it("should consolidate duplicate provider lines for same item by keeping lowest ask price and aggregating quantity", () => {
    const cache: PriceCache = {};
    const lineBuffPhase1 = JSON.stringify({
      provider: "buff163",
      market_hash_name: "★ Karambit | Doppler (Factory New)",
      lowest_ask: 120000, // $1200.00
      quantity: 5,
    });
    const lineBuffPhase2 = JSON.stringify({
      provider: "buff163",
      market_hash_name: "★ Karambit | Doppler (Factory New)",
      lowest_ask: 115000, // $1150.00 (lower!)
      quantity: 8,
    });
    const lineBuffPhase3 = JSON.stringify({
      provider: "buff163",
      market_hash_name: "★ Karambit | Doppler (Factory New)",
      lowest_ask: 125000, // $1250.00 (higher)
      quantity: 2,
    });

    parseCs2CapLine(lineBuffPhase1, cache);
    parseCs2CapLine(lineBuffPhase2, cache);
    parseCs2CapLine(lineBuffPhase3, cache);

    const item = cache["★ Karambit | Doppler (Factory New)"];
    expect(item).toBeDefined();
    // Must remain exactly 1 listing entry for buff163
    expect(item.l).toHaveLength(1);
    expect(item.l[0].m).toBe("buff163");
    expect(item.l[0].p).toBe(1150.0); // lowest ask
    expect(item.l[0].q).toBe(8); // Math.max(5, 8, 2)
  });

  it("should preserve undefined quantity and never inject fake quantity when missing or zero", () => {
    const cache: PriceCache = {};
    const lineMissingQty = JSON.stringify({
      provider: "csfloat",
      market_hash_name: "AK-47 | Slate (Field-Tested)",
      lowest_ask: 350,
      // quantity is missing entirely
    });
    const lineZeroQty = JSON.stringify({
      provider: "skinport",
      market_hash_name: "M4A4 | Spider Lily (Factory New)",
      lowest_ask: 820,
      quantity: 0,
    });

    parseCs2CapLine(lineMissingQty, cache);
    parseCs2CapLine(lineZeroQty, cache);

    expect(cache["AK-47 | Slate (Field-Tested)"]?.l[0].q).toBeUndefined();
    expect(cache["M4A4 | Spider Lily (Factory New)"]?.l[0].q).toBeUndefined();
  });

  it("should filter out dust items below $0.20", () => {
    const cache: PriceCache = {};
    const dustLine = JSON.stringify({
      provider: "c5",
      market_hash_name: "Sealed Graffiti | Salt (Violent Violet)",
      lowest_ask: 15, // $0.15 < $0.20 threshold
      quantity: 100,
    });

    const parsed = parseCs2CapLine(dustLine, cache);
    expect(parsed).toBe(false);
    expect(Object.keys(cache)).toHaveLength(0);
  });

  it("should reject zero or negative prices", () => {
    const cache: PriceCache = {};
    const zeroLine = JSON.stringify({
      provider: "c5",
      market_hash_name: "AK-47 | Safari Mesh (Battle-Scarred)",
      lowest_ask: 0,
      quantity: 10,
    });
    const negLine = JSON.stringify({
      provider: "c5",
      market_hash_name: "AK-47 | Safari Mesh (Battle-Scarred)",
      lowest_ask: -500,
      quantity: 10,
    });

    expect(parseCs2CapLine(zeroLine, cache)).toBe(false);
    expect(parseCs2CapLine(negLine, cache)).toBe(false);
    expect(Object.keys(cache)).toHaveLength(0);
  });

  it("should handle malformed JSON lines or empty lines gracefully", () => {
    const cache: PriceCache = {};
    expect(parseCs2CapLine("", cache)).toBe(false);
    expect(parseCs2CapLine("   ", cache)).toBe(false);
    expect(parseCs2CapLine("{ invalid json line ", cache)).toBe(false);
    expect(
      parseCs2CapLine(JSON.stringify({ some_other_key: 123 }), cache),
    ).toBe(false);
    expect(Object.keys(cache)).toHaveLength(0);
  });

  it("should reject and never cache blocked gambling platform providers", () => {
    const cache: PriceCache = {};
    const empireLine = JSON.stringify({
      provider: "csgoempire",
      market_hash_name: "AK-47 | Redline (Field-Tested)",
      lowest_ask: 2150,
      quantity: 4,
    });
    const empireAliasLine = JSON.stringify({
      provider: "empire",
      market_hash_name: "AWP | Asiimov (Field-Tested)",
      lowest_ask: 9000,
      quantity: 2,
    });
    const csgo500Line = JSON.stringify({
      provider: "csgo500",
      market_hash_name: "M4A4 | Howl (Minimal Wear)",
      lowest_ask: 500000,
      quantity: 1,
    });

    expect(parseCs2CapLine(empireLine, cache)).toBe(false);
    expect(parseCs2CapLine(empireAliasLine, cache)).toBe(false);
    expect(parseCs2CapLine(csgo500Line, cache)).toBe(false);
    expect(Object.keys(cache)).toHaveLength(0);
  });

  it("should correctly calculate provider market counts", () => {
    const cache: PriceCache = {
      "Item A": {
        n: "Item A",
        l: [
          { m: "buff163", p: 10, q: 2 },
          { m: "c5", p: 10.5, q: 1 },
        ],
      },
      "Item B": {
        n: "Item B",
        l: [
          { m: "buff163", p: 25, q: 5 },
          { m: "avanmarket", p: 26, q: 3 },
        ],
      },
    };

    const counts = getMarketCounts(cache);
    expect(counts).toEqual({
      buff163: 2,
      c5: 1,
      avanmarket: 1,
    });
  });

  it("should maintain authoritative list of all 39 supported CS2Cap market providers", () => {
    expect(CS2CAP_PROVIDERS).toHaveLength(39);
    const providerIds = CS2CAP_PROVIDERS.map((p) => p.id);
    expect(providerIds).toContain("buff163");
    expect(providerIds).toContain("c5");
    expect(providerIds).toContain("csfloat");
    expect(providerIds).toContain("dmarket");
    expect(providerIds).toContain("skinport");
    expect(providerIds).toContain("steam");
    expect(providerIds).toContain("youpin");
    expect(providerIds).toContain("marketcsgo");
    expect(providerIds).toContain("tradeit");
    expect(providerIds).toContain("csmoney_m");
    expect(providerIds).toContain("csmoney_t");
  });

  describe("buildCs2CapStreamUrl (authoritative provider allow-list)", () => {
    it("should send the full explicit provider list when every provider is selected", () => {
      const all = CS2CAP_PROVIDERS.map((p) => p.id);
      const url = buildCs2CapStreamUrl({ providers: all });
      expect(url.startsWith(`${CS2CAP_PRICES_STREAM}?`)).toBe(true);
      expect(new URL(url).searchParams.getAll("providers")).toEqual(all);
    });

    it("should send only the requested providers for a subset", () => {
      const url = buildCs2CapStreamUrl({
        providers: ["csfloat", "dmarket"],
      });
      expect(new URL(url).searchParams.getAll("providers")).toEqual([
        "csfloat",
        "dmarket",
      ]);
    });

    it("should drop unknown and blocked provider identifiers", () => {
      const url = buildCs2CapStreamUrl({
        providers: ["csfloat", "csgoempire", "empire", "not_a_market"],
      });
      expect(new URL(url).searchParams.getAll("providers")).toEqual([
        "csfloat",
      ]);
    });

    it("should refuse to build a URL that would fall back to the full catalog", () => {
      expect(() => buildCs2CapStreamUrl({ providers: [] })).toThrow(
        /No valid CS2Cap providers/,
      );
      expect(() => buildCs2CapStreamUrl({ providers: ["csgoempire"] })).toThrow(
        /No valid CS2Cap providers/,
      );
    });

    it("should default to the vetted allow-list when no provider list is supplied", () => {
      const url = buildCs2CapStreamUrl();
      expect(new URL(url).searchParams.getAll("providers")).toEqual(
        DEFAULT_CS2CAP_PROVIDERS,
      );
      const url2 = buildCs2CapStreamUrl(undefined);
      expect(new URL(url2).searchParams.getAll("providers")).toEqual(
        DEFAULT_CS2CAP_PROVIDERS,
      );
    });
  });
});
