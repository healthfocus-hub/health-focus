import { supabaseAdmin } from "@/lib/supabase-admin";

function isSafeSocialUrl(value: string | null | undefined): value is string {
  if (!value) return false;

  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

const linkClass =
  "relative z-10 pointer-events-auto flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#25BDB8] bg-white text-[#111111] shadow-sm transition-all duration-200 hover:border-[#25F4EE] hover:bg-[#25F4EE] hover:text-[#111111] hover:shadow-md active:scale-95";

export default async function SocialLinks() {
  const { data } = await supabaseAdmin
    .from("social_media_settings")
    .select(
      "facebook_url, facebook_enabled, instagram_url, instagram_enabled, tiktok_url, tiktok_enabled, youtube_url, youtube_enabled, x_url, x_enabled, whatsapp_url, whatsapp_enabled"
    )
    .eq("id", "default")
    .maybeSingle();

  if (!data) return null;

  return (
    <div className="relative z-10 flex items-center justify-center gap-2 pointer-events-auto sm:justify-start">
      {data.facebook_enabled && isSafeSocialUrl(data.facebook_url) && (
        <a href={data.facebook_url} target="_blank" rel="noopener noreferrer"
          title="Facebook" aria-label="Facebook"
          className={`${linkClass} text-sm font-bold`}>
          f
        </a>
      )}

      {data.instagram_enabled && isSafeSocialUrl(data.instagram_url) && (
        <a href={data.instagram_url} target="_blank" rel="noopener noreferrer"
          title="Instagram" aria-label="Instagram" className={linkClass}>
          ◎
        </a>
      )}

      {data.tiktok_enabled && isSafeSocialUrl(data.tiktok_url) && (
        <a href={data.tiktok_url} target="_blank" rel="noopener noreferrer"
          title="TikTok" aria-label="TikTok"
          className={`${linkClass} text-sm font-black`}>
          ♪
        </a>
      )}

      {data.youtube_enabled && isSafeSocialUrl(data.youtube_url) && (
        <a href={data.youtube_url} target="_blank" rel="noopener noreferrer"
          title="YouTube" aria-label="YouTube" className={linkClass}>
          ▶
        </a>
      )}

      {data.x_enabled && isSafeSocialUrl(data.x_url) && (
        <a href={data.x_url} target="_blank" rel="noopener noreferrer"
          title="X" aria-label="X"
          className={`${linkClass} text-sm font-bold`}>
          𝕏
        </a>
      )}

      {data.whatsapp_enabled && isSafeSocialUrl(data.whatsapp_url) && (
        <a href={data.whatsapp_url} target="_blank" rel="noopener noreferrer"
          title="WhatsApp" aria-label="WhatsApp" className={linkClass}>
          ☏
        </a>
      )}
    </div>
  );
}
