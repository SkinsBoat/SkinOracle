import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { saveDailySnapshots, axiosGet } = vi.hoisted(() => ({
  saveDailySnapshots: vi.fn(),
  axiosGet: vi.fn(),
}));

vi.mock("axios", () => ({ default: { get: axiosGet } }));

vi.mock("../../services/trendStore", () => ({
  trendStore: { saveDailySnapshots },
}));

vi.mock("../../../storage/secure-store", () => ({
  secureGet: () => "test-api-key",
  STORAGE_KEYS: { SKINSNIPE: "skinsnipe" },
}));

vi.mock("../oracle.ipc", () => ({
  setPriceCache: vi.fn(),
  priceCache: {},
}));

vi.mock("../../services/saasAxios", () => ({
  saasAxios: { get: vi.fn(), post: vi.fn() },
}));

vi.mock("electron", () => ({
  app: { getVersion: () => "test", getPath: () => "/tmp" },
  BrowserWindow: { getAllWindows: () => [] },
  ipcMain: { handle: vi.fn() },
  IpcMainInvokeEvent: class {},
}));

import { runSkinsnipeFetchCycle } from "../skinsnipe.ipc";

const MARKET_A = "csgofloat";
const MARKET_B = "dmarket";

function listingSuccess(price: number) {
  return {
    data: [
      { n: "AK-47 | Redline (Field-Tested)", l: [{ m: MARKET_A, p: price }] },
    ],
  };
}

function httpError(status: number) {
  return { response: { status, data: {} }, message: `HTTP ${status}` };
}

async function runCycle() {
  const promise = runSkinsnipeFetchCycle(
    [MARKET_A, MARKET_B],
    undefined,
    "baseline",
  );
  // mergeAndBuild waits 32s between markets; flush it under fake timers.
  await vi.advanceTimersByTimeAsync(40000);
  return promise;
}

describe("Skinsnipe wide-cycle trend persistence gating", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    saveDailySnapshots.mockReset();
    saveDailySnapshots.mockResolvedValue({
      inserted: 1,
      snapshotDate: "2026-01-01",
    });
    axiosGet.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not write a trend point when a 429 aborts the cycle partway", async () => {
    axiosGet
      .mockResolvedValueOnce(listingSuccess(10))
      .mockRejectedValueOnce(httpError(429));

    const result = await runCycle();

    expect(result.aborted).toBe(true);
    expect(result.itemCount).toBeGreaterThan(0);
    expect(saveDailySnapshots).not.toHaveBeenCalled();
  });

  it("does not write a trend point when a market fails non-critically", async () => {
    axiosGet
      .mockResolvedValueOnce(listingSuccess(10))
      .mockRejectedValueOnce({ message: "Network Error" });

    const result = await runCycle();

    expect(result.aborted).toBe(false);
    expect(result.errorCount).toBe(1);
    expect(saveDailySnapshots).not.toHaveBeenCalled();
  });

  it("writes only freshly fetched items after a fully completed wide cycle", async () => {
    axiosGet.mockResolvedValue(listingSuccess(10));
    await runCycle();
    expect(saveDailySnapshots).toHaveBeenCalledTimes(1);

    saveDailySnapshots.mockClear();
    axiosGet.mockReset();
    axiosGet.mockResolvedValue({
      data: [
        { n: "AWP | Asiimov (Field-Tested)", l: [{ m: MARKET_A, p: 50 }] },
      ],
    });

    await runCycle();

    expect(saveDailySnapshots).toHaveBeenCalledTimes(1);
    const savedCache = saveDailySnapshots.mock.calls[0][0];
    expect(Object.keys(savedCache)).toEqual(["AWP | Asiimov (Field-Tested)"]);
  });
});
