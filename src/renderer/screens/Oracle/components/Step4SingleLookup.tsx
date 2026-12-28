import {
  AlertCircle,
  BarChart3,
  ChevronDown,
  Clipboard,
  Download,
  Layers,
  Loader2,
  Search,
  Tag,
  TrendingUp,
  Zap,
} from "lucide-react";
import React from "react";
import toast from "react-hot-toast";
import { buildSteamApisImageUrl } from "../../../../shared/utils/itemImageUrl";
import { MarketLogo } from "../../../components/MarketLogo";
import { TrendDetailedChart } from "../../../components/TrendDetailedChart";
import { TrendSparkline } from "../../../components/TrendSparkline";
import { ListingPriceStrategy } from "../../../store/useOracleStore";
import { exportNodeAsPng } from "../utils/lookupImageExport";
import { calculateSuggestedListingPrice } from "../utils/oracleUtils";
import { MarketBreakdownGrid } from "./step4/MarketBreakdownGrid";

interface Step4SingleLookupProps {
  isOpen: boolean;
  onToggle: () => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  evaluating: boolean;
  results: any[];
  listingStrategy: ListingPriceStrategy;
  onLookupSingleItem: (e?: React.FormEvent) => void;
  hideChevron?: boolean;
}

export const Step4SingleLookup: React.FC<Step4SingleLookupProps> = ({
  isOpen,
  onToggle,
  searchQuery,
  setSearchQuery,
  evaluating,
  results,
  listingStrategy,
  onLookupSingleItem,
  hideChevron = false,
}) => {
  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        setSearchQuery(text.trim());
        toast.success("Pasted from clipboard!");
      } else {
        toast.error("Clipboard is empty");
      }
    } catch (err: any) {
      toast.error(
        "Failed to read clipboard: " + (err?.message || "Permission denied"),
      );
    }
  };

  const cardRefs = React.useRef<Record<string, HTMLDivElement | null>>({});

  const handleExportResult = async (key: string, nameHint: string) => {
    const node = cardRefs.current[key];
    if (!node) return;
    try {
      await exportNodeAsPng(node, nameHint);
      toast.success("Exported PNG image");
    } catch (err: any) {
      toast.error(
        "Failed to export image: " + (err?.message || "unknown error"),
      );
    }
  };

  return (
    <div className="card" style={getAccordionCardStyle(isOpen)}>
      {/* Accordion Header Bar */}
      <div onClick={onToggle} style={getAccordionHeaderStyle(isOpen)}>
        <div style={styles.headerLeft}>
          <div>
            <div style={styles.headerTitle}>
              <Search size={18} style={styles.searchIcon} /> Single Item
              Deep-Dive & Market Inspection
            </div>
            <div style={styles.headerSubtitle}>
              Search individual skin hash names & view live marketplace price
              breakdown
            </div>
          </div>
        </div>

        <div style={styles.headerRight}>
          <span className="badge badge-ghost" style={styles.quickLookupBadge}>
            Quick Skin Lookup
          </span>
          {!hideChevron && (
            <ChevronDown size={18} style={getChevronStyle(isOpen)} />
          )}
        </div>
      </div>

      <div style={getAccordionCollapseStyle(isOpen)}>
        <div style={getAccordionInnerStyle(isOpen)}>
          <div style={styles.body}>
            <p className="card-desc" style={styles.cardDesc}>
              Enter an item market hash name below to look up its accepted price
              from the calculated accepted price engine.
            </p>

            <form onSubmit={onLookupSingleItem} style={styles.searchForm}>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. AK-47 | Redline (Field-Tested)"
                style={styles.searchInput}
              />

              <button
                type="button"
                className="btn btn-secondary"
                onClick={handlePaste}
                title="Paste skin name from clipboard"
                style={styles.pasteBtn}
              >
                <Clipboard size={15} /> Paste
              </button>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={evaluating || !searchQuery.trim()}
                style={styles.submitBtn}
              >
                {evaluating ? (
                  <>
                    <Loader2 size={16} className="spin" /> Looking Up...
                  </>
                ) : (
                  <>
                    <Zap size={16} /> Lookup Price
                  </>
                )}
              </button>
            </form>

            {/* Spot Check Result Card */}
            {results.length > 0 && (
              <div className="card" style={styles.resultsCard}>
                <div className="card-title">
                  <BarChart3 size={18} style={styles.advisorIcon} /> Price
                  Advisor & Market Breakdown
                </div>

                <div style={styles.resultsList}>
                  {results.map((r) => {
                    const match = r.name.match(/^(.+?)\s*\(([^)]+)\)$/);
                    const cleanTitle = match ? match[1] : r.name;
                    const wear = match ? match[2] : "";
                    const imageUrl = buildSteamApisImageUrl(r.name);

                    const hasOracle = Boolean(r.oracle);
                    const oracle = r.oracle || null;
                    const listings: {
                      m: string;
                      p: number;
                      q?: number;
                      market?: string;
                      price?: number;
                      quantity?: number;
                    }[] = r.listings || oracle.marketBreakdown || [];

                    // Deduplicate and format listings for market breakdown table
                    const marketListings = listings
                      .map((l) => ({
                        marketId: l.m || l.market || "",
                        price: l.p ?? l.price ?? 0,
                        quantity:
                          typeof l.q === "number" && l.q > 0
                            ? l.q
                            : typeof l.quantity === "number" && l.quantity > 0
                              ? l.quantity
                              : undefined,
                      }))
                      .filter((l) => l.price > 0)
                      .sort((a, b) => a.price - b.price);

                    const buyTarget = hasOracle
                      ? Number(oracle!.finalAcceptedPrice || 0)
                      : 0;
                    const maxQuantity = marketListings.reduce(
                      (max, m) => Math.max(max, m.quantity || 0),
                      0,
                    );

                    const itemPrices = marketListings
                      .map((m) => m.price)
                      .filter((p) => p > 0);
                    const hasMarketPrices =
                      itemPrices.length > 0 ||
                      Boolean(
                        hasOracle && oracle!.lowestPrice && oracle!.lowestPrice > 0,
                      ) ||
                      Boolean(
                        hasOracle &&
                          oracle!.averageMarketPrice &&
                          oracle!.averageMarketPrice > 0,
                      );
                    const suggestedListing = hasMarketPrices
                      ? calculateSuggestedListingPrice(
                          itemPrices.length > 0
                            ? itemPrices
                            : [hasOracle ? oracle!.lowestPrice || 0 : 0],
                          hasOracle ? oracle!.averageMarketPrice || 0 : 0,
                          listingStrategy,
                        )
                      : 0;

                    return (
                      <div
                        key={r.name}
                        ref={(el) => {
                          cardRefs.current[r.name] = el;
                        }}
                        style={styles.itemCard}
                      >
                        {/* Item Header */}
                        <div style={styles.itemHeader}>
                          <div style={styles.itemHeaderLeft}>
                            <img
                              src={imageUrl}
                              alt={r.name}
                              onError={(e) => {
                                (e.target as HTMLElement).style.display =
                                  "none";
                              }}
                              style={styles.itemImage}
                            />

                            <div>
                              <div style={styles.itemTitleRow}>
                                <span>{cleanTitle}</span>
                                <TrendSparkline
                                  name={r.name}
                                  width={90}
                                  height={26}
                                />
                              </div>
                              <div style={styles.itemMetaRow}>
                                {wear && (
                                  <span style={styles.wearText}>({wear})</span>
                                )}
                                {!hasOracle && (
                                  <span
                                    className="badge badge-ghost"
                                    style={styles.noOracleBadge}
                                  >
                                    No calculated accepted price
                                  </span>
                                )}
                                {r.source === "oracle_api" && (
                                  <span className="badge badge-cyan">
                                    ORACLE API
                                  </span>
                                )}
                                {hasOracle &&
                                  oracle!.nexusDelta !== undefined &&
                                  oracle!.nexusDelta !== null && (
                                  <span
                                    className="badge"
                                    style={getNexusDeltaBadgeStyle(
                                      oracle!.nexusDelta,
                                    )}
                                  >
                                    <TrendingUp size={11} />
                                    NEXUS{" "}
                                    {oracle!.nexusDelta > 0
                                      ? `+$${oracle!.nexusDelta.toFixed(2)}`
                                      : oracle!.nexusDelta < 0
                                        ? `-$${Math.abs(
                                            oracle!.nexusDelta,
                                          ).toFixed(2)}`
                                        : "$0.00"}
                                  </span>
                                )}
                                {hasOracle &&
                                  oracle!.trendConfidence && (
                                  <span
                                    className="badge badge-ghost"
                                    style={styles.gradeBadge}
                                  >
                                    GRADE {oracle!.trendConfidence}
                                  </span>
                                )}
                                {hasOracle &&
                                  oracle!.supplyStabilityScore !== undefined && (
                                  <span
                                    className="badge"
                                    style={getSssBadgeStyle(
                                      oracle!.supplyStabilityScore,
                                    )}
                                    title="Supply Stability Score (SSS) measures cross-market availability, anti-monopoly supply distribution across markets (HHI), and listed stock depth relative to price bracket."
                                  >
                                    SSS:{" "}
                                    {oracle!.supplyStabilityScore.toFixed(1)}
                                  </span>
                                )}
                                {hasOracle && oracle!.isHyperStable && (
                                  <span className="badge badge-cyan">
                                    HYPER STABLE
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Export to image */}
                          <div
                            style={styles.exportGroup}
                            data-export-ignore="true"
                          >
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={styles.exportBtn}
                              title="Export this lookup as a PNG image"
                              onClick={() => handleExportResult(r.name, r.name)}
                            >
                              <Download size={13} /> Export PNG
                            </button>
                          </div>
                          </div>

                          {/* Marketplace data note when no accepted price */}
                          {!hasOracle && (
                            <div style={styles.noOracleNotice}>
                              <AlertCircle
                                size={14}
                                style={styles.noOracleIcon}
                              />
                              <span>
                                No calculated buy ceiling for "{cleanTitle}"
                                {wear ? ` (${wear})` : ""}. Showing live
                                marketplace data from other markets below.
                              </span>
                            </div>
                          )}

                          {/* Market Metrics — reorganized into typed groups */}
                          <div style={styles.metricGroups}>
                          {/* Pricing type: actionable buy-side numbers first */}
                          <div style={styles.metricGroup}>
                            <div style={styles.metricGroupLabel}>
                              <Tag size={12} style={styles.pricingGroupIcon} />
                              Pricing
                            </div>
                            <div style={styles.metricGrid}>
                              <div style={styles.metricCard}>
                                <div style={styles.metricLowestLabel}>
                                  <span>Lowest Listing</span>
                                  {marketListings.length > 0 && (
                                    <MarketLogo
                                      marketId={marketListings[0].marketId}
                                      size={14}
                                    />
                                  )}
                                </div>
                                <div
                                  className="tabular-nums"
                                  style={styles.metricTextValue}
                                >
                                  {hasOracle &&
                                  typeof oracle!.lowestPrice === "number" &&
                                  oracle!.lowestPrice > 0
                                    ? `$${oracle!.lowestPrice.toFixed(2)}`
                                    : marketListings.length > 0
                                      ? `$${marketListings[0].price.toFixed(
                                          2,
                                        )}`
                                      : "—"}
                                </div>
                              </div>

                              <div style={styles.metricCard}>
                                <div style={styles.metricLabel}>
                                  Market Average
                                </div>
                                <div
                                  className="tabular-nums"
                                  style={styles.metricPrimaryValue}
                                >
                                  {hasOracle &&
                                  typeof oracle!.averageMarketPrice ===
                                    "number" &&
                                  oracle!.averageMarketPrice > 0
                                    ? `$${oracle!.averageMarketPrice.toFixed(
                                        2,
                                      )}`
                                    : marketListings.length > 0
                                      ? `$${(
                                          itemPrices.reduce(
                                            (a, b) => a + b,
                                            0,
                                          ) / itemPrices.length
                                        ).toFixed(2)}`
                                      : "—"}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Supply type: liquidity depth + market coverage */}
                          <div style={styles.metricGroup}>
                            <div style={styles.metricGroupLabel}>
                              <Layers
                                size={12}
                                style={styles.supplyGroupIcon}
                              />
                              Supply &amp; Coverage
                            </div>
                            <div style={styles.metricGrid}>
                              <div style={styles.metricCard}>
                                <div style={styles.metricLabel}>
                                  Total Market Supply
                                </div>
                                <div
                                  className="tabular-nums"
                                  style={styles.metricSuccessValue}
                                >
                                  {(() => {
                                    if (marketListings.length === 0) {
                                      return "—";
                                    }
                                    const verifiedQty = marketListings.reduce(
                                      (sum, m) => sum + (m.quantity || 0),
                                      0,
                                    );
                                    const hasUnverified = marketListings.some(
                                      (m) => m.quantity === undefined,
                                    );
                                    if (verifiedQty === 0 && hasUnverified) {
                                      return (
                                        <span style={styles.unverifiedText}>
                                          Unverified
                                        </span>
                                      );
                                    }
                                    return (
                                      <>
                                        {verifiedQty.toLocaleString()} Qty
                                        {hasUnverified && (
                                          <span
                                            style={styles.unverifiedAsterisk}
                                            title="Some market sources omitted listing quantity"
                                          >
                                            *
                                          </span>
                                        )}
                                      </>
                                    );
                                  })()}
                                </div>
                              </div>

                              <div style={styles.metricCard}>
                                <div style={styles.metricLabel}>
                                  Markets Tracked
                                </div>
                                <div
                                  className="tabular-nums"
                                  style={styles.metricCyanValue}
                                >
                                  {marketListings.length ||
                                    (hasOracle ? oracle!.marketCount : 0) ||
                                    0}{" "}
                                  Markets
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* 14-Day Historical Trend Intelligence Graph */}
                        <TrendDetailedChart name={r.name} height={115} />

                        {hasOracle && (
                          <>
                            {/* Centralized Buy & Listing Target Box */}
                            <div style={styles.targetBox}>
                          {/* Left Column: Target Buy Ceiling */}
                          <div>
                            <div style={styles.targetLabel}>
                              Workstation Buy Ceiling
                            </div>
                            <div
                              className="tabular-nums"
                              style={styles.buyCeilingValue}
                            >
                              ${buyTarget.toFixed(2)}
                            </div>
                            <div style={styles.buyCeilingDesc}>
                              {oracle!.nexusDelta !== undefined &&
                              oracle!.nexusDelta !== null ? (
                                <span style={styles.nexusInlineMeta}>
                                  <span>
                                    Base: $
                                    {oracle!.v1Benchmark
                                      ? oracle!.v1Benchmark.toFixed(2)
                                      : "—"}
                                  </span>
                                  <span
                                    style={getNexusDeltaTextStyle(
                                      oracle!.nexusDelta,
                                    )}
                                  >
                                    {oracle!.nexusDelta > 0
                                      ? `+$${oracle!.nexusDelta.toFixed(2)}`
                                      : oracle!.nexusDelta < 0
                                        ? `-$${Math.abs(
                                            oracle!.nexusDelta,
                                          ).toFixed(2)}`
                                        : "$0.00"}{" "}
                                    Nexus
                                  </span>
                                  {oracle!.trendAdjustment !== undefined && (
                                    <span style={styles.trendAdjText}>
                                      (
                                      {(oracle!.trendAdjustment * 100).toFixed(
                                        1,
                                      )}
                                      %)
                                    </span>
                                  )}
                                </span>
                              ) : (
                                "Maximum price to accept for buy orders"
                              )}
                            </div>
                          </div>

                          {/* Right Column: Local Suggested Listing Price */}
                          <div style={styles.suggestedListingCol}>
                            <div style={styles.suggestedListingLabel}>
                              <Tag size={13} style={styles.tagPrimaryIcon} />{" "}
                              Suggested Selling Price (
                              {listingStrategy.mode.toUpperCase()})
                            </div>
                            <div
                              className="tabular-nums"
                              style={styles.suggestedListingValue}
                            >
                              {suggestedListing > 0
                                ? `$${suggestedListing.toFixed(2)}`
                                : "—"}
                            </div>
                            </div>
                          </div>
                        </>
                        )}

                        {/* Individual Market Breakdown Grid */}
                        <MarketBreakdownGrid
                          itemName={r.name}
                          listings={marketListings}
                          maxQuantity={maxQuantity}
                          averagePrice={hasOracle ? oracle!.averageMarketPrice : 0}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ── EXTRACTED STYLES & DYNAMIC STYLE HELPERS ─────────────────────────

function getAccordionCardStyle(isOpen: boolean): React.CSSProperties {
  return {
    ...styles.cardContainer,
    borderColor: isOpen ? "var(--so-border-strong)" : "var(--so-border-medium)",
    boxShadow: isOpen ? "0 4px 20px rgba(0, 0, 0, 0.2)" : "none",
    transition: "border-color 0.25s ease, box-shadow 0.25s ease",
  };
}

function getAccordionHeaderStyle(isOpen: boolean): React.CSSProperties {
  return {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "16px 20px",
    backgroundColor: isOpen
      ? "var(--so-surface-panel)"
      : "var(--so-surface-card)",
    borderBottom: "1px solid",
    borderBottomColor: isOpen ? "var(--so-border-subtle)" : "transparent",
    cursor: "pointer",
    userSelect: "none",
    transition: "background-color 0.25s ease, border-color 0.25s ease",
  };
}

function getAccordionCollapseStyle(isOpen: boolean): React.CSSProperties {
  return {
    display: "grid",
    gridTemplateRows: isOpen ? "1fr" : "0fr",
    transition: "grid-template-rows 0.48s cubic-bezier(0.25, 1, 0.35, 1)",
    overflow: "hidden",
  };
}

function getAccordionInnerStyle(isOpen: boolean): React.CSSProperties {
  return {
    minHeight: 0,
    overflow: "hidden",
    opacity: isOpen ? 1 : 0,
    transform: isOpen ? "translateY(0)" : "translateY(-8px)",
    transition:
      "opacity 0.38s cubic-bezier(0.25, 1, 0.35, 1), transform 0.48s cubic-bezier(0.25, 1, 0.35, 1), visibility 0.48s ease",
    visibility: isOpen ? "visible" : "hidden",
  };
}

function getChevronStyle(isOpen: boolean): React.CSSProperties {
  return {
    ...styles.chevronIcon,
    transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
    transition: "transform 0.38s cubic-bezier(0.25, 1, 0.35, 1)",
  };
}

function getNexusDeltaBadgeStyle(delta: number): React.CSSProperties {
  const isPos = delta > 0;
  const isNeg = delta < 0;

  return {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    backgroundColor: isPos
      ? "rgba(16, 185, 129, 0.15)"
      : isNeg
        ? "rgba(239, 68, 68, 0.15)"
        : "rgba(99, 102, 241, 0.15)",
    color: isPos
      ? "var(--so-success-text)"
      : isNeg
        ? "var(--so-danger-text)"
        : "var(--so-primary)",
    border: `1px solid ${isPos ? "rgba(16, 185, 129, 0.3)" : isNeg ? "rgba(239, 68, 68, 0.3)" : "rgba(99, 102, 241, 0.3)"}`,
    fontWeight: 700,
  };
}

function getNexusDeltaTextStyle(delta: number): React.CSSProperties {
  return {
    color:
      delta > 0
        ? "var(--so-success-text)"
        : delta < 0
          ? "var(--so-danger-text)"
          : "var(--so-text-muted)",
    fontWeight: 700,
  };
}

function getSssBadgeStyle(score: number): React.CSSProperties {
  return {
    fontSize: "11px",
    fontWeight: 700,
    backgroundColor:
      score >= 1.2
        ? "var(--so-balance-bg)"
        : score >= 0.8
          ? "rgba(6, 182, 212, 0.15)"
          : "rgba(245, 158, 11, 0.15)",
    color:
      score >= 1.2
        ? "var(--so-success-text)"
        : score >= 0.8
          ? "var(--so-cyan-text, #38bdf8)"
          : "var(--so-warning)",
    border: `1px solid ${
      score >= 1.2
        ? "var(--so-balance-border)"
        : score >= 0.8
          ? "rgba(6, 182, 212, 0.3)"
          : "rgba(245, 158, 11, 0.3)"
    }`,
  };
}

const styles: Record<string, React.CSSProperties> = {
  cardContainer: {
    border: "1px solid var(--so-border-medium)",
    padding: 0,
    overflow: "hidden",
  },
  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },
  headerTitle: {
    fontSize: "15px",
    fontWeight: 800,
    color: "var(--so-text-primary)",
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  searchIcon: {
    color: "var(--so-warning-text)",
  },
  headerSubtitle: {
    fontSize: "12px",
    color: "var(--so-text-muted)",
    marginTop: "2px",
  },
  headerRight: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },
  quickLookupBadge: {
    fontSize: "11px",
  },
  chevronIcon: {
    color: "var(--so-text-muted)",
  },
  body: {
    padding: "20px",
  },
  cardDesc: {
    marginBottom: "16px",
  },
  searchForm: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
  },
  searchInput: {
    flex: 1,
  },
  pasteBtn: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    padding: "8px 14px",
    fontSize: "13px",
    fontWeight: 600,
    whiteSpace: "nowrap",
  },
  submitBtn: {
    minWidth: "160px",
  },
  resultsCard: {
    marginTop: "20px",
  },
  advisorIcon: {
    color: "var(--so-primary)",
  },
  resultsList: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  notFoundCard: {
    padding: "16px",
    borderRadius: "var(--so-radius-md)",
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    border: "1px solid rgba(239, 68, 68, 0.3)",
  },
  notFoundTitle: {
    fontWeight: 800,
    fontSize: "14px",
    color: "var(--so-danger-text)",
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  notFoundDesc: {
    fontSize: "12px",
    color: "var(--so-text-muted)",
    marginTop: "4px",
  },
  itemCard: {
    backgroundColor: "var(--so-surface-panel)",
    border: "1px solid var(--so-border-medium)",
    padding: "20px",
    borderRadius: "var(--so-radius-md)",
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  itemHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: "12px",
  },
  itemHeaderLeft: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },
  exportGroup: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    marginLeft: "auto",
  },
  exportBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "7px 12px",
    fontSize: "12px",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },
  itemImage: {
    width: 60,
    height: 60,
    objectFit: "contain",
    borderRadius: "var(--so-radius-sm)",
    backgroundColor: "var(--so-surface-input)",
    border: "1px solid var(--so-border-subtle)",
    padding: "4px",
    flexShrink: 0,
  },
  itemTitleRow: {
    fontWeight: 800,
    fontSize: "17px",
    color: "var(--so-text-primary)",
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },
  itemMetaRow: {
    fontSize: "12.5px",
    color: "var(--so-text-muted)",
    marginTop: "4px",
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flexWrap: "wrap",
  },
  wearText: {
    color: "var(--so-text-secondary)",
    fontWeight: 700,
  },
  gradeBadge: {
    fontSize: "11px",
  },
  metricGroups: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    gap: "14px",
  },
  metricGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },
  metricGroupLabel: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "10.5px",
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: "var(--so-text-muted)",
    paddingLeft: "2px",
  },
  pricingGroupIcon: {
    color: "var(--so-success-text, #38bdf8)",
  },
  supplyGroupIcon: {
    color: "var(--so-cyan-text, #38bdf8)",
  },
  metricGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
    gap: "10px",
  },
  metricCard: {
    padding: "10px 12px",
    borderRadius: "var(--so-radius-sm)",
    backgroundColor: "var(--so-surface-input)",
    border: "1px solid var(--so-border-subtle)",
  },
  metricLabel: {
    fontSize: "11px",
    color: "var(--so-text-muted)",
    fontWeight: 600,
  },
  metricLowestLabel: {
    fontSize: "11px",
    color: "var(--so-text-muted)",
    fontWeight: 600,
    display: "flex",
    alignItems: "center",
    gap: "5px",
  },
  metricPrimaryValue: {
    fontSize: "15px",
    fontWeight: 800,
    color: "var(--so-success-text, #38bdf8)",
    marginTop: "2px",
  },
  metricTextValue: {
    fontSize: "15px",
    fontWeight: 800,
    color: "var(--so-text-primary)",
    marginTop: "2px",
  },
  metricSuccessValue: {
    fontSize: "15px",
    fontWeight: 800,
    color: "var(--so-success-text)",
    marginTop: "2px",
  },
  metricCyanValue: {
    fontSize: "15px",
    fontWeight: 800,
    color: "var(--so-cyan-text, #38bdf8)",
    marginTop: "2px",
  },
  unverifiedText: {
    fontSize: "12px",
    color: "var(--so-warning-text, #f59e0b)",
  },
  unverifiedAsterisk: {
    fontSize: "11px",
    color: "var(--so-warning-text, #f59e0b)",
    marginLeft: "4px",
  },
  targetBox: {
    padding: "18px 20px",
    borderRadius: "var(--so-radius-md)",
    backgroundColor: "var(--so-balance-bg)",
    border: "1px solid var(--so-balance-border)",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "16px",
    alignItems: "center",
  },
  targetLabel: {
    fontSize: "11px",
    color: "var(--so-text-muted)",
    textTransform: "uppercase",
    fontWeight: 700,
  },
  buyCeilingValue: {
    fontSize: "24px",
    fontWeight: 900,
    color: "var(--so-success-text)",
    marginTop: "2px",
  },
  buyCeilingDesc: {
    fontSize: "12px",
    color: "var(--so-text-muted)",
    marginTop: "2px",
  },
  nexusInlineMeta: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
  },
  trendAdjText: {
    opacity: 0.8,
  },
  suggestedListingCol: {
    paddingLeft: "16px",
    borderLeft: "1px solid var(--so-balance-border)",
  },
  suggestedListingLabel: {
    fontSize: "11px",
    color: "var(--so-text-muted)",
    textTransform: "uppercase",
    fontWeight: 700,
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  tagPrimaryIcon: {
    color: "var(--so-primary)",
  },
  suggestedListingValue: {
    fontSize: "24px",
    fontWeight: 900,
    color: "var(--so-success-text, #38bdf8)",
    marginTop: "2px",
  },
  noOracleBadge: {
    fontSize: "11px",
    fontWeight: 700,
    color: "var(--so-warning-text, #f59e0b)",
    marginLeft: "6px",
  },
  noOracleNotice: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "10px 14px",
    marginTop: "10px",
    borderRadius: "var(--so-radius-sm)",
    backgroundColor: "rgba(245, 158, 11, 0.08)",
    border: "1px solid rgba(245, 158, 11, 0.25)",
  },
  noOracleIcon: {
    flexShrink: 0,
    color: "var(--so-warning-text, #f59e0b)",
  },
};
