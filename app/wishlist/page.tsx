import { Suspense } from "react";
import { supabase } from "@/lib/supabase";
import WishlistContent from "./wishlist-content";

async function WishlistProducts() {
  const { data: products } = await supabase
    .from("products")
    .select("id, name, slug, price, currency, image_path")
    .eq("status", "published")
    .order("created_at", { ascending: false });

  return <WishlistContent searchProducts={products ?? []} />;
}

export default function WishlistPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] bg-[#F7F4EC] px-4 py-12 text-center text-gray-500">
          Loading wishlist...
        </div>
      }
    >
      <WishlistProducts />
    </Suspense>
  );
}
