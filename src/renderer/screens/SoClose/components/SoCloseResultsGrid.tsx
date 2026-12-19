import React from "react";
import { SoCloseResultItem } from "../../../../shared/types";
import { getMarketDisplayName } from "../../../../shared/canonicalMarkets";
import { Lock } from "lucide-react";
import { SoCloseResultRow } from "./SoCloseResultRow";
import { SoCloseEmptyState } from "./SoCloseEmptyState";

export interface SoCloseResultsGridProps {
  results: SoCloseResultItem[];
  totalResults: number;
  snoozedCount: number;
  cacheItemCount: number;
  acceptedItemCount: number;
  isScanning: boolean;
  onScan: () => void;
  onInspect: (item: SoCloseResultItem) => void;
  onOpenMarket: (item: SoCloseResultItem) => void;
  onContextMenu: (
    event: React.MouseEvent<HTMLDivElement>,
    item: SoCloseResultItem,
  ) => void;
  lockedSkins: string[];
  lockedTotalBuyPrice: number;
  onLock: (item: SoCloseResultItem) => void;
  onUnlock: (item: SoCloseResultItem) => void;
  onUnlockAll: () => void;
}

export const SoCloseResultsGrid: React.FC<SoCloseResultsGridProps> = ({
  results,
  totalResults,
  snoozedCount,
  cacheItemCount,
  acceptedItemCount,
  isScanning,
  onScan,
  onInspect,
  onOpenMarket,
  onContextMenu,
  lockedSkins,
  lockedTotalBuyPrice,
  onLock,
  onUnlock,
  onUnlockAll,
}) => {
  if (results.length === 0) {
    return (
      <SoCloseEmptyState
        isScanning={isScanning}
        cacheItemCount={cacheItemCount}
        acceptedItemCount={acceptedItemCount}
        snoozedCount={snoozedCount}
        totalResults={totalResults}
        onScan={onScan}
      />
    );
  }

  const isLocked = (item: SoCloseResultItem) =>
    lockedSkins.includes(`${item.name}__${item.market || "csfloat"}`);

  const lockedResultItems = results.filter(isLocked);
  const unlockedResultItems = results.filter((item) => !isLocked(item));

  // Group locked items by market, preserving first-appearance order of markets
  // and insertion order within each market group.
  const lockedGroups = React.useMemo(() => {
    const marketOrder: string[] = [];
    const map: Record<string, SoCloseResultItem[]> = {};
    for (const item of lockedResultItems) {
      const m = item.market || "unknown";
      if (!map[m]) {
        marketOrder.push(m);
        map[m] = [];
      }
      map[m].push(item);
    }
    return { marketOrder, map };
  }, [lockedResultItems]);

  return (
    <div style={styles.wrapper}>
      {lockedResultItems.length > 0 && (
        <>
          <div style={styles.lockedSummaryCard}>
            {/* Header Row */}
            <div style={styles.lockedHeaderRow}>
              <div style={styles.lockedHeaderLeft}>
                <Lock size={13} style={styles.lockedHeaderIcon} />
                <span style={styles.lockedHeaderTitle}>Locked</span>
                <span
                  className="tabular-nums"
                  style={styles.lockedCountBadge}
                >
                  {lockedResultItems.length} / {results.length}
                </span>
              </div>
              <div style={styles.lockedHeaderRight}>
                <span style={styles.lockedStatusBadge}>Active</span>
                <button
                  type="button"
                  onClick={onUnlockAll}
                  disabled={lockedResultItems.length === 0}
                  style={styles.unlockAllBtn}
                  title="Unlock all locked items"
                >
                  <span>Unlock All</span>
                </button>
              </div>
            </div>

            {/* Market Breakdown Row */}
            <div style={styles.lockedBreakdownRow}>
              {lockedGroups.marketOrder.map((marketId) => {
                const items = lockedGroups.map[marketId];
                const marketTotal = items.reduce(
                  (sum, it) => sum + it.acceptedPrice,
                  0,
                );
                return (
                  <div key={marketId} style={styles.lockedMarketChip}>
                    <span style={styles.lockedMarketName}>
                      {getMarketDisplayName(marketId)}
                    </span>
                    <span style={styles.lockedMarketCount}>
                      {items.length}
                    </span>
                    <span
                      className="tabular-nums"
                      style={styles.lockedMarketTotal}
                    >
                      ${marketTotal.toFixed(2)}
                    </span>
                  </div>
                );
              })}
              <div style={styles.lockedMarketSpacer} />
              <div style={styles.lockedGrandTotalChip}>
                <span style={styles.lockedGrandTotalLabel}>
                  Grand Total Buy Ceiling
                </span>
                <strong
                  className="tabular-nums"
                  style={styles.lockedGrandTotalValue}
                >
                  ${lockedTotalBuyPrice.toFixed(2)}
                </strong>
              </div>
            </div>
          </div>

          {/* Divider line separating locked from unlocked */}
          <div style={styles.lockedDivider} />

          {/* Locked cards grouped by market */}
          <div style={styles.lockedCardsGrid}>
            {lockedGroups.marketOrder.map((marketId) => {
              const items = lockedGroups.map[marketId];
              return (
                <div key={marketId} style={styles.lockedMarketGroup}>
                  <div style={styles.lockedMarketGroupHeader}>
                    {getMarketDisplayName(marketId)}
                    <span style={styles.lockedMarketGroupCount}>
                      ({items.length})
                    </span>
                  </div>
                  <div style={styles.lockedMarketItems}>
                    {items.map((item, idx) => (
                      <SoCloseResultRow
                        key={`${item.name}-${item.market}-locked-${idx}`}
                        item={item}
                        index={idx}
                        onInspect={onInspect}
                        onOpenMarket={onOpenMarket}
                        onContextMenu={onContextMenu}
                        onLock={onLock}
                        onUnlock={onUnlock}
                        lockedSkins={lockedSkins}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Divider line separating locked from unlocked */}
      <div style={styles.lockedDivider} />

      {/* Unlocked cards */}
      <div style={styles.unlockedSection}>
        {unlockedResultItems.length > 0 ? (
          <div style={styles.cardsGrid}>
            {unlockedResultItems.map((item, index) => (
              <SoCloseResultRow
                key={`${item.name}-${item.market}-unlocked-${index}`}
                item={item}
                index={index}
                onInspect={onInspect}
                onOpenMarket={onOpenMarket}
                onContextMenu={onContextMenu}
                onLock={onLock}
                onUnlock={onUnlock}
                lockedSkins={lockedSkins}
              />
            ))}
          </div>
        ) : (
          <div style={styles.emptyUnlocked}>
            All items are locked. Unlock an item to see more opportunities here.
          </div>
        )}
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  wrapper: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    width: "100%",
  },
  cardsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
    gap: "12px",
    flex: 1,
  },
  lockedCardsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
    gap: "12px",
    flex: 1,
  },
  lockedSummaryCard: {
    position: "sticky",
    top: 0,
    zIndex: 6,
    width: "100%",
    height: "100px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    backgroundColor: "var(--so-surface-card)",
    border: "1px solid var(--so-border-medium)",
    borderRadius: "var(--so-radius-md)",
    padding: "12px 16px",
    boxShadow: "0 4px 16px rgba(0, 0, 0, 0.35)",
    backdropFilter: "blur(8px)",
  },
  lockedHeaderRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
  },
  lockedHeaderLeft: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    minWidth: 0,
  },
  lockedHeaderIcon: {
    color: "#22d3ee",
    flexShrink: 0,
  },
  lockedHeaderTitle: {
    fontSize: "11px",
    fontWeight: 800,
    color: "var(--so-text-secondary)",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
    whiteSpace: "nowrap",
  },
  lockedCountBadge: {
    fontSize: "10px",
    fontWeight: 700,
    padding: "1px 6px",
    borderRadius: "10px",
    backgroundColor: "rgba(34, 211, 238, 0.15)",
    color: "#22d3ee",
    border: "1px solid rgba(34, 211, 238, 0.35)",
    whiteSpace: "nowrap",
    flexShrink: 0,
    marginLeft: "6px",
  },
  lockedHeaderRight: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    flexShrink: 0,
  },
  lockedStatusBadge: {
    fontSize: "9.5px",
    fontWeight: 800,
    padding: "1px 6px",
    borderRadius: "10px",
    backgroundColor: "rgba(34, 211, 238, 0.15)",
    color: "#22d3ee",
    border: "1px solid rgba(34, 211, 238, 0.35)",
    whiteSpace: "nowrap",
  },
  lockedBreakdownRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
    paddingTop: "4px",
    borderTop: "1px solid var(--so-border-subtle)",
  },
  lockedMarketChip: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    padding: "4px 10px",
    borderRadius: "var(--so-radius-sm)",
    backgroundColor: "rgba(34, 211, 238, 0.08)",
    border: "1px solid rgba(34, 211, 238, 0.2)",
    whiteSpace: "nowrap",
  },
  lockedMarketName: {
    fontSize: "10px",
    fontWeight: 700,
    color: "var(--so-text-secondary)",
    textTransform: "uppercase",
    letterSpacing: "0.4px",
    whiteSpace: "nowrap",
  },
  lockedMarketCount: {
    fontSize: "10px",
    fontWeight: 700,
    color: "var(--so-text-muted)",
  },
  lockedMarketTotal: {
    fontSize: "11px",
    fontWeight: 800,
    color: "var(--so-text-primary)",
    marginLeft: "4px",
  },
  lockedMarketSpacer: {
    flex: 1,
  },
  lockedGrandTotalChip: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    padding: "5px 12px",
    borderRadius: "var(--so-radius-md)",
    backgroundColor: "rgba(34, 211, 238, 0.12)",
    border: "1px solid rgba(34, 211, 238, 0.35)",
    whiteSpace: "nowrap",
  },
  lockedGrandTotalLabel: {
    fontSize: "10.5px",
    fontWeight: 800,
    color: "var(--so-text-secondary)",
    textTransform: "uppercase",
    letterSpacing: "0.4px",
  },
  lockedGrandTotalValue: {
    fontSize: "13px",
    fontWeight: 800,
    color: "#22d3ee",
  },
  unlockAllBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    padding: "3px 10px",
    fontSize: "10.5px",
    fontWeight: 700,
    borderRadius: "var(--so-radius-sm)",
    border: "1px solid rgba(34, 211, 238, 0.35)",
    backgroundColor: "rgba(34, 211, 238, 0.08)",
    color: "#22d3ee",
    cursor: "pointer",
    whiteSpace: "nowrap",
    transition: "all 0.15s ease",
    flexShrink: 0,
  },
  lockedDivider: {
    height: "1px",
    backgroundColor: "var(--so-border-medium)",
    margin: "12px 0",
    width: "100%",
  },
  lockedMarketGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    gridColumn: "1 / -1",
  },
  lockedMarketGroupHeader: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    padding: "6px 12px",
    backgroundColor: "rgba(34, 211, 238, 0.08)",
    border: "1px solid rgba(34, 211, 238, 0.2)",
    borderRadius: "var(--so-radius-sm)",
    fontSize: "11px",
    fontWeight: 800,
    color: "#22d3ee",
    textTransform: "uppercase",
    letterSpacing: "0.4px",
    whiteSpace: "nowrap",
  },
  lockedMarketGroupCount: {
    fontSize: "10px",
    fontWeight: 700,
    color: "var(--so-text-muted)",
    textTransform: "none",
  },
  lockedMarketItems: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
    gap: "12px",
  },
  unlockedSection: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  emptyUnlocked: {
    padding: "24px",
    textAlign: "center",
    color: "var(--so-text-muted)",
    fontSize: "12px",
    fontWeight: 600,
  },
};
