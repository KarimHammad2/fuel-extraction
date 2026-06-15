import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useSyncStore } from "@/lib/stores/sync";
import { allReceipts, deleteImage, deleteReceipt } from "@/lib/db/idb";
import { retryFailed, syncAll } from "@/lib/sync/syncEngine";
import { fmtTimeAgo } from "@/lib/format";
import type { ReceiptData } from "@/lib/types";
import { RefreshCw, Trash2, AlertTriangle, CheckCircle2, CloudOff } from "lucide-react";

export const Route = createFileRoute("/sync")({
  head: () => ({ meta: [{ title: "Sync — FuelScan" }] }),
  component: SyncPage,
});

function SyncPage() {
  const { isSyncing, lastSyncAt, isOnline, lastError, pendingCount, failedCount } = useSyncStore();
  const [list, setList] = useState<ReceiptData[]>([]);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const l = await allReceipts();
      if (!cancelled) setList(l);
    };
    void load();
    const i = setInterval(load, 1500);
    return () => {
      cancelled = true;
      clearInterval(i);
    };
  }, []);

  const pending = list.filter((r) => r.sync_status === "pending" || r.sync_status === "uploading");
  const failed = list.filter((r) => r.sync_status === "failed");
  const synced = list.filter((r) => r.sync_status === "synced");

  async function clearLocalSynced() {
    if (!confirm("Remove synced receipts from local storage? Remote copies are kept.")) return;
    for (const r of synced) {
      if (r.image_local_key) await deleteImage(r.image_local_key);
      await deleteReceipt(r.id);
    }
  }

  return (
    <AppShell title="Sync">
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-border bg-card p-3 text-center">
          <CloudOff className="mx-auto h-4 w-4 text-warning-foreground" />
          <div className="mt-1 text-lg font-semibold tabular-nums">{pending.length}</div>
          <div className="text-[11px] text-muted-foreground">Pending</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3 text-center">
          <AlertTriangle className="mx-auto h-4 w-4 text-destructive" />
          <div className="mt-1 text-lg font-semibold tabular-nums">{failed.length}</div>
          <div className="text-[11px] text-muted-foreground">Failed</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3 text-center">
          <CheckCircle2 className="mx-auto h-4 w-4 text-success" />
          <div className="mt-1 text-lg font-semibold tabular-nums">{synced.length}</div>
          <div className="text-[11px] text-muted-foreground">Synced</div>
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-border bg-card p-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Last sync</span>
          <span className="font-medium">{isSyncing ? "Syncing…" : fmtTimeAgo(lastSyncAt)}</span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="text-muted-foreground">Connection</span>
          <span className={`font-medium ${isOnline ? "text-success" : "text-warning-foreground"}`}>
            {isOnline ? "Online" : "Offline"}
          </span>
        </div>
        {lastError && (
          <div className="mt-2 rounded-lg border border-destructive/30 bg-destructive/10 p-2 text-destructive">
            {lastError}
          </div>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          onClick={() => void syncAll(true)}
          disabled={isSyncing}
          className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} /> Sync now
        </button>
        <button
          onClick={() => void retryFailed()}
          disabled={failed.length === 0 || isSyncing}
          className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium disabled:opacity-60"
        >
          <AlertTriangle className="h-4 w-4" /> Retry failed ({failed.length})
        </button>
        <button
          onClick={clearLocalSynced}
          disabled={synced.length === 0}
          className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium disabled:opacity-60"
        >
          <Trash2 className="h-4 w-4" /> Clear local synced ({synced.length})
        </button>
      </div>

      {(pendingCount > 0 || failedCount > 0) && (
        <p className="mt-3 text-center text-xs text-muted-foreground">
          {pendingCount + failedCount} item{pendingCount + failedCount === 1 ? "" : "s"} waiting to upload.
        </p>
      )}
    </AppShell>
  );
}
