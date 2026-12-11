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
  best_season: "October – March",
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

  const { data: destinations = [], isLoading } = useQuery({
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
          : `Published "${saved.name}"! Tourists can now browse it on /explore.`,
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
      setFeedback({ type: "ok", text: "Image uploaded to Supabase Storage CDN!" });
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
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#D95D39]">Admin CMS</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
          Manage Destinations
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Add or update Indian tourist destinations and cover photography. Published destinations
          immediately appear for Tourists.
        </p>
      </div>

      {/* Create / Edit Form + Live Card Preview */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs lg:col-span-8"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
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
                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {feedback && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs font-medium ${
                feedback.type === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Destination Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Spiti Valley"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">State / Region</label>
              <input
                type="text"
                required
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                placeholder="e.g., Himachal Pradesh"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Tagline</label>
              <input
                type="text"
                required
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                placeholder="High-altitude monasteries & starlit valleys"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Best Season</label>
              <input
                type="text"
                required
                value={form.best_season}
                onChange={(e) => setForm({ ...form, best_season: e.target.value })}
                placeholder="May – October"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Overview shown to travelers..."
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          {/* Photo Upload + HTTPS URL */}
          <div className="rounded-2xl border border-stone-200 bg-[#FAF9F6] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <ImagePlus className="h-4 w-4 text-[#D95D39]" />
                Destination Cover Photo
              </label>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#D95D39]">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Uploading..." : "Upload File (Supabase)"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploading}
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="mt-3">
              <input
                type="url"
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                placeholder="Or paste an https:// image URL (e.g., Unsplash / Supabase CDN)"
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saveMutation.isPending || uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D95D39] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#c24e2c] disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" />
            {saveMutation.isPending
              ? "Saving..."
              : editingId
              ? "Update Destination"
              : "Publish Destination"}
          </button>
        </form>

        {/* Live Card Preview */}
        <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Live Tourist Card Preview
          </p>
          <div className="overflow-hidden rounded-2xl border border-stone-200">
            <div className="relative">
              <DestinationImage
                name={form.name || "New Destination"}
                state={form.state || "India"}
                imageKey={form.image_key}
                imageUrl={form.image_url}
                className="aspect-[16/10] w-full"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
              <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-medium text-white">
                <MapPin className="h-3 w-3 text-amber-300" />
                {form.state || "State"}
              </span>
              <div className="absolute bottom-3 left-3 right-3 text-white">
                <p className="text-lg font-bold">{form.name || "Destination Name"}</p>
                <p className="line-clamp-1 text-xs text-stone-200">
                  {form.tagline || "Short editorial tagline"}
                </p>
              </div>
            </div>
            <div className="bg-white p-3 text-xs text-slate-500">
              Best season: {form.best_season || "October – March"}
            </div>
          </div>
        </div>
      </div>

      {/* Destinations Directory */}
      <div className="rounded-2xl border border-stone-200 bg-white shadow-xs">
        <div className="border-b border-stone-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">
            All Destinations ({destinations.length})
          </h2>
        </div>

        {isLoading ? (
          <div className="p-6 text-sm text-slate-500">Loading destinations...</div>
        ) : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {destinations.map((dest) => (
              <div
                key={dest.id}
                className={`overflow-hidden rounded-2xl border ${
                  dest.is_active ? "border-stone-200 bg-white" : "border-stone-200 bg-stone-50 opacity-70"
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
                    <div>
                      <h3 className="font-bold text-slate-900">{dest.name}</h3>
                      <p className="text-xs text-slate-500">
                        {dest.state} • {dest.agency_count} agencies
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        dest.is_active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-stone-200 text-slate-600"
                      }`}
                    >
                      {dest.is_active ? "LIVE" : "ARCHIVED"}
                    </span>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(dest)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-stone-300 bg-white py-1.5 text-xs font-semibold text-slate-700 hover:bg-stone-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        toggleActiveMutation.mutate({ id: dest.id, is_active: !dest.is_active })
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-stone-300 bg-white py-1.5 text-xs font-semibold text-slate-700 hover:bg-stone-100"
                    >
                      {dest.is_active ? (
                        <>
                          <Archive className="h-3.5 w-3.5 text-amber-600" />
                          Archive
                        </>
                      ) : (
                        <>
                          <RotateCcw className="h-3.5 w-3.5 text-emerald-600" />
                          Restore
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