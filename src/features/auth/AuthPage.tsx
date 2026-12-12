import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Compass, MapPin, ShieldCheck, UserCheck } from "lucide-react";
import { extractApiError } from "@/lib/api";
import { getHomeRouteForRole, useAuth } from "@/context/AuthContext";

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
      ? "Create a tourist account"
      : tab === "AGENCY"
      ? "Agency operations sign in"
      : tab === "ADMIN"
      ? "Admin CMS sign in"
      : "Sign in to BharatYatra";

  const subheading =
    tab === "TOURIST_SIGNUP"
      ? "Register to compare regional agencies and book multi-day trips."
      : tab === "AGENCY"
      ? "Access passenger manifests, meal counts, and departure schedules."
      : tab === "ADMIN"
      ? "Manage destinations, agencies, tour packages, and user access."
      : "Browse destinations, compare regional agency itineraries, and manage your bookings.";

  const tabClass = (active: boolean) =>
    `inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-semibold transition-colors duration-150 ${
      active ? "bg-elevated text-ink shadow-xs ring-1 ring-line" : "text-ink-secondary hover:text-ink"
    }`;

  return (
    <div className="grid min-h-dvh lg:grid-cols-12">
      {/* Left Visual Showcase Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[#141311] p-10 text-[#F4F1EA] lg:col-span-6 lg:flex xl:p-12">
        <img
          src="/images/destinations/kashmir.jpg"
          alt="Kashmir Valley landscape"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/50 to-black/35"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-ink">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-xl font-semibold tracking-tight text-white">BharatYatra</span>
        </div>

        <div className="relative z-10 max-w-lg space-y-4">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-200">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Regional Travel Agencies Across India</span>
          </p>
          <p className="text-3xl font-semibold leading-tight tracking-tight text-white xl:text-4xl">
            Compare regional travel agencies across India before you book.
          </p>
          <p className="text-sm leading-relaxed text-stone-200 xl:text-base">
            Review day-by-day sightseeing plans, overnight inns, Veg and Non-Veg meal options, and
            itemized per-person INR totals across destinations.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-4 border-t border-white/20 pt-6 text-sm">
          <div>
            <p className="font-mono text-xl font-semibold text-white xl:text-2xl">Day-Wise</p>
            <p className="mt-0.5 text-xs text-stone-300">Full trip itineraries</p>
          </div>
          <div>
            <p className="font-mono text-xl font-semibold text-white xl:text-2xl">Itemized</p>
            <p className="mt-0.5 text-xs text-stone-300">INR &amp; GST breakdown</p>
          </div>
          <div>
            <p className="font-mono text-xl font-semibold text-white xl:text-2xl">Direct Sync</p>
            <p className="mt-0.5 text-xs text-stone-300">Live agency manifests</p>
          </div>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex flex-col px-4 pb-10 pt-4 sm:px-8 sm:pt-5 lg:col-span-6 lg:justify-center lg:py-12">
        <div className="flex min-h-10 items-center gap-2.5 pr-32 lg:hidden">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-ink">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold tracking-tight text-ink">BharatYatra</span>
        </div>

        <div className="mx-auto my-auto w-full max-w-md space-y-6 pt-8 lg:pt-10">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">{heading}</h1>
            <p className="mt-1.5 text-sm text-ink-secondary">{subheading}</p>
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
            <button
              type="button"
              role="tab"
              aria-selected={tab === "TOURIST_LOGIN"}
              onClick={() => switchTab("TOURIST_LOGIN")}
              className={tabClass(tab === "TOURIST_LOGIN")}
            >
              <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "TOURIST_SIGNUP"}
              onClick={() => switchTab("TOURIST_SIGNUP")}
              className={tabClass(tab === "TOURIST_SIGNUP")}
            >
              <span>Sign Up</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "AGENCY"}
              onClick={() => switchTab("AGENCY")}
              className={tabClass(tab === "AGENCY")}
            >
              <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Agency</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "ADMIN"}
              onClick={() => switchTab("ADMIN")}
              className={tabClass(tab === "ADMIN")}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Admin</span>
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300"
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
                    className="block text-xs font-semibold text-ink-secondary"
                  >
                    Full Name
                  </label>
                  <input
                    id="auth-full-name"
                    type="text"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="mt-1 min-h-11 w-full rounded-lg border border-control bg-input px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="auth-phone"
                    className="block text-xs font-semibold text-ink-secondary"
                  >
                    Phone Number
                  </label>
                  <input
                    id="auth-phone"
                    type="tel"
                    autoComplete="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98000 00000"
                    className="mt-1 min-h-11 w-full rounded-lg border border-control bg-input px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-ink-secondary"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                className="mt-1 min-h-11 w-full rounded-lg border border-control bg-input px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-ink-secondary"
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
                className="mt-1 min-h-11 w-full rounded-lg border border-control bg-input px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-11 w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60"
            >
              {submitting
                ? tab === "TOURIST_SIGNUP"
                  ? "Creating account..."
                  : "Signing in..."
                : tab === "TOURIST_SIGNUP"
                ? "Create Tourist Account"
                : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
