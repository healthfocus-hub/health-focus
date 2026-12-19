import { Suspense } from "react";
import { supabase } from "@/lib/supabase";
import TrackOrderContent from "./track-order-content";

async function TrackOrderProducts() {
  const { data: products } = await supabase
    .from("products")
    .select("id, name, slug, price, currency, image_path")
    .eq("status", "published")
    .order("created_at", { ascending: false });

  return <TrackOrderContent products={products ?? []} />;
}

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] bg-[#F7F4EC] px-4 py-12 text-center text-gray-500">
          Loading order tracking...
        </div>
      }
    >
      <TrackOrderProducts />
    </Suspense>
  );
}
