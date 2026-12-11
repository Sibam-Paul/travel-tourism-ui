import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Compass, MapPin, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { getHomeRouteForRole, useAuth } from "@/context/AuthContext";
import type { DemoAgencyItem } from "@/types";

type AuthTab = "TOURIST_LOGIN" | "TOURIST_SIGNUP" | "AGENCY" | "ADMIN";

const SHOW_DEMO_PICKER = import.meta.env.VITE_ENABLE_DEMO_PICKER !== "false";

export function AuthPage() {
  const { user, login, registerTourist } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AuthTab>("TOURIST_LOGIN");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("tourist@bharatyatra.in");
  const [password, setPassword] = useState("Tourist@Demo2026!");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [demoAgencies, setDemoAgencies] = useState<DemoAgencyItem[]>([]);

  useEffect(() => {
    if (user) {
      navigate(getHomeRouteForRole(user.role), { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (!SHOW_DEMO_PICKER) return;
    api
      .get<DemoAgencyItem[]>("/auth/demo-agencies/")
      .then((res) => setDemoAgencies(res.data))
      .catch(() => {});
  }, []);

  const groupedAgencies = useMemo(() => {
    const map = new Map<string, DemoAgencyItem[]>();
    for (const item of demoAgencies) {
      const list = map.get(item.destination_name) || [];
      list.push(item);
      map.set(item.destination_name, list);
    }
    return Array.from(map.entries());
  }, [demoAgencies]);

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setError("");
    if (next === "TOURIST_LOGIN") {
      setEmail("tourist@bharatyatra.in");
      setPassword("Tourist@Demo2026!");
    } else if (next === "AGENCY") {
      setEmail("gulmarg@agency.in");
      setPassword("Agency@Demo2026!");
    } else {
      setEmail("");
      setPassword("");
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

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Left Visual Showcase Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-900 p-12 text-white lg:col-span-6 lg:flex">
        <img
          src="/images/destinations/kashmir.jpg"
          alt="Kashmir Valley"
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div className="relative z-10 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D95D39]">
            <Compass className="h-6 w-6 text-white" />
          </span>
          <span className="text-2xl font-bold tracking-tight">BharatYatra</span>
        </div>

        <div className="relative z-10 max-w-lg space-y-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-medium backdrop-blur">
            <MapPin className="h-3.5 w-3.5 text-amber-300" />
            10 Curated Indian Destinations • 50 Verified Agencies
          </span>
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Compare regional travel agencies across India before you pack.
          </h1>
          <p className="text-base text-stone-200">
            Inspect day-by-day sightseeing plans, verified inns, Veg &amp; Non-Veg dining options,
            and transparent per-person pricing from Kashmir to Andaman.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-4 border-t border-white/15 pt-6 text-sm">
          <div>
            <p className="text-2xl font-bold text-white">5–8 Days</p>
            <p className="text-stone-300">Curated itineraries</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-white">5 Agencies</p>
            <p className="text-stone-300">Per destination</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-white">Instant</p>
            <p className="text-stone-300">Agency manifest sync</p>
          </div>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex items-center justify-center px-4 py-10 sm:px-8 lg:col-span-6">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D95D39] text-white">
              <Compass className="h-5 w-5" />
            </span>
            <span className="text-xl font-bold text-slate-900">BharatYatra</span>
          </div>

          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              {tab === "TOURIST_SIGNUP"
                ? "Create your Tourist account"
                : tab === "AGENCY"
                ? "Travel Agency Portal"
                : tab === "ADMIN"
                ? "Platform Admin CMS"
                : "Welcome back, Traveler"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {tab === "TOURIST_SIGNUP"
                ? "Sign up to compare regional agencies and customize your India trip."
                : tab === "AGENCY"
                ? "Sign in to view booked travelers, headcounts, and meal manifests."
                : tab === "ADMIN"
                ? "Manage destinations, photos, agencies, and tour packages."
                : "Sign in to explore destinations and manage your travel plans."}
            </p>
          </div>

          {/* Role Tabs */}
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-stone-200/75 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => switchTab("TOURIST_LOGIN")}
              className={`flex items-center justify-center gap-1 rounded-lg py-2 transition ${
                tab === "TOURIST_LOGIN" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchTab("TOURIST_SIGNUP")}
              className={`rounded-lg py-2 transition ${
                tab === "TOURIST_SIGNUP" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => switchTab("AGENCY")}
              className={`flex items-center justify-center gap-1 rounded-lg py-2 transition ${
                tab === "AGENCY" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Agency
            </button>
            <button
              type="button"
              onClick={() => switchTab("ADMIN")}
              className={`flex items-center justify-center gap-1 rounded-lg py-2 transition ${
                tab === "ADMIN" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin
            </button>
          </div>

          {/* Quick-Pick Agency Selector */}
          {tab === "AGENCY" && SHOW_DEMO_PICKER && groupedAgencies.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                Quick-Fill Any Pre-Seeded Agency (50 Agencies)
              </label>
              <select
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setPassword("Agency@Demo2026!");
                }}
                className="mt-1.5 w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#D95D39] focus:outline-none"
              >
                <option value="">-- Choose a regional agency --</option>
                {groupedAgencies.map(([destName, items]) => (
                  <optgroup key={destName} label={destName}>
                    {items.map((ag) => (
                      <option key={ag.id} value={ag.email}>
                        {ag.name} ({ag.email})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "TOURIST_SIGNUP" && (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Sibam Paul"
                    className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91-98300-12345"
                    className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#D95D39] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#c24e2c] disabled:opacity-60"
            >
              {submitting
                ? "Please wait..."
                : tab === "TOURIST_SIGNUP"
                ? "Create Account & Explore India"
                : "Sign In to Dashboard"}
            </button>
          </form>

          {tab === "TOURIST_LOGIN" && (
            <p className="text-center text-xs text-slate-500">
              Demo Tourist pre-filled (<code className="font-mono">tourist@bharatyatra.in</code>) —
              or click <strong>Sign Up</strong> to create a fresh account.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}