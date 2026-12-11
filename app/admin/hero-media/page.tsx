"use client";

import { useEffect, useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import MediaUpload, {
  type HeroMediaUploadResult,
} from "./media-upload";

type Banner = {
  id: string;
  title: string;
  subtitle: string | null;
  image_path: string | null;
  media_type: "image" | "video";
  media_asset_id: string | null;
  button_label: string | null;
  destination_type: string | null;
  destination_value: string | null;
  is_active: boolean;
  sort_order: number;
  media_assets?: {
    storage_path: string;
    storage_bucket: string;
  } | null;
};

export default function HeroMediaPage() {
  const supabase = useMemo(
    () =>
      createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      ),
    []
  );

  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [media, setMedia] = useState<HeroMediaUploadResult | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [buttonLabel, setButtonLabel] = useState("Shop Now");
  const [destinationType, setDestinationType] = useState("shop");
  const [destinationValue, setDestinationValue] = useState("/shop");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    checkAdmin();
  }, []);

  async function checkAdmin() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError("Please sign in as an administrator.");
      setLoading(false);
      return;
    }

    const { data, error: adminError } = await supabase.rpc(
      "is_active_admin"
    );

    if (adminError || !data) {
      setError("You do not have permission to manage hero media.");
      setLoading(false);
      return;
    }

    setAuthorized(true);
    await loadBanners();
  }

  async function loadBanners(showLoading = true) {
    if (showLoading) setLoading(true);

    const { data, error: loadError } = await supabase
      .from("banners")
      .select("*, media_assets(storage_path, storage_bucket)")
      .order("sort_order", { ascending: true });

    if (loadError) {
      setError(loadError.message);
    } else {
      setBanners((data || []) as Banner[]);
    }

    if (showLoading) setLoading(false);
  }

  function resetForm() {
    setEditingId(null);
    setMedia(null);
    setTitle("");
    setSubtitle("");
    setButtonLabel("Shop Now");
    setDestinationType("shop");
    setDestinationValue("/shop");
    setSortOrder(String(banners.length));
    setIsActive(true);
    setMessage("");
    setError("");
  }

  function editBanner(banner: Banner) {
    setEditingId(banner.id);
    setTitle(banner.title);
    setSubtitle(banner.subtitle || "");
    setButtonLabel(banner.button_label || "");
    setDestinationType(banner.destination_type || "shop");
    setDestinationValue(banner.destination_value || "/shop");
    setSortOrder(String(banner.sort_order));
    setIsActive(banner.is_active);

    setMedia(
      banner.media_asset_id && banner.image_path
        ? {
            id: banner.media_asset_id,
            url: banner.image_path,
            mediaType: banner.media_type,
            storagePath: banner.media_assets?.storage_path || "",
          }
        : null
    );

    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveBanner(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!title.trim()) {
      setError("Please enter a slide title.");
      return;
    }

    if (!media) {
      setError("Please upload an image or video for this slide.");
      return;
    }

    setSaving(true);

    const bannerData = {
      title: title.trim(),
      subtitle: subtitle.trim() || null,
      image_path: media.url,
      media_type: media.mediaType,
      media_asset_id: media.id,
      button_label: buttonLabel.trim() || null,
      destination_type: destinationType,
      destination_value: destinationValue.trim() || null,
      sort_order: Number(sortOrder) || 0,
      is_active: isActive,
    };

    const result = editingId
      ? await supabase
          .from("banners")
          .update(bannerData)
          .eq("id", editingId)
      : await supabase.from("banners").insert(bannerData);

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }

    setMessage(
      editingId
        ? "Hero slide updated successfully."
        : "Hero slide created successfully."
    );

    resetForm();
    await loadBanners();
    setSaving(false);
  }

  async function deleteBanner(banner: Banner) {
    if (busyAction) return;

    const confirmed = window.confirm(
      `Delete "${banner.title}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setBusyAction(`${banner.id}:delete`);
    setError("");
    setMessage("");

    try {
      const { error: deleteError } = await supabase
        .from("banners")
        .delete()
        .eq("id", banner.id);

      if (deleteError) throw deleteError;

      if (banner.media_asset_id) {
        const { error: assetError } = await supabase
          .from("media_assets")
          .delete()
          .eq("id", banner.media_asset_id);

        if (assetError) throw assetError;

        if (banner.media_assets?.storage_path) {
          const { error: storageError } = await supabase.storage
            .from(banner.media_assets.storage_bucket)
            .remove([banner.media_assets.storage_path]);

          if (storageError) throw storageError;
        }
      }

      setMessage("Hero slide deleted successfully.");
      if (editingId === banner.id) resetForm();
      await loadBanners(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete hero slide.");
    } finally {
      setBusyAction(null);
    }
  }

  async function moveBanner(banner: Banner, direction: -1 | 1) {
    if (busyAction) return;

    const index = banners.findIndex((item) => item.id === banner.id);
    const target = banners[index + direction];

    if (!target) return;

    setBusyAction(`${banner.id}:move`);
    setError("");

    try {
      const firstOrder = target.sort_order;
      const secondOrder = banner.sort_order;

      const { error: firstError } = await supabase
        .from("banners")
        .update({ sort_order: firstOrder })
        .eq("id", banner.id);

      if (firstError) throw firstError;

      const { error: secondError } = await supabase
        .from("banners")
        .update({ sort_order: secondOrder })
        .eq("id", target.id);

      if (secondError) throw secondError;

      await loadBanners(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reorder slides.");
      await loadBanners(false);
    } finally {
      setBusyAction(null);
    }
  }

  async function togglePublished(banner: Banner) {
    if (busyAction) return;

    setBusyAction(`${banner.id}:publish`);
    setError("");
    setMessage("");

    try {
      const { error: updateError } = await supabase
        .from("banners")
        .update({ is_active: !banner.is_active })
        .eq("id", banner.id);

      if (updateError) throw updateError;

      setMessage(banner.is_active ? "Hero slide unpublished." : "Hero slide published.");
      await loadBanners(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update hero slide.");
    } finally {
      setBusyAction(null);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl bg-[#F7F4EC] p-6">
        <p className="text-sm text-[#111111]/60">Loading hero media...</p>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="mx-auto max-w-5xl bg-[#F7F4EC] p-6">
        <p className="text-sm text-red-600">
          {error || "Administrator access required."}
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 bg-[#F7F4EC] p-4 pb-12 text-[#111111] sm:p-6">
      <div>
        <a
          href="/admin"
          className="text-sm font-semibold text-[#25BDB8] transition hover:text-[#111111]"
        >
          ← Back to Dashboard
        </a>

        <h1 className="mt-3 text-2xl font-semibold">
          Hero Media Manager
        </h1>

        <p className="mt-1 text-sm text-[#111111]/65">
          Manage the photos and videos displayed in your homepage hero slider.
        </p>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[
          {
            label: "Total Slides",
            value: banners.length,
            accent: "border-l-[#25BDB8]",
          },
          {
            label: "Published",
            value: banners.filter((banner) => banner.is_active).length,
            accent: "border-l-[#25F4EE]",
          },
          {
            label: "Unpublished",
            value: banners.filter((banner) => !banner.is_active).length,
            accent: "border-l-[#25BDB8]",
          },
          {
            label: "Videos",
            value: banners.filter((banner) => banner.media_type === "video").length,
            accent: "border-l-[#25F4EE]",
          },
        ].map((item) => (
          <div
            key={item.label}
            className={`min-h-[76px] rounded-2xl border border-gray-100 border-l-4 ${item.accent} bg-[#E9FAF8] px-3 py-3 shadow-sm sm:px-4`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-gray-500 sm:text-sm">
                {item.label}
              </p>
              <p className="text-2xl font-extrabold tabular-nums text-[#111111]">
                {item.value.toLocaleString()}
              </p>
            </div>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-[#25BDB8]/20 bg-white p-5">
        <h2 className="text-lg font-semibold">
          {editingId ? "Edit Hero Slide" : "Add New Hero Slide"}
        </h2>

        <form onSubmit={saveBanner} className="mt-5 space-y-5">
          <MediaUpload onUpload={setMedia} />

          {editingId && media && (
            <div className="rounded-xl border border-[#25BDB8]/15 bg-[#F7F4EC] p-3">
              <p className="mb-2 text-xs font-medium text-[#111111]/65">
                Current uploaded media
              </p>

              {media.mediaType === "image" ? (
                <img
                  src={media.url}
                  alt="Current hero media"
                  className="aspect-video w-full rounded-lg object-contain"
                />
              ) : (
                <video
                  src={media.url}
                  controls
                  muted
                  playsInline
                  className="aspect-video w-full rounded-lg bg-black object-contain"
                />
              )}

              <p className="mt-2 text-xs text-[#111111]/60">
                Upload new media above to replace this file.
              </p>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium">
              Slide Title
            </label>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              placeholder="Enter slide title"
              className="w-full rounded-xl border border-[#25BDB8]/30 px-4 py-3 text-sm outline-none focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/30"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Description
            </label>
            <textarea
              value={subtitle}
              onChange={(event) => setSubtitle(event.target.value)}
              rows={3}
              placeholder="Short description for this slide"
              className="w-full rounded-xl border border-[#25BDB8]/30 px-4 py-3 text-sm outline-none focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/30"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Button Text
            </label>
            <input
              value={buttonLabel}
              onChange={(event) => setButtonLabel(event.target.value)}
              placeholder="Shop Now"
              className="w-full rounded-xl border border-[#25BDB8]/30 px-4 py-3 text-sm outline-none focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/30"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Button Destination
            </label>
            <select
              value={destinationType}
              onChange={(event) => {
                setDestinationType(event.target.value);
                const defaults: Record<string, string> = {
                  shop: "/shop",
                  product: "",
                  category: "",
                  page: "/",
                  whatsapp: "https://wa.me/211924199916",
                  external: "",
                };
                setDestinationValue(defaults[event.target.value] || "");
              }}
              className="w-full rounded-xl border border-[#25BDB8]/30 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/30"
            >
              <option value="shop">Shop page</option>
              <option value="product">Product</option>
              <option value="category">Category</option>
              <option value="page">Website page</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="external">External link</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Destination Value
            </label>
            <input
              value={destinationValue}
              onChange={(event) => setDestinationValue(event.target.value)}
              placeholder="/shop or a product/category ID or URL"
              className="w-full rounded-xl border border-[#25BDB8]/30 px-4 py-3 text-sm outline-none focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/30"
            />
            <p className="mt-1 text-xs text-[#111111]/60">
              Enter the destination path, ID or full URL.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Display Order
            </label>
            <input
              type="number"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value)}
              className="w-full rounded-xl border border-[#25BDB8]/30 px-4 py-3 text-sm outline-none focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/30"
            />
          </div>

          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              className="h-4 w-4 accent-[#25BDB8]"
            />
            Publish this slide
          </label>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
              {error}
            </p>
          )}

          {message && (
            <p className="rounded-lg border border-[#25BDB8]/25 bg-[#25F4EE]/20 p-3 text-sm text-[#111111]">
              {message}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#25BDB8] px-5 py-3 text-sm font-semibold text-[#111111] transition hover:bg-[#25F4EE] disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Update Slide"
                  : "Save Slide"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-[#25BDB8]/35 px-5 py-3 text-sm transition hover:bg-[#25F4EE]/20"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Your Hero Slides</h2>
          <span className="text-sm text-[#111111]/60">
            {banners.length} slides
          </span>
        </div>

        {banners.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#25BDB8]/40 bg-white p-8 text-center">
            <p className="font-medium">No hero slides yet</p>
            <p className="mt-1 text-sm text-[#111111]/60">
              Upload your first photo or video using the form above.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {banners.map((banner, index) => (
              <article
                key={banner.id}
                className="overflow-hidden rounded-2xl border border-[#25BDB8]/20 bg-white"
              >
                {banner.image_path &&
                  (banner.media_type === "video" ? (
                    <video
                      src={banner.image_path}
                      controls
                      muted
                      playsInline
                      className="aspect-video w-full bg-black object-contain"
                    />
                  ) : (
                    <img
                      src={banner.image_path}
                      alt={banner.title}
                      className="aspect-video w-full bg-[#F7F4EC] object-contain"
                    />
                  ))}

                <div className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">{banner.title}</h3>
                    <span
                      className={`rounded-full px-3 py-1 text-xs ${
                        banner.is_active
                          ? "bg-[#25BDB8]/15 text-[#111111]"
                          : "bg-[#F7F4EC] text-[#111111]/65"
                      }`}
                    >
                      {banner.is_active ? "Published" : "Unpublished"}
                    </span>
                  </div>

                  {banner.subtitle && (
                    <p className="text-sm text-[#111111]/65">
                      {banner.subtitle}
                    </p>
                  )}

                  <p className="text-xs text-[#111111]/50">
                    {banner.media_type.toUpperCase()} · Order {banner.sort_order}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={index === 0 || busyAction !== null}
                      aria-busy={busyAction === `${banner.id}:move`}
                      onClick={() => moveBanner(banner, -1)}
                      className="rounded-lg border border-[#25BDB8]/30 px-3 py-2 text-xs transition hover:bg-[#25F4EE]/20 disabled:opacity-30"
                    >
                      {busyAction === `${banner.id}:move` ? "Moving..." : "Move Up"}
                    </button>

                    <button
                      type="button"
                      disabled={index === banners.length - 1 || busyAction !== null}
                      aria-busy={busyAction === `${banner.id}:move`}
                      onClick={() => moveBanner(banner, 1)}
                      className="rounded-lg border border-[#25BDB8]/30 px-3 py-2 text-xs transition hover:bg-[#25F4EE]/20 disabled:opacity-30"
                    >
                      {busyAction === `${banner.id}:move` ? "Moving..." : "Move Down"}
                    </button>

                    <button
                      type="button"
                      onClick={() => togglePublished(banner)}
                      disabled={busyAction !== null}
                      aria-busy={busyAction === `${banner.id}:publish`}
                      className="rounded-lg border border-[#25BDB8]/30 px-3 py-2 text-xs transition hover:bg-[#25F4EE]/20 disabled:opacity-50"
                    >
                      {busyAction === `${banner.id}:publish` ? "Updating..." : banner.is_active ? "Unpublish" : "Publish"}
                    </button>

                    <button
                      type="button"
                      onClick={() => editBanner(banner)}
                      className="rounded-lg border border-[#25BDB8]/30 px-3 py-2 text-xs transition hover:bg-[#25F4EE]/20"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteBanner(banner)}
                      disabled={busyAction !== null}
                      aria-busy={busyAction === `${banner.id}:delete`}
                      className="rounded-lg border border-red-200 px-3 py-2 text-xs text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      {busyAction === `${banner.id}:delete` ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
