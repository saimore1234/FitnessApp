import type { ReactNode } from "react";
import { BottomNav } from "@/components/BottomNav";
import { DataProvider } from "@/components/DataProvider";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <DataProvider>
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))] md:max-w-2xl md:pl-4">
        {children}
      </main>
      <BottomNav />
    </DataProvider>
  );
}
