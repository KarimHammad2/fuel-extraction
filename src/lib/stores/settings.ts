import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SettingsState {
  cameraQuality: "standard" | "high";
  autoSync: boolean;
  darkMode: boolean;
  aiExtractionEnabled: boolean;
  setCameraQuality: (q: SettingsState["cameraQuality"]) => void;
  setAutoSync: (v: boolean) => void;
  setDarkMode: (v: boolean) => void;
  setAiExtractionEnabled: (v: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      cameraQuality: "high",
      autoSync: true,
      darkMode: false,
      aiExtractionEnabled: true,
      setCameraQuality: (cameraQuality) => set({ cameraQuality }),
      setAutoSync: (autoSync) => set({ autoSync }),
      setDarkMode: (darkMode) => {
        set({ darkMode });
        if (typeof document !== "undefined") {
          document.documentElement.classList.toggle("dark", darkMode);
        }
      },
      setAiExtractionEnabled: (aiExtractionEnabled) => set({ aiExtractionEnabled }),
    }),
    { name: "fuelscan-settings" },
  ),
);
