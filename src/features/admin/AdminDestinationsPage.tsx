import { useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  CheckCircle2,
  Edit3,
  ImagePlus,
  MapPin,
  RotateCcw,
  Upload,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { DestinationImage } from "@/components/DestinationImage";
import type { Destination } from "@/types";

interface DestinationFormState {
  name: string;
  state: string;
  tagline: string;
  description: string;
  best_season: string;
  image_url: string;
  image_key: string;
  is_active: boolean;
}

const EMPTY_FORM: DestinationFormState = {
  name: "",
  state: "",
  tagline: "",
  description: "",
  best_season: "October - March",
  image_url: "",
  image_key: "",
  is_active: true,
};

export function AdminDestinationsPage() {
  const queryClient = useQueryClient();

  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<DestinationFormState>(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const {
    data: destinations = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["admin-destinations"],
    queryFn: async () => {
      const res = await api.get<Destination[]>("/admin/destinations/");
      return res.data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name.trim(),
        state: form.state.trim(),
        tagline: form.tagline.trim(),
        description: form.description.trim(),
        best_season: form.best_season.trim(),
        image_url: form.image_url.trim(),
        image_key: form.image_key.trim(),
        is_active: form.is_active,
      };
      if (editingId) {
        const res = await api.patch<Destination>(`/admin/destinations/${editingId}/`, payload);
        return res.data;
      }
      const res = await api.post<Destination>("/admin/destinations/", payload);
      return res.data;
    },
    onSuccess: (saved) => {
      setFeedback({
        type: "ok",
        text: editingId
          ? `Updated "${saved.name}". Changes are live on the Tourist Explore grid.`
          : `Published "${saved.name}". Tourists can now browse it on /explore.`,
      });
      setEditingId(null);
      setForm(EMPTY_FORM);
      queryClient.invalidateQueries({ queryKey: ["admin-destinations"] });
      queryClient.invalidateQueries({ queryKey: ["destinations"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err) => {
      setFeedback({ type: "err", text: extractApiError(err, "Could not save destination.") });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: number; is_active: boolean }) => {
      const res = await api.patch<Destination>(`/admin/destinations/${id}/`, { is_active });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-destinations"] });
      queryClient.invalidateQueries({ queryKey: ["destinations"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err) => {
      setFeedback({
        type: "err",
        text: extractApiError(err, "Could not update destination visibility."),
      });
    },
  });

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await api.post<{ image_url: string }>("/admin/upload-image/", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setForm((prev) => ({ ...prev, image_url: res.data.image_url }));
      setFeedback({ type: "ok", text: "Image uploaded to Supabase Storage CDN." });
    } catch (err) {
      setFeedback({
        type: "err",
        text: extractApiError(
          err,
          "Upload failed. Configure Supabase Storage env vars or paste an https:// image URL below."
        ),
      });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const startEdit = (dest: Destination) => {
    setEditingId(dest.id);
    setFeedback(null);
    setForm({
      name: dest.name,
      state: dest.state,
      tagline: dest.tagline,
      description: dest.description,
      best_season: dest.best_season,
      image_url: dest.image_url,
      image_key: dest.image_key,
      is_active: dest.is_active,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    saveMutation.mutate();
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Manage Destinations
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Add or update Indian tourist destinations and cover photography. Published destinations
          immediately appear for tourists.
        </p>
      </div>

      {/* Create / Edit Form + Live Card Preview */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-line bg-card p-5 sm:p-6 lg:col-span-8"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-ink">
              {editingId ? "Edit Destination" : "Add New Destination"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_FORM);
                  setFeedback(null);
                }}
                className="min-h-9 rounded-lg px-2.5 text-xs font-semibold text-ink-secondary transition-colors duration-150 hover:bg-subtle hover:text-ink"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {feedback && (
            <div
              role={feedback.type === "err" ? "alert" : "status"}
              className={`rounded-lg border px-4 py-3 text-xs font-medium ${
                feedback.type === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-[#182922] dark:text-emerald-300"
                  : "border-red-200 bg-red-50 text-red-800 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300"
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="dest-name"
                className="block text-xs font-semibold text-ink-secondary"
              >
                Destination Name
              </label>
              <input
                id="dest-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Spiti Valley"
                className="mt-1 min-h-10 w-full rounded-lg border border-control bg-input px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="dest-state"
                className="block text-xs font-semibold text-ink-secondary"
              >
                State / Region
              </label>
              <input
                id="dest-state"
                type="text"
                required
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                placeholder="e.g., Himachal Pradesh"
                className="mt-1 min-h-10 w-full rounded-lg border border-control bg-input px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="dest-tagline"
                className="block text-xs font-semibold text-ink-secondary"
              >
                Tagline
              </label>
              <input
                id="dest-tagline"
                type="text"
                required
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                placeholder="High-altitude monasteries and valleys"
                className="mt-1 min-h-10 w-full rounded-lg border border-control bg-input px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="dest-season"
                className="block text-xs font-semibold text-ink-secondary"
              >
                Best Season
              </label>
              <input
                id="dest-season"
                type="text"
                required
                value={form.best_season}
                onChange={(e) => setForm({ ...form, best_season: e.target.value })}
                placeholder="May - October"
                className="mt-1 min-h-10 w-full rounded-lg border border-control bg-input px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="dest-description"
              className="block text-xs font-semibold text-ink-secondary"
            >
              Description
            </label>
            <textarea
              id="dest-description"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Overview shown to travelers..."
              className="mt-1 w-full rounded-lg border border-control bg-input px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
            />
          </div>

          {/* Photo Upload + HTTPS URL */}
          <div className="rounded-xl border border-line bg-subtle p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="dest-image-url"
                className="flex items-center gap-1.5 text-xs font-semibold text-ink"
              >
                <ImagePlus className="h-4 w-4 text-accent-link" aria-hidden="true" />
                <span>Destination Cover Photo</span>
              </label>

              <label
                htmlFor="dest-image-file"
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-xs font-semibold text-canvas transition-colors duration-150 hover:bg-accent hover:text-accent-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{uploading ? "Uploading..." : "Upload File (Supabase)"}</span>
                <input
                  id="dest-image-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploading}
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="mt-3">
              <input
                id="dest-image-url"
                type="url"
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                placeholder="Or paste an https:// image URL (Unsplash / Supabase CDN)"
                className="min-h-10 w-full rounded-lg border border-control bg-input px-3.5 py-2 text-xs text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saveMutation.isPending || uploading}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>
              {saveMutation.isPending
                ? "Saving..."
                : editingId
                ? "Update Destination"
                : "Publish Destination"}
            </span>
          </button>
        </form>

        {/* Live Card Preview */}
        <div className="rounded-xl border border-line bg-card p-5 lg:col-span-4">
          <p className="mb-3 text-xs font-semibold text-ink-muted">Live Tourist Card Preview</p>
          <div className="overflow-hidden rounded-xl border border-line">
            <div className="relative">
              <DestinationImage
                name={form.name || "New Destination"}
                state={form.state || "India"}
                imageKey={form.image_key}
                imageUrl={form.image_url}
                className="aspect-[16/10] w-full"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
                aria-hidden="true"
              />
              <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#141311]/90 px-2.5 py-0.5 text-xs font-medium text-[#F4F1EA]">
                <MapPin className="h-3 w-3 text-amber-300" aria-hidden="true" />
                {form.state || "State"}
              </span>
              <div className="absolute bottom-3 left-3 right-3 text-white">
                <p className="text-lg font-semibold">{form.name || "Destination Name"}</p>
                <p className="line-clamp-1 text-xs text-stone-200">
                  {form.tagline || "Short destination tagline"}
                </p>
              </div>
            </div>
            <div className="border-t border-line bg-card p-3 text-xs text-ink-secondary">
              Best season: {form.best_season || "October - March"}
            </div>
          </div>
        </div>
      </div>

      {/* Destinations Directory */}
      <div className="overflow-hidden rounded-xl border border-line bg-card">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-base font-semibold text-ink">
            All Destinations (<span className="font-mono tabular-nums">{destinations.length}</span>)
          </h2>
        </div>

        {isLoading ? (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-56 animate-pulse rounded-xl bg-subtle" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-6 text-center">
            <p className="text-sm text-red-800 dark:text-red-300">
              {extractApiError(error, "Could not load destinations.")}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-3 inline-flex min-h-10 items-center justify-center rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover"
            >
              Retry
            </button>
          </div>
        ) : destinations.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-secondary">
            No destinations published yet. Use the form above to add the first destination.
          </div>
        ) : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {destinations.map((dest) => (
              <div
                key={dest.id}
                className={`overflow-hidden rounded-xl border border-line ${
                  dest.is_active ? "bg-card" : "bg-subtle opacity-80"
                }`}
              >
                <DestinationImage
                  name={dest.name}
                  state={dest.state}
                  imageKey={dest.image_key}
                  imageUrl={dest.image_url}
                  className="h-36 w-full"
                />
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-ink">{dest.name}</h3>
                      <p className="text-xs text-ink-secondary">
                        {dest.state} ·{" "}
                        <span className="font-mono tabular-nums">{dest.agency_count}</span>{" "}
                        {dest.agency_count === 1 ? "agency" : "agencies"}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        dest.is_active
                          ? "border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-[#182922] dark:text-emerald-300"
                          : "border border-line bg-subtle text-ink-secondary"
                      }`}
                    >
                      {dest.is_active ? "LIVE" : "ARCHIVED"}
                    </span>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(dest)}
                      className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-control bg-card px-3 py-1.5 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={toggleActiveMutation.isPending}
                      onClick={() =>
                        toggleActiveMutation.mutate({ id: dest.id, is_active: !dest.is_active })
                      }
                      className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-control bg-card px-3 py-1.5 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle disabled:opacity-50"
                    >
                      {dest.is_active ? (
                        <>
                          <Archive
                            className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300"
                            aria-hidden="true"
                          />
                          <span>Archive</span>
                        </>
                      ) : (
                        <>
                          <RotateCcw
                            className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300"
                            aria-hidden="true"
                          />
                          <span>Restore</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
