import { BrowserWindow } from "electron";

/**
 * Announces that local trend snapshots changed. Renderers use this to drop
 * their in-memory `useTrendStore` cache so charts re-read the SQLite history
 * after a baseline scan/stream (same-day points are replaced, not appended).
 */
export function broadcastTrendStoreUpdated(): void {
  try {
    BrowserWindow.getAllWindows().forEach((win) => {
      if (!win.isDestroyed()) {
        win.webContents.send("trend-store:updated");
      }
    });
  } catch (err) {
    console.warn("[TrendStore] Failed to broadcast update:", err);
  }
}
