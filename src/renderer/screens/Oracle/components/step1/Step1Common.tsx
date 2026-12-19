import {
  AlertTriangle,
  Check,
  CheckSquare,
  Crosshair,
  Filter,
  Square,
  Target,
} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import {
  isMarketMatch,
  toCanonicalMarketId,
} from "../../../../../shared/canonicalMarkets";
import { MarketLogo } from "../../../../components/MarketLogo";
import {
  formatTimeAgo,
  QuantityIntegrityReport,
} from "../../utils/oracleUtils";

// ── Shared Data Resolution Helpers ─────────────────────────────────────────

/**
 * Resolves the cached item count for a given market ID using direct, canonical, and alias matching.
 */
export function resolveMarketCount(
  marketCounts: Record<string, number> | undefined,
  marketId: string,
): number {
  if (!marketCounts || Object.keys(marketCounts).length === 0) return 0;
  // Direct key match
  if (marketCounts[marketId] !== undefined && marketCounts[marketId] > 0) {
    return marketCounts[marketId];
  }
  // Canonical market ID match (e.g. csgofloat -> csfloat, csmoney_p2p -> csmoney_market)
  const canonicalId = toCanonicalMarketId(marketId);
  if (
    canonicalId &&
    marketCounts[canonicalId] !== undefined &&
    marketCounts[canonicalId] > 0
  ) {
    return marketCounts[canonicalId];
  }
  // Fallback: search all keys in marketCounts that alias-match this market
  for (const [key, count] of Object.entries(marketCounts)) {
    if (
      isMarketMatch(key, marketId) &&
      typeof count === "number" &&
      count > 0
    ) {
      return count;
    }
  }
  return 0;
}

/**
 * Resolves the count of missing/unverified quantity listings for a market ID.
 */
export function resolveMissingQty(
  quantityAudit: QuantityIntegrityReport | undefined,
  marketId: string,
): number {
  if (!quantityAudit?.marketsWithMissingQty) return 0;
  const direct =
    quantityAudit.marketsWithMissingQty[marketId]?.missingQtyListings;
  if (direct) return direct;
  const canonical = toCanonicalMarketId(marketId);
  if (
    canonical &&
    quantityAudit.marketsWithMissingQty[canonical]?.missingQtyListings
  ) {
    return quantityAudit.marketsWithMissingQty[canonical].missingQtyListings;
  }
  for (const [key, stats] of Object.entries(
    quantityAudit.marketsWithMissingQty,
  )) {
    if (isMarketMatch(key, marketId) && stats.missingQtyListings > 0) {
      return stats.missingQtyListings;
    }
  }
  return 0;
}

// ── Shared UI Subcomponents ────────────────────────────────────────────────

export interface TradeMarketFilterCardProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  tradeCount: number;
  accentColor?: string;
}

export const TradeMarketFilterCard: React.FC<TradeMarketFilterCardProps> = ({
  checked,
  onChange,
  tradeCount,
  accentColor = "var(--so-primary)",
}) => {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      onClick={() => onChange(!checked)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title="Hide trade-bot platforms from the selection grid"
      style={getTradeFilterCardStyle(checked, isHovered, accentColor)}
    >
      <div style={getTradeFilterCheckboxStyle(checked, accentColor)}>
        {checked && <Check size={10} style={styles.checkIconWhite} />}
      </div>

      <span>Hide Trade</span>

      <span style={styles.tradeFilterCountBadge}>({tradeCount})</span>
    </div>
  );
};

export interface MarketSelectionChipProps {
  id: string;
  name: string;
  isSelected: boolean;
  onToggle: (id: string) => void;
  onSolo: (id: string) => void;
  isTrade: boolean;
  marketCount: number;
  missingQtyCount: number;
  accentColor: string;
  /**
   * Visual identity of the chip.
   * "default"  — Oracle Step 1 market grid.
   * "soclose"  — SoClose radar chips: pill shape, cyan dashed idle state so the
   *              workstation is instantly distinguishable from Step 1.
   */
  variant?: "default" | "soclose";
}

export const MarketSelectionChip: React.FC<MarketSelectionChipProps> = ({
  id,
  name,
  isSelected,
  onToggle,
  onSolo,
  isTrade,
  marketCount,
  missingQtyCount,
  accentColor,
  variant = "default",
}) => {
  const isCyan =
    accentColor === "#06b6d4" ||
    accentColor === "#0891b2" ||
    accentColor.toLowerCase().includes("cyan");

  return (
    <div
      onClick={() => onToggle(id)}
      onContextMenu={(e) => {
        e.preventDefault();
        onSolo(id);
      }}
      title={
        isTrade
          ? "Trade-bot / Steam market (prices may reflect marked-up credit or Steam fees) | Click to toggle | Right-click to solo"
          : "Click to toggle | Right-click to solo"
      }
      style={getMarketChipStyle(
        isSelected,
        isTrade,
        isCyan,
        accentColor,
        variant,
      )}
    >
      <div
        style={getMarketChipCheckboxStyle(
          isSelected,
          isTrade,
          isCyan,
          accentColor,
          variant,
        )}
      >
        {isSelected && <Check size={10} style={styles.checkIconWhiteSmall} />}
      </div>

      <MarketLogo marketId={id} marketName={name} size={15} />

      <span style={styles.marketChipName}>{name}</span>

      {isTrade && (
        <span
          className="badge"
          style={styles.tradePlatformBadge}
          title="Trade / Steam platform: prices reflect marked-up virtual credit or Steam wallet fees"
        >
          <AlertTriangle size={10} style={styles.tradePlatformBadgeIcon} />
          TRADE
        </span>
      )}

      {missingQtyCount > 0 && (
        <span
          title={`${missingQtyCount.toLocaleString()} listings have missing/unverified quantities`}
          style={styles.missingQtyBadge}
        >
          <AlertTriangle size={11} />
        </span>
      )}

      {marketCount > 0 && (
        <span
          style={getMarketChipCountBadgeStyle(
            isSelected,
            isTrade,
            isCyan,
            missingQtyCount,
            variant,
          )}
        >
          {marketCount.toLocaleString()}
        </span>
      )}
    </div>
  );
};

export interface MarketScopeToggleProps {
  activeScope: "baseline" | "snipe";
  onSelectScope: (scope: "baseline" | "snipe") => void;
  baselineCount: number;
  snipeCount: number;
  accentColor: string;
  /** Right-click on the Snipe tab: apply scope and enable auto-refresh. */
  onSnipeShortcut?: () => void;
  /** Long-press on the Baseline tab: apply scope and run a scan. */
  onBaselineShortcut?: () => void;
}

/**
 * Fast wide/narrow market-scope switch.
 *
 * Baseline (Wide) is the broad set used when scanning to calculate accepted
 * prices. Snipe (Narrow) is the small execution set used for live refresh.
 * Switching applies the saved set instantly; chip edits auto-save into the
 * active scope.
 *
 * Shortcuts: right-click Snipe to enable auto-refresh, long-press Baseline to
 * immediately run the active provider's scan.
 */
export const MarketScopeToggle: React.FC<MarketScopeToggleProps> = ({
  activeScope,
  onSelectScope,
  baselineCount,
  snipeCount,
  accentColor,
  onSnipeShortcut,
  onBaselineShortcut,
}) => {
  const isBaseline = activeScope === "baseline";
  const isSnipe = activeScope === "snipe";
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFired = useRef(false);

  const clearLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  useEffect(() => clearLongPress, []);

  const startBaselineLongPress = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    clearLongPress();
    longPressFired.current = false;
    longPressTimer.current = setTimeout(() => {
      longPressFired.current = true;
      longPressTimer.current = null;
      if (onBaselineShortcut) {
        onBaselineShortcut();
      } else {
        onSelectScope("baseline");
      }
    }, 650);
  };

  const handleBaselineClick = () => {
    if (longPressFired.current) {
      longPressFired.current = false;
      return;
    }
    onSelectScope("baseline");
  };

  return (
    <div style={styles.scopeContainer}>
      <div style={styles.scopeLeftGroup}>
        <span style={styles.scopeLabel}>
          <Target size={14} style={{ color: accentColor }} /> Market Scope
        </span>
        <span style={styles.scopeHint}>
          {isSnipe
            ? "Live refresh uses only these execution venues"
            : "Wide baseline used to calculate accepted prices"}
        </span>
      </div>

      <div style={styles.scopeSegmented}>
        <button
          type="button"
          onClick={handleBaselineClick}
          onPointerDown={startBaselineLongPress}
          onPointerUp={clearLongPress}
          onPointerLeave={clearLongPress}
          onPointerCancel={clearLongPress}
          onContextMenu={(e) => {
            e.preventDefault();
            clearLongPress();
          }}
          style={getScopeButtonStyle(isBaseline, accentColor)}
          title="Apply the wide Baseline market set. Long-press to apply it, turn auto-refresh off, and run a scan immediately."
        >
          <Target size={13} /> Baseline (Wide) · {baselineCount}
        </button>
        <button
          type="button"
          onClick={() => onSelectScope("snipe")}
          onContextMenu={(e) => {
            e.preventDefault();
            if (onSnipeShortcut) {
              onSnipeShortcut();
            } else {
              onSelectScope("snipe");
            }
          }}
          style={getScopeButtonStyle(isSnipe, accentColor)}
          title="Apply the narrow Snipe market set. Right-click to apply it and enable auto-refresh."
        >
          <Crosshair size={13} /> Snipe (Narrow) · {snipeCount}
        </button>
      </div>
    </div>
  );
};

export interface MarketSelectionToolbarProps {
  title: string;
  selectedCount: number;
  totalCount: number;
  itemTypeLabel: string; // e.g. "Providers" or "Markets"
  tradeCount: number;
  hideTradeMarkets: boolean;
  onToggleHideTrade: (checked: boolean) => void;
  onSelectAll: () => void;
  onResetOrDeselect: () => void;
  resetLabel?: string;
  accentColor: string;
  badgeClassName?: string;
  badgeTextColor?: string;
  badgeBorderColor?: string;
}

export const MarketSelectionToolbar: React.FC<MarketSelectionToolbarProps> = ({
  title,
  selectedCount,
  totalCount,
  itemTypeLabel,
  tradeCount,
  hideTradeMarkets,
  onToggleHideTrade,
  onSelectAll,
  onResetOrDeselect,
  resetLabel = "Reset Defaults",
  accentColor,
  badgeClassName = "badge-cyan",
  badgeTextColor,
  badgeBorderColor,
}) => {
  const visibleTotal = hideTradeMarkets
    ? Math.max(0, totalCount - tradeCount)
    : totalCount;

  return (
    <div style={styles.toolbarContainer}>
      <div style={styles.toolbarTitleGroup}>
        <div style={styles.toolbarTitle}>
          <Filter size={16} style={{ color: accentColor }} /> {title}
        </div>
        <span
          className={`badge ${badgeClassName}`}
          style={getToolbarBadgeStyle(
            badgeClassName,
            accentColor,
            badgeTextColor,
            badgeBorderColor,
          )}
        >
          {selectedCount} of {visibleTotal} {itemTypeLabel} Selected
        </span>
      </div>

      <div style={styles.toolbarActionsGroup}>
        <TradeMarketFilterCard
          checked={hideTradeMarkets}
          onChange={onToggleHideTrade}
          tradeCount={tradeCount}
          accentColor={accentColor}
        />
        <button
          className="btn btn-sm btn-ghost"
          onClick={onSelectAll}
          style={styles.toolbarButton}
        >
          <CheckSquare size={14} /> Select All ({visibleTotal})
        </button>
        <button
          className="btn btn-sm btn-ghost"
          onClick={onResetOrDeselect}
          style={styles.toolbarButton}
        >
          <Square size={14} /> {resetLabel}
        </button>
      </div>
    </div>
  );
};

export const CacheStatusInfo: React.FC<{
  itemCount: number;
  lastFetchedAt: string | null;
  style?: React.CSSProperties;
}> = ({ itemCount, lastFetchedAt, style }) => {
  const [, setTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 15000);
    return () => clearInterval(interval);
  }, []);

  if (itemCount <= 0) return null;
  return (
    <div style={{ ...styles.cacheStatusContainer, ...style }}>
      <span className="tabular-nums" style={styles.cacheStatusCount}>
        {itemCount.toLocaleString()}
      </span>{" "}
      items cached in memory
      {lastFetchedAt && (
        <span
          title={`Updated at: ${new Date(lastFetchedAt).toLocaleString()}`}
          style={styles.cacheStatusTimeAgo}
        >
          {" "}
          — updated {formatTimeAgo(lastFetchedAt)}
        </span>
      )}
    </div>
  );
};

// ── EXTRACTED STYLES & DYNAMIC STYLE HELPERS ─────────────────────────

function getTradeFilterCardStyle(
  checked: boolean,
  isHovered: boolean,
  accentColor: string,
): React.CSSProperties {
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: "7px",
    padding: "5px 10px",
    borderRadius: "var(--so-radius-sm)",
    fontSize: "12px",
    fontWeight: 600,
    cursor: "pointer",
    userSelect: "none",
    transition: "all 0.15s ease",
    backgroundColor: checked
      ? "rgba(255, 255, 255, 0.08)"
      : isHovered
        ? "rgba(255, 255, 255, 0.05)"
        : "transparent",
    border: checked
      ? `1px solid ${accentColor}`
      : isHovered
        ? "1px solid var(--so-border-medium)"
        : "1px solid var(--so-border-subtle)",
    color: checked ? "var(--so-text-primary)" : "var(--so-text-secondary)",
  };
}

function getTradeFilterCheckboxStyle(
  checked: boolean,
  accentColor: string,
): React.CSSProperties {
  return {
    width: 14,
    height: 14,
    borderRadius: "3px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: checked ? accentColor : "transparent",
    border: checked ? "none" : "1px solid var(--so-border-medium)",
    flexShrink: 0,
  };
}

function getMarketChipStyle(
  isSelected: boolean,
  isTrade: boolean,
  isCyan: boolean,
  accentColor: string,
  variant: "default" | "soclose" = "default",
): React.CSSProperties {
  if (variant === "soclose") {
    return {
      display: "flex",
      alignItems: "center",
      gap: "6px",
      padding: "5px 11px",
      borderRadius: "999px",
      fontSize: "12px",
      fontWeight: 600,
      cursor: "pointer",
      userSelect: "none",
      transition: "all 0.15s ease",
      backgroundColor: isSelected
        ? isTrade
          ? "rgba(245, 158, 11, 0.14)"
          : "rgba(2, 132, 199, 0.18)"
        : isTrade
          ? "rgba(245, 158, 11, 0.05)"
          : "rgba(2, 132, 199, 0.04)",
      border: isSelected
        ? isTrade
          ? "1px solid rgba(245, 158, 11, 0.65)"
          : "1px solid #38bdf8"
        : isTrade
          ? "1px dashed rgba(245, 158, 11, 0.35)"
          : "1px dashed rgba(56, 189, 248, 0.32)",
      color: isSelected ? "var(--so-text-primary)" : "var(--so-text-secondary)",
      boxShadow: isSelected
        ? isTrade
          ? "0 0 0 1px rgba(245, 158, 11, 0.18)"
          : "0 0 0 1px rgba(56, 189, 248, 0.20), 0 1px 4px rgba(0, 0, 0, 0.30)"
        : "none",
    };
  }

  return {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    padding: "6px 10px",
    borderRadius: "var(--so-radius-sm)",
    fontSize: "12px",
    fontWeight: 600,
    cursor: "pointer",
    userSelect: "none",
    transition: "all 0.15s ease",
    backgroundColor: isSelected
      ? isTrade
        ? "rgba(245, 158, 11, 0.12)"
        : isCyan
          ? "rgba(6, 182, 212, 0.10)"
          : "rgba(99, 102, 241, 0.12)"
      : "var(--so-surface-input)",
    border: isSelected
      ? isTrade
        ? "1px solid rgba(245, 158, 11, 0.45)"
        : isCyan
          ? "1px solid rgba(6, 182, 212, 0.35)"
          : accentColor.startsWith("var")
            ? `1px solid ${accentColor}`
            : `1px solid ${accentColor}80`
      : isTrade
        ? "1px solid rgba(245, 158, 11, 0.25)"
        : "1px solid var(--so-border-subtle)",
    color: isSelected ? "var(--so-text-primary)" : "var(--so-text-muted)",
    boxShadow: isSelected ? "0 1px 3px rgba(0, 0, 0, 0.25)" : "none",
  };
}

function getMarketChipCheckboxStyle(
  isSelected: boolean,
  isTrade: boolean,
  isCyan: boolean,
  accentColor: string,
  variant: "default" | "soclose" = "default",
): React.CSSProperties {
  if (variant === "soclose") {
    return {
      width: 13,
      height: 13,
      borderRadius: "50%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: isSelected
        ? isTrade
          ? "#f59e0b"
          : "#0ea5e9"
        : "transparent",
      border: isSelected
        ? "none"
        : isTrade
          ? "1px solid rgba(245, 158, 11, 0.55)"
          : "1px solid rgba(56, 189, 248, 0.55)",
      flexShrink: 0,
    };
  }

  return {
    width: 14,
    height: 14,
    borderRadius: "3px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: isSelected
      ? isTrade
        ? "#f59e0b"
        : isCyan
          ? "#0891b2"
          : accentColor
      : "transparent",
    border: isSelected
      ? "none"
      : isTrade
        ? "1px solid rgba(245, 158, 11, 0.4)"
        : "1px solid var(--so-border-medium)",
    flexShrink: 0,
  };
}

function getMarketChipCountBadgeStyle(
  isSelected: boolean,
  isTrade: boolean,
  isCyan: boolean,
  missingQtyCount: number,
  variant: "default" | "soclose" = "default",
): React.CSSProperties {
  if (variant === "soclose") {
    return {
      fontSize: "10.5px",
      fontWeight: 700,
      padding: "1px 7px",
      borderRadius: "999px",
      backgroundColor: isSelected
        ? isTrade
          ? "rgba(245, 158, 11, 0.18)"
          : "rgba(56, 189, 248, 0.20)"
        : "rgba(2, 132, 199, 0.10)",
      color: isSelected
        ? isTrade
          ? "#f59e0b"
          : "#7dd3fc"
        : "var(--so-text-muted)",
      border: isSelected
        ? isTrade
          ? "1px solid rgba(245, 158, 11, 0.40)"
          : "1px solid rgba(56, 189, 248, 0.45)"
        : "1px dashed rgba(56, 189, 248, 0.25)",
      marginLeft: missingQtyCount > 0 ? "0" : "auto",
      fontFamily: "monospace",
      flexShrink: 0,
    };
  }

  return {
    fontSize: "10.5px",
    fontWeight: 700,
    padding: "1px 6px",
    borderRadius: "4px",
    backgroundColor: isSelected
      ? isTrade
        ? "rgba(245, 158, 11, 0.15)"
        : isCyan
          ? "rgba(6, 182, 212, 0.14)"
          : "rgba(255, 255, 255, 0.10)"
      : "var(--so-surface-card)",
    color: isSelected
      ? isTrade
        ? "#f59e0b"
        : isCyan
          ? "#38bdf8"
          : "#ffffff"
      : "var(--so-text-secondary)",
    border: isSelected
      ? isTrade
        ? "1px solid rgba(245, 158, 11, 0.35)"
        : isCyan
          ? "1px solid rgba(6, 182, 212, 0.35)"
          : "1px solid rgba(255, 255, 255, 0.16)"
      : "1px solid var(--so-border-subtle)",
    marginLeft: missingQtyCount > 0 ? "0" : "auto",
    fontFamily: "monospace",
    flexShrink: 0,
  };
}

function getToolbarBadgeStyle(
  badgeClassName: string,
  accentColor: string,
  badgeTextColor?: string,
  badgeBorderColor?: string,
): React.CSSProperties {
  return {
    fontSize: "11px",
    ...(badgeBorderColor
      ? { borderColor: badgeBorderColor }
      : badgeClassName
        ? {}
        : { borderColor: accentColor }),
    color:
      badgeTextColor ??
      (badgeClassName === "badge-cyan" ? "#38bdf8" : undefined),
  };
}

function getScopeButtonStyle(
  isActive: boolean,
  accentColor: string,
): React.CSSProperties {
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "6px 12px",
    fontSize: "12px",
    fontWeight: 700,
    cursor: "pointer",
    borderRadius: "6px",
    transition: "all 0.15s ease",
    whiteSpace: "nowrap",
    backgroundColor: isActive ? "rgba(37, 99, 235, 0.18)" : "transparent",
    border: isActive ? `1px solid ${accentColor}` : "1px solid transparent",
    color: isActive ? "var(--so-text-primary)" : "var(--so-text-muted)",
  };
}

const styles: Record<string, React.CSSProperties> = {
  checkIconWhite: {
    color: "#fff",
    strokeWidth: 3,
  },
  checkIconWhiteSmall: {
    color: "#fff",
  },
  tradeFilterCountBadge: {
    fontSize: "11px",
    fontWeight: 600,
    padding: "1px 5px",
    borderRadius: "4px",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    color: "var(--so-text-muted)",
  },
  marketChipName: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    flexShrink: 1,
  },
  tradePlatformBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "3px",
    fontSize: "9px",
    fontWeight: 800,
    padding: "1px 5px",
    borderRadius: "3px",
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    color: "#f59e0b",
    border: "1px solid rgba(245, 158, 11, 0.35)",
    flexShrink: 0,
  },
  tradePlatformBadgeIcon: {
    color: "#f59e0b",
  },
  missingQtyBadge: {
    display: "inline-flex",
    alignItems: "center",
    color: "#f59e0b",
    marginLeft: "auto",
    marginRight: "4px",
  },
  toolbarContainer: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "12px",
    flexWrap: "wrap",
    gap: "10px",
  },
  toolbarTitleGroup: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
  },
  toolbarTitle: {
    fontWeight: 800,
    fontSize: "14px",
    color: "var(--so-text-primary)",
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  toolbarActionsGroup: {
    display: "flex",
    gap: "8px",
    alignItems: "center",
    flexWrap: "wrap",
  },
  toolbarButton: {
    fontSize: "12px",
    padding: "5px 10px",
    display: "flex",
    alignItems: "center",
    gap: "5px",
  },
  cacheStatusContainer: {
    fontSize: "12.5px",
    color: "var(--so-text-secondary)",
    marginTop: "14px",
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  cacheStatusCount: {
    color: "var(--so-text-primary)",
    fontWeight: 800,
  },
  cacheStatusTimeAgo: {
    color: "var(--so-text-muted)",
  },
  scopeContainer: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
    padding: "8px 10px",
    marginBottom: "12px",
    borderRadius: "var(--so-radius-sm)",
    backgroundColor: "var(--so-surface-input)",
    border: "1px solid var(--so-border-subtle)",
  },
  scopeLeftGroup: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
    minWidth: 0,
  },
  scopeLabel: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "12.5px",
    fontWeight: 800,
    color: "var(--so-text-primary)",
    whiteSpace: "nowrap",
    lineHeight: 1.2,
  },
  scopeHint: {
    fontSize: "11.5px",
    color: "var(--so-text-muted)",
    lineHeight: 1.2,
    whiteSpace: "nowrap",
  },
  scopeSegmented: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    padding: "3px",
    borderRadius: "var(--so-radius-sm)",
    backgroundColor: "var(--so-surface-card)",
    border: "1px solid var(--so-border-medium)",
  },
};
