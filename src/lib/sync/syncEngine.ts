import { supabase } from "@/integrations/supabase/client";
import { allReceipts, getImage, putReceipt, receiptsByStatus, setMeta } from "../db/idb";
import type { ReceiptData } from "../types";
import { useSyncStore } from "../stores/sync";
import { uploadReceiptImage } from "../storage/upload.functions";

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = r.result as string;
      resolve(s.split(",")[1] ?? "");
    };
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

async function refreshCounts() {
  const pending = await receiptsByStatus("pending");
  const failed = await receiptsByStatus("failed");
  useSyncStore.getState().setCounts(pending.length, failed.length);
}

async function uploadOne(r: ReceiptData): Promise<void> {
  // Mark uploading
  await putReceipt({ ...r, sync_status: "uploading", updated_at: new Date().toISOString() });
  let imagePath: string | null = null;
  if (r.image_local_key) {
    const blob = await getImage(r.image_local_key);
    if (blob) {
      const b64 = await blobToBase64(blob);
      const filename = `${r.id}.jpg`;
      const { path } = await uploadReceiptImage({
        data: { filename, contentType: blob.type || "image/jpeg", data_base64: b64 },
      });
      imagePath = path;
    }
  }
  const payload = {
    local_id: r.id,
    receipt_number: r.receipt_number,
    station_name: r.station_name,
    receipt_date: r.receipt_date,
    receipt_time: r.receipt_time,
    fuel_type: r.fuel_type,
    fuel_grade: r.fuel_grade,
    quantity: r.quantity,
    unit_price: r.unit_price,
    total_amount: r.total_amount,
    vat_amount: r.vat_amount,
    vat_percentage: r.vat_percentage,
    currency: r.currency,
    payment_method: r.payment_method,
    address: r.address,
    merchant_phone: r.merchant_phone,
    vehicle_registration: r.vehicle_registration,
    image_url: imagePath,
    confidence_score: r.confidence_score,
    sync_status: "synced",
  };
  const { data: row, error } = await supabase
    .from("receipts")
    .upsert(payload, { onConflict: "local_id" })
    .select("id")
    .single();
  if (error) throw error;
  await putReceipt({
    ...r,
    remote_id: row.id,
    image_url: imagePath ?? r.image_url,
    sync_status: "synced",
    updated_at: new Date().toISOString(),
  });
}

export async function syncAll(force = false): Promise<{ ok: number; failed: number }> {
  const { isOnline, isSyncing, setSyncing, setError, setLastSync } = useSyncStore.getState();
  if (!isOnline && !force) return { ok: 0, failed: 0 };
  if (isSyncing) return { ok: 0, failed: 0 };
  setSyncing(true);
  setError(null);
  let ok = 0;
  let failed = 0;
  try {
    const pending = (await allReceipts()).filter(
      (r) => r.sync_status === "pending" || r.sync_status === "failed" || r.sync_status === "uploading",
    );
    for (const r of pending) {
      try {
        await uploadOne(r);
        ok++;
      } catch (e) {
        failed++;
        const msg = e instanceof Error ? e.message : String(e);
        setError(msg);
        await putReceipt({ ...r, sync_status: "failed", updated_at: new Date().toISOString() });
      }
    }
    const now = new Date().toISOString();
    setLastSync(now);
    await setMeta("lastSyncAt", now);
  } finally {
    setSyncing(false);
    await refreshCounts();
  }
  return { ok, failed };
}

export async function retryFailed() {
  const failed = await receiptsByStatus("failed");
  for (const r of failed) {
    await putReceipt({ ...r, sync_status: "pending" });
  }
  await refreshCounts();
  return syncAll(true);
}

export async function initSync() {
  if (typeof window === "undefined") return;
  // Hydrate counts + last sync from IDB
  await refreshCounts();
  const last = (await (await import("../db/idb")).getMeta<string>("lastSyncAt")) ?? null;
  if (last) useSyncStore.getState().setLastSync(last);
  useSyncStore.getState().setOnline(navigator.onLine);
  window.addEventListener("online", () => {
    useSyncStore.getState().setOnline(true);
    if (useSettingsAutoSync()) void syncAll();
  });
  window.addEventListener("offline", () => useSyncStore.getState().setOnline(false));
  // Initial sync if online
  if (navigator.onLine && useSettingsAutoSync()) void syncAll();
}

function useSettingsAutoSync(): boolean {
  try {
    const raw = localStorage.getItem("fuelscan-settings");
    if (!raw) return true;
    const parsed = JSON.parse(raw);
    return parsed?.state?.autoSync !== false;
  } catch {
    return true;
  }
}
