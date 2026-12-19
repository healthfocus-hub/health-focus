import Image from "next/image";
import StorefrontCartButton from "@/app/components/storefront-cart-button";
import Link from "next/link";
import type { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import ProductShelves from "@/app/components/product-shelves";
import ProductSearch from "@/app/components/product-search";
import SocialLinks from "@/app/components/social-links";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
  title: "Shop Health and Wellness Products",
  description:
    "Explore health and wellness products at Health Focus in Juba, South Sudan. Browse our collections and discover products available in our online store.",
  alternates: siteUrl
    ? { canonical: `${siteUrl}/shop` }
    : undefined,
  openGraph: {
    title: "Shop Health and Wellness Products | Health Focus",
    description:
      "Explore health and wellness products and collections at Health Focus in Juba, South Sudan.",
    type: "website",
    siteName: "Health Focus",
    url: siteUrl ? `${siteUrl}/shop` : undefined,
  },
  twitter: {
    card: "summary",
    title: "Shop Health and Wellness Products | Health Focus",
    description:
      "Explore health and wellness products and collections at Health Focus in Juba, South Sudan.",
  },
};

export const instant = false;

export default async function ShopPage() {
  const { data: categories, error } = await supabase
    .from("categories")
    .select("id, name, slug")
    .eq("is_visible", true)
    .order("sort_order");

  const { data: products, error: productsError } = await supabase
    .from("products")
    .select(
      "id, category_id, name, slug, price, currency, image_path, image_alt_text, is_featured, is_new"
    )
    .eq("status", "published")
    .order("created_at", { ascending: false });

  const visibleCategories = categories ?? [];
  const publishedProducts = products ?? [];

  const shopJsonLd = siteUrl
    ? JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CollectionPage",
            "@id": `${siteUrl}/shop#webpage`,
            name: "Shop Health and Wellness Products | Health Focus",
            description:
              "Explore health and wellness products and collections at Health Focus in Juba, South Sudan.",
            url: `${siteUrl}/shop`,
            isPartOf: {
              "@type": "WebSite",
              name: "Health Focus",
              url: siteUrl,
            },
            breadcrumb: {
              "@id": `${siteUrl}/shop#breadcrumb`,
            },
            mainEntity: {
              "@id": `${siteUrl}/shop#product-list`,
            },
          },
          {
            "@type": "BreadcrumbList",
            "@id": `${siteUrl}/shop#breadcrumb`,
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: "Home",
                item: siteUrl,
              },
              {
                "@type": "ListItem",
                position: 2,
                name: "Shop",
                item: `${siteUrl}/shop`,
              },
            ],
          },
          {
            "@type": "ItemList",
            "@id": `${siteUrl}/shop#product-list`,
            name: "Health Focus Products",
            numberOfItems: publishedProducts.length,
            itemListElement: publishedProducts.map((product, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: product.name,
              url: `${siteUrl}/products/${product.slug}`,
            })),
          },
        ],
      }).replace(/</g, "\\u003c")
    : null;

  return (
    <main className="min-h-screen bg-[#F7F4EC] text-[#111111]">
      {shopJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: shopJsonLd }}
        />
      )}

      <div className="flex min-h-screen w-full flex-col">
        <div className="flex-1">
          {/* Header */}
          <header className="sticky top-0 z-40 border-b border-gray-100 bg-white/95 backdrop-blur">
            <div className="hidden mx-auto max-w-7xl items-center justify-between px-4 py-3 sm:flex sm:px-5 sm:py-4">
              <Link
                href="/"
                aria-label="Health Focus home"
                className="storefront-interactive block rounded-sm"
              >
                <h1 className="text-xl font-black tracking-tight sm:text-2xl">
                  Health <span className="text-[#25BDB8]">Focus</span>
                </h1>
                <p className="text-[10px] text-gray-500 sm:text-xs">
                  Your health. Our focus.
                </p>
              </Link>

              <div className="flex items-center gap-1 sm:gap-2">
                <Link
                  href="/"
                  className="storefront-interactive hidden sm:-mr-2 rounded-full px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 sm:inline-flex sm:text-sm"
                >
                  Home
                </Link>

                <Link
                  href="/"
                  className="storefront-interactive rounded-full px-1 py-2 text-xs font-semibold text-gray-600 transition hover:bg-gray-100 hover:text-[#25BDB8] sm:hidden"
                >
                  Home
                </Link>

                <Link
                  href="/track-order"
                  className="storefront-interactive hidden sm:-mr-2 rounded-full px-3 py-2 text-xs font-semibold text-gray-600 transition hover:bg-gray-100 hover:text-[#25BDB8] sm:inline-flex sm:text-sm"
                >
                  Track Order
                </Link>
                <Link
                  href="/help"
                  className="storefront-interactive rounded-full px-3 py-2 text-xs font-semibold text-gray-600 transition hover:bg-gray-100 hover:text-[#25BDB8] sm:text-sm"
                >
                  Help
                </Link>
                <StorefrontCartButton />
              </div>
            </div>

            <div className="flex w-full items-center gap-2 px-3 py-2 sm:hidden">
              <Link
                href="/"
                aria-label="Health Focus home"
                className="storefront-interactive block shrink-0 rounded-sm"
              >
                <Image
                  src="/health-focus-logo.png"
                  alt="Health Focus"
                  width={96}
                  height={96}
                  priority
                  className="h-10 w-10 object-contain"
                />
              </Link>

              <div className="min-w-0 flex-1">
                <ProductSearch products={publishedProducts} variant="shop" />
              </div>

              <Link
                href="/help"
                aria-label="Help Centre"
                title="Help Centre"
                className="storefront-interactive flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-[#F7F4EC] hover:text-[#25BDB8]"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M9.6 9a2.5 2.5 0 1 1 4.2 1.8c-1.1 1-1.8 1.4-1.8 3" />
                  <path d="M12 17h.01" />
                </svg>
              </Link>
            </div>
          </header>

          {/* Shop Introduction */}
          <section className="mx-auto max-w-7xl px-4 pt-7 sm:px-5 sm:pt-12">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#25BDB8] sm:text-xs">
              Explore wellness
            </p>

            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-4xl">
              Shop Health Focus
            </h2>

            <p className="mt-2 max-w-lg text-xs leading-5 text-gray-500 sm:text-sm sm:leading-6">
              Discover wellness products across our collections and find what
              you need.
            </p>
          </section>

          {/* Product Search */}
          <section className="mx-auto hidden max-w-7xl px-4 pt-5 sm:block sm:px-5 sm:pt-7">
            <ProductSearch
              products={publishedProducts}
              variant="shop"
            />
          </section>

          {/* Quick Collection Navigation */}
          {!error && visibleCategories.length > 0 && (
            <nav
              aria-label="Browse product collections"
              className="mx-auto mt-6 max-w-7xl px-4 sm:px-5"
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-xs font-bold text-gray-800 sm:text-sm">
                  Browse collections
                </h2>

                <span className="text-[10px] text-gray-400 sm:text-xs">
                  {visibleCategories.length} collections
                </span>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-3">
                {visibleCategories.map((category) => {
                  const productCount = publishedProducts.filter(
                    (product) => product.category_id === category.id
                  ).length;

                  return (
                    <Link
                      key={category.id}
                      href={`#category-${category.slug}`}
                      className="storefront-interactive flex shrink-0 items-center gap-2 rounded-full border border-[#25BDB8]/25 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:border-[#25BDB8] hover:bg-[#25BDB8]/5 hover:text-[#168F8B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25BDB8] sm:px-4 sm:py-2.5 sm:text-sm"
                    >
                      <span>{category.name}</span>

                      <span className="rounded-full bg-[#F7F4EC] px-2 py-0.5 text-[10px] font-bold text-gray-500">
                        {productCount}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </nav>
          )}

          {/* Product Collections */}
          <section className="mx-auto max-w-7xl pt-6 sm:pt-10">
            {error ? (
              <p className="px-5 text-sm text-red-500">
                Unable to load collections.
              </p>
            ) : productsError ? (
              <p className="px-5 text-sm text-red-500">
                Unable to load products.
              </p>
            ) : (
              <ProductShelves
                categories={visibleCategories}
                products={publishedProducts}
                layout="horizontal"
              />
            )}
          </section>
        </div>

        {/* Homepage-matching Footer */}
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
              <Link
                href="/"
                className="storefront-interactive hover:text-[#25BDB8]"
              >
                Home
              </Link>

              <Link
                href="/track-order"
                className="storefront-interactive hover:text-[#25BDB8]"
              >
                Track Order
              </Link>

              <Link
                href="/cart"
                className="storefront-interactive hover:text-[#25BDB8]"
              >
                Shopping Cart
              </Link>
              <Link
                href="/help"
                className="storefront-interactive hover:text-[#25BDB8]"
              >
                Help Centre
              </Link>
            </div>

            <SocialLinks />

            <p className="text-center text-[10px] text-gray-400 sm:text-right">
              © {new Date().getFullYear()} Health Focus. All rights reserved.
            </p>
          </div>
        </footer>
      </div>
    </main>
  );
}
