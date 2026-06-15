import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SettingsState {
  cameraQuality: "standard" | "high";
  darkMode: boolean;
  aiExtractionEnabled: boolean;
  setCameraQuality: (q: SettingsState["cameraQuality"]) => void;
  setDarkMode: (v: boolean) => void;
  setAiExtractionEnabled: (v: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      cameraQuality: "high",
      darkMode: false,
      aiExtractionEnabled: true,
      setCameraQuality: (cameraQuality) => set({ cameraQuality }),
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
