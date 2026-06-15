import { useEffect } from "react";
import { useSettingsStore } from "@/lib/stores/settings";

export function ClientBootstrap() {
  const darkMode = useSettingsStore((s) => s.darkMode);
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", darkMode);
    }
  }, [darkMode]);
  return null;
}
