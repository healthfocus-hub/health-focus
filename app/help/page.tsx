import Link from "next/link";
import { Suspense } from "react";
import HelpContent from "./help-content";
import SocialLinks from "@/app/components/social-links";
import { supabase } from "@/lib/supabase";

export default async function HelpPage() {
  const { data: products } = await supabase
    .from("products")
    .select("id, name, slug, price, currency, image_path")
    .eq("status", "published")
    .order("created_at", { ascending: false });

  return (
    <>
      <HelpContent products={products ?? []} />

      <footer className="relative z-10 mt-auto border-t border-gray-200 bg-white">
        <div className="grid w-full grid-cols-1 items-center gap-2 px-3 py-2 sm:grid-cols-2 sm:px-6 sm:py-3">
          <div className="hidden items-center gap-2 sm:flex">
            <h2 className="text-base font-black">
              Health <span className="text-[#25BDB8]">Focus</span>
            </h2>
            <span className="text-[10px] text-gray-400">
              Your health. Our focus.
            </span>
          </div>

          <div className="hidden items-center justify-end gap-5 text-xs font-medium text-gray-500 sm:flex">
            <Link href="/" className="storefront-interactive hover:text-[#25BDB8]">
              Home
            </Link>
            <Link href="/track-order" className="storefront-interactive hover:text-[#25BDB8]">
              Track Order
            </Link>
            <Link href="/cart" className="storefront-interactive hover:text-[#25BDB8]">
              Shopping Cart
            </Link>
            <Link href="/help" className="storefront-interactive hover:text-[#25BDB8]">
              Help Centre
            </Link>
          </div>

          <Suspense fallback={null}>
            <SocialLinks />
          </Suspense>

          <p className="text-center text-[10px] text-gray-400 sm:text-right">
            © 2026 Health Focus. All rights reserved.
          </p>
        </div>
      </footer>
    </>
  );
}
