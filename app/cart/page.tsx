import { Suspense } from "react";
import { supabase } from "@/lib/supabase";
import CartContent from "./cart-content";

async function CartProducts() {
  const { data: products } = await supabase
    .from("products")
    .select("id, name, slug, price, currency, image_path")
    .eq("status", "published")
    .order("created_at", { ascending: false });

  return <CartContent searchProducts={products ?? []} />;
}

export default function CartPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] bg-[#F7F4EC] px-4 py-12 text-center text-gray-500">
          Loading cart...
        </div>
      }
    >
      <CartProducts />
    </Suspense>
  );
}
