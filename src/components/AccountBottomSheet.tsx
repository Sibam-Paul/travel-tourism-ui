// src/components/AccountBottomSheet.tsx
import { useEffect } from "react";
import { KeyRound, LogOut, Monitor, Moon, Sun, X } from "lucide-react";
import { Portal } from "@/components/Portal";

export type ThemeChoice = "light" | "dark" | "system";

interface AccountBottomSheetProps {
  open: boolean;
  fullName: string;
  email: string;
  roleLabel: string;
  theme: ThemeChoice;
  onChangeTheme: (next: ThemeChoice) => void;
  onChangePassword: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

export function AccountBottomSheet({
  open,
  fullName,
  email,
  roleLabel,
  theme,
  onChangeTheme,
  onChangePassword,
  onSignOut,
  onClose,
}: AccountBottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const themeBtn = (value: ThemeChoice) =>
    `inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 ${
      theme === value
        ? "bg-elevated text-ink ring-1 ring-line"
        : "text-ink-secondary hover:text-ink"
    }`;

  return (
    <Portal>
      <div
        className="animate-sheet-fade fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px] md:items-center md:p-4"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-sheet-title"
          className="animate-sheet-up w-full max-w-md rounded-t-2xl border border-line bg-card px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl md:rounded-2xl md:p-6"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Grab pill (mobile) */}
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-control md:hidden" />

          <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
            <div className="min-w-0">
              <p className="font-mono text-[11px] uppercase tracking-wider text-accent-link">
                {roleLabel}
              </p>
              <h3
                id="account-sheet-title"
                className="mt-0.5 truncate font-display text-xl font-normal text-ink"
              >
                {fullName}
              </h3>
              <p className="truncate font-mono text-xs text-ink-muted">{email}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account sheet"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-subtle hover:text-ink"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>

          <div className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-ink-secondary">Appearance</p>
              <div className="flex gap-1 rounded-lg border border-line bg-well p-1">
                <button
                  type="button"
                  onClick={() => onChangeTheme("light")}
                  className={themeBtn("light")}
                >
                  <Sun className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTheme("dark")}
                  className={themeBtn("dark")}
                >
                  <Moon className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>Dark</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTheme("system")}
                  className={themeBtn("system")}
                >
                  <Monitor className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>System</span>
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onChangePassword();
                }}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-control bg-card px-4 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle active:scale-[0.99]"
              >
                <KeyRound className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                <span>Change password</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSignOut();
                }}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-red-700/25 bg-red-50/75 px-4 text-xs font-medium text-red-800 transition-colors duration-150 hover:bg-red-100/80 active:scale-[0.99] dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.5} />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Portal>
  );
}
