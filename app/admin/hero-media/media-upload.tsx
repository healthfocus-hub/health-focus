"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

export type HeroMediaUploadResult = {
  id: string;
  url: string;
  mediaType: "image" | "video";
  storagePath: string;
};

type MediaUploadProps = {
  onUpload: (media: HeroMediaUploadResult | null) => void;
};

const BUCKET = "hero-media";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;

const ALLOWED_IMAGES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export default function MediaUpload({ onUpload }: MediaUploadProps) {
  const supabase = useMemo(
    () =>
      createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      ),
    []
  );

  const inputRef = useRef<HTMLInputElement>(null);

  const [preview, setPreview] = useState("");
  const [mediaType, setMediaType] = useState<"image" | "video">("image");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    return () => {
      if (preview.startsWith("blob:")) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  function resetInput() {
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleRemove() {
    setPreview("");
    setError("");
    setSuccess("");
    onUpload(null);
    resetInput();
  }

  async function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    setError("");
    setSuccess("");
    onUpload(null);

    if (!file) return;

    const isImage = ALLOWED_IMAGES.includes(file.type);
    const isVideo = file.type === "video/mp4";

    if (!isImage && !isVideo) {
      setError("Please select JPG, PNG, WEBP or MP4 media.");
      resetInput();
      return;
    }

    if (isImage && file.size > MAX_IMAGE_SIZE) {
      setError("Images must not exceed 5 MB.");
      resetInput();
      return;
    }

    if (isVideo && file.size > MAX_VIDEO_SIZE) {
      setError("Videos must not exceed 50 MB.");
      resetInput();
      return;
    }

    const type = isImage ? "image" : "video";
    setMediaType(type);

    if (preview.startsWith("blob:")) {
      URL.revokeObjectURL(preview);
    }

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    setUploading(true);

    let uploadedPath = "";

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Please sign in as an administrator.");
      }

      const extension = isVideo
        ? "mp4"
        : file.type === "image/png"
          ? "png"
          : file.type === "image/webp"
            ? "webp"
            : "jpg";

      uploadedPath = `${user.id}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(uploadedPath, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data: asset, error: assetError } = await supabase
        .from("media_assets")
        .insert({
          storage_bucket: BUCKET,
          storage_path: uploadedPath,
          media_type: type,
          original_filename: file.name,
          mime_type: file.type,
          size_bytes: file.size,
          created_by: user.id,
        })
        .select("id")
        .single();

      if (assetError) {
        await supabase.storage.from(BUCKET).remove([uploadedPath]);
        uploadedPath = "";
        throw assetError;
      }

      const { data } = supabase.storage
        .from(BUCKET)
        .getPublicUrl(uploadedPath);

      onUpload({
        id: asset.id,
        url: data.publicUrl,
        mediaType: type,
        storagePath: uploadedPath,
      });

      setSuccess(
        `${type === "image" ? "Image" : "Video"} uploaded successfully.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Upload failed. Please try again."
      );
      onUpload(null);
    } finally {
      setUploading(false);
      resetInput();
    }
  }

  return (
    <div>
      <label className="text-sm font-medium">
        Hero Slider Media
      </label>

      <p className="mt-1 text-xs text-[#111111]/60">
        Choose a 16:9 image or MP4 video.
      </p>

      <div className="mt-3 rounded-2xl border border-dashed border-[#25BDB8]/40 bg-[#F7F4EC] p-5">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,video/mp4"
          onChange={handleFileChange}
          disabled={uploading}
          className="block w-full text-sm text-[#111111]/75 file:mr-4 file:rounded-lg file:border-0 file:bg-[#25BDB8] file:px-4 file:py-2 file:text-sm file:font-semibold file:text-[#111111] file:transition file:hover:bg-[#25F4EE] disabled:opacity-50"
        />

        {preview && (
          <div className="relative mt-5">
            {mediaType === "image" ? (
              <img
                src={preview}
                alt="Hero media preview"
                className="aspect-video w-full rounded-xl border border-[#25BDB8]/20 bg-white object-contain"
              />
            ) : (
              <video
                src={preview}
                controls
                muted
                playsInline
                className="aspect-video w-full rounded-xl bg-black object-contain"
              />
            )}

            <button
              type="button"
              onClick={handleRemove}
              disabled={uploading}
              className="absolute right-2 top-2 rounded-lg border border-[#25BDB8]/20 bg-white px-3 py-2 text-xs font-medium text-[#111111] shadow-sm transition hover:bg-[#25F4EE] disabled:opacity-50"
            >
              Clear selection
            </button>
          </div>
        )}

        {uploading && (
          <p className="mt-3 text-sm font-medium text-[#25BDB8]">
            Uploading media...
          </p>
        )}

        {error && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {error}
          </p>
        )}

        {success && (
          <p className="mt-3 rounded-lg border border-[#25BDB8]/25 bg-[#25F4EE]/20 p-3 text-sm text-[#111111]">
            {success}
          </p>
        )}
      </div>
    </div>
  );
}
