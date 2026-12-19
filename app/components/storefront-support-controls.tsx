import { supabaseAdmin } from "@/lib/supabase-admin";
import MobileBottomNav from "@/app/components/mobile-bottom-nav";
import SupportChat from "@/app/components/support-chat";
import WhatsAppButton from "@/app/components/whatsapp-button";

export default async function StorefrontSupportControls() {
  const { data: socialSettings } = await supabaseAdmin
    .from("social_media_settings")
    .select("support_chat_enabled, whatsapp_enabled")
    .eq("id", "default")
    .maybeSingle();

  const supportChatEnabled = socialSettings?.support_chat_enabled ?? true;
  const whatsappEnabled = socialSettings?.whatsapp_enabled ?? true;

  return (
    <>
      <MobileBottomNav supportChatEnabled={supportChatEnabled} />
      <SupportChat supportChatEnabled={supportChatEnabled} />
      <WhatsAppButton enabled={whatsappEnabled} />
    </>
  );
}
