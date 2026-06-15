import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ReceiptCard } from "@/components/ReceiptCard";
import { allReceipts } from "@/lib/db/idb";
import type { ReceiptData } from "@/lib/types";
import { fmtMoney, fmtNum, fmtTimeAgo } from "@/lib/format";
import { useSyncStore } from "@/lib/stores/sync";
import { ScanLine, History, RefreshCw, Fuel, Receipt, TrendingUp, CloudOff } from "lucide-react";
import { syncAll } from "@/lib/sync/syncEngine";
import { ClientBootstrap } from "@/components/ClientBootstrap";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FuelScan — Dashboard" },
      { name: "description", content: "Scan fuel receipts and track spend offline." },
    ],
  }),
  component: Dashboard,
});

function KPI({
  label,
  value,
  hint,
  Icon,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  Icon: typeof Fuel;
  tone?: "default" | "warning";
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
        <Icon className={`h-4 w-4 ${tone === "warning" ? "text-warning-foreground" : "text-primary"}`} />
      </div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

function Dashboard() {
  const [receipts, setReceipts] = useState<ReceiptData[]>([]);
  const { lastSyncAt, pendingCount, isSyncing } = useSyncStore();

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const list = await allReceipts();
      if (!cancelled) setReceipts(list);
    };
    void load();
    const i = setInterval(load, 2000);
    return () => {
      cancelled = true;
      clearInterval(i);
    };
  }, []);

  const today = new Date().toDateString();
  const stats = receipts.reduce(
    (acc, r) => {
      acc.spend += r.total_amount ?? 0;
      acc.liters += r.quantity ?? 0;
      if (new Date(r.created_at).toDateString() === today) acc.today++;
      return acc;
    },
    { spend: 0, liters: 0, today: 0 },
  );
  const currency = receipts.find((r) => r.currency)?.currency ?? "USD";

  return (
    <>
      <ClientBootstrap />
      <AppShell title="FuelScan">
        <div className="grid grid-cols-2 gap-2">
          <KPI label="Total Receipts" value={fmtNum(receipts.length, 0)} Icon={Receipt} />
          <KPI label="Total Spend" value={fmtMoney(stats.spend, currency)} Icon={TrendingUp} />
          <KPI label="Total Liters" value={`${fmtNum(stats.liters, 1)} L`} Icon={Fuel} />
          <KPI label="Today" value={fmtNum(stats.today, 0)} Icon={ScanLine} />
          <KPI label="Pending Sync" value={fmtNum(pendingCount, 0)} Icon={CloudOff} tone="warning" />
          <KPI label="Last Sync" value={isSyncing ? "Syncing…" : fmtTimeAgo(lastSyncAt)} Icon={RefreshCw} />
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          <Link
            to="/scan"
            className="col-span-2 flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-4 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition active:scale-[0.98]"
          >
            <ScanLine className="h-5 w-5" /> Scan Receipt
          </Link>
          <Link
            to="/receipts"
            className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 py-4 text-sm font-medium transition active:scale-[0.98]"
          >
            <History className="h-4 w-4" /> History
          </Link>
          <button
            onClick={() => void syncAll(true)}
            disabled={isSyncing}
            className="col-span-3 flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium transition disabled:opacity-60 active:scale-[0.98]"
          >
            <RefreshCw className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} />
            {isSyncing ? "Syncing…" : "Sync now"}
          </button>
        </div>

        <section className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Recent receipts</h2>
            <Link to="/receipts" className="text-xs font-medium text-primary">
              See all
            </Link>
          </div>
          {receipts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
              <Fuel className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">No receipts yet</p>
              <p className="text-xs text-muted-foreground">Tap Scan to capture your first receipt.</p>
            </div>
          ) : (
            <div className="grid gap-2">
              {receipts.slice(0, 8).map((r) => (
                <ReceiptCard key={r.id} r={r} />
              ))}
            </div>
          )}
        </section>
      </AppShell>
    </>
  );
}
