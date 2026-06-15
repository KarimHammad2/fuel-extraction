import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ReceiptCard } from "@/components/ReceiptCard";
import { allReceipts } from "@/lib/db/idb";
import type { ReceiptData } from "@/lib/types";
import { Search } from "lucide-react";

export const Route = createFileRoute("/receipts/")({
  head: () => ({ meta: [{ title: "Receipts — FuelScan" }] }),
  component: HistoryPage,
});

type StatusFilter = "all" | "synced" | "pending" | "failed";

function HistoryPage() {
  const [all, setAll] = useState<ReceiptData[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [fuel, setFuel] = useState<string>("all");
  const [sort, setSort] = useState<"date_desc" | "date_asc" | "amount_desc">("date_desc");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const list = await allReceipts();
      if (!cancelled) setAll(list);
    };
    void load();
    const i = setInterval(load, 2500);
    return () => {
      cancelled = true;
      clearInterval(i);
    };
  }, []);

  const fuelTypes = useMemo(
    () => Array.from(new Set(all.map((r) => r.fuel_type).filter((x): x is string => !!x))),
    [all],
  );

  const filtered = useMemo(() => {
    let l = all;
    if (q.trim()) {
      const s = q.toLowerCase();
      l = l.filter(
        (r) =>
          (r.station_name ?? "").toLowerCase().includes(s) ||
          (r.receipt_number ?? "").toLowerCase().includes(s) ||
          (r.fuel_type ?? "").toLowerCase().includes(s),
      );
    }
    if (status !== "all") l = l.filter((r) => r.sync_status === status);
    if (fuel !== "all") l = l.filter((r) => r.fuel_type === fuel);
    l = [...l].sort((a, b) => {
      if (sort === "amount_desc") return (b.total_amount ?? 0) - (a.total_amount ?? 0);
      const da = new Date(a.receipt_date ?? a.created_at).getTime();
      const db = new Date(b.receipt_date ?? b.created_at).getTime();
      return sort === "date_asc" ? da - db : db - da;
    });
    return l;
  }, [all, q, status, fuel, sort]);

  return (
    <AppShell title="Receipts">
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search station, receipt #, fuel…"
            className="w-full rounded-xl border border-input bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary"
          />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            className="rounded-lg border border-input bg-card px-2 py-1.5"
          >
            <option value="all">All status</option>
            <option value="synced">Synced</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
          <select
            value={fuel}
            onChange={(e) => setFuel(e.target.value)}
            className="rounded-lg border border-input bg-card px-2 py-1.5"
          >
            <option value="all">All fuel</option>
            {fuelTypes.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="rounded-lg border border-input bg-card px-2 py-1.5"
          >
            <option value="date_desc">Newest</option>
            <option value="date_asc">Oldest</option>
            <option value="amount_desc">Highest amount</option>
          </select>
          <span className="ml-auto self-center text-muted-foreground">{filtered.length} results</span>
        </div>
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
            No receipts match these filters.
          </div>
        ) : (
          <div className="grid gap-2">
            {filtered.map((r) => (
              <ReceiptCard key={r.id} r={r} />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
