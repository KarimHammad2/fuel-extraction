import type { ReceiptData } from "@/lib/types";
import { Link } from "@tanstack/react-router";
import { fmtDate, fmtMoney, fmtNum } from "@/lib/format";
import { Fuel, CheckCircle2, CloudOff, AlertTriangle, Loader2 } from "lucide-react";

function StatusPill({ status }: { status: ReceiptData["sync_status"] }) {
  const map = {
    synced: { label: "Synced", cls: "text-success bg-success/10 border-success/20", Icon: CheckCircle2 },
    pending: { label: "Pending", cls: "text-warning-foreground bg-warning/15 border-warning/30", Icon: CloudOff },
    uploading: { label: "Uploading", cls: "text-primary bg-primary/10 border-primary/20", Icon: Loader2 },
    failed: { label: "Failed", cls: "text-destructive bg-destructive/10 border-destructive/20", Icon: AlertTriangle },
  } as const;
  const { label, cls, Icon } = map[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${cls}`}>
      <Icon className={`h-3 w-3 ${status === "uploading" ? "animate-spin" : ""}`} />
      {label}
    </span>
  );
}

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
          <StatusPill status={r.sync_status} />
        </div>
      </div>
    </Link>
  );
}
