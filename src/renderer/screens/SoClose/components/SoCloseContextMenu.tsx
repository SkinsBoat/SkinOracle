import { Ban, Clock, Copy, Download, Eye, Lock, Star } from "lucide-react";
import React from "react";
import { SoCloseResultItem } from "../../../../shared/types";
import { SnoozeOption, SNOOZE_OPTIONS } from "../hooks/useSnoozeStore";

export interface SoCloseContextMenuState {
  x: number;
  y: number;
  item: SoCloseResultItem;
  target: HTMLElement;
}

export interface SoCloseContextMenuProps {
  menu: SoCloseContextMenuState;
  onClose: () => void;
  onExport: (target: HTMLElement, name: string) => void;
  onOpenMarket: (item: SoCloseResultItem) => void;
  onInspect: (item: SoCloseResultItem) => void;
  onCopyName: (name: string) => void;
  onBlock: (item: SoCloseResultItem) => void;
  onSnooze: (item: SoCloseResultItem, durationMs: number | null) => void;
  onFavorite: (item: SoCloseResultItem) => void;
  onLock: (item: SoCloseResultItem) => void;
  onUnlock: (item: SoCloseResultItem) => void;
  lockedSkins: string[];
}

export const SoCloseContextMenu: React.FC<SoCloseContextMenuProps> = ({
  menu,
  onClose,
  onExport,
  onOpenMarket,
  onInspect,
  onCopyName,
  onBlock,
  onSnooze,
  onFavorite,
  onLock,
  onUnlock,
  lockedSkins,
}) => {
  return (
    <>
      <div
        style={styles.contextMenuOverlay}
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
      />
      <div
        style={getContextMenuStyle(menu.x, menu.y)}
        role="menu"
        onContextMenu={(e) => e.preventDefault()}
      >
        <button
          type="button"
          role="menuitem"
          style={styles.contextMenuItem}
          onClick={() => {
            onExport(menu.target, menu.item.name);
            onClose();
          }}
        >
          <Download size={13} style={styles.contextMenuIcon} /> Export as PNG
        </button>
        <button
          type="button"
          role="menuitem"
          style={styles.contextMenuItem}
          onClick={() => {
            onInspect(menu.item);
            onClose();
          }}
        >
          <Eye size={13} style={styles.contextMenuIcon} /> Inspect item
        </button>
        <button
          type="button"
          role="menuitem"
          style={styles.blockMenuItem}
          onClick={() => {
            onBlock(menu.item);
            onClose();
          }}
        >
          <Ban size={13} style={styles.blockMenuIcon} /> Block skin
        </button>
        <button
          type="button"
          role="menuitem"
          style={styles.contextMenuItem}
          onClick={() => {
            onCopyName(menu.item.name);
            onClose();
          }}
        >
          <Copy size={13} style={styles.contextMenuIcon} /> Copy item name
        </button>

        {lockedSkins.includes(
          `${menu.item.name}__${menu.item.market || "csfloat"}`,
        ) ? (
          <button
            type="button"
            role="menuitem"
            style={styles.lockMenuItem}
            onClick={() => {
              onUnlock(menu.item);
              onClose();
            }}
          >
            <Lock size={13} style={styles.lockMenuIcon} />
            <span>Unlock</span>
            <span style={styles.lockShortcut}>⌃Ctrl+Click</span>
          </button>
        ) : (
          <button
            type="button"
            role="menuitem"
            style={styles.lockMenuItem}
            onClick={() => {
              onLock(menu.item);
              onClose();
            }}
          >
            <Lock size={13} style={styles.lockMenuIcon} />
            <span>Lock</span>
            <span style={styles.lockShortcut}>⌃Ctrl+Click</span>
          </button>
        )}

        <button
          type="button"
          role="menuitem"
          style={styles.favoriteMenuItem}
          onClick={() => {
            onFavorite(menu.item);
            onClose();
          }}
        >
          <Star size={13} style={styles.favoriteMenuIcon} /> Add to Favorites
        </button>

        <div style={styles.contextMenuDivider} />
        <div style={styles.contextMenuSectionLabel}>Snooze</div>

        {SNOOZE_OPTIONS.map((option) => (
          <SnoozeMenuItem
            key={option.id}
            option={option}
            onSelect={() => {
              onSnooze(menu.item, option.durationMs);
              onClose();
            }}
          />
        ))}
      </div>
    </>
  );
};

const SnoozeMenuItem: React.FC<{
  option: SnoozeOption;
  onSelect: () => void;
}> = ({ option, onSelect }) => {
  return (
    <button
      type="button"
      role="menuitem"
      style={styles.contextMenuItem}
      onClick={onSelect}
    >
      <Clock size={13} style={styles.contextMenuIcon} />
      <span>Snooze {option.label}</span>
    </button>
  );
};

function getContextMenuStyle(x: number, y: number): React.CSSProperties {
  const MENU_WIDTH = 240;
  const MENU_HEIGHT = 5 * 34 + 9 + 22 + 2 * 34 + 10;
  const margin = 8;
  const left = Math.max(
    margin,
    Math.min(x, window.innerWidth - MENU_WIDTH - margin),
  );
  const top = Math.max(
    margin,
    Math.min(y, window.innerHeight - MENU_HEIGHT - margin),
  );
  return { ...styles.contextMenu, left, top };
}

const styles: Record<string, React.CSSProperties> = {
  contextMenuOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 9998,
  },
  contextMenu: {
    position: "fixed",
    zIndex: 9999,
    minWidth: "210px",
    maxHeight: "calc(100vh - 16px)",
    overflowY: "auto",
    padding: "5px",
    borderRadius: "var(--so-radius-sm)",
    backgroundColor: "var(--so-surface-card)",
    border: "1px solid var(--so-border-medium)",
    boxShadow: "0 10px 30px rgba(0, 0, 0, 0.45)",
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },
  contextMenuItem: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    width: "100%",
    padding: "7px 10px",
    border: "none",
    borderRadius: "var(--so-radius-sm)",
    background: "transparent",
    color: "var(--so-text-primary)",
    fontSize: "12.5px",
    fontWeight: 600,
    cursor: "pointer",
    textAlign: "left",
  },
  contextMenuIcon: {
    color: "var(--so-text-muted)",
    flexShrink: 0,
  },
  blockMenuItem: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    width: "100%",
    padding: "7px 10px",
    border: "none",
    borderRadius: "var(--so-radius-sm)",
    background: "transparent",
    color: "var(--so-danger-text, #ef4444)",
    fontSize: "12.5px",
    fontWeight: 600,
    cursor: "pointer",
    textAlign: "left",
  },
  blockMenuIcon: {
    color: "var(--so-danger, #ef4444)",
    flexShrink: 0,
    opacity: 0.85,
  },
  favoriteMenuItem: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    width: "100%",
    padding: "7px 10px",
    border: "none",
    borderRadius: "var(--so-radius-sm)",
    background: "transparent",
    color: "var(--so-primary-light, #818cf8)",
    fontSize: "12.5px",
    fontWeight: 600,
    cursor: "pointer",
    textAlign: "left",
  },
  favoriteMenuIcon: {
    color: "var(--so-primary-light, #818cf8)",
    flexShrink: 0,
    opacity: 0.85,
  },
  lockMenuItem: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    width: "100%",
    padding: "7px 10px",
    border: "none",
    borderRadius: "var(--so-radius-sm)",
    background: "transparent",
    color: "var(--so-warning, #f59e0b)",
    fontSize: "12.5px",
    fontWeight: 600,
    cursor: "pointer",
    textAlign: "left",
  },
  lockMenuIcon: {
    color: "#22d3ee",
    flexShrink: 0,
    opacity: 0.85,
  },
  lockShortcut: {
    fontSize: "10px",
    fontWeight: 700,
    color: "#22d3ee",
    flexShrink: 0,
    whiteSpace: "nowrap",
    background: "rgba(34, 211, 238, 0.1)",
    border: "1px solid rgba(34, 211, 238, 0.25)",
    borderRadius: "4px",
    padding: "1px 6px",
    marginLeft: "auto",
  },
  contextMenuDivider: {
    height: "1px",
    margin: "4px 6px",
    backgroundColor: "var(--so-border-subtle)",
  },
  contextMenuSectionLabel: {
    padding: "2px 10px 4px",
    fontSize: "9.5px",
    fontWeight: 800,
    letterSpacing: "0.7px",
    textTransform: "uppercase",
    color: "var(--so-text-muted)",
  },
};
