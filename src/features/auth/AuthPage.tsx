import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Compass } from "lucide-react";
import { extractApiError } from "@/lib/api";
import { getHomeRouteForRole, useAuth } from "@/context/AuthContext";
import { ThemeToggle } from "@/components/ThemeToggle";

type AuthTab = "TOURIST_LOGIN" | "TOURIST_SIGNUP" | "AGENCY" | "ADMIN";

const AUTH_TABS: { id: AuthTab; label: string }[] = [
  { id: "TOURIST_LOGIN", label: "Sign In" },
  { id: "TOURIST_SIGNUP", label: "Sign Up" },
  { id: "AGENCY", label: "Agency" },
  { id: "ADMIN", label: "Admin" },
];

export function AuthPage() {
  const { user, login, registerTourist } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AuthTab>("TOURIST_LOGIN");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) {
      navigate(getHomeRouteForRole(user.role), { replace: true });
    }
  }, [user, navigate]);

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setError("");
    setEmail("");
    setPassword("");
    if (next !== "TOURIST_SIGNUP") {
      setFullName("");
      setPhone("");
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const loggedInUser =
        tab === "TOURIST_SIGNUP"
          ? await registerTourist({ full_name: fullName, email, phone, password })
          : await login(email, password);

      navigate(getHomeRouteForRole(loggedInUser.role), { replace: true });
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const heading =
    tab === "TOURIST_SIGNUP"
      ? "Create a traveler account"
      : tab === "AGENCY"
      ? "Agency operations sign in"
      : tab === "ADMIN"
      ? "Admin catalog sign in"
      : "Sign in to BharatYatra";

  const subheading =
    tab === "TOURIST_SIGNUP"
      ? "Compare regional operators and book multi-day itineraries."
      : tab === "AGENCY"
      ? "Manage departures, catering totals, and passenger manifests."
      : tab === "ADMIN"
      ? "Oversee destinations, verified agencies, and platform access."
      : "Explore Indian destinations, compare seasonal itineraries, and book directly.";

  const tabClass = (active: boolean) =>
    `inline-flex min-h-10 items-center justify-center rounded-md px-3 py-2 text-xs font-medium transition-colors duration-150 ${
      active
        ? "bg-elevated text-ink ring-1 ring-line"
        : "text-ink-secondary hover:text-ink"
    }`;

  return (
    <div className="grid min-h-dvh lg:grid-cols-12">
      {/* Left Photographic Atlas Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[#141311] p-10 text-[#EFE9DE] lg:col-span-6 lg:flex xl:p-14">
        <img
          src="/images/destinations/kashmir.jpg"
          alt="Dal Lake and mountains in Kashmir"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover opacity-80"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141311]/90 via-[#141311]/35 to-[#141311]/25"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-2.5">
          <Compass className="h-5 w-5 text-[#E8C89E]" strokeWidth={1.5} aria-hidden="true" />
          <span className="font-display text-2xl font-medium tracking-tight text-[#EFE9DE]">
            BharatYatra
          </span>
        </div>

        <div className="relative z-10 max-w-lg space-y-3">
          <p className="text-xs font-medium text-[#E8C89E]">Indian travel marketplace</p>
          <p className="font-display text-4xl font-normal leading-[1.08] tracking-tight text-[#EFE9DE] xl:text-[44px]">
            Compare regional travel agencies before you book.
          </p>
          <p className="text-sm leading-relaxed text-[#D8D1C5] xl:text-base">
            Day-by-day routes, overnight stays, meal choices, and clear per-person INR pricing across
            destinations.
          </p>
        </div>
      </div>

      {/* Right Auth Column */}
      <div className="flex flex-col px-4 pb-10 pt-4 sm:px-8 sm:pt-6 lg:col-span-6 lg:px-12 lg:pb-12">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 lg:hidden">
            <Compass className="h-5 w-5 text-accent-link" strokeWidth={1.5} aria-hidden="true" />
            <span className="font-display text-xl font-medium tracking-tight text-ink">
              BharatYatra
            </span>
          </div>
          <div className="ml-auto">
            <ThemeToggle variant="segmented" />
          </div>
        </div>

        <div className="mx-auto my-auto w-full max-w-[400px] space-y-6 pt-8 lg:pt-0">
          <div>
            <h1 className="font-display text-3xl font-normal tracking-tight text-ink sm:text-[34px]">
              {heading}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{subheading}</p>
          </div>

          <div
            role="tablist"
            aria-label="Account role"
            onKeyDown={(e) => {
              const idx = AUTH_TABS.findIndex((t) => t.id === tab);
              if (e.key === "ArrowRight") {
                e.preventDefault();
                switchTab(AUTH_TABS[(idx + 1) % AUTH_TABS.length].id);
              } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                switchTab(AUTH_TABS[(idx - 1 + AUTH_TABS.length) % AUTH_TABS.length].id);
              }
            }}
            className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-well p-1 sm:grid-cols-4"
          >
            {AUTH_TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => switchTab(id)}
                className={tabClass(tab === id)}
              >
                {label}
              </button>
            ))}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-700/25 bg-red-50/80 px-4 py-3 text-sm text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "TOURIST_SIGNUP" && (
              <>
                <div>
                  <label
                    htmlFor="auth-full-name"
                    className="block text-xs font-medium text-ink-secondary"
                  >
                    Full name
                  </label>
                  <input
                    id="auth-full-name"
                    type="text"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="mt-1.5 min-h-11 w-full rounded-lg border border-control bg-input px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="auth-phone"
                    className="block text-xs font-medium text-ink-secondary"
                  >
                    Phone number
                  </label>
                  <input
                    id="auth-phone"
                    type="tel"
                    autoComplete="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98000 00000"
                    className="mt-1.5 min-h-11 w-full rounded-lg border border-control bg-input px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-ink-secondary">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                className="mt-1.5 min-h-11 w-full rounded-lg border border-control bg-input px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-ink-secondary"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={tab === "TOURIST_SIGNUP" ? "new-password" : "current-password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1.5 min-h-11 w-full rounded-lg border border-control bg-input px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-11 w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60"
            >
              {submitting
                ? tab === "TOURIST_SIGNUP"
                  ? "Creating account..."
                  : "Signing in..."
                : tab === "TOURIST_SIGNUP"
                ? "Create account"
                : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
