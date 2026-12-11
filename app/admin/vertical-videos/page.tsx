"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const BUCKET = "health-videos";

type Video = {
  id: string;
  title: string;
  description: string | null;
  captions: string | null;
  video_path: string;
  thumbnail_path: string | null;
  aspect_ratio: string;
  placement: string;
  status: string;
  sort_order: number;
  destination_type: string;
  destination_value: string | null;
  created_at: string;
  previewUrl?: string;
};

type Option = {
  id: string;
  name: string;
  slug: string;
};

const initialForm = {
  title: "",
  description: "",
  captions: "",
  aspect_ratio: "9:16",
  placement: "vertical_feed",
  destination_type: "none",
  destination_value: "",
  status: "draft",
};

export default function VerticalVideoManager() {
  const supabase = useMemo(
    () =>
      createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      ),
    []
  );

  const [videos, setVideos] = useState<Video[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [form, setForm] = useState(initialForm);
  const [file, setFile] = useState<File | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [selectedUpNext, setSelectedUpNext] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadVideos = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from("videos")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (queryError) {
      setError(queryError.message);
      return;
    }

    const rows = (data || []) as Video[];

    const withPreviews = await Promise.all(
      rows.map(async (video) => {
        const { data: signed } = await supabase.storage
          .from(BUCKET)
          .createSignedUrl(video.video_path, 3600);

        return {
          ...video,
          previewUrl: signed?.signedUrl,
        };
      })
    );

    setVideos(withPreviews);
  }, [supabase]);

  useEffect(() => {
    let active = true;

    async function initialize() {
      const { data: authData } = await supabase.auth.getUser();

      if (!authData.user) {
        if (active) {
          setLoading(false);
          setAuthorized(false);
        }
        return;
      }

      const { data: isAdmin, error: adminError } =
        await supabase.rpc("is_active_admin");

      if (adminError || !isAdmin) {
        if (active) {
          setLoading(false);
          setAuthorized(false);
        }
        return;
      }

      if (!active) return;

      setAuthorized(true);

      const [categoryResult, productResult] = await Promise.all([
        supabase.from("categories").select("id,name,slug").order("name"),
        supabase.from("products").select("id,name,slug").order("name"),
      ]);

      if (!active) return;

      if (categoryResult.error) {
        setError(categoryResult.error.message);
      }

      if (productResult.error) {
        setError(productResult.error.message);
      }

      setCategories((categoryResult.data || []) as Option[]);
      setProducts((productResult.data || []) as Option[]);

      await loadVideos();

      if (active) setLoading(false);
    }

    initialize();

    return () => {
      active = false;
    };
  }, [supabase, loadVideos]);

  function updateForm(
    field: keyof typeof initialForm,
    value: string
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function resetForm() {
    setForm(initialForm);
    setFile(null);
    setEditingId(null);
    setSelectedProducts([]);
    setSelectedUpNext([]);
  }

  async function editVideo(video: Video) {
    if (busyAction) return;

    setBusyAction(`edit:${video.id}`);
    setEditingId(video.id);
    setForm({
      title: video.title,
      description: video.description || "",
      captions: video.captions || "",
      aspect_ratio: video.aspect_ratio,
      placement: video.placement,
      destination_type: video.destination_type,
      destination_value: video.destination_value || "",
      status: video.status,
    });

    setFile(null);
    setSelectedProducts([]);
    setSelectedUpNext([]);
    setMessage("");
    setError("");

    try {
      const [productLinks, videoLinks] = await Promise.all([
        supabase
          .from("video_related_products")
          .select("product_id")
          .eq("video_id", video.id)
          .order("sort_order", { ascending: true }),

        supabase
          .from("video_up_next")
          .select("next_video_id")
          .eq("video_id", video.id)
          .order("sort_order", { ascending: true }),
      ]);

      if (productLinks.error || videoLinks.error) {
        throw new Error(
          productLinks.error?.message ||
            videoLinks.error?.message ||
            "Could not load the video selections."
        );
      }

      setSelectedProducts(
        (productLinks.data || []).map((item) => item.product_id)
      );
      setSelectedUpNext(
        (videoLinks.data || []).map((item) => item.next_video_id)
      );

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load video selections.");
    } finally {
      setBusyAction(null);
    }
  }

  async function uploadVideo(selectedFile: File) {
    const extension =
      selectedFile.name.split(".").pop()?.toLowerCase() || "mp4";

    const path = `${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, selectedFile, {
        contentType: selectedFile.type,
        upsert: false,
      });

    if (uploadError) throw uploadError;

    return path;
  }

  async function saveVideoSelections(videoId: string) {
    const [deleteProducts, deleteUpNext] = await Promise.all([
      supabase
        .from("video_related_products")
        .delete()
        .eq("video_id", videoId),

      supabase
        .from("video_up_next")
        .delete()
        .eq("video_id", videoId),
    ]);

    if (deleteProducts.error) throw deleteProducts.error;
    if (deleteUpNext.error) throw deleteUpNext.error;

    if (selectedProducts.length > 0) {
      const { error: productError } = await supabase
        .from("video_related_products")
        .insert(
          selectedProducts.map((productId, index) => ({
            video_id: videoId,
            product_id: productId,
            sort_order: index,
          }))
        );

      if (productError) throw productError;
    }

    if (selectedUpNext.length > 0) {
      const { error: upNextError } = await supabase
        .from("video_up_next")
        .insert(
          selectedUpNext.map((nextVideoId, index) => ({
            video_id: videoId,
            next_video_id: nextVideoId,
            sort_order: index,
          }))
        );

      if (upNextError) throw upNextError;
    }
  }

  function toggleSelection(
    id: string,
    selected: string[],
    setter: (value: string[]) => void
  ) {
    setter(
      selected.includes(id)
        ? selected.filter((item) => item !== id)
        : [...selected, id]
    );
  }

  function moveSelection(
    index: number,
    direction: -1 | 1,
    selected: string[],
    setter: (value: string[]) => void
  ) {
    const target = index + direction;
    if (target < 0 || target >= selected.length) return;

    const updated = [...selected];
    [updated[index], updated[target]] = [updated[target], updated[index]];
    setter(updated);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    let newPath: string | null = null;
    let videoRecordSaved = false;

    try {
      if (!form.title.trim()) {
        throw new Error("Please enter a video title.");
      }

      if (!editingId && !file) {
        throw new Error("Please select a video file.");
      }

      if (file) {
        if (!file.type.startsWith("video/")) {
          throw new Error("Please select a valid video file.");
        }

        if (file.size > 500 * 1024 * 1024) {
          throw new Error("The video must be smaller than 500 MB.");
        }

        newPath = await uploadVideo(file);
      }

      const destinationValue =
        form.destination_type === "none"
          ? null
          : form.destination_value || null;

      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        captions: form.captions.trim() || null,
        aspect_ratio: form.aspect_ratio,
        placement: form.placement,
        destination_type: form.destination_type,
        destination_value: destinationValue,
        status: form.status,
        ...(newPath ? { video_path: newPath } : {}),
        updated_at: new Date().toISOString(),
      };

      let savedVideoId = editingId;

      if (editingId) {
        const oldVideo = videos.find((video) => video.id === editingId);

        const { error: updateError } = await supabase
          .from("videos")
          .update(payload)
          .eq("id", editingId);

        if (updateError) throw updateError;

        videoRecordSaved = true;

        if (newPath && oldVideo?.video_path) {
          await supabase.storage
            .from(BUCKET)
            .remove([oldVideo.video_path]);
        }
      } else {
        const { data: lastVideo } = await supabase
          .from("videos")
          .select("sort_order")
          .order("sort_order", { ascending: false })
          .limit(1)
          .maybeSingle();

        const { data: insertedVideo, error: insertError } = await supabase
          .from("videos")
          .insert({
            ...payload,
            video_path: newPath,
            sort_order: (lastVideo?.sort_order ?? -1) + 1,
          })
          .select("id")
          .single();

        if (insertError) throw insertError;

        savedVideoId = insertedVideo.id;
        videoRecordSaved = true;
      }

      if (!savedVideoId) {
        throw new Error("The video was saved, but its ID could not be found.");
      }

      await saveVideoSelections(savedVideoId);

      setMessage(
        editingId
          ? "Video and its product/video selections updated successfully."
          : "Video uploaded with its product/video selections successfully."
      );

      resetForm();
      await loadVideos();
    } catch (err) {
      if (newPath && !videoRecordSaved) {
        await supabase.storage.from(BUCKET).remove([newPath]);
      }

      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(id: string, status: string) {
    if (busyAction) return;

    setBusyAction(`${id}:status`);
    setError("");
    setMessage("");

    try {
      const { error: updateError } = await supabase
        .from("videos")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", id);

      if (updateError) throw updateError;

      setMessage(`Video status changed to ${status}.`);
      await loadVideos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update video status.");
    } finally {
      setBusyAction(null);
    }
  }

  async function deleteVideo(video: Video) {
    if (busyAction) return;
    if (!window.confirm(`Delete "${video.title}" permanently?`)) return;

    setBusyAction(`${video.id}:delete`);
    setError("");
    setMessage("");

    try {
      const { error: deleteError } = await supabase
        .from("videos")
        .delete()
        .eq("id", video.id);

      if (deleteError) throw deleteError;

      const { error: storageError } = await supabase.storage
        .from(BUCKET)
        .remove([video.video_path]);

      if (storageError) {
        setError(`Video record deleted, but its stored file could not be removed: ${storageError.message}`);
      }

      setMessage("Video deleted successfully.");
      if (editingId === video.id) resetForm();
      await loadVideos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete video.");
    } finally {
      setBusyAction(null);
    }
  }

  async function moveVideo(video: Video, direction: -1 | 1) {
    if (busyAction) return;

    const index = videos.findIndex((item) => item.id === video.id);
    const other = videos[index + direction];

    if (!other) return;

    setBusyAction(`${video.id}:move`);
    setError("");

    try {
      const firstOrder = video.sort_order;
      const secondOrder = other.sort_order;

      const firstUpdate = await supabase
        .from("videos")
        .update({ sort_order: secondOrder })
        .eq("id", video.id);

      if (firstUpdate.error) throw firstUpdate.error;

      const secondUpdate = await supabase
        .from("videos")
        .update({ sort_order: firstOrder })
        .eq("id", other.id);

      if (secondUpdate.error) throw secondUpdate.error;

      await loadVideos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reorder videos.");
      await loadVideos();
    } finally {
      setBusyAction(null);
    }
  }

  const availableUpNext = videos.filter(
    (video) =>
      video.status === "published" && video.id !== editingId
  );

  const selectedProductDetails = selectedProducts
    .map((id) => products.find((product) => product.id === id))
    .filter((item): item is Option => Boolean(item));

  const selectedVideoDetails = selectedUpNext
    .map((id) => videos.find((video) => video.id === id))
    .filter((item): item is Video => Boolean(item));

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F7F4EC] p-8 text-center text-gray-500">
        Loading video manager...
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="min-h-screen bg-[#F7F4EC] p-8 text-center">
        <h1 className="text-2xl font-semibold">Access restricted</h1>
        <p className="mt-2 text-sm text-gray-500">
          Please sign in with an active Health Focus administrator account.
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7F4EC] text-[#111111]">
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-[#25BDB8]">
              Health Focus · Administration
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
              Vertical Video Manager
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              Upload and manage your promotional video content.
            </p>
          </div>

          <a
            href="/admin"
            className="inline-flex w-fit items-center rounded-full border border-[#25BDB8]/30 bg-white px-5 py-3 text-sm font-semibold text-[#25BDB8] transition hover:border-[#25BDB8] hover:bg-[#25F4EE]/10 hover:text-[#111111]"
          >
            ← Admin Dashboard
          </a>
        </header>

        <section className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {[
            {
              label: "Total Videos",
              value: videos.length,
              accent: "border-l-[#25BDB8]",
            },
            {
              label: "Published",
              value: videos.filter((video) => video.status === "published").length,
              accent: "border-l-[#25F4EE]",
            },
            {
              label: "Drafts",
              value: videos.filter((video) => video.status === "draft").length,
              accent: "border-l-[#25BDB8]",
            },
            {
              label: "Hidden / Archived",
              value: videos.filter((video) =>
                video.status === "hidden" || video.status === "archived"
              ).length,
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

        {message && (
          <div className="mt-6 rounded-xl border border-[#25BDB8]/30 bg-white px-4 py-3 text-sm text-[#25BDB8]">
            {message}
          </div>
        )}

        {error && (
          <div className="mt-6 rounded-xl border border-red-200 bg-white px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        <section className="mt-8 rounded-3xl border border-gray-100 bg-white p-5 shadow-sm sm:p-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#25BDB8]">
                {editingId ? "Edit video" : "New promotional video"}
              </p>
              <h2 className="mt-1 text-xl font-semibold">
                {editingId ? "Update video details" : "Upload a video"}
              </h2>
            </div>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-sm font-medium text-gray-500 hover:text-black"
              >
                Cancel editing
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium">
                Video file {editingId && "(optional when editing)"}
              </label>
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={(event) =>
                  setFile(event.target.files?.[0] || null)
                }
                className="block w-full rounded-xl border border-gray-200 bg-[#F7F4EC] p-3 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-[#25BDB8] file:px-4 file:py-2 file:font-medium file:text-[#111111]"
              />
              <p className="mt-2 text-xs text-gray-400">
                MP4, WebM or MOV · Maximum 500 MB
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Video title *
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(event) => updateForm("title", event.target.value)}
                  placeholder="Enter video title"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Aspect ratio
                </label>
                <select
                  value={form.aspect_ratio}
                  onChange={(event) =>
                    updateForm("aspect_ratio", event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
                >
                  <option value="9:16">9:16 · Vertical</option>
                  <option value="16:9">16:9 · Landscape</option>
                  <option value="1:1">1:1 · Square</option>
                  <option value="original">Original</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Description
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(event) =>
                  updateForm("description", event.target.value)
                }
                placeholder="Write a short video description"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Captions
              </label>
              <textarea
                rows={3}
                value={form.captions}
                onChange={(event) =>
                  updateForm("captions", event.target.value)
                }
                placeholder="Enter captions or spoken text for this video"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Where should it appear?
                </label>
                <select
                  value={form.placement}
                  onChange={(event) =>
                    updateForm("placement", event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
                >
                  <option value="vertical_feed">Vertical video feed</option>
                  <option value="standard">Standard video section</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Publication status
                </label>
                <select
                  value={form.status}
                  onChange={(event) => updateForm("status", event.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="hidden">Hidden</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Link destination
                </label>
                <select
                  value={form.destination_type}
                  onChange={(event) => {
                    setForm((current) => ({
                      ...current,
                      destination_type: event.target.value,
                      destination_value: "",
                    }));
                  }}
                  className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
                >
                  <option value="none">No link</option>
                  <option value="product">Product</option>
                  <option value="category">Category</option>
                  <option value="url">External URL</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  {form.destination_type === "product"
                    ? "Choose product"
                    : form.destination_type === "category"
                      ? "Choose category"
                      : form.destination_type === "url"
                        ? "Enter URL"
                        : "Destination"}
                </label>

                {form.destination_type === "product" && (
                  <select
                    value={form.destination_value}
                    onChange={(event) =>
                      updateForm("destination_value", event.target.value)
                    }
                    className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
                  >
                    <option value="">Select a product</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.slug}>
                        {product.name}
                      </option>
                    ))}
                  </select>
                )}

                {form.destination_type === "category" && (
                  <select
                    value={form.destination_value}
                    onChange={(event) =>
                      updateForm("destination_value", event.target.value)
                    }
                    className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
                  >
                    <option value="">Select a category</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.slug}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                )}

                {form.destination_type === "url" && (
                  <input
                    type="url"
                    value={form.destination_value}
                    onChange={(event) =>
                      updateForm("destination_value", event.target.value)
                    }
                    placeholder="https://example.com"
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
                  />
                )}

                {form.destination_type === "none" && (
                  <div className="rounded-xl border border-gray-100 bg-[#F7F4EC] px-4 py-3 text-sm text-gray-400">
                    No destination selected
                  </div>
                )}
              </div>
            </div>

            {/* RELATED PRODUCTS */}
            <section className="rounded-2xl border border-gray-200 p-4 sm:p-5">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#25BDB8]">
                    Video recommendations
                  </p>
                  <h3 className="mt-1 text-lg font-semibold">
                    Related Products
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    Choose products to display beside this video.
                  </p>
                </div>
                <span className="w-fit rounded-full bg-[#25BDB8]/15 px-3 py-1 text-xs font-semibold text-[#25BDB8]">
                  {selectedProducts.length} selected
                </span>
              </div>

              <div className="mt-4">
                <input
                  type="search"
                  placeholder="Search products..."
                  onChange={(event) => {
                    const query = event.target.value.toLowerCase();
                    document
                      .querySelectorAll<HTMLElement>("[data-product-option]")
                      .forEach((element) => {
                        element.hidden = !element.dataset.productOption?.includes(query);
                      });
                  }}
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
                />
              </div>

              <div className="mt-3 max-h-64 space-y-2 overflow-y-auto rounded-xl bg-[#F7F4EC] p-3">
                {products.length === 0 ? (
                  <p className="p-3 text-sm text-gray-500">
                    No products found. Add products in Product Manager first.
                  </p>
                ) : (
                  products.map((product) => (
                    <label
                      key={product.id}
                      data-product-option={`${product.name} ${product.slug}`.toLowerCase()}
                      className="flex cursor-pointer items-center gap-3 rounded-xl bg-white p-3 transition hover:border-[#25BDB8]"
                    >
                      <input
                        type="checkbox"
                        checked={selectedProducts.includes(product.id)}
                        onChange={() =>
                          toggleSelection(
                            product.id,
                            selectedProducts,
                            setSelectedProducts
                          )
                        }
                        className="h-4 w-4 accent-[#25BDB8]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {product.name}
                        </span>
                        <span className="block truncate text-xs text-gray-400">
                          {product.slug}
                        </span>
                      </span>
                      {selectedProducts.includes(product.id) && (
                        <span className="text-xs font-semibold text-[#25BDB8]">
                          Selected
                        </span>
                      )}
                    </label>
                  ))
                )}
              </div>

              {selectedProductDetails.length > 0 && (
                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Selected products
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedProductDetails.map((product) => (
                      <span
                        key={product.id}
                        className="rounded-full border border-[#25BDB8]/30 bg-[#25BDB8]/10 px-3 py-2 text-xs font-medium text-[#117E7A]"
                      >
                        {product.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* UP NEXT VIDEOS */}
            <section className="rounded-2xl border border-gray-200 p-4 sm:p-5">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#25BDB8]">
                    Video navigation
                  </p>
                  <h3 className="mt-1 text-lg font-semibold">
                    Up Next Videos
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    Select and arrange the videos customers can watch next.
                  </p>
                </div>
                <span className="w-fit rounded-full bg-[#25BDB8]/15 px-3 py-1 text-xs font-semibold text-[#25BDB8]">
                  {selectedUpNext.length} selected
                </span>
              </div>

              <div className="mt-4 max-h-64 space-y-2 overflow-y-auto rounded-xl bg-[#F7F4EC] p-3">
                {availableUpNext.length === 0 ? (
                  <p className="p-3 text-sm text-gray-500">
                    No other published videos are available yet. Publish another video to add it here.
                  </p>
                ) : (
                  availableUpNext.map((video) => (
                    <label
                      key={video.id}
                      className="flex cursor-pointer items-center gap-3 rounded-xl bg-white p-3 transition hover:border-[#25BDB8]"
                    >
                      <input
                        type="checkbox"
                        checked={selectedUpNext.includes(video.id)}
                        onChange={() =>
                          toggleSelection(
                            video.id,
                            selectedUpNext,
                            setSelectedUpNext
                          )
                        }
                        className="h-4 w-4 accent-[#25BDB8]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {video.title}
                        </span>
                        <span className="block text-xs text-gray-400">
                          {video.aspect_ratio} · Published
                        </span>
                      </span>
                      {selectedUpNext.includes(video.id) && (
                        <span className="text-xs font-semibold text-[#25BDB8]">
                          Selected
                        </span>
                      )}
                    </label>
                  ))
                )}
              </div>

              {selectedVideoDetails.length > 0 && (
                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Playlist order · First appears at the top
                  </p>
                  <div className="space-y-2">
                    {selectedVideoDetails.map((video, index) => (
                      <div
                        key={video.id}
                        className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white p-3"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#25BDB8]/15 text-xs font-semibold text-[#25BDB8]">
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">
                          {video.title}
                        </span>
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() =>
                            moveSelection(
                              index,
                              -1,
                              selectedUpNext,
                              setSelectedUpNext
                            )
                          }
                          className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs disabled:opacity-30"
                          aria-label="Move video up"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={index === selectedVideoDetails.length - 1}
                          onClick={() =>
                            moveSelection(
                              index,
                              1,
                              selectedUpNext,
                              setSelectedUpNext
                            )
                          }
                          className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs disabled:opacity-30"
                          aria-label="Move video down"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            toggleSelection(
                              video.id,
                              selectedUpNext,
                              setSelectedUpNext
                            )
                          }
                          className="rounded-lg border border-red-100 px-2.5 py-1.5 text-xs text-red-600"
                          aria-label="Remove video"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <p className="mt-3 text-xs leading-5 text-gray-400">
                If you leave this list empty, the storefront can use its automatic Up Next recommendations.
              </p>
            </section>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-full bg-[#25BDB8] px-6 py-3.5 text-sm font-semibold text-[#111111] transition hover:bg-[#25F4EE] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {saving
                ? "Saving video and selections..."
                : editingId
                  ? "Save changes"
                  : "Upload and save video"}
            </button>
          </form>
        </section>

        <section className="mt-10">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#25BDB8]">
                Your content
              </p>
              <h2 className="mt-1 text-2xl font-semibold">
                Manage videos
              </h2>
            </div>
            <span className="text-sm text-gray-500">
              {videos.length} {videos.length === 1 ? "video" : "videos"}
            </span>
          </div>

          {videos.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center">
              <h3 className="font-semibold">No videos uploaded yet</h3>
              <p className="mt-2 text-sm text-gray-500">
                Your uploaded promotional videos will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {videos.map((video, index) => (
                <article
                  key={video.id}
                  className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm"
                >
                  <div className="relative aspect-[9/12] bg-[#111111]">
                    {video.previewUrl ? (
                      <video
                        src={video.previewUrl}
                        controls
                        preload="metadata"
                        playsInline
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-white/60">
                        Preview unavailable
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-black/70 px-3 py-1 text-xs font-medium text-white">
                      {video.status}
                    </span>
                  </div>

                  <div className="p-5">
                    <h3 className="font-semibold">{video.title}</h3>
                    <p className="mt-1 text-xs text-gray-500">
                      {video.aspect_ratio} · {video.placement === "vertical_feed" ? "Vertical feed" : "Standard section"}
                    </p>

                    {video.description && (
                      <p className="mt-3 line-clamp-2 text-sm text-gray-500">
                        {video.description}
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => editVideo(video)}
                        disabled={busyAction !== null}
                        aria-busy={busyAction === `edit:${video.id}`}
                        className="rounded-full border border-gray-200 px-3 py-2 text-xs font-medium hover:border-[#25BDB8] disabled:opacity-50"
                      >
                        {busyAction === `edit:${video.id}` ? "Loading..." : "Edit"}
                      </button>

                      <button
                        type="button"
                        disabled={index === 0 || busyAction !== null}
                        aria-busy={busyAction === `${video.id}:move`}
                        onClick={() => moveVideo(video, -1)}
                        className="rounded-full border border-gray-200 px-3 py-2 text-xs font-medium disabled:opacity-30"
                      >
                        {busyAction === `${video.id}:move` ? "Moving..." : "Move up"}
                      </button>

                      <button
                        type="button"
                        disabled={index === videos.length - 1 || busyAction !== null}
                        aria-busy={busyAction === `${video.id}:move`}
                        onClick={() => moveVideo(video, 1)}
                        className="rounded-full border border-gray-200 px-3 py-2 text-xs font-medium disabled:opacity-30"
                      >
                        {busyAction === `${video.id}:move` ? "Moving..." : "Move down"}
                      </button>

                      {video.status !== "published" ? (
                        <button
                          type="button"
                          onClick={() => changeStatus(video.id, "published")}
                          disabled={busyAction !== null}
                          aria-busy={busyAction === `${video.id}:status`}
                          className="rounded-full bg-[#25BDB8]/15 px-3 py-2 text-xs font-semibold text-[#25BDB8] disabled:opacity-50"
                        >
                          {busyAction === `${video.id}:status` ? "Updating..." : "Publish"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => changeStatus(video.id, "hidden")}
                          disabled={busyAction !== null}
                          aria-busy={busyAction === `${video.id}:status`}
                          className="rounded-full bg-gray-100 px-3 py-2 text-xs font-medium disabled:opacity-50"
                        >
                          {busyAction === `${video.id}:status` ? "Updating..." : "Hide"}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => changeStatus(video.id, "archived")}
                        disabled={busyAction !== null}
                        aria-busy={busyAction === `${video.id}:status`}
                        className="rounded-full border border-gray-200 px-3 py-2 text-xs font-medium disabled:opacity-50"
                      >
                        {busyAction === `${video.id}:status` ? "Updating..." : "Archive"}
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteVideo(video)}
                        disabled={busyAction !== null}
                        aria-busy={busyAction === `${video.id}:delete`}
                        className="rounded-full border border-red-100 px-3 py-2 text-xs font-medium text-red-600 disabled:opacity-50"
                      >
                        {busyAction === `${video.id}:delete` ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
