import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { deleteImage, deleteReceipt, getImage, getReceipt, putReceipt } from "@/lib/db/idb";
import type { ReceiptData } from "@/lib/types";
import { fmtDate, fmtMoney, fmtNum, fmtTimeAgo } from "@/lib/format";
import { Trash2, Download, RefreshCw, Pencil } from "lucide-react";
import { extractReceipt } from "@/lib/ai/extract.functions";
import { blobToDataURL } from "@/lib/image";
import { signReceiptImage } from "@/lib/storage/upload.functions";
import { syncAll } from "@/lib/sync/syncEngine";

export const Route = createFileRoute("/receipts/$id")({
  head: () => ({ meta: [{ title: "Receipt — FuelScan" }] }),
  component: DetailPage,
});

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border/60 py-2 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm font-medium tabular-nums">{value ?? "—"}</span>
    </div>
  );
}

function DetailPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [r, setR] = useState<ReceiptData | null>(null);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [reprocessing, setReprocessing] = useState(false);

  useEffect(() => {
    let revoke: string | null = null;
    void (async () => {
      const rec = await getReceipt(id);
      if (rec) setR(rec);
      if (rec?.image_local_key) {
        const blob = await getImage(rec.image_local_key);
        if (blob) {
          revoke = URL.createObjectURL(blob);
          setImgUrl(revoke);
          return;
        }
      }
      if (rec?.image_url) {
        // signed url for private bucket
        try {
          const { url } = await signReceiptImage({ data: { path: rec.image_url } });
          setImgUrl(url);
        } catch {
          /* ignore */
        }
      }
    })();
    return () => {
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [id]);

  if (!r) return <AppShell title="Receipt">Loading…</AppShell>;

  async function remove() {
    if (!r) return;
    if (r.image_local_key) await deleteImage(r.image_local_key);
    await deleteReceipt(r.id);
    void navigate({ to: "/receipts" });
  }

  async function reprocess() {
    if (!r?.image_local_key) return;
    setReprocessing(true);
    try {
      const blob = await getImage(r.image_local_key);
      if (!blob) return;
      const dataUrl = await blobToDataURL(blob);
      const result = await extractReceipt({ data: { image_data_url: dataUrl } });
      if (result.ok) {
        const d = result.data;
        const updated: ReceiptData = {
          ...r,
          station_name: d.station_name ?? r.station_name,
          receipt_number: d.receipt_number ?? r.receipt_number,
          receipt_date: d.receipt_date ?? r.receipt_date,
          receipt_time: d.receipt_time ?? r.receipt_time,
          fuel_type: d.fuel_type ?? r.fuel_type,
          fuel_grade: d.fuel_grade ?? r.fuel_grade,
          quantity: d.quantity ?? r.quantity,
          unit_price: d.unit_price ?? r.unit_price,
          total_amount: d.total_amount ?? r.total_amount,
          vat_amount: d.vat_amount ?? r.vat_amount,
          vat_percentage: d.vat_percentage ?? r.vat_percentage,
          currency: d.currency ?? r.currency,
          payment_method: d.payment_method ?? r.payment_method,
          address: d.address ?? r.address,
          merchant_phone: d.merchant_phone ?? r.merchant_phone,
          vehicle_registration: d.vehicle_registration ?? r.vehicle_registration,
          confidence_score: d.confidence_score,
          sync_status: "pending",
          updated_at: new Date().toISOString(),
        };
        await putReceipt(updated);
        setR(updated);
        void syncAll();
      }
    } finally {
      setReprocessing(false);
    }
  }

  return (
    <AppShell title="Receipt">
      {imgUrl && (
        <div className="mb-4 overflow-hidden rounded-xl border border-border bg-black">
          <img src={imgUrl} alt="Receipt" className="w-full object-contain" style={{ maxHeight: "40vh" }} />
        </div>
      )}
      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="mb-2 text-sm font-semibold">Receipt</h2>
        <Row label="Station" value={r.station_name} />
        <Row label="Receipt #" value={r.receipt_number} />
        <Row label="Date" value={fmtDate(r.receipt_date)} />
        <Row label="Time" value={r.receipt_time} />
        <Row label="Fuel" value={[r.fuel_type, r.fuel_grade].filter(Boolean).join(" · ") || null} />
        <Row label="Quantity" value={r.quantity != null ? `${fmtNum(r.quantity, 3)} L` : null} />
        <Row label="Unit Price" value={fmtMoney(r.unit_price, r.currency)} />
        <Row label="Total" value={<strong>{fmtMoney(r.total_amount, r.currency)}</strong>} />
        <Row label="VAT" value={r.vat_amount != null ? `${fmtMoney(r.vat_amount, r.currency)} (${fmtNum(r.vat_percentage, 1)}%)` : null} />
        <Row label="Payment" value={r.payment_method} />
        <Row label="Vehicle" value={r.vehicle_registration} />
      </section>

      <section className="mt-3 rounded-xl border border-border bg-card p-4">
        <h2 className="mb-2 text-sm font-semibold">System</h2>
        <Row label="Created" value={fmtTimeAgo(r.created_at)} />
        <Row label="Status" value={r.sync_status} />
        <Row label="AI confidence" value={r.confidence_score != null ? `${Math.round(r.confidence_score * 100)}%` : null} />
      </section>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          onClick={() => navigate({ to: "/review/$id", params: { id: r.id } })}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium"
        >
          <Pencil className="h-4 w-4" /> Edit
        </button>
        <button
          onClick={reprocess}
          disabled={reprocessing || !r.image_local_key}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${reprocessing ? "animate-spin" : ""}`} /> Reprocess AI
        </button>
        {imgUrl && (
          <a
            href={imgUrl}
            download={`receipt-${r.id}.jpg`}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium"
          >
            <Download className="h-4 w-4" /> Download
          </a>
        )}
        <button
          onClick={remove}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive"
        >
          <Trash2 className="h-4 w-4" /> Delete
        </button>
      </div>
    </AppShell>
  );
}
