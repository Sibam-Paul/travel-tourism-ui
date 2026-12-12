import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemePreference } from "@/context/ThemeContext";

interface ThemeToggleProps {
  variant?: "segmented" | "compact";
  showLabels?: boolean;
  className?: string;
}

const OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function ThemeToggle({
  variant = "segmented",
  showLabels = false,
  className = "",
}: ThemeToggleProps) {
  const { theme, setTheme, cycleTheme } = useTheme();

  if (variant === "compact") {
    const activeOption = OPTIONS.find((opt) => opt.value === theme) ?? OPTIONS[2];
    const ActiveIcon = activeOption.icon;

    return (
      <button
        type="button"
        onClick={cycleTheme}
        title={`Theme: ${activeOption.label} (click to switch)`}
        aria-label={`Current theme ${activeOption.label}. Switch theme`}
        className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border border-control bg-card text-ink transition-colors duration-150 hover:bg-subtle ${className}`}
      >
        <ActiveIcon className="h-4 w-4" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Color theme"
      className={`inline-flex items-center rounded-lg border border-line bg-well p-1 ${className}`}
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const isActive = theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={showLabels ? undefined : `${label} theme`}
            title={`${label} theme`}
            onClick={() => setTheme(value)}
            className={`inline-flex min-h-8 items-center justify-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors duration-150 ${
              isActive
                ? "bg-elevated text-ink shadow-xs ring-1 ring-line"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {showLabels && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
