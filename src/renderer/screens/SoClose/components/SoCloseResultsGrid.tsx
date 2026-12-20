import { Lock } from "lucide-react";
import React from "react";
import { getMarketDisplayName } from "../../../../shared/canonicalMarkets";
import { SoCloseResultItem } from "../../../../shared/types";
import { SoCloseEmptyState } from "./SoCloseEmptyState";
import { SoCloseResultRow } from "./SoCloseResultRow";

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
  onCopy: (item: SoCloseResultItem) => void;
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
  onCopy,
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

  // Single sorted list: locked items pinned to top, unlocked below.
  // All cards live in the same cardsGrid — no separate containers per market.
  // Stable `name__market` keys let React reuse DOM nodes on lock/unlock so the
  // grid doesn't snap and you don't lose your place.
  const sortedResults: SoCloseResultItem[] = [
    ...lockedResultItems,
    ...unlockedResultItems,
  ];

  return (
    <div style={styles.wrapper}>
      {lockedResultItems.length > 0 && (
        <div style={styles.lockedSummaryCard}>
          {/* Header Row */}
          <div style={styles.lockedHeaderRow}>
            <div style={styles.lockedHeaderLeft}>
              <Lock size={13} style={styles.lockedHeaderIcon} />
              <span style={styles.lockedHeaderTitle}>Locked</span>
              <span className="tabular-nums" style={styles.lockedCountBadge}>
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
            {lockedResultItems.length > 0 ? (
              <>
                <div style={styles.lockedMarketChip}>
                  <span style={styles.lockedMarketName}>Locked</span>
                  <span style={styles.lockedMarketCount}>
                    {lockedResultItems.length}
                  </span>
                  <span
                    className="tabular-nums"
                    style={styles.lockedMarketTotal}
                  >
                    ${lockedTotalBuyPrice.toFixed(2)}
                  </span>
                </div>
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
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Single main grid: all cards in one container. Locked items sorted to
          top, unlocked below. Stable keys reuse DOM nodes on lock/unlock so the
          grid doesn't snap and you don't lose your place. */}
      <div style={styles.cardsGrid}>
        {sortedResults.length > 0 ? (
          sortedResults.map((item) => (
            <SoCloseResultRow
              key={`${item.name}-${item.market}`}
              item={item}
              onInspect={onInspect}
              onOpenMarket={onOpenMarket}
              onContextMenu={onContextMenu}
              onLock={onLock}
              onUnlock={onUnlock}
              onCopy={onCopy}
              lockedSkins={lockedSkins}
            />
          ))
        ) : (
          <div style={styles.emptyUnlocked}>
            No results. Run a scan to surface opportunities.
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
    transition: "opacity var(--so-duration-fast) var(--so-ease-out), transform var(--so-duration-fast) var(--so-ease-out)",
  },
  cardsGrid: {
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
  emptyUnlocked: {
    padding: "24px",
    textAlign: "center",
    color: "var(--so-text-muted)",
    fontSize: "12px",
    fontWeight: 600,
  },
};
