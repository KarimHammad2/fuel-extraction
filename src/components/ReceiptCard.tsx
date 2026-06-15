import type { ReceiptData } from "@/lib/types";
import { Link } from "@tanstack/react-router";
import { fmtDate, fmtMoney, fmtNum } from "@/lib/format";
import { Fuel } from "lucide-react";

export function ReceiptCard({ r }: { r: ReceiptData }) {
  return (
    <Link
      to="/receipts/$id"
      params={{ id: r.id }}
      className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition hover:border-primary/40 hover:shadow-sm"
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Fuel className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold">{r.station_name ?? "Unknown station"}</p>
          <span className="shrink-0 text-sm font-semibold tabular-nums">
            {fmtMoney(r.total_amount, r.currency)}
          </span>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate">
            {fmtDate(r.receipt_date ?? r.created_at)} · {r.fuel_type ?? "Fuel"} ·{" "}
            <span className="tabular-nums">{fmtNum(r.quantity, 2)} L</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
