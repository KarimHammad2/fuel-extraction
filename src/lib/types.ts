export type SyncStatus = "pending" | "uploading" | "synced" | "failed";

export interface ReceiptData {
  id: string; // local_id (uuid-ish)
  remote_id?: string | null;
  receipt_number: string | null;
  station_name: string | null;
  receipt_date: string | null; // YYYY-MM-DD
  receipt_time: string | null; // HH:MM:SS
  fuel_type: string | null;
  fuel_grade: string | null;
  quantity: number | null;
  unit_price: number | null;
  total_amount: number | null;
  vat_amount: number | null;
  vat_percentage: number | null;
  currency: string | null;
  payment_method: string | null;
  address: string | null;
  merchant_phone: string | null;
  vehicle_registration: string | null;
  image_url: string | null; // remote URL or local blob: url
  image_local_key: string | null; // key into IDB blobs store
  confidence_score: number | null;
  sync_status: SyncStatus;
  created_at: string;
  updated_at: string;
}

export const EMPTY_RECEIPT: Omit<ReceiptData, "id" | "created_at" | "updated_at"> = {
  remote_id: null,
  receipt_number: null,
  station_name: null,
  receipt_date: null,
  receipt_time: null,
  fuel_type: null,
  fuel_grade: null,
  quantity: null,
  unit_price: null,
  total_amount: null,
  vat_amount: null,
  vat_percentage: null,
  currency: null,
  payment_method: null,
  address: null,
  merchant_phone: null,
  vehicle_registration: null,
  image_url: null,
  image_local_key: null,
  confidence_score: null,
  sync_status: "pending",
};
