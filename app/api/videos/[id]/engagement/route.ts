import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { sendAdminPushNotification } from "@/lib/push-notifications";

type Context = {
  params: Promise<{ id: string }>;
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function response(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function logError(label: string, error: unknown) {
  console.error(`[VIDEO ENGAGEMENT] ${label}:`, error);
}

async function notifyAdminsOfVideoComment(comment: {
  id: string;
  display_name: string;
  comment: string;
  parent_comment_id: string | null;
}, videoId: string) {
  try {
    const [{ data: admins, error: adminsError }, { data: video, error: videoError }] =
      await Promise.all([
        supabaseAdmin
          .from("admin_profiles")
          .select("user_id")
          .eq("is_active", true),
        supabaseAdmin
          .from("videos")
          .select("title")
          .eq("id", videoId)
          .maybeSingle(),
      ]);

    if (adminsError) throw adminsError;
    if (videoError) throw videoError;

    const adminIds = [...new Set((admins ?? []).map((admin) => admin.user_id))];
    if (adminIds.length === 0) return;

    const isReply = comment.parent_comment_id !== null;
    const title = isReply ? "New video reply" : "New video comment";
    const message = `${comment.display_name}: ${comment.comment.slice(0, 180)}${comment.comment.length > 180 ? "…" : ""}${video?.title ? ` — ${video.title}` : ""}`;

    const { data: preferences, error: preferencesError } = await supabaseAdmin
      .from("admin_notification_preferences")
      .select("admin_user_id, in_dashboard_enabled")
      .in("admin_user_id", adminIds)
      .eq("event_type", "video_comment");

    if (preferencesError) throw preferencesError;

    const dashboardNotifications = adminIds
      .filter((adminId) => {
        const preference = (preferences ?? []).find(
          (item) => item.admin_user_id === adminId
        );
        return preference?.in_dashboard_enabled !== false;
      })
      .map((adminId) => ({
        admin_user_id: adminId,
        event_type: "video_comment",
        title,
        message,
        href: "/admin/vertical-videos",
        entity_type: "video_comment",
        entity_id: comment.id,
        metadata: {
          video_id: videoId,
          video_title: video?.title ?? null,
          commenter_name: comment.display_name,
          comment_id: comment.id,
          parent_comment_id: comment.parent_comment_id,
        },
      }));

    if (dashboardNotifications.length > 0) {
      const { error } = await supabaseAdmin
        .from("admin_notifications")
        .insert(dashboardNotifications);

      if (error) throw error;
    }

    await Promise.all(
      adminIds.map((adminId) =>
        sendAdminPushNotification(adminId, "video_comment", {
          title,
          message,
          href: "/admin/vertical-videos",
          tag: `health-focus-video-comment-${comment.id}`,
        })
      )
    );
  } catch (error) {
    logError("Sending video comment notifications failed", error);
  }
}

async function getPublishedVideo(id: string) {
  return supabaseAdmin
    .from("videos")
    .select("id")
    .eq("id", id)
    .eq("status", "published")
    .maybeSingle();
}

async function authorizeAdmin() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { user: null, authorized: false };
  }

  const { data: isActiveAdmin, error } =
    await supabase.rpc("is_active_admin");

  if (error) {
    logError("Admin authorization lookup failed", error);
    return { user: null, authorized: false };
  }

  const authorized = isActiveAdmin === true;

  return {
    user: authorized ? user : null,
    authorized,
  };
}

async function checkCustomerCommentLimit(visitorId: string) {
  const since = new Date(Date.now() - 30_000).toISOString();
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();

  const [recent, daily] = await Promise.all([
    supabaseAdmin
      .from("video_comments")
      .select("id", { count: "exact", head: true })
      .eq("visitor_id", visitorId)
      .gte("created_at", since),

    supabaseAdmin
      .from("video_comments")
      .select("id", { count: "exact", head: true })
      .eq("visitor_id", visitorId)
      .gte("created_at", dayAgo),
  ]);

  if (recent.error || daily.error) {
    logError("Checking comment limits failed", {
      recent: recent.error,
      daily: daily.error,
    });

    return {
      allowed: false,
      error: "Unable to verify comment limits.",
      status: 500,
    };
  }

  if ((recent.count ?? 0) >= 1) {
    return {
      allowed: false,
      error: "Please wait 30 seconds before commenting again.",
      status: 429,
    };
  }

  if ((daily.count ?? 0) >= 20) {
    return {
      allowed: false,
      error: "You have reached the daily comment limit.",
      status: 429,
    };
  }

  return { allowed: true, error: null, status: 200 };
}

export async function GET(request: Request, context: Context) {
  try {
    const { id } = await context.params;

    if (!UUID_REGEX.test(id)) {
      return response({ error: "Invalid video ID." }, 400);
    }

    const { data: video, error: videoError } =
      await getPublishedVideo(id);

    if (videoError) {
      logError("Published video lookup failed", videoError);
      return response({ error: "Video lookup failed." }, 500);
    }

    if (!video) {
      return response({ error: "Video not found." }, 404);
    }

    const visitorId = new URL(request.url).searchParams.get("visitor_id");
    const validVisitor = visitorId && UUID_REGEX.test(visitorId);

    const [
      likes,
      views,
      shares,
      commentsResult,
      visitorLike,
    ] = await Promise.all([
      supabaseAdmin
        .from("video_likes")
        .select("id", { count: "exact", head: true })
        .eq("video_id", id),

      supabaseAdmin
        .from("video_views")
        .select("id", { count: "exact", head: true })
        .eq("video_id", id),

      supabaseAdmin
        .from("video_shares")
        .select("id", { count: "exact", head: true })
        .eq("video_id", id),

      supabaseAdmin
        .from("video_comments")
        .select(
          "id, video_id, visitor_id, display_name, comment, created_at, parent_comment_id, is_owner"
        )
        .eq("video_id", id)
        .order("created_at", { ascending: true })
        .limit(500),

      validVisitor
        ? supabaseAdmin
            .from("video_likes")
            .select("id")
            .eq("video_id", id)
            .eq("visitor_id", visitorId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

    if (likes.error) logError("Loading likes failed", likes.error);
    if (views.error) logError("Loading views failed", views.error);
    if (shares.error) logError("Loading shares failed", shares.error);
    if (commentsResult.error) {
      logError("Loading comments failed", commentsResult.error);
    }
    if (visitorLike.error) {
      logError("Loading visitor like failed", visitorLike.error);
    }

    if (
      likes.error ||
      views.error ||
      shares.error ||
      commentsResult.error ||
      visitorLike.error
    ) {
      return response({ error: "Unable to load engagement." }, 500);
    }

    const allComments = commentsResult.data ?? [];
    const rootComments = allComments
      .filter((comment) => !comment.parent_comment_id)
      .slice(-50)
      .reverse();

    const rootIds = new Set(rootComments.map((comment) => comment.id));

    const replies = allComments.filter(
      (comment) =>
        comment.parent_comment_id &&
        rootIds.has(comment.parent_comment_id)
    );

    const visibleIds = [
      ...rootComments.map((comment) => comment.id),
      ...replies.map((comment) => comment.id),
    ];

    let commentLikes: {
      comment_id: string;
      visitor_id: string;
    }[] = [];

    if (visibleIds.length > 0) {
      const { data, error } = await supabaseAdmin
        .from("video_comment_likes")
        .select("comment_id, visitor_id")
        .in("comment_id", visibleIds);

      if (error) {
        logError("Loading comment likes failed", error);
        return response({ error: "Unable to load comment likes." }, 500);
      }

      commentLikes = data ?? [];
    }

    const likeCounts = new Map<string, number>();
    const visitorLiked = new Set<string>();

    for (const item of commentLikes) {
      likeCounts.set(
        item.comment_id,
        (likeCounts.get(item.comment_id) ?? 0) + 1
      );

      if (validVisitor && item.visitor_id === visitorId) {
        visitorLiked.add(item.comment_id);
      }
    }

    const enrichedReplies = replies.map((reply) => ({
      ...reply,
      like_count: likeCounts.get(reply.id) ?? 0,
      liked: visitorLiked.has(reply.id),
    }));

    const groupedComments = rootComments.map((comment) => ({
      ...comment,
      like_count: likeCounts.get(comment.id) ?? 0,
      liked: visitorLiked.has(comment.id),
      replies: enrichedReplies.filter(
        (reply) => reply.parent_comment_id === comment.id
      ),
    }));

    const admin = await authorizeAdmin();

    return response({
      likes: likes.count ?? 0,
      views: views.count ?? 0,
      shares: shares.count ?? 0,
      liked: Boolean(visitorLike.data),
      is_admin: admin.authorized,
      comments: groupedComments,
    });
  } catch (error) {
    logError("GET request crashed", error);
    return response({ error: "Unable to load engagement." }, 500);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const { id } = await context.params;

    if (!UUID_REGEX.test(id)) {
      return response({ error: "Invalid video ID." }, 400);
    }

    const { data: video, error: videoError } =
      await getPublishedVideo(id);

    if (videoError) {
      logError("Published video lookup failed during POST", videoError);
      return response({ error: "Video lookup failed." }, 500);
    }

    if (!video) {
      return response({ error: "Video not found." }, 404);
    }

    const body = await request.json();
    const action = body?.action;
    const visitorId = String(body?.visitor_id ?? "").toLowerCase();

    if (action === "owner_reply" || action === "delete_comment") {
      const admin = await authorizeAdmin();

      if (!admin.authorized || !admin.user) {
        return response({ error: "Unauthorized." }, 401);
      }

      if (action === "delete_comment") {
        const commentId = String(body?.comment_id ?? "");

        if (!UUID_REGEX.test(commentId)) {
          return response({ error: "Invalid comment ID." }, 400);
        }

        const { error } = await supabaseAdmin
          .from("video_comments")
          .delete()
          .eq("id", commentId)
          .eq("video_id", id);

        if (error) {
          logError("Admin comment deletion failed", error);
          return response({ error: "Unable to delete comment." }, 500);
        }

        return response({ deleted: true });
      }

      const parentId = String(body?.parent_comment_id ?? "");
      const comment = String(body?.comment ?? "").trim();

      if (!UUID_REGEX.test(parentId)) {
        return response({ error: "Invalid parent comment ID." }, 400);
      }

      if (comment.length < 1 || comment.length > 500) {
        return response(
          { error: "Reply must be between 1 and 500 characters." },
          400
        );
      }

      const { data: parent, error: parentError } = await supabaseAdmin
        .from("video_comments")
        .select("id, parent_comment_id")
        .eq("id", parentId)
        .eq("video_id", id)
        .maybeSingle();

      if (parentError || !parent) {
        logError("Owner reply parent lookup failed", parentError);
        return response({ error: "Original comment not found." }, 404);
      }

      const rootId = parent.parent_comment_id ?? parent.id;

      const { data, error } = await supabaseAdmin
        .from("video_comments")
        .insert({
          video_id: id,
          visitor_id: admin.user.id,
          display_name: "Health Focus",
          comment,
          parent_comment_id: rootId,
          is_owner: true,
        })
        .select(
          "id, video_id, visitor_id, display_name, comment, created_at, parent_comment_id, is_owner"
        )
        .single();

      if (error || !data) {
        logError("Saving owner reply failed", error);
        return response({ error: "Unable to submit owner reply." }, 500);
      }

      return response(
        {
          reply: {
            ...data,
            like_count: 0,
            liked: false,
          },
        },
        201
      );
    }

    if (!UUID_REGEX.test(visitorId)) {
      return response({ error: "Invalid visitor ID." }, 400);
    }

    if (action === "like") {
      const liked = body?.liked === true;

      if (liked) {
        const { error } = await supabaseAdmin
          .from("video_likes")
          .upsert(
            { video_id: id, visitor_id: visitorId },
            {
              onConflict: "video_id,visitor_id",
              ignoreDuplicates: true,
            }
          );

        if (error) {
          logError("Saving like failed", error);
          return response({ error: "Unable to like video." }, 500);
        }
      } else {
        const { error } = await supabaseAdmin
          .from("video_likes")
          .delete()
          .eq("video_id", id)
          .eq("visitor_id", visitorId);

        if (error) {
          logError("Removing like failed", error);
          return response({ error: "Unable to remove like." }, 500);
        }
      }

      const { count, error } = await supabaseAdmin
        .from("video_likes")
        .select("id", { count: "exact", head: true })
        .eq("video_id", id);

      if (error) {
        logError("Counting likes failed", error);
        return response({ error: "Unable to retrieve likes." }, 500);
      }

      return response({ liked, likes: count ?? 0 });
    }

    if (action === "view") {
      const { error } = await supabaseAdmin
        .from("video_views")
        .upsert(
          { video_id: id, visitor_id: visitorId },
          {
            onConflict: "video_id,visitor_id",
            ignoreDuplicates: true,
          }
        );

      if (error) {
        logError("Saving view failed", error);
        return response({ error: "Unable to record view." }, 500);
      }

      const { count, error: countError } = await supabaseAdmin
        .from("video_views")
        .select("id", { count: "exact", head: true })
        .eq("video_id", id);

      if (countError) {
        logError("Counting views failed", countError);
        return response({ error: "Unable to retrieve views." }, 500);
      }

      return response({ views: count ?? 0 });
    }

    if (action === "share") {
      const { error } = await supabaseAdmin
        .from("video_shares")
        .insert({
          video_id: id,
          visitor_id: visitorId,
        });

      if (error) {
        logError("Saving share failed", error);
        return response({ error: "Unable to record share." }, 500);
      }

      const { count, error: countError } = await supabaseAdmin
        .from("video_shares")
        .select("id", { count: "exact", head: true })
        .eq("video_id", id);

      if (countError) {
        logError("Counting shares failed", countError);
        return response({ error: "Unable to retrieve shares." }, 500);
      }

      return response({ shares: count ?? 0 });
    }

    if (
      action === "comment" ||
      action === "reply"
    ) {
      const displayName = String(body?.display_name ?? "").trim();
      const comment = String(body?.comment ?? "").trim();
      const parentId =
        action === "reply"
          ? String(body?.parent_comment_id ?? "")
          : null;

      if (displayName.length < 2 || displayName.length > 30) {
        return response(
          { error: "Name must be between 2 and 30 characters." },
          400
        );
      }

      if (comment.length < 1 || comment.length > 500) {
        return response(
          { error: "Comment must be between 1 and 500 characters." },
          400
        );
      }

      if (action === "reply") {
        if (!parentId || !UUID_REGEX.test(parentId)) {
          return response({ error: "Invalid parent comment ID." }, 400);
        }

        const { data: parent, error: parentError } = await supabaseAdmin
          .from("video_comments")
          .select("id, parent_comment_id")
          .eq("id", parentId)
          .eq("video_id", id)
          .maybeSingle();

        if (parentError || !parent) {
          logError("Reply parent lookup failed", parentError);
          return response({ error: "Original comment not found." }, 404);
        }

        if (parent.parent_comment_id) {
          return response(
            { error: "Replies can only be added to original comments." },
            400
          );
        }
      }

      const limit = await checkCustomerCommentLimit(visitorId);

      if (!limit.allowed) {
        return response({ error: limit.error }, limit.status);
      }

      const { data, error } = await supabaseAdmin
        .from("video_comments")
        .insert({
          video_id: id,
          visitor_id: visitorId,
          display_name: displayName,
          comment,
          parent_comment_id: parentId,
          is_owner: false,
        })
        .select(
          "id, video_id, visitor_id, display_name, comment, created_at, parent_comment_id, is_owner"
        )
        .single();

      if (error || !data) {
        logError("Saving comment/reply failed", error);
        return response({ error: "Unable to submit comment." }, 500);
      }

      await notifyAdminsOfVideoComment(
        {
          id: data.id,
          display_name: data.display_name,
          comment: data.comment,
          parent_comment_id: data.parent_comment_id,
        },
        id
      );

      const result = {
        ...data,
        like_count: 0,
        liked: false,
        ...(action === "comment" ? { replies: [] } : {}),
      };

      return response(
        action === "reply"
          ? { reply: result }
          : { comment: result },
        201
      );
    }

    if (action === "comment_like") {
      const commentId = String(body?.comment_id ?? "");
      const liked = body?.liked === true;

      if (!UUID_REGEX.test(commentId)) {
        return response({ error: "Invalid comment ID." }, 400);
      }

      const { data: target, error: targetError } = await supabaseAdmin
        .from("video_comments")
        .select("id")
        .eq("id", commentId)
        .eq("video_id", id)
        .maybeSingle();

      if (targetError || !target) {
        logError("Comment like target lookup failed", targetError);
        return response({ error: "Comment not found." }, 404);
      }

      if (liked) {
        const { error } = await supabaseAdmin
          .from("video_comment_likes")
          .upsert(
            {
              comment_id: commentId,
              visitor_id: visitorId,
            },
            {
              onConflict: "comment_id,visitor_id",
              ignoreDuplicates: true,
            }
          );

        if (error) {
          logError("Saving comment like failed", error);
          return response({ error: "Unable to like comment." }, 500);
        }
      } else {
        const { error } = await supabaseAdmin
          .from("video_comment_likes")
          .delete()
          .eq("comment_id", commentId)
          .eq("visitor_id", visitorId);

        if (error) {
          logError("Removing comment like failed", error);
          return response({ error: "Unable to unlike comment." }, 500);
        }
      }

      const { count, error } = await supabaseAdmin
        .from("video_comment_likes")
        .select("id", { count: "exact", head: true })
        .eq("comment_id", commentId);

      if (error) {
        logError("Counting comment likes failed", error);
        return response({ error: "Unable to retrieve comment likes." }, 500);
      }

      return response({
        comment_id: commentId,
        liked,
        like_count: count ?? 0,
      });
    }

    return response({ error: "Unsupported engagement action." }, 400);
  } catch (error) {
    logError("POST request crashed", error);
    return response({ error: "Unable to process request." }, 500);
  }
}
