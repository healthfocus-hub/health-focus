"use client";

import Image from "next/image";

import Link from "next/link";
import { usePathname } from "next/navigation";
import StorefrontCartButton from "@/app/components/storefront-cart-button";

export default function MobileBottomNav({
  supportChatEnabled = true,
}: {
  supportChatEnabled?: boolean;
}) {
  const pathname = usePathname();

  if (
    !pathname ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/checkout" ||
    pathname.startsWith("/checkout/") ||
    pathname === "/test-connection" ||
    pathname.startsWith("/test-connection/")
  ) {
    return null;
  }

  const items = [
    { href: "/", label: "Home", icon: "home" },
    { href: "/shop", label: "Shop", icon: "shop" },
    { href: "/track-order", label: "Track Order", icon: "track" },
    { href: "/help", label: "Support", icon: "support" },
  ];

  function active(href: string) {
    return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  }

  function icon(name: string, size = "h-5 w-5") {
    return (
      <svg viewBox="0 0 24 24" className={size} fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {name === "home" && <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1Z" />}
        {name === "shop" && <>
          <path d="M4 8.5 18.5 8.5 20.5 20.5 8 21 3 15Z"
            fill="#25BDB8" stroke="#FFFFFF" strokeWidth="0.8" />
          <path d="M4 8.5 8 8.5 8 21 3 15Z"
            fill="#25F4EE" stroke="#FFFFFF" strokeWidth="0.8" />
          <path d="M8 8.5 8 21" fill="none" stroke="#FFFFFF" strokeWidth="0.8" />
          <path d="M7.5 8.5C7.5 5.5 7 2.5 9.5 2.5S12 5.5 12 8.5
                   M14 8.5C14 5.5 13.5 2.5 16 2.5S18.5 5.5 18.5 8.5"
            fill="none" stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" />
        </>}
        {name === "track" && <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>}
        {name === "support" && <>
          <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3H13a8.5 8.5 0 0 1 8 8v.5Z" />
        </>}
      </svg>
    );
  }

  return (
    <>
      <div className="h-12 sm:hidden" aria-hidden="true" />
      <nav aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-gray-200 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] pt-0 shadow-[0_-3px_12px_rgba(0,0,0,0.05)] backdrop-blur sm:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5 items-end">
          <Link href="/" aria-label="Home" aria-current={active("/") ? "page" : undefined}
            className={`storefront-interactive flex min-h-11 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${active("/") ? "text-[#25BDB8]" : "text-gray-500"}`}>
            {icon("home")}
            <span>Home</span>
          </Link>

          <StorefrontCartButton variant="mobile-wishlist" />

          <Link href="/shop" aria-label="Shop" aria-current={active("/shop") ? "page" : undefined}
            className={`storefront-interactive relative flex min-h-11 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${active("/shop") ? "text-[#25BDB8]" : "text-gray-600"}`}>
            <Image
              src="/1000135472.png"
              alt=""
              width={64}
              height={64}
              className="absolute bottom-5 h-14 w-14 object-contain"
              priority
            />
            <span className="relative z-10 translate-y-2">Shop</span>
          </Link>

          {items.slice(2, 3).map((item) => (
            <Link key={item.href} href={item.href} aria-label={item.label}
              aria-current={active(item.href) ? "page" : undefined}
              className={`storefront-interactive flex min-h-11 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${active(item.href) ? "text-[#25BDB8]" : "text-gray-500"}`}>
              {icon(item.icon)}
              <span>{item.label}</span>
            </Link>
          ))}

          {supportChatEnabled && (
            <button
              type="button"
              aria-label="Open Support Chat"
              onClick={() => window.dispatchEvent(new Event("health-focus-open-support-chat"))}
              className="storefront-interactive flex min-h-11 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-gray-500"
            >
              {icon("support")}
              <span>Support</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
