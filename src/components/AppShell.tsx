import type { ReactNode } from "react";
import { BottomNav } from "./BottomNav";
import { SyncIndicator } from "./SyncIndicator";

export function AppShell({
  title,
  action,
  children,
  hideNav = false,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  hideNav?: boolean;
}) {
  return (
    <div className="min-h-screen bg-background pb-24">
      {title && (
        <header
          className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
        >
          <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
            <div className="flex items-center gap-3">
              <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
              <SyncIndicator />
            </div>
            <div>{action}</div>
          </div>
        </header>
      )}
      <main className="mx-auto max-w-2xl px-4 py-4">{children}</main>
      {!hideNav && <BottomNav />}
    </div>
  );
}
