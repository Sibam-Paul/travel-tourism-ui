// src/components/Portal.tsx
import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface PortalProps {
  children: ReactNode;
  lockScroll?: boolean;
}

let activeScrollLocks = 0;
let savedBodyOverflow = "";

export function Portal({ children, lockScroll = true }: PortalProps) {
  useEffect(() => {
    if (!lockScroll) return;
    if (activeScrollLocks === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    activeScrollLocks += 1;
    return () => {
      activeScrollLocks = Math.max(0, activeScrollLocks - 1);
      if (activeScrollLocks === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
    };
  }, [lockScroll]);

  return createPortal(children, document.body);
}
