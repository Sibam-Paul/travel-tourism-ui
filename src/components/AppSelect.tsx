// src/components/AppSelect.tsx
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { Portal } from "@/components/Portal";

export interface AppSelectOption {
  value: string;
  label: string;
  shortLabel?: string;
  description?: string;
  disabled?: boolean;
}

interface AppSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: AppSelectOption[];
  placeholder?: string;
  sheetTitle?: string;
  ariaLabel?: string;
  disabled?: boolean;
  compactMobile?: boolean;
  className?: string;
}

interface PopoverCoords {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
}

function subscribeMobileMedia(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(max-width: 639px)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getMobileMediaSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 639px)").matches;
}

function useIsMobileViewport(): boolean {
  return useSyncExternalStore(
    subscribeMobileMedia,
    getMobileMediaSnapshot,
    () => false
  );
}

function computePopoverCoords(el: HTMLButtonElement | null): PopoverCoords | null {
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  const gap = 6;
  const margin = 12;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const spaceBelow = vh - rect.bottom - margin;
  const spaceAbove = rect.top - margin;
  const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;

  const width = Math.min(Math.max(rect.width, 196), vw - margin * 2);
  const left = Math.max(margin, Math.min(rect.left, vw - width - margin));

  if (openUpward) {
    return {
      bottom: vh - rect.top + gap,
      left,
      width,
      maxHeight: Math.max(140, Math.min(310, spaceAbove - gap)),
    };
  }
  return {
    top: rect.bottom + gap,
    left,
    width,
    maxHeight: Math.max(140, Math.min(310, spaceBelow - gap)),
  };
}

export function AppSelect({
  id,
  value,
  onChange,
  options,
  placeholder = "Select...",
  sheetTitle = "Choose an option",
  ariaLabel,
  disabled = false,
  compactMobile = false,
  className = "",
}: AppSelectProps) {
  const generatedId = useId();
  const triggerId = id || generatedId;
  const listboxId = `${triggerId}-listbox`;

  const isMobile = useIsMobileViewport();
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  const hasActiveFilterValue = Boolean(value);

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  const openMenu = useCallback(() => {
    if (disabled) return;
    const currentIdx = options.findIndex((o) => o.value === value && !o.disabled);
    const fallbackIdx = options.findIndex((o) => !o.disabled);
    setHighlightedIdx(currentIdx >= 0 ? currentIdx : fallbackIdx);
    if (!isMobile) {
      setCoords(computePopoverCoords(triggerRef.current));
    }
    setOpen(true);
  }, [disabled, isMobile, options, value]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu(true);
      }
    };

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || listboxRef.current?.contains(target)) {
        return;
      }
      closeMenu(false);
    };

    const onScrollOrResize = (e: Event) => {
      if (window.matchMedia("(max-width: 639px)").matches) return;
      if (e.type === "scroll" && listboxRef.current?.contains(e.target as Node)) {
        return;
      }
      setCoords(computePopoverCoords(triggerRef.current));
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown, { passive: true });
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, closeMenu]);

  const moveHighlight = (direction: 1 | -1) => {
    if (!options.length) return;
    let next = highlightedIdx;
    for (let i = 0; i < options.length; i++) {
      next = (next + direction + options.length) % options.length;
      if (!options[next].disabled) {
        setHighlightedIdx(next);
        return;
      }
    }
  };

  const handleSelect = (opt: AppSelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    closeMenu(true);
  };

  const handleTriggerKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) openMenu();
      else moveHighlight(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) openMenu();
      else moveHighlight(-1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else if (highlightedIdx >= 0 && options[highlightedIdx]) {
        handleSelect(options[highlightedIdx]);
      }
    }
  };

  const displayText = selectedOption
    ? isMobile && compactMobile && selectedOption.shortLabel
      ? selectedOption.shortLabel
      : selectedOption.label
    : placeholder;

  return (
    <>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={`inline-flex min-h-11 w-full items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors duration-150 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10 sm:px-3 sm:text-sm ${
          open
            ? "border-accent bg-input text-ink ring-1 ring-accent/30"
            : compactMobile && hasActiveFilterValue
              ? "border-accent/60 bg-elevated text-ink"
              : "border-line bg-input text-ink hover:border-control"
        } ${className}`}
      >
        <span className={`truncate ${selectedOption ? "text-ink" : "text-ink-muted"}`}>
          {displayText}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform duration-150 sm:h-4 sm:w-4 ${
            open ? "rotate-180 text-accent-link" : ""
          }`}
          strokeWidth={1.6}
          aria-hidden="true"
        />
      </button>

      {open && (
        <Portal lockScroll={isMobile}>
          {isMobile ? (
            /* MOBILE (< 640px): Portaled Bottom Sheet */
            <div
              className="animate-sheet-fade fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px]"
              onClick={() => closeMenu(false)}
            >
              <div
                ref={listboxRef}
                id={listboxId}
                role="listbox"
                aria-label={ariaLabel || sheetTitle}
                className="animate-sheet-up flex max-h-[72dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-line bg-card shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-control" />

                <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-3.5">
                  <p className="font-display text-lg font-normal text-ink">{sheetTitle}</p>
                  <button
                    type="button"
                    onClick={() => closeMenu(true)}
                    aria-label="Close options"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-subtle hover:text-ink"
                  >
                    <X className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                </div>

                <div className="flex-1 divide-y divide-line/60 overflow-y-auto overscroll-contain pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                  {options.map((opt) => {
                    const isSelected = opt.value === value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={opt.disabled}
                        onClick={() => handleSelect(opt)}
                        className={`flex min-h-12 w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors duration-100 disabled:opacity-40 ${
                          isSelected
                            ? "bg-elevated/80 text-ink"
                            : "text-ink-secondary active:bg-subtle"
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm ${
                              isSelected ? "font-medium text-ink" : ""
                            }`}
                          >
                            {opt.label}
                          </p>
                          {opt.description && (
                            <p className="mt-0.5 truncate text-xs text-ink-muted">
                              {opt.description}
                            </p>
                          )}
                        </div>
                        {isSelected && (
                          <Check
                            className="h-4 w-4 shrink-0 text-accent-link"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* DESKTOP (>= 640px): Viewport-Clamped Popover */
            coords && (
              <div
                ref={listboxRef}
                id={listboxId}
                role="listbox"
                aria-label={ariaLabel || sheetTitle}
                style={{
                  position: "fixed",
                  top: coords.top,
                  bottom: coords.bottom,
                  left: coords.left,
                  width: coords.width,
                  maxHeight: coords.maxHeight,
                }}
                className="animate-sheet-fade z-50 overflow-y-auto overscroll-contain rounded-xl border border-line bg-card p-1.5 shadow-xl"
              >
                {options.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightedIdx;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onClick={() => handleSelect(opt)}
                      className={`flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors duration-100 disabled:opacity-40 ${
                        isSelected
                          ? "bg-elevated font-medium text-ink"
                          : isHighlighted
                            ? "bg-subtle text-ink"
                            : "text-ink-secondary"
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block truncate">{opt.label}</span>
                        {opt.description && (
                          <span className="block truncate text-[11px] text-ink-muted">
                            {opt.description}
                          </span>
                        )}
                      </div>
                      {isSelected && (
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-accent-link"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )
          )}
        </Portal>
      )}
    </>
  );
}
