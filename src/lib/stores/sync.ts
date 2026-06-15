import { create } from "zustand";

interface SyncState {
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncAt: string | null;
  lastError: string | null;
  pendingCount: number;
  failedCount: number;
  setOnline: (v: boolean) => void;
  setSyncing: (v: boolean) => void;
  setLastSync: (t: string) => void;
  setError: (e: string | null) => void;
  setCounts: (p: number, f: number) => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  isOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
  isSyncing: false,
  lastSyncAt: null,
  lastError: null,
  pendingCount: 0,
  failedCount: 0,
  setOnline: (isOnline) => set({ isOnline }),
  setSyncing: (isSyncing) => set({ isSyncing }),
  setLastSync: (lastSyncAt) => set({ lastSyncAt }),
  setError: (lastError) => set({ lastError }),
  setCounts: (pendingCount, failedCount) => set({ pendingCount, failedCount }),
}));
