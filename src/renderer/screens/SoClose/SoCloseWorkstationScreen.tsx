import { Radar } from "lucide-react";
import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { getMarketDisplayName } from "../../../shared/canonicalMarkets";
import { SoCloseResultItem } from "../../../shared/types";
import { WorkstationHeader } from "../../components/WorkstationHeader";
import { useOracleStore } from "../../store/useOracleStore";
import { getMarketItemUrl } from "../../utils/marketUrls";
import {
  CSFloatLookupModal,
  LookupModalItemData,
} from "../CSFloat/modals/CSFloatLookupModal";
import { exportNodeAsPng } from "../Oracle/utils/lookupImageExport";
import { extractBaseName } from "../Oracle/utils/oracleUtils";
import {
  SoCloseContextMenu,
  SoCloseContextMenuState,
} from "./components/SoCloseContextMenu";
import { SoCloseControls } from "./components/SoCloseControls";
import { SoCloseResultsGrid } from "./components/SoCloseResultsGrid";
import { SoCloseStatusBar } from "./components/SoCloseStatusBar";
import { makeSnoozeKey, SNOOZE_OPTIONS } from "./hooks/useSnoozeStore";
import { useSoCloseScanner } from "./hooks/useSoCloseScanner";

const CONFIG_OPEN_STORAGE_KEY = "soclose_config_open";

function loadConfigOpen(): boolean {
  try {
    const saved = localStorage.getItem(CONFIG_OPEN_STORAGE_KEY);
    return saved === null ? true : saved === "true";
  } catch {
    return true;
  }
}

/**
 * SoClose Opportunity Workstation.
 *
 * Thin shell: data and scan logic live in `useSoCloseScanner`, and each visual
 * region (status, controls, results, context menu) is a focused component.
 */
export default function SoCloseWorkstationScreen() {
  const scanner = useSoCloseScanner();
  const blockSkin = useOracleStore((state) => state.blockSkin);
  const favoriteSkin = useOracleStore((state) => state.favoriteSkin);
  const favoriteSkins = useOracleStore((state) => state.favoriteSkins);
  const favoriteColor = useOracleStore((state) => state.favoriteColor);
  const { favoriteFilterOnly, handleToggleFavoriteFilter } = scanner;
  const [lockedSkins, setLockedSkins] = useState<string[]>([]);
  const [lookupModalItem, setLookupModalItem] =
    useState<LookupModalItemData | null>(null);
  const [contextMenu, setContextMenu] =
    useState<SoCloseContextMenuState | null>(null);
  const [isConfigOpen, setIsConfigOpen] = useState<boolean>(loadConfigOpen);

  const toggleConfig = () => {
    setIsConfigOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(CONFIG_OPEN_STORAGE_KEY, String(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    if (!contextMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [contextMenu]);

  const handleOpenLookupModal = async (item: SoCloseResultItem) => {
    setLookupModalItem({
      name: item.name,
      acceptedPrice: item.acceptedPrice,
      nexusDelta: item.nexusDelta,
      marketPrice: item.currentMarketPrice,
      iconUrl: item.iconUrl,
      market: item.market,
    });
    try {
      if (window.electronAPI?.marketCache?.get) {
        const cache = await window.electronAPI.marketCache.get();
        const cacheItem = cache
          ? cache[item.name] || cache[item.name.trim()]
          : null;
        if (cacheItem) {
          setLookupModalItem((prev) =>
            prev && prev.name === item.name ? { ...prev, cacheItem } : prev,
          );
        }
      }
    } catch (err) {
      console.error(
        "[SoCloseWorkstationScreen] Failed to load cache for lookup modal:",
        err,
      );
    }
  };

  const openItemMarket = (item: SoCloseResultItem) => {
    const url = getMarketItemUrl(item.market || "csfloat", item.name);
    if (!url) {
      toast.error(
        `Market link not available for ${getMarketDisplayName(item.market)}`,
      );
      return;
    }
    window.electronAPI?.app?.openExternal?.(url);
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`Copied ${label} to clipboard!`);
  };

  const handleBlockItem = (item: SoCloseResultItem) => {
    const baseName = extractBaseName(item.name);
    if (!baseName) {
      toast.error("Could not resolve a blockable name for this item.");
      return;
    }
    blockSkin(baseName);
    toast.success(`Blocked: ${baseName}`, {
      id: "soclose-block-toast",
      duration: 2500,
    });
  };

  const handleAddToFavorite = (item: SoCloseResultItem) => {
    favoriteSkin(item.name);
    toast.success(`Added to Favorites: ${item.name}`, {
      id: "soclose-favorite-toast",
      duration: 2000,
    });
  };

  const handleLockItem = (item: SoCloseResultItem) => {
    const key = `${item.name}__${item.market || "csfloat"}`;
    setLockedSkins((prev) => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      toast.success(`Locked to cart: ${item.name}`, {
        id: "soclose-lock-toast",
        duration: 2000,
      });
      return next;
    });
  };

  const handleUnlockItem = (item: SoCloseResultItem) => {
    const key = `${item.name}__${item.market || "csfloat"}`;
    setLockedSkins((prev) => {
      const next = prev.filter((k) => k !== key);
      toast.success(`Unlocked: ${item.name}`, {
        id: "soclose-unlock-toast",
        duration: 2000,
      });
      return next;
    });
  };

  const handleUnlockAll = () => {
    if (lockedSkins.length === 0) return;
    setLockedSkins([]);
    toast.success(`Unlocked ${lockedSkins.length} item(s) from cart`, {
      id: "soclose-unlock-all-toast",
      duration: 2000,
    });
  };

  const handleSnoozeItem = (
    item: SoCloseResultItem,
    durationMs: number | null,
  ) => {
    scanner.snoozeItem(makeSnoozeKey(item), durationMs);
    const option = SNOOZE_OPTIONS.find(
      (snoozeOption) => snoozeOption.durationMs === durationMs,
    );
    toast.success(
      option
        ? `Snoozed for ${option.label.toLowerCase()}`
        : "Snoozed for this session",
      { id: "soclose-snooze-toast", duration: 2000 },
    );
  };

  const handleExportCard = async (node: HTMLElement, nameHint: string) => {
    const toastId = toast.loading("Exporting card as PNG...");
    try {
      await exportNodeAsPng(node, nameHint);
      toast.success("Exported PNG image", { id: toastId });
    } catch (err: any) {
      toast.error(
        "Failed to export image: " + (err?.message || "unknown error"),
        { id: toastId },
      );
    }
  };

  const instantDealCount = scanner.soCloseResults.filter(
    (item) => item.closeness <= 1.0,
  ).length;
  const closestSpreadPercent =
    scanner.soCloseResults.length > 0
      ? scanner.soCloseResults[0].closenessPercent
      : null;

  // Locked items (session cart) pinned to top of results
  const lockedResults = scanner.soCloseResults.filter((item) =>
    lockedSkins.includes(`${item.name}__${item.market || "csfloat"}`),
  );
  const lockedTotalBuyPrice = lockedResults.reduce(
    (sum, item) => sum + item.acceptedPrice,
    0,
  );

  return (
    <div style={styles.container}>
      <WorkstationHeader
        icon={<Radar size={20} />}
        title="SoClose Scanner"
        badge="MULTI-MARKET RADAR"
        subtitle="Universal scan engine across all active markets to surface instant arbitrage & near-miss deals."
      />

      <div className="card" style={styles.mainCard}>
        <SoCloseStatusBar
          cacheStatus={scanner.cacheStatus}
          acceptedMeta={scanner.acceptedMeta}
          isRefreshingStatus={scanner.isRefreshingStatus}
          onRefresh={scanner.handleManualRefreshStatus}
          scanSummary={scanner.scanSummary}
          resultCount={scanner.soCloseResults.length}
          instantDealCount={instantDealCount}
          snoozedCount={scanner.activeSnoozeCount}
          closestSpreadPercent={closestSpreadPercent}
        />

        <SoCloseControls
          availableMarkets={scanner.availableMarkets}
          visibleMarkets={scanner.visibleMarkets}
          selectedFilterMarkets={scanner.selectedFilterMarkets}
          isAllSelected={scanner.isAllSelected}
          selectedCount={scanner.selectedCount}
          tradeCount={scanner.tradeCount}
          hideTradeMarkets={scanner.hideTradeMarkets}
          isLoadingMarkets={scanner.isLoadingMarkets}
          cacheItemCount={scanner.cacheStatus.itemCount}
          onToggleHideTrade={scanner.handleToggleHideTrade}
          onSelectAll={scanner.handleSelectAllMarkets}
          onDeselectAll={scanner.handleDeselectAllMarkets}
          onToggleMarket={scanner.handleToggleMarketFilter}
          onSoloMarket={scanner.handleSoloMarketFilter}
          getMarketCount={scanner.getMarketCount}
          minPrice={scanner.minPrice}
          setMinPrice={scanner.setMinPrice}
          maxPrice={scanner.maxPrice}
          setMaxPrice={scanner.setMaxPrice}
          soCloseMaxCloseness={scanner.soCloseMaxCloseness}
          setSoCloseMaxCloseness={scanner.setSoCloseMaxCloseness}
          soCloseMinSssScore={scanner.soCloseMinSssScore}
          setSoCloseMinSssScore={scanner.setSoCloseMinSssScore}
          allowedWears={scanner.allowedWears}
          setAllowedWears={scanner.setAllowedWears}
          isOpen={isConfigOpen}
          onToggle={toggleConfig}
          isScanning={scanner.isScanning}
          onScan={scanner.runUniversalSoCloseScan}
          favoriteFilterOnly={favoriteFilterOnly}
          onToggleFavoriteFilter={handleToggleFavoriteFilter}
        />

        <SoCloseResultsGrid
          results={scanner.processedResults}
          totalResults={scanner.soCloseResults.length}
          snoozedCount={scanner.activeSnoozeCount}
          cacheItemCount={scanner.cacheStatus.itemCount}
          acceptedItemCount={scanner.acceptedMeta?.itemCount ?? 0}
          isScanning={scanner.isScanning}
          onScan={scanner.runUniversalSoCloseScan}
          onInspect={handleOpenLookupModal}
          onOpenMarket={openItemMarket}
          lockedSkins={lockedSkins}
          lockedTotalBuyPrice={lockedTotalBuyPrice}
          onLock={handleLockItem}
          onUnlock={handleUnlockItem}
          onCopy={(item) => copyToClipboard(item.name, "market hash name")}
          onUnlockAll={handleUnlockAll}
          onContextMenu={(event, item) => {
            event.preventDefault();
            setContextMenu({
              x: event.clientX,
              y: event.clientY,
              item,
              target: event.currentTarget,
            });
          }}
        />
      </div>

      {contextMenu && (
        <SoCloseContextMenu
          menu={contextMenu}
          onClose={() => setContextMenu(null)}
          onExport={handleExportCard}
          onOpenMarket={openItemMarket}
          onInspect={handleOpenLookupModal}
          onCopyName={(name) => copyToClipboard(name, "market hash name")}
          onBlock={handleBlockItem}
          onSnooze={handleSnoozeItem}
          onFavorite={handleAddToFavorite}
          onLock={handleLockItem}
          onUnlock={handleUnlockItem}
          lockedSkins={lockedSkins}
        />
      )}

      {lookupModalItem && (
        <CSFloatLookupModal
          item={lookupModalItem}
          onClose={() => setLookupModalItem(null)}
          onOpenMarket={(name) => {
            const url = getMarketItemUrl(
              lookupModalItem.market || "csfloat",
              name,
            );
            if (url) window.electronAPI?.app?.openExternal?.(url);
          }}
        />
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    paddingBottom: "40px",
    width: "100%",
    maxWidth: "var(--so-screen-max-width)",
    margin: "0 auto",
  },
  mainCard: {
    border: "1px solid var(--so-border-medium)",
    padding: "20px",
    display: "flex",
    flexDirection: "column",
    gap: "18px",
  },
};
