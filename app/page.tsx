import { Suspense } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { supabaseAdmin } from "@/lib/supabase-admin";
import HeroSlider from "@/app/components/hero-slider";
import ProductSearch from "@/app/components/product-search";
import CategoryMenu, { CategorySidebar } from "@/app/components/category-menu";
import AddToCartButton from "@/app/components/add-to-cart-button";
import WishlistButton from "@/app/components/wishlist-button";
import StorefrontCartButton from "@/app/components/storefront-cart-button";
import VerticalVideoFeed from "@/app/components/vertical-video-feed";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(new RegExp("/+$"), "");

export const metadata: import("next").Metadata = {
  title: "Health Focus | Health and Wellness Products in Juba",
  description:
    "Discover health and wellness products at Health Focus in Juba, South Sudan. Explore our collections, browse products, and shop online.",
  alternates: siteUrl
    ? { canonical: siteUrl }
    : undefined,
  openGraph: {
    title: "Health Focus | Health and Wellness Products in Juba",
    description:
      "Explore health and wellness products and collections at Health Focus in Juba, South Sudan.",
    type: "website",
    siteName: "Health Focus",
    url: siteUrl,
  },
  twitter: {
    card: "summary",
    title: "Health Focus | Health and Wellness Products in Juba",
    description:
      "Discover health and wellness products at Health Focus in Juba, South Sudan.",
  },
};


type Product = {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  price: number;
  currency: string;
  image_path: string | null;
  image_alt_text?: string | null;
  is_featured: boolean;
  is_new: boolean;
};

type Video = {
  id: string;
  title: string;
  description: string | null;
  captions: string | null;
  destination_type: string | null;
  destination_value: string | null;
  thumbnail_path: string | null;
  thumbnail_url?: string | null;
};

type HomepageDisplaySettings = {
  layout?: "traditional" | "video_feed" | "custom";
  video_feed_enabled?: boolean;
  hero_slider_enabled?: boolean;
  featured_products_enabled?: boolean;
  new_arrivals_enabled?: boolean;
};

function isSafeSocialUrl(value: string | null | undefined): value is string {
  if (!value) return false;

  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function ProductCard({ product }: { product: Product }) {
  return (
    <article className="relative w-full min-w-0 overflow-hidden rounded-xl border border-[#CDEFE5] bg-white sm:rounded-2xl">
      <WishlistButton
        product={{
          id: product.id,
          name: product.name,
          slug: product.slug,
          price: product.price,
          currency: product.currency,
          image_path: product.image_path,
        }}
        className="absolute right-2 top-2 z-10"
      />
      <Link href={`/products/${product.slug}`} className="block">
        <div className="flex h-[125px] items-center justify-center bg-[#F8F8F5] p-3 sm:h-44 sm:p-4">
          {product.image_path ? (
            <img
              src={product.image_path}
              alt={product.image_alt_text?.trim() || product.name}
              className="h-full w-full object-contain"
            />
          ) : (
            <span className="text-3xl">🌿</span>
          )}
        </div>

        <div className="px-3 pt-3 sm:px-4 sm:pt-4">
          <div className="mb-2 flex min-h-5 gap-1">
            {product.is_new && (
              <span className="rounded-full bg-[#E9FAF8] px-2 py-1 text-[9px] font-bold text-[#159B96]">
                NEW
              </span>
            )}
            {product.is_featured && (
              <span className="rounded-full bg-[#E9FAF8] px-2 py-1 text-[9px] font-bold text-[#159B96]">
                FEATURED
              </span>
            )}
          </div>

          <h3 className="min-h-10 text-xs font-semibold leading-5 sm:text-sm">
            {product.name}
          </h3>

          <p className="mt-2 text-sm font-bold text-[#159B96] sm:text-base">
            {product.currency} {Number(product.price).toFixed(2)}
          </p>
        </div>
      </Link>

      <div className="px-3 pb-3 pt-3 sm:px-4 sm:pb-4">
        <AddToCartButton
          product={{
            id: product.id,
            name: product.name,
            price: product.price,
            currency: product.currency,
            image_path: product.image_path,
          }}
          quantity={1}
        />
      </div>
    </article>
  );
}

function HighlightSection({
  title,
  description,
  products,
}: {
  title: string;
  description: string;
  products: Product[];
}) {
  if (!products.length) return null;

  return (
    <section className="w-full pt-8 sm:pt-10">
      <div className="mb-4 px-3 sm:px-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#25BDB8] sm:text-xs">
          Health Focus Highlights
        </p>

        <h2 className="mt-1 text-lg font-bold sm:text-2xl">
          {title}
        </h2>

        <p className="mt-1 text-xs text-gray-500 sm:text-sm">
          {description}
        </p>
      </div>

      <div className="grid grid-cols-2 auto-rows-max gap-3 px-3 pb-3 sm:gap-4 sm:px-6 md:grid-cols-4 2xl:grid-cols-6">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}

export const instant = false;

async function HomeContent() {
  const [
    { data: categories, error },
    { data: products, error: productsError },
    { data: settingsRow },
    { data: socialSettingsRow },
  ] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, slug")
      .eq("is_visible", true)
      .order("sort_order"),

    supabase
      .from("products")
      .select(
        "id, category_id, name, slug, price, currency, image_path, image_alt_text, is_featured, is_new"
      )
      .eq("status", "published")
      .order("created_at", { ascending: false }),

    supabase
      .from("store_settings")
      .select("setting_value")
      .eq("setting_key", "homepage_display")
      .eq("is_public", true)
      .maybeSingle(),

    supabaseAdmin
      .from("social_media_settings")
      .select(
        "facebook_url, facebook_enabled, instagram_url, instagram_enabled, tiktok_url, tiktok_enabled, youtube_url, youtube_enabled, x_url, x_enabled, whatsapp_url, whatsapp_enabled"
      )
      .eq("id", "default")
      .maybeSingle(),
  ]);

  const settings = (
    settingsRow?.setting_value ?? {}
  ) as HomepageDisplaySettings;

  const layout = settings.layout ?? "traditional";

  const showVideoFeed =
    layout === "video_feed" ||
    (layout === "custom" && settings.video_feed_enabled === true);

  const showHeroSlider =
    layout === "traditional" ||
    (layout === "custom" && settings.hero_slider_enabled === true);

  const showFeaturedProducts =
    layout === "traditional" ||
    (layout === "custom" && settings.featured_products_enabled === true);

  const showNewArrivals =
    layout === "traditional" ||
    (layout === "custom" && settings.new_arrivals_enabled === true);

  let videos: Video[] = [];

  if (showVideoFeed) {
    const { data: videoData } = await supabase
      .from("videos")
      .select(
        "id, title, description, captions, destination_type, destination_value, thumbnail_path"
      )
      .eq("status", "published")
      .eq("placement", "vertical_feed")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    videos = await Promise.all(
      (videoData ?? []).map(async (item) => {
        const video = item as Video;
        let thumbnail_url: string | null = null;

        if (video.thumbnail_path) {
          const { data } = await supabaseAdmin.storage
            .from("health-videos")
            .createSignedUrl(video.thumbnail_path, 3600);

          thumbnail_url = data?.signedUrl ?? null;
        }

        return { ...video, thumbnail_url };
      })
    );
  }

  const allProducts = (products ?? []) as Product[];
  const visibleCategories = categories ?? [];

  // Public rankings use published products and actual database records.
  const [{ data: salesOrders }, { data: approvedReviewRows }] =
    await Promise.all([
      supabaseAdmin
        .from("orders")
        .select("id")
        .in("order_status", [
          "confirmed",
          "preparing",
          "out_for_delivery",
          "ready_for_pickup",
          "completed",
        ]),
      supabaseAdmin
        .from("product_reviews")
        .select("product_id, rating")
        .eq("status", "approved"),
    ]);

  const salesOrderIds = (salesOrders ?? []).map((order) => order.id);

  let salesItems: {
    product_id: string | null;
    quantity: number;
  }[] = [];

  if (salesOrderIds.length > 0) {
    const { data: salesItemRows } = await supabaseAdmin
      .from("order_items")
      .select("product_id, quantity")
      .in("order_id", salesOrderIds);

    salesItems = (salesItemRows ?? []) as typeof salesItems;
  }

  const salesByProduct = new Map<string, number>();

  for (const item of salesItems) {
    if (!item.product_id) continue;
    salesByProduct.set(
      item.product_id,
      (salesByProduct.get(item.product_id) ?? 0) +
        Number(item.quantity || 0)
    );
  }

  const bestSellingProducts = allProducts
    .filter((product) => (salesByProduct.get(product.id) ?? 0) >= 3)
    .sort(
      (a, b) =>
        (salesByProduct.get(b.id) ?? 0) -
        (salesByProduct.get(a.id) ?? 0)
    )
    .slice(0, 6);

  const reviewsByProduct = new Map<
    string,
    { total: number; count: number }
  >();

  for (const review of approvedReviewRows ?? []) {
    if (!review.product_id) continue;
    const current = reviewsByProduct.get(review.product_id) ?? {
      total: 0,
      count: 0,
    };
    current.total += Number(review.rating || 0);
    current.count += 1;
    reviewsByProduct.set(review.product_id, current);
  }

  const topRatedProducts = allProducts
    .filter((product) => (reviewsByProduct.get(product.id)?.count ?? 0) >= 3)
    .sort((a, b) => {
      const aStats = reviewsByProduct.get(a.id)!;
      const bStats = reviewsByProduct.get(b.id)!;
      return (
        bStats.total / bStats.count -
          aStats.total / aStats.count ||
        bStats.count - aStats.count
      );
    })
    .slice(0, 6);

  const featuredProducts = allProducts.filter(
    (product) => product.is_featured
  );

  const newProducts = allProducts.filter(
    (product) => product.is_new
  );

  return (
    <main className="flex min-h-screen w-full flex-col bg-[#F7F4EC] text-[#111111]">
      {/* Storefront header: hidden on mobile in video-feed mode */}
      <header
  className={`${
    showVideoFeed ? "hidden md:block" : "sticky top-0"
  } z-40 border-b border-gray-100 bg-white/95 backdrop-blur`}
>
  <div className="sm:hidden">
    <div className="flex w-full items-center justify-between px-3 py-2.5">
      <div className="flex min-w-0 items-center gap-2">
        <CategoryMenu categories={visibleCategories} />
        <Link href="/" aria-label="Health Focus home" className="storefront-interactive block rounded-sm">
          <h1 className="text-xl font-black tracking-tight">
            Health <span className="text-[#25BDB8]">Focus</span>
          </h1>
          <p className="text-[10px] text-gray-500">Your health. Our focus.</p>
        </Link>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <StorefrontCartButton />
      </div>
    </div>

    <nav aria-label="Store navigation" className="grid grid-cols-3 gap-2 border-t border-gray-100 px-3 py-2">
      <Link href="/shop" className="storefront-interactive rounded-full bg-[#F7F4EC] py-2 text-center text-[11px] font-semibold text-gray-700">Shop</Link>
      <Link href="/track-order" className="storefront-interactive rounded-full bg-[#F7F4EC] py-2 text-center text-[11px] font-semibold text-gray-700">Track Order</Link>
      <Link href="/help" className="storefront-interactive rounded-full bg-[#F7F4EC] py-2 text-center text-[11px] font-semibold text-gray-700">Help</Link>
    </nav>
  </div>

  <div className="hidden w-full items-center justify-between px-3 py-2.5 sm:flex sm:px-6 sm:py-4">
    <div className="flex items-center gap-2 sm:gap-3">
      <CategoryMenu categories={visibleCategories} />
      <Link href="/" aria-label="Health Focus home" className="storefront-interactive block rounded-sm">
        <h1 className="text-xl font-black tracking-tight sm:text-2xl">
          Health <span className="text-[#25BDB8]">Focus</span>
        </h1>
        <p className="text-[10px] text-gray-500 sm:text-xs">Your health. Our focus.</p>
      </Link>
    </div>

    <div className="flex items-center gap-1 sm:gap-1">
      <Link href="/shop" className="storefront-interactive -mr-1 rounded-full px-2 py-2 text-[11px] font-semibold text-gray-600 transition hover:text-[#25BDB8] sm:px-3 sm:text-sm">
        Shop
      </Link>
      <Link href="/track-order" className="storefront-interactive -mr-1 rounded-full px-2 py-2 text-[11px] font-semibold text-gray-600 transition hover:text-[#25BDB8] sm:px-3 sm:text-sm">
        Track Order
      </Link>
      <Link href="/help" className="storefront-interactive hidden rounded-full px-2 py-2 text-[11px] font-semibold text-gray-600 transition hover:text-[#25BDB8] sm:px-3 sm:text-sm sm:inline-flex">
        Help
      </Link>
      <StorefrontCartButton />
    </div>
  </div>
</header>

      <div className="flex w-full flex-1 items-start">
        {/* Desktop category sidebar */}
        <div className={showVideoFeed ? "hidden md:block" : ""}>
          <CategorySidebar categories={visibleCategories} />
        </div>

        <div className="min-w-0 w-full flex-1">
          {/* Normal search bar; mobile feed has its own overlay search */}
          <section
            id="product-search"
            className={`w-full px-3 pt-3 sm:px-6 sm:pt-6 ${
              showVideoFeed ? "hidden md:block" : ""
            }`}
          >
            <ProductSearch products={allProducts} variant="home" />
          </section>

          {/* Vertical video feed */}
          {showVideoFeed && (
            <VerticalVideoFeed
              videos={videos}
              categories={visibleCategories}
              products={allProducts}
            />
          )}

          {/* Hero slider is not displayed in video-feed mode */}
          {showHeroSlider && !showVideoFeed && (
            <section className="w-full px-3 pt-3 sm:px-6 sm:pt-6">
              <HeroSlider />
            </section>
          )}

          {error || productsError ? (
            <p className="px-3 pt-8 text-sm text-red-500 sm:px-6">
              Unable to load homepage products.
            </p>
          ) : (
            <>
              <HighlightSection
                title="Best Sellers"
                description="Popular products chosen by actual customer purchases."
                products={bestSellingProducts}
              />

              <HighlightSection
                title="Top Rated"
                description="Highly rated products based on approved customer reviews."
                products={topRatedProducts}
              />

              {showFeaturedProducts && (
                <HighlightSection
                  title="Featured Products"
                  description="Explore products selected for the spotlight."
                  products={featuredProducts}
                />
              )}

              {showNewArrivals && (
                <HighlightSection
                  title="New Arrivals"
                  description="Discover the latest additions to Health Focus."
                  products={newProducts}
                />
              )}

              {!showVideoFeed &&
                !showHeroSlider &&
                !showFeaturedProducts &&
                !showNewArrivals &&
                bestSellingProducts.length === 0 &&
                topRatedProducts.length === 0 && (
                  <section className="px-3 py-10 sm:px-6">
                    <div className="rounded-2xl border border-gray-100 bg-white p-6 text-center sm:p-10">
                      <h2 className="text-lg font-bold">
                        Welcome to Health Focus
                      </h2>
                      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
                        Explore our wellness collections and discover
                        products selected to support your health and
                        wellbeing.
                      </p>
                    </div>
                  </section>
                )}
            </>
          )}

          {/* No duplicate Explore All Products link in video-feed mode */}
          {!showVideoFeed && (
            <div className="px-3 pb-8 pt-6 text-center sm:px-6 sm:pb-10">
              <Link
                href="/shop"
                className="inline-flex rounded-full border border-[#25BDB8] px-6 py-2 text-sm font-semibold text-[#159B96] hover:bg-[#E9FAF8]"
              >
                Explore All Products →
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Desktop footer retained; hidden on mobile video-feed mode */}
      <footer
        className={`${
          showVideoFeed ? "hidden md:block" : ""
        } mt-auto w-full border-t border-gray-200 bg-white`}
      >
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
            <Link href="/" className="storefront-interactive rounded-sm hover:text-[#25BDB8]">
              Home
            </Link>
            <Link href="/track-order" className="storefront-interactive rounded-sm hover:text-[#25BDB8]">
              Track Order
            </Link>
            <Link href="/cart" className="storefront-interactive rounded-sm hover:text-[#25BDB8]">
              Shopping Cart
            </Link>
            <Link href="/help" className="storefront-interactive rounded-sm hover:text-[#25BDB8]">
              Help Centre
            </Link>
          </div>

          <div className="flex items-center justify-center gap-2 sm:justify-start">
            {socialSettingsRow?.facebook_enabled && isSafeSocialUrl(socialSettingsRow.facebook_url) && (
              <a href={socialSettingsRow.facebook_url} target="_blank" rel="noopener noreferrer" title="Facebook" aria-label="Facebook" className="storefront-interactive flex h-9 w-9 items-center justify-center rounded-full border border-[#25BDB8] bg-white text-[#111111] shadow-sm transition-all duration-200 hover:border-[#25F4EE] hover:bg-[#25F4EE] hover:text-[#111111] hover:shadow-md active:scale-95 text-sm font-bold text-gray-600">
                f
              </a>
            )}
            {socialSettingsRow?.instagram_enabled && isSafeSocialUrl(socialSettingsRow.instagram_url) && (
              <a href={socialSettingsRow.instagram_url} target="_blank" rel="noopener noreferrer" title="Instagram" aria-label="Instagram" className="storefront-interactive flex h-9 w-9 items-center justify-center rounded-full border border-[#25BDB8] bg-white text-[#111111] shadow-sm transition-all duration-200 hover:border-[#25F4EE] hover:bg-[#25F4EE] hover:text-[#111111] hover:shadow-md active:scale-95 text-gray-600">
                ◎
              </a>
            )}
            {socialSettingsRow?.tiktok_enabled && isSafeSocialUrl(socialSettingsRow.tiktok_url) && (
              <a href={socialSettingsRow.tiktok_url} target="_blank" rel="noopener noreferrer" title="TikTok" aria-label="TikTok" className="storefront-interactive flex h-9 w-9 items-center justify-center rounded-full border border-[#25BDB8] bg-white text-[#111111] shadow-sm transition-all duration-200 hover:border-[#25F4EE] hover:bg-[#25F4EE] hover:text-[#111111] hover:shadow-md active:scale-95 text-sm font-black text-gray-600">
                ♪
              </a>
            )}
            {socialSettingsRow?.youtube_enabled && isSafeSocialUrl(socialSettingsRow.youtube_url) && (
              <a href={socialSettingsRow.youtube_url} target="_blank" rel="noopener noreferrer" title="YouTube" aria-label="YouTube" className="storefront-interactive flex h-9 w-9 items-center justify-center rounded-full border border-[#25BDB8] bg-white text-[#111111] shadow-sm transition-all duration-200 hover:border-[#25F4EE] hover:bg-[#25F4EE] hover:text-[#111111] hover:shadow-md active:scale-95 text-gray-600">
                ▶
              </a>
            )}
            {socialSettingsRow?.x_enabled && isSafeSocialUrl(socialSettingsRow.x_url) && (
              <a href={socialSettingsRow.x_url} target="_blank" rel="noopener noreferrer" title="X" aria-label="X" className="storefront-interactive flex h-9 w-9 items-center justify-center rounded-full border border-[#25BDB8] bg-white text-[#111111] shadow-sm transition-all duration-200 hover:border-[#25F4EE] hover:bg-[#25F4EE] hover:text-[#111111] hover:shadow-md active:scale-95 text-sm font-bold text-gray-600">
                𝕏
              </a>
            )}
            {socialSettingsRow?.whatsapp_enabled && isSafeSocialUrl(socialSettingsRow.whatsapp_url) && (
              <a href={socialSettingsRow.whatsapp_url} target="_blank" rel="noopener noreferrer" title="WhatsApp" aria-label="WhatsApp" className="storefront-interactive flex h-9 w-9 items-center justify-center rounded-full border border-[#25BDB8] bg-white text-[#111111] shadow-sm transition-all duration-200 hover:border-[#25F4EE] hover:bg-[#25F4EE] hover:text-[#111111] hover:shadow-md active:scale-95 text-gray-600">
                ☏
              </a>
            )}
          </div>

          <p className="text-center text-[10px] text-gray-400 sm:text-right">
            © {new Date().getFullYear()} Health Focus. All rights reserved.
          </p>
        </div>
      </footer>
    </main>
  );
}


function HomeLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F4EC]">
      <div className="flex flex-col items-center gap-4">
        <div
          className="h-10 w-10 animate-spin rounded-full border-4 border-[#25BDB8] border-t-transparent"
          role="status"
          aria-label="Loading"
        />
        <p className="text-sm font-semibold text-gray-600">
          Loading Health Focus...
        </p>
      </div>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<HomeLoading />}>
      <HomeContent />
    </Suspense>
  );
}
