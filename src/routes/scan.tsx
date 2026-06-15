import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Camera, Image as ImageIcon, Loader2, X } from "lucide-react";
import { processImage, blobToDataURL } from "@/lib/image";
import { saveImage, putReceipt } from "@/lib/db/idb";
import { extractReceipt } from "@/lib/ai/extract.functions";
import { EMPTY_RECEIPT } from "@/lib/types";
import { nanoid } from "nanoid";
import { useSettingsStore } from "@/lib/stores/settings";

export const Route = createFileRoute("/scan")({
  head: () => ({ meta: [{ title: "Scan Receipt — FuelScan" }] }),
  component: ScanPage,
});

type Phase = "idle" | "processing" | "analyzing" | "error";

function ScanPage() {
  const navigate = useNavigate();
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const aiEnabled = useSettingsStore((s) => s.aiExtractionEnabled);
  const quality = useSettingsStore((s) => s.cameraQuality);
  const [preview, setPreview] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    setPhase("processing");
    try {
      const processed = await processImage(file, quality === "high" ? 2000 : 1400, quality === "high" ? 0.88 : 0.82);
      const dataUrl = await blobToDataURL(processed);
      setPreview(dataUrl);

      const id = nanoid();
      const imageKey = `img:${id}`;
      await saveImage(imageKey, processed);

      let extracted: typeof EMPTY_RECEIPT = { ...EMPTY_RECEIPT };
      let confidence: number | null = null;

      if (aiEnabled) {
        setPhase("analyzing");
        const result = await extractReceipt({ data: { image_data_url: dataUrl } });
        if (result.ok) {
          const d = result.data;
          extracted = {
            ...EMPTY_RECEIPT,
            receipt_number: d.receipt_number,
            station_name: d.station_name,
            receipt_date: d.receipt_date,
            receipt_time: d.receipt_time,
            fuel_type: d.fuel_type,
            fuel_grade: d.fuel_grade,
            quantity: d.quantity,
            unit_price: d.unit_price,
            total_amount: d.total_amount,
            vat_amount: d.vat_amount,
            vat_percentage: d.vat_percentage,
            currency: d.currency,
            payment_method: d.payment_method,
            address: d.address,
            merchant_phone: d.merchant_phone,
            vehicle_registration: d.vehicle_registration,
            image_local_key: imageKey,
            confidence_score: d.confidence_score,
            sync_status: "pending",
          };
          confidence = d.confidence_score;
        } else {
          // Save without extraction; user can fill manually.
          extracted.image_local_key = imageKey;
          setError(result.message ?? "AI extraction failed. You can enter fields manually.");
        }
      } else {
        extracted.image_local_key = imageKey;
      }

      const now = new Date().toISOString();
      const receipt = {
        id,
        ...extracted,
        confidence_score: confidence,
        image_local_key: imageKey,
        created_at: now,
        updated_at: now,
      };
      await putReceipt(receipt);

      if (typeof window !== "undefined" && aiEnabled) {
        try {
          window.sessionStorage.setItem(`fuelscan:scan-draft:${id}`, JSON.stringify(receipt));
        } catch {
          // Ignore storage limits; the receipt is already persisted in IndexedDB.
        }
      }

      void navigate({ to: "/review/$id", params: { id } });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      setPhase("error");
    }
  }

  return (
    <AppShell title="Scan Receipt">
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = "";
        }}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = "";
        }}
      />

      {preview && phase !== "idle" ? (
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-xl border border-border bg-black">
            <img src={preview} alt="Receipt" className="w-full object-contain" style={{ maxHeight: "60vh" }} />
            {(phase === "processing" || phase === "analyzing") && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/70 backdrop-blur-sm">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="mt-3 text-sm font-medium">
                  {phase === "processing" ? "Enhancing image…" : "Analyzing receipt with AI…"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">This usually takes under 10 seconds</p>
              </div>
            )}
          </div>
          {phase === "error" && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
              <button
                onClick={() => {
                  setPreview(null);
                  setPhase("idle");
                  setError(null);
                }}
                className="ml-3 inline-flex items-center gap-1 text-xs font-medium underline"
              >
                <X className="h-3 w-3" /> Retake
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Camera className="h-7 w-7" />
            </div>
            <h2 className="mt-3 text-base font-semibold">Capture a fuel receipt</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Hold steady. AI will extract station, fuel, quantity, and total automatically.
            </p>
          </div>
          <button
            onClick={() => cameraRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-4 text-base font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition active:scale-[0.98]"
          >
            <Camera className="h-5 w-5" /> Open Camera
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium transition active:scale-[0.98]"
          >
            <ImageIcon className="h-4 w-4" /> Upload from gallery
          </button>
          {error && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
