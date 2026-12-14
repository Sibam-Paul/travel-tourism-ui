// src/components/SyncIndicator.tsx
import { useIsFetching, useIsMutating } from "@tanstack/react-query";

export function SyncIndicator() {
  const isFetching = useIsFetching();
  const isMutating = useIsMutating();
  const active = isFetching > 0 || isMutating > 0;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px] overflow-hidden transition-opacity duration-200 ${
        active ? "opacity-100" : "opacity-0"
      }`}
    >
      <div className="animate-soft-sync h-full w-1/2 bg-gradient-to-r from-transparent via-accent to-transparent" />
    </div>
  );
}
