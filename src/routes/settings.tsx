import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useSettingsStore } from "@/lib/stores/settings";
import { allReceipts, getStorageEstimate } from "@/lib/db/idb";
import { fmtTimeAgo } from "@/lib/format";
import { useSyncStore } from "@/lib/stores/sync";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "Settings — FuelScan" }] }),
  component: SettingsPage,
});

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 rounded-full transition ${checked ? "bg-primary" : "bg-muted"}`}
      role="switch"
      aria-checked={checked}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-5" : "left-0.5"}`}
      />
    </button>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border/60 py-3 last:border-0">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </div>
      <div>{children}</div>
    </div>
  );
}

function SettingsPage() {
  const s = useSettingsStore();
  const lastSyncAt = useSyncStore((x) => x.lastSyncAt);
  const [count, setCount] = useState(0);
  const [storage, setStorage] = useState<{ usage: number; quota: number }>({ usage: 0, quota: 0 });

  useEffect(() => {
    void (async () => {
      const list = await allReceipts();
      setCount(list.length);
      const est = await getStorageEstimate();
      setStorage({ usage: est.usage ?? 0, quota: est.quota ?? 0 });
    })();
  }, []);

  return (
    <AppShell title="Settings">
      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="mb-1 text-sm font-semibold">Application</h2>
        <Row label="Camera Quality" hint="High = larger, sharper images">
          <select
            value={s.cameraQuality}
            onChange={(e) => s.setCameraQuality(e.target.value as "standard" | "high")}
            className="rounded-lg border border-input bg-background px-2 py-1.5 text-sm"
          >
            <option value="standard">Standard</option>
            <option value="high">High</option>
          </select>
        </Row>
        <Row label="Auto Sync" hint="Upload pending receipts when online">
          <Toggle checked={s.autoSync} onChange={s.setAutoSync} />
        </Row>
        <Row label="Dark Mode" hint="Use dark theme">
          <Toggle checked={s.darkMode} onChange={s.setDarkMode} />
        </Row>
        <Row label="AI Extraction" hint="Use AI to auto-fill receipt fields">
          <Toggle checked={s.aiExtractionEnabled} onChange={s.setAiExtractionEnabled} />
        </Row>
      </section>

      <section className="mt-3 rounded-xl border border-border bg-card p-4">
        <h2 className="mb-1 text-sm font-semibold">Storage</h2>
        <Row label="Receipts on device">
          <span className="text-sm font-medium tabular-nums">{count}</span>
        </Row>
        <Row label="Storage used" hint={`${(storage.quota / 1024 / 1024).toFixed(0)} MB available`}>
          <span className="text-sm font-medium tabular-nums">{(storage.usage / 1024 / 1024).toFixed(1)} MB</span>
        </Row>
        <Row label="Last sync">
          <span className="text-sm font-medium">{fmtTimeAgo(lastSyncAt)}</span>
        </Row>
        <Row label="App version">
          <span className="text-sm font-medium">1.0.0</span>
        </Row>
      </section>
    </AppShell>
  );
}
