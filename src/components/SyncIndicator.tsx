import { Wifi, WifiOff, RefreshCw } from "lucide-react";
import { useSyncStore } from "@/lib/stores/sync";
import { cn } from "@/lib/utils";

export function SyncIndicator() {
  const { isOnline, isSyncing, pendingCount } = useSyncStore();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        isOnline ? "border-success/30 bg-success/10 text-success" : "border-warning/30 bg-warning/10 text-warning-foreground",
      )}
      aria-label={isOnline ? "Online" : "Offline"}
    >
      {isSyncing ? (
        <RefreshCw className="h-3 w-3 animate-spin" />
      ) : isOnline ? (
        <Wifi className="h-3 w-3" />
      ) : (
        <WifiOff className="h-3 w-3" />
      )}
      {isSyncing ? "Syncing" : isOnline ? "Online" : "Offline"}
      {pendingCount > 0 && (
        <span className="ml-1 rounded-full bg-foreground/10 px-1.5 text-[10px]">{pendingCount}</span>
      )}
    </span>
  );
}
