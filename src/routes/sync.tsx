import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { allReceipts, getStorageEstimate } from "@/lib/db/idb";
import type { ReceiptData } from "@/lib/types";
import { Database, HardDrive } from "lucide-react";

export const Route = createFileRoute("/sync")({
  head: () => ({ meta: [{ title: "Storage — FuelScan" }] }),
  component: SyncPage,
});

function SyncPage() {
  const [list, setList] = useState<ReceiptData[]>([]);
  const [storage, setStorage] = useState<{ usage: number; quota: number }>({ usage: 0, quota: 0 });
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const l = await allReceipts();
      if (!cancelled) setList(l);
      const est = await getStorageEstimate();
      if (!cancelled) setStorage({ usage: est.usage ?? 0, quota: est.quota ?? 0 });
    };
    void load();
    const i = setInterval(load, 1500);
    return () => {
      cancelled = true;
      clearInterval(i);
    };
  }, []);

  return (
    <AppShell title="Storage">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-border bg-card p-3 text-center">
          <Database className="mx-auto h-4 w-4 text-primary" />
          <div className="mt-1 text-lg font-semibold tabular-nums">{list.length}</div>
          <div className="text-[11px] text-muted-foreground">Receipts</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3 text-center">
          <HardDrive className="mx-auto h-4 w-4 text-primary" />
          <div className="mt-1 text-lg font-semibold tabular-nums">{(storage.usage / 1024 / 1024).toFixed(1)} MB</div>
          <div className="text-[11px] text-muted-foreground">Used</div>
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        Receipts and images stay on this device in IndexedDB. Use History to review saved scans or Settings to check storage usage.
      </div>
    </AppShell>
  );
}
