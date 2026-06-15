import { useEffect } from "react";
import { initSync } from "@/lib/sync/syncEngine";
import { useSettingsStore } from "@/lib/stores/settings";

export function ClientBootstrap() {
  const darkMode = useSettingsStore((s) => s.darkMode);
  useEffect(() => {
    void initSync();
  }, []);
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", darkMode);
    }
  }, [darkMode]);
  return null;
}
