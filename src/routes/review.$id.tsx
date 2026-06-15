import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { deleteImage, deleteReceipt, getImage, getReceipt, putReceipt } from "@/lib/db/idb";
import type { ReceiptData } from "@/lib/types";
import { Check, Trash2, ScanLine, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/review/$id")({
  head: () => ({ meta: [{ title: "Review Receipt — FuelScan" }] }),
  component: ReviewPage,
});

function Field({
  label,
  value,
  onChange,
  type = "text",
  lowConfidence = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  lowConfidence?: boolean;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
        {lowConfidence && (
          <span className="inline-flex items-center gap-1 text-[10px] text-warning-foreground">
            <AlertTriangle className="h-3 w-3" /> review
          </span>
        )}
      </div>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-lg border bg-background px-3 py-2 text-sm tabular-nums outline-none transition focus:border-primary ${
          lowConfidence ? "border-warning/50" : "border-input"
        }`}
      />
    </label>
  );
}

function ReviewPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [r, setR] = useState<ReceiptData | null>(null);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let revoke: string | null = null;
    void (async () => {
      const rec = await getReceipt(id);
      const draftKey = `fuelscan:scan-draft:${id}`;
      let draft: Partial<ReceiptData> | null = null;

      if (typeof window !== "undefined") {
        try {
          const raw = window.sessionStorage.getItem(draftKey);
          if (raw) {
            draft = JSON.parse(raw) as Partial<ReceiptData>;
            window.sessionStorage.removeItem(draftKey);
          }
        } catch {
          // Ignore malformed draft payloads and fall back to IndexedDB.
        }
      }

      const merged = draft ? { ...(rec ?? {}), ...draft } : rec;
      if (merged) setR(merged as ReceiptData);
      if (merged?.image_local_key) {
        const blob = await getImage(merged.image_local_key);
        if (blob) {
          revoke = URL.createObjectURL(blob);
          setImgUrl(revoke);
        }
      }
    })();
    return () => {
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [id]);

  if (!r) return <AppShell title="Review">Loading…</AppShell>;
  const conf = r.confidence_score ?? 1;
  const low = (v: number | null | undefined) => (v ?? 0) < 0.7 || conf < 0.7;

  function update<K extends keyof ReceiptData>(key: K, value: ReceiptData[K]) {
    setR((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  const set = (k: keyof ReceiptData) => (v: string) => {
    const isNum = ["quantity", "unit_price", "total_amount", "vat_amount", "vat_percentage"].includes(k as string);
    update(k, (isNum ? (v === "" ? null : Number(v)) : v === "" ? null : v) as never);
  };

  async function save() {
    if (!r) return;
    setSaving(true);
    await putReceipt({ ...r, updated_at: new Date().toISOString() });
    void navigate({ to: "/receipts/$id", params: { id: r.id } });
  }
  async function discard() {
    if (!r) return;
    if (r.image_local_key) await deleteImage(r.image_local_key);
    await deleteReceipt(r.id);
    void navigate({ to: "/" });
  }

  return (
    <AppShell title="Review">
      {imgUrl && (
        <div className="mb-4 overflow-hidden rounded-xl border border-border bg-black">
          <img src={imgUrl} alt="Receipt" className="w-full object-contain" style={{ maxHeight: "32vh" }} />
        </div>
      )}
      {r.confidence_score != null && (
        <div className="mb-3 flex items-center justify-between rounded-lg border border-border bg-card p-2 text-xs">
          <span className="text-muted-foreground">AI confidence</span>
          <span className={`font-semibold tabular-nums ${conf < 0.7 ? "text-warning-foreground" : "text-success"}`}>
            {Math.round((r.confidence_score ?? 0) * 100)}%
          </span>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Field label="Station" value={r.station_name ?? ""} onChange={set("station_name")} lowConfidence={low(conf)} />
        </div>
        <Field label="Date" type="date" value={r.receipt_date ?? ""} onChange={set("receipt_date")} />
        <Field label="Time" type="time" value={r.receipt_time?.slice(0, 5) ?? ""} onChange={set("receipt_time")} />
        <Field label="Fuel Type" value={r.fuel_type ?? ""} onChange={set("fuel_type")} />
        <Field label="Grade" value={r.fuel_grade ?? ""} onChange={set("fuel_grade")} />
        <Field label="Quantity (L)" type="number" value={r.quantity?.toString() ?? ""} onChange={set("quantity")} lowConfidence={low(conf)} />
        <Field label="Unit Price" type="number" value={r.unit_price?.toString() ?? ""} onChange={set("unit_price")} />
        <Field label="Total" type="number" value={r.total_amount?.toString() ?? ""} onChange={set("total_amount")} lowConfidence={low(conf)} />
        <Field label="VAT" type="number" value={r.vat_amount?.toString() ?? ""} onChange={set("vat_amount")} />
        <Field label="Currency" value={r.currency ?? ""} onChange={set("currency")} />
        <Field label="Payment" value={r.payment_method ?? ""} onChange={set("payment_method")} />
        <div className="col-span-2">
          <Field label="Receipt #" value={r.receipt_number ?? ""} onChange={set("receipt_number")} />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <button
          onClick={save}
          disabled={saving}
          className="col-span-2 flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition active:scale-[0.98] disabled:opacity-60"
        >
          <Check className="h-4 w-4" /> {saving ? "Saving…" : "Save Receipt"}
        </button>
        <button
          onClick={() => navigate({ to: "/scan" })}
          className="flex items-center justify-center gap-1 rounded-xl border border-border bg-card px-3 py-3 text-sm font-medium"
        >
          <ScanLine className="h-4 w-4" /> Rescan
        </button>
        <button
          onClick={discard}
          className="col-span-3 flex items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-sm font-medium text-destructive"
        >
          <Trash2 className="h-4 w-4" /> Discard
        </button>
      </div>
    </AppShell>
  );
}
