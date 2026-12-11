"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import CategoryMenu from "@/app/components/category-menu";
import ProductSearch from "@/app/components/product-search";

type Category = {
  id: string;
  name: string;
  slug: string;
};

type Product = {
  id: string;
  name: string;
  slug: string;
  category_id: string | null;
  price: number;
  currency: string;
  image_path: string | null;
  image_alt_text?: string | null;
};

type Video = {
  id: string;
  title: string;
  description: string | null;
  captions: string | null;
  destination_type: string | null;
  destination_value: string | null;
  thumbnail_path?: string | null;
  thumbnail_url?: string | null;
};

type VideoComment = {
  id: string;
  video_id: string;
  visitor_id: string;
  display_name: string;
  comment: string;
  created_at: string;
  parent_comment_id: string | null;
  is_owner: boolean;
  like_count: number;
  liked: boolean;
  replies?: VideoComment[];
};

type Props = {
  videos: Video[];
  categories: Category[];
  products: Product[];
};

function VideoCard({
  video,
  active,
  product,
}: {
  video: Video;
  active: boolean;
  product?: Product;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [visitorId, setVisitorId] = useState("");
  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(0);
  const [likeSending, setLikeSending] = useState(false);
  const likeRequestInFlight = useRef(false);
  const [views, setViews] = useState(0);
  const [shares, setShares] = useState(0);
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [commentText, setCommentText] = useState("");
  const [commentSending, setCommentSending] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replySending, setReplySending] = useState(false);
  const [commentActionId, setCommentActionId] = useState<string | null>(null);
  const [engagementError, setEngagementError] = useState("");
  const [shareMessage, setShareMessage] = useState("");

  useEffect(() => {
    let id = localStorage.getItem("health-focus-visitor-id");

    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("health-focus-visitor-id", id);
    }

    setVisitorId(id);
  }, []);

  useEffect(() => {
    if (!active || !visitorId) return;

    let cancelled = false;

    async function loadEngagement() {
      try {
        await fetch(`/api/videos/${video.id}/engagement`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "view",
            visitor_id: visitorId,
          }),
        });

        const response = await fetch(
          `/api/videos/${video.id}/engagement?visitor_id=${visitorId}`,
          { cache: "no-store" }
        );

        if (!response.ok) throw new Error("Unable to load engagement.");

        const data = await response.json();

        if (!cancelled) {
          setLikes(data.likes ?? 0);
          setViews(data.views ?? 0);
          setShares(data.shares ?? 0);
          setLiked(data.liked ?? false);
          setIsAdmin(data.is_admin === true);
          setComments(data.comments ?? []);
        }
      } catch {
        if (!cancelled) {
          setEngagementError("Engagement data is temporarily unavailable.");
        }
      }
    }

    loadEngagement();

    return () => {
      cancelled = true;
    };
  }, [active, visitorId, video.id]);

  async function toggleLike() {
    if (!visitorId || likeRequestInFlight.current) return;

    likeRequestInFlight.current = true;
    setLikeSending(true);

    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikes((count) => Math.max(0, count + (nextLiked ? 1 : -1)));

    try {
      const response = await fetch(`/api/videos/${video.id}/engagement`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "like",
          liked: nextLiked,
          visitor_id: visitorId,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to update like.");

      setLiked(data.liked);
      setLikes(data.likes);
    } catch {
      setLiked(!nextLiked);
      setLikes((count) => Math.max(0, count + (nextLiked ? -1 : 1)));
    } finally {
      likeRequestInFlight.current = false;
      setLikeSending(false);
    }
  }

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!visitorId || commentSending) return;

    setCommentSending(true);
    setEngagementError("");

    try {
      const response = await fetch(`/api/videos/${video.id}/engagement`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "comment",
          visitor_id: visitorId,
          display_name: displayName,
          comment: commentText,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to submit comment.");

      setCommentText("");
      const refresh = await fetch(
        `/api/videos/${video.id}/engagement?visitor_id=${visitorId}`,
        { cache: "no-store" }
      );
      if (refresh.ok) {
        const latest = await refresh.json();
        setComments(latest.comments ?? []);
        setIsAdmin(latest.is_admin === true);
      }
    } catch (error) {
      setEngagementError(
        error instanceof Error ? error.message : "Unable to submit comment."
      );
    } finally {
      setCommentSending(false);
    }
  }

  async function refreshComments() {
    if (!visitorId) return;

    const response = await fetch(
      `/api/videos/${video.id}/engagement?visitor_id=${visitorId}`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error("Unable to refresh comments.");
    }

    const data = await response.json();
    setComments(data.comments ?? []);
    setIsAdmin(data.is_admin === true);
  }

  async function submitReply(event: FormEvent<HTMLFormElement>, parentId: string) {
    event.preventDefault();
    if (!visitorId || replySending) return;

    if (!isAdmin && displayName.trim().length < 2) {
      setEngagementError("Please enter your name before replying.");
      return;
    }

    setReplySending(true);
    setEngagementError("");

    try {
      const response = await fetch(`/api/videos/${video.id}/engagement`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isAdmin
            ? {
                action: "owner_reply",
                parent_comment_id: parentId,
                comment: replyText,
              }
            : {
                action: "reply",
                visitor_id: visitorId,
                display_name: displayName,
                parent_comment_id: parentId,
                comment: replyText,
              }
        ),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to send reply.");
      }

      setReplyText("");
      setReplyingTo(null);
      await refreshComments();
    } catch (error) {
      setEngagementError(
        error instanceof Error ? error.message : "Unable to send reply."
      );
    } finally {
      setReplySending(false);
    }
  }

  async function toggleCommentLike(item: VideoComment) {
    if (!visitorId || commentActionId) return;

    setCommentActionId(item.id);
    setEngagementError("");

    try {
      const response = await fetch(`/api/videos/${video.id}/engagement`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "comment_like",
          comment_id: item.id,
          visitor_id: visitorId,
          liked: !item.liked,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to update comment like.");
      }

      await refreshComments();
    } catch (error) {
      setEngagementError(
        error instanceof Error ? error.message : "Unable to update like."
      );
    } finally {
      setCommentActionId(null);
    }
  }

  async function deleteComment(commentId: string) {
    if (!isAdmin || commentActionId) return;

    const confirmed = window.confirm(
      "Delete this comment? Any replies to it will also be deleted."
    );
    if (!confirmed) return;

    setCommentActionId(commentId);
    setEngagementError("");

    try {
      const response = await fetch(`/api/videos/${video.id}/engagement`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete_comment",
          comment_id: commentId,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to delete comment.");
      }

      await refreshComments();
    } catch (error) {
      setEngagementError(
        error instanceof Error ? error.message : "Unable to delete comment."
      );
    } finally {
      setCommentActionId(null);
    }
  }

  async function shareVideo() {
    if (!visitorId) return;

    const url = `${window.location.origin}/#video-${video.id}`;

    async function recordShare() {
      const response = await fetch(
        `/api/videos/${video.id}/engagement`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "share",
            visitor_id: visitorId,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to record share.");
      }

      setShares(data.shares ?? 0);
    }

    try {
      if (navigator.share) {
        await navigator.share({
          title: video.title,
          text: video.description || "Watch this video on Health Focus.",
          url,
        });

        await recordShare();
        setShareMessage("Shared");
      } else {
        await navigator.clipboard.writeText(url);
        await recordShare();
        setShareMessage("Link copied");
      }

      window.setTimeout(() => setShareMessage(""), 2000);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }

      console.error("Video sharing failed:", error);
      setShareMessage("Unable to share");
      window.setTimeout(() => setShareMessage(""), 2500);
    }
  }

  useEffect(() => {
    if (!active) {
      videoRef.current?.pause();
      setPlaying(false);
      return;
    }

    let cancelled = false;

    async function loadVideo() {
      setLoading(true);
      setError(false);

      try {
        const response = await fetch(
          `/api/videos/${video.id}/playback`,
          { cache: "no-store" }
        );

        if (!response.ok) throw new Error("Playback unavailable");

        const data = await response.json();

        if (!cancelled) setVideoUrl(data.url);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadVideo();

    return () => {
      cancelled = true;
    };
  }, [active, video.id]);

  useEffect(() => {
    const element = videoRef.current;
    if (!element || !videoUrl) return;

    if (active) {
      element.muted = muted;
      element.play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    } else {
      element.pause();
      setPlaying(false);
    }
  }, [active, videoUrl, muted]);

  function togglePlayback() {
    const element = videoRef.current;
    if (!element) return;

    if (element.paused) {
      element.play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    } else {
      element.pause();
      setPlaying(false);
    }
  }

  const destination =
    video.destination_type === "product"
      ? `/products/${video.destination_value}`
      : video.destination_type === "category"
        ? `/shop/${video.destination_value}`
        : video.destination_type === "url"
          ? video.destination_value || "/shop"
          : "/shop";

  const external = video.destination_type === "url";

  const actionLabel =
    video.destination_type === "product"
      ? "View Product"
      : video.destination_type === "category"
        ? "Explore Category"
        : video.destination_type === "url"
          ? "Learn More"
          : "Explore Shop";

  return (
    <article
      data-video-id={video.id}
      id={`video-${video.id}`}
      className="relative mx-auto h-[100dvh] w-screen shrink-0 snap-start overflow-hidden bg-black md:h-[min(78svh,760px)] md:w-full md:max-w-[430px] md:aspect-[9/16] md:rounded-2xl md:shadow-xl"
    >
      {videoUrl && (
        <video
          ref={videoRef}
          src={videoUrl}
          className="absolute inset-0 h-full w-full object-cover"
          playsInline
          loop
          muted={muted}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setError(true)}
        />
      )}

      {!videoUrl && (
        <div className="absolute inset-0 flex items-center justify-center bg-neutral-900 text-center text-white">
          <p className="text-sm">
            {loading
              ? "Loading video..."
              : error
                ? "Video unavailable"
                : "Preparing video..."}
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={togglePlayback}
        aria-label={playing ? "Pause video" : "Play video"}
        className="absolute inset-0 z-10 flex items-center justify-center"
      >
        {!playing && videoUrl && (
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/50 text-2xl text-white backdrop-blur-sm">
            ▶
          </span>
        )}
      </button>

      <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-black/85 via-transparent to-black/35" />

      {/* Comments, replies and moderation */}
      {commentsOpen && (
        <div className="absolute bottom-20 left-3 right-16 z-50 flex max-h-[55%] md:max-h-[80%] flex-col overflow-hidden rounded-2xl bg-white text-[#111111] shadow-2xl md:bottom-5 md:left-auto md:right-16 md:w-[280px]">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <h3 className="text-sm font-bold">
              Comments ({comments.reduce((total, item) => total + 1 + (item.replies?.length ?? 0), 0)})
            </h3>
            <button
              type="button"
              onClick={() => setCommentsOpen(false)}
              aria-label="Close comments"
              className="text-xl text-gray-500"
            >
              ×
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 md:max-h-[180px]">
            {comments.length === 0 ? (
              <p className="py-5 text-center text-xs text-gray-500">
                Be the first to comment.
              </p>
            ) : (
              comments.map((item) => (
                <div key={item.id} className="border-b border-gray-100 pb-3">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold">{item.display_name}</p>
                    {item.is_owner && (
                      <span className="rounded-full bg-[#25F4EE]/30 px-2 py-0.5 text-[9px] font-bold text-[#087D79]">
                        Health Focus
                      </span>
                    )}
                  </div>

                  <p className="mt-1 whitespace-pre-wrap break-words text-xs text-gray-700">
                    {item.comment}
                  </p>
                  <p className="mt-1 text-[10px] text-gray-400">
                    {new Date(item.created_at).toLocaleString()}
                  </p>

                  <div className="mt-2 flex items-center gap-4">
                    <button
                      type="button"
                      disabled={commentActionId === item.id}
                      onClick={() => toggleCommentLike(item)}
                      className={`text-[10px] font-semibold ${item.liked ? "text-[#168F8B]" : "text-gray-500"}`}
                    >
                      {item.liked ? "♥ Liked" : "♡ Like"} · {item.like_count ?? 0}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingTo(replyingTo === item.id ? null : item.id);
                        setReplyText("");
                        setEngagementError("");
                      }}
                      className="text-[10px] font-semibold text-[#168F8B]"
                    >
                      Reply
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={commentActionId === item.id}
                        onClick={() => deleteComment(item.id)}
                        className="text-[10px] font-semibold text-red-600"
                      >
                        Delete
                      </button>
                    )}
                  </div>

                  {item.replies?.map((reply) => (
                    <div key={reply.id} className="ml-3 mt-3 border-l-2 border-[#25BDB8]/40 pl-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-bold">{reply.display_name}</p>
                        {reply.is_owner && (
                          <span className="rounded-full bg-[#25F4EE]/30 px-2 py-0.5 text-[9px] font-bold text-[#087D79]">
                            Health Focus
                          </span>
                        )}
                      </div>
                      <p className="mt-1 whitespace-pre-wrap break-words text-xs text-gray-700">
                        {reply.comment}
                      </p>
                      <p className="mt-1 text-[10px] text-gray-400">
                        {new Date(reply.created_at).toLocaleString()}
                      </p>
                      <div className="mt-2 flex items-center gap-4">
                        <button
                          type="button"
                          disabled={commentActionId === reply.id}
                          onClick={() => toggleCommentLike(reply)}
                          className={`text-[10px] font-semibold ${reply.liked ? "text-[#168F8B]" : "text-gray-500"}`}
                        >
                          {reply.liked ? "♥ Liked" : "♡ Like"} · {reply.like_count ?? 0}
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            disabled={commentActionId === reply.id}
                            onClick={() => deleteComment(reply.id)}
                            className="text-[10px] font-semibold text-red-600"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  {replyingTo === item.id && (
                    <form
                      onSubmit={(event) => submitReply(event, item.id)}
                      className="mt-3 space-y-2 rounded-xl bg-[#F7F4EC] p-2"
                    >
                      {isAdmin ? (
                        <p className="text-[10px] font-bold text-[#087D79]">
                          Replying as Health Focus
                        </p>
                      ) : (
                        <input
                          value={displayName}
                          onChange={(event) => setDisplayName(event.target.value)}
                          minLength={2}
                          maxLength={30}
                          required
                          placeholder="Your name"
                          className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#25BDB8]"
                        />
                      )}
                      <div className="flex gap-2">
                        <input
                          value={replyText}
                          onChange={(event) => setReplyText(event.target.value)}
                          maxLength={500}
                          required
                          placeholder="Write a reply..."
                          className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#25BDB8]"
                        />
                        <button
                          type="submit"
                          disabled={replySending || !visitorId}
                          className="rounded-lg bg-[#25BDB8] px-3 py-2 text-xs font-bold text-black disabled:opacity-50"
                        >
                          {replySending ? "..." : "Send"}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ))
            )}
          </div>

          <form onSubmit={submitComment} className="space-y-2 border-t border-gray-100 p-3">
            <input
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              minLength={2}
              maxLength={30}
              required
              placeholder="Your name"
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs outline-none focus:border-[#25BDB8]"
            />
            <div className="flex gap-2">
              <input
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                maxLength={500}
                required
                placeholder="Write a comment..."
                className="min-w-0 flex-1 rounded-lg border border-gray-200 px-3 py-2 text-xs outline-none focus:border-[#25BDB8]"
              />
              <button
                type="submit"
                disabled={commentSending || !visitorId}
                className="rounded-lg bg-[#25BDB8] px-3 py-2 text-xs font-bold text-black disabled:opacity-50"
              >
                {commentSending ? "..." : "Send"}
              </button>
            </div>
            <p className="text-[10px] text-gray-400">
              Comments and replies are limited to 500 characters.
            </p>
            {engagementError && (
              <p className="text-[10px] text-red-600">{engagementError}</p>
            )}
          </form>
        </div>
      )}

      {/* Video information and shopping action */}
      <div className="absolute bottom-0 left-0 z-30 w-full p-4 pb-24 text-white md:pb-5">
        <div className="max-w-[85%] md:max-w-[78%]">
          <h3 className="text-lg font-bold leading-tight">
            {video.title}
          </h3>

          {video.description && (
            <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-white/90">
              {video.description}
            </p>
          )}

          {video.captions && (
            <p className="mt-2 line-clamp-2 text-xs font-medium text-white">
              {video.captions}
            </p>
          )}

          {/* Desktop product card */}
          {product && (
            <div className="mt-3 hidden w-full max-w-[300px] items-center gap-3 rounded-xl bg-white/95 p-3 text-[#111111] shadow-lg md:flex">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#F7F4EC]">
                {product.image_path ? (
                  <img
                    src={product.image_path}
                    alt={product.image_alt_text?.trim() || product.name}
                    className="h-full w-full object-contain"
                  />
                ) : null}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold">
                  {product.name}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#168F8B]">
                  {product.currency} {Number(product.price).toFixed(2)}
                </p>
              </div>
            </div>
          )}

          <Link
            href={destination}
            target={external ? "_blank" : undefined}
            rel={external ? "noreferrer" : undefined}
            className="mt-3 inline-flex rounded-full bg-[#25BDB8] px-5 py-3 text-xs font-bold text-black shadow-lg transition hover:bg-[#25F4EE]"
          >
            {actionLabel}
          </Link>
        </div>
      </div>

      {/* Minimal video reaction toolbar */}
      <div className="absolute bottom-28 right-3 z-40 flex flex-col items-center gap-4 text-white md:bottom-6 md:right-3">
        <button
          type="button"
          onClick={toggleLike}
          disabled={!visitorId || likeSending}
          aria-busy={likeSending}
          aria-label={liked ? "Unlike video" : "Like video"}
          className="flex flex-col items-center gap-1 transition active:scale-90 disabled:opacity-70"
        >
          <svg viewBox="0 0 24 24" className={`h-7 w-7 drop-shadow-md transition ${liked ? "fill-[#25F4EE] stroke-[#25F4EE]" : "fill-none stroke-white"}`} strokeWidth="1.8">
            <path d="M20.8 8.7c0 4.1-8.8 10-8.8 10s-8.8-5.9-8.8-10a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z" />
          </svg>
          <span className="text-[10px] font-semibold drop-shadow-md">{likes}</span>
        </button>

        <div className="flex flex-col items-center gap-1" aria-label={`${views} views`}>
          <svg viewBox="0 0 24 24" className="h-6 w-6 drop-shadow-md" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <span className="text-[10px] font-semibold drop-shadow-md">{views}</span>
        </div>

        <button
          type="button"
          onClick={() => setCommentsOpen((value) => !value)}
          aria-label="Open comments"
          className="flex flex-col items-center gap-1 transition active:scale-90"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6 drop-shadow-md" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l-2 2v-9.5A7.5 7.5 0 0 1 10.5 4h2A7.5 7.5 0 0 1 20 11.5Z" />
            <circle cx="8" cy="12" r=".8" fill="currentColor" />
            <circle cx="12" cy="12" r=".8" fill="currentColor" />
            <circle cx="16" cy="12" r=".8" fill="currentColor" />
          </svg>
          <span className="text-[10px] font-semibold drop-shadow-md">{comments.length}</span>
        </button>

        <button
          type="button"
          onClick={shareVideo}
          aria-label="Share video"
          className="flex flex-col items-center gap-1 transition active:scale-90"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6 drop-shadow-md" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 5l7 7-7 7" />
            <path d="M21 12H9a6 6 0 0 0-6 6" />
          </svg>
          <span className="text-[10px] font-semibold drop-shadow-md">{shares}</span>
        </button>

        <button
          type="button"
          onClick={() => setMuted((value) => !value)}
          aria-label={muted ? "Unmute video" : "Mute video"}
          className="flex flex-col items-center gap-1 transition active:scale-90"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6 drop-shadow-md" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {muted ? (
              <>
                <path d="M11 5 6 9H3v6h3l5 4V5Z" />
                <path d="m17 9 4 6m0-6-4 6" />
              </>
            ) : (
              <>
                <path d="M11 5 6 9H3v6h3l5 4V5Z" />
                <path d="M15.5 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13" />
              </>
            )}
          </svg>
          <span className="text-[10px] font-semibold drop-shadow-md">
            {muted ? "Muted" : "Sound"}
          </span>
        </button>

        {shareMessage && (
          <span className="rounded-full bg-black/70 px-2 py-1 text-[10px]">
            {shareMessage}
          </span>
        )}
      </div>
    </article>
  );
}

export default function VerticalVideoFeed({
  videos,
  categories,
  products,
}: Props) {
  const [activeId, setActiveId] = useState<string | null>(
    videos[0]?.id ?? null
  );

  // Load the products selected for the currently active video.
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [relatedLoading, setRelatedLoading] = useState(false);

  // Shared mobile navigation stays outside the scrolling video list.
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    function updateCartCount() {
      try {
        const savedCart = localStorage.getItem("health-focus-cart");
        const cart = savedCart ? JSON.parse(savedCart) : [];
        const total = Array.isArray(cart)
          ? cart.reduce(
              (sum: number, item: { quantity?: number }) =>
                sum + Math.max(0, Number(item.quantity) || 0),
              0
            )
          : 0;

        setCartCount(total);
      } catch {
        setCartCount(0);
      }
    }

    updateCartCount();
    window.addEventListener("cart-updated", updateCartCount);
    window.addEventListener("storage", updateCartCount);

    return () => {
      window.removeEventListener("cart-updated", updateCartCount);
      window.removeEventListener("storage", updateCartCount);
    };
  }, []);

  useEffect(() => {
    if (!activeId) {
      setRelatedProducts([]);
      return;
    }

    let cancelled = false;

    async function loadRelatedProducts() {
      setRelatedLoading(true);

      try {
        const response = await fetch(
          `/api/videos/${activeId}/related-products`,
          { cache: "no-store" }
        );

        const data = await response.json();

        if (!response.ok) {
          console.warn(
            "Related products request failed:",
            data.details || data.error || response.status
          );

          if (!cancelled) {
            setRelatedProducts([]);
          }

          return;
        }

        if (!cancelled) {
          setRelatedProducts(data.products || []);
        }
      } catch (error) {
        console.error("Related products:", error);

        if (!cancelled) {
          setRelatedProducts([]);
        }
      } finally {
        if (!cancelled) {
          setRelatedLoading(false);
        }
      }
    }

    loadRelatedProducts();

    return () => {
      cancelled = true;
    };
  }, [activeId]);

  useEffect(() => {
    if (!videos.length) return;

    const elements = document.querySelectorAll("[data-video-id]");

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => b.intersectionRatio - a.intersectionRatio
          )[0];

        if (visible) {
          setActiveId(
            visible.target.getAttribute("data-video-id")
          );
        }
      },
      { threshold: [0.5, 0.7, 0.9] }
    );

    elements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, [videos]);

  if (!videos.length) {
    return (
      <section className="fixed inset-0 z-40 flex items-center justify-center bg-[#111111] p-6 text-center text-white md:relative md:inset-auto md:z-auto md:bg-transparent md:text-[#111111]">
        <div className="rounded-2xl bg-white p-8 text-[#111111]">
          <h3 className="text-lg font-bold">Health Focus Videos</h3>
          <p className="mt-2 text-sm text-gray-500">
            New videos will appear here soon.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="fixed inset-0 z-40 h-[100dvh] w-screen overflow-hidden bg-black md:relative md:inset-auto md:z-auto md:h-auto md:w-full md:overflow-visible md:bg-transparent md:px-3 md:py-6">
      {/* Stationary mobile navigation */}
      <div className="absolute left-3 right-3 top-3 z-50 flex items-center justify-between md:hidden">
        <CategoryMenu categories={categories} variant="video" />

        <Link
          href="/cart"
          aria-label={`Shopping cart, ${cartCount} items`}
          className="relative flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:bg-white/10"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 3h2l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 2-1.6L22 7H6" />
            <circle cx="10" cy="20" r="1" />
            <circle cx="18" cy="20" r="1" />
          </svg>

          {cartCount > 0 && (
            <span className="absolute right-0 top-0 flex h-4 min-w-4 translate-x-1/4 -translate-y-1/4 items-center justify-center rounded-full bg-[#25F4EE] px-1 text-[9px] font-bold leading-none text-[#111111] ring-2 ring-black">
              {cartCount > 99 ? "99+" : cartCount}
            </span>
          )}
        </Link>
      </div>

      {/* Compact search field directly over the video */}
      <div className="absolute left-4 right-4 top-[60px] z-50 md:hidden">
        <ProductSearch products={products} />
      </div>

      <div className="hidden pb-5 text-center md:block">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#25BDB8]">
          Discover Health Focus
        </p>
        <h2 className="mt-2 text-2xl font-bold text-[#111111]">
          Watch. Discover. Shop.
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Scroll to explore more videos.
        </p>
      </div>

      <div className="md:grid md:grid-cols-[minmax(160px,1fr)_minmax(0,380px)_minmax(170px,1fr)] md:items-start md:gap-3 xl:grid-cols-[minmax(200px,1fr)_430px_minmax(220px,1fr)] xl:gap-5">

        {/* LEFT: active video details and related products */}
        <aside className="hidden md:block">
          <div className="sticky top-5 max-h-[78svh] space-y-4 overflow-y-auto rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#25BDB8]">
                Now Watching
              </p>
              <h3 className="mt-2 text-base font-bold leading-snug text-[#111111]">
                {videos.find((video) => video.id === activeId)?.title ?? videos[0]?.title}
              </h3>
              <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-gray-600">
                {videos.find((video) => video.id === activeId)?.description || "Discover more health information and wellness solutions from Health Focus."}
              </p>
            </div>

            <div className="border-t border-gray-100 pt-4">
              <h4 className="text-sm font-bold text-[#111111]">Related Products</h4>

              <div className="mt-3 space-y-3">
                {relatedLoading ? (
                  <p className="text-xs text-gray-500">
                    Loading related products...
                  </p>
                ) : relatedProducts.length === 0 ? (
                  <p className="text-xs leading-relaxed text-gray-500">
                    No related products have been selected for this video yet.
                  </p>
                ) : (
                  relatedProducts.map((item) => (
                    <Link
                      key={item.id}
                      href={`/products/${item.slug}`}
                      className="flex items-center gap-3 rounded-xl border border-gray-100 p-2 transition hover:border-[#25BDB8] hover:bg-[#F7F4EC]/60"
                    >
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#F7F4EC]">
                        {item.image_path ? (
                          <img
                            src={item.image_path}
                            alt={item.image_alt_text?.trim() || item.name}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <span className="text-xs text-gray-400">Image</span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-xs font-semibold text-[#111111]">
                          {item.name}
                        </p>
                        <p className="mt-1 text-xs font-bold text-[#168F8B]">
                          {item.currency} {Number(item.price).toFixed(2)}
                        </p>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </div>
          </div>
        </aside>

        {/* CENTER: existing vertical video feed */}
        <div className="h-[100dvh] w-full touch-pan-y snap-y snap-mandatory overflow-y-auto overscroll-y-contain md:mx-auto md:h-auto md:max-h-[82svh] md:w-full md:max-w-[430px] md:flex md:flex-col md:gap-6 md:overflow-y-auto md:pb-6">
          {videos.map((video) => {
            const product =
              video.destination_type === "product"
                ? products.find(
                    (item) => item.slug === video.destination_value
                  )
                : undefined;

            return (
              <VideoCard
                key={video.id}
                video={video}
                active={activeId === video.id}
                product={product}
              />
            );
          })}
        </div>

        {/* RIGHT: clickable Up Next playlist */}
        <aside className="hidden md:block">
          <div className="sticky top-5 max-h-[78svh] overflow-y-auto rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
            <div className="mb-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#25BDB8]">
                Keep Discovering
              </p>
              <h3 className="mt-1 text-lg font-bold text-[#111111]">Up Next</h3>
              <p className="mt-1 text-xs text-gray-500">
                Select another video to watch.
              </p>
            </div>

            <div className="space-y-3">
              {videos.filter((video) => video.id !== activeId).map((video) => (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => {
                    document.getElementById(`video-${video.id}`)?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                  }}
                  className="group flex w-full items-center gap-3 rounded-xl border border-transparent p-2 text-left transition hover:border-[#25BDB8] hover:bg-[#F7F4EC]"
                >
                  <div className="relative aspect-[9/16] w-[66px] shrink-0 overflow-hidden rounded-lg bg-[#111111]">
                    {video.thumbnail_url ? (
                      <img
                        src={video.thumbnail_url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center px-1 text-center text-[9px] font-medium text-white/80">
                        {video.title}
                      </div>
                    )}
                    <span className="absolute inset-0 flex items-center justify-center bg-black/10 text-lg text-white opacity-80 transition group-hover:bg-black/30">
                      ▶
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-3 text-xs font-semibold leading-relaxed text-[#111111]">
                      {video.title}
                    </p>
                    <p className="mt-1 text-[10px] font-medium text-[#168F8B]">
                      Watch video
                    </p>
                  </div>
                </button>
              ))}

              {videos.length <= 1 && (
                <p className="py-4 text-center text-xs text-gray-500">
                  More videos will appear here soon.
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
