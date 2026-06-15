import { openDB, type IDBPDatabase } from "idb";
import type { ReceiptData } from "../types";

const DB_NAME = "fuelscan";
const DB_VERSION = 1;

interface Schema {
  receipts: ReceiptData;
  images: Blob;
  meta: { value: unknown };
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("IndexedDB unavailable on server"));
  }
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("receipts")) {
          const store = db.createObjectStore("receipts", { keyPath: "id" });
          store.createIndex("sync_status", "sync_status");
          store.createIndex("created_at", "created_at");
        }
        if (!db.objectStoreNames.contains("images")) db.createObjectStore("images");
        if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
      },
    });
  }
  return dbPromise;
}

export async function putReceipt(r: ReceiptData) {
  const db = await getDB();
  await db.put("receipts", r);
}

export async function getReceipt(id: string): Promise<ReceiptData | undefined> {
  const db = await getDB();
  return db.get("receipts", id);
}

export async function deleteReceipt(id: string) {
  const db = await getDB();
  await db.delete("receipts", id);
}

export async function allReceipts(): Promise<ReceiptData[]> {
  const db = await getDB();
  const list = (await db.getAll("receipts")) as ReceiptData[];
  return list.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
}

export async function receiptsByStatus(status: ReceiptData["sync_status"]) {
  const db = await getDB();
  return (await db.getAllFromIndex("receipts", "sync_status", status)) as ReceiptData[];
}

export async function saveImage(key: string, blob: Blob) {
  const db = await getDB();
  await db.put("images", blob, key);
}

export async function getImage(key: string): Promise<Blob | undefined> {
  const db = await getDB();
  return db.get("images", key);
}

export async function deleteImage(key: string) {
  const db = await getDB();
  await db.delete("images", key);
}

export async function setMeta(key: string, value: unknown) {
  const db = await getDB();
  await db.put("meta", value, key);
}

export async function getMeta<T = unknown>(key: string): Promise<T | undefined> {
  const db = await getDB();
  return (await db.get("meta", key)) as T | undefined;
}

export async function getStorageEstimate() {
  if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
    return navigator.storage.estimate();
  }
  return { usage: 0, quota: 0 };
}
