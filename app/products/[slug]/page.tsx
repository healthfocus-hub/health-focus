import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { supabase } from "@/lib/supabase";
import ProductActions from "@/app/components/product-actions";
import ProductShelves from "@/app/components/product-shelves";

export const instant = false;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  const { data: product } = await supabase
    .from("products")
    .select("name, description, seo_title, seo_description, image_path")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (!product) {
    return {
      title: "Product not found",
      robots: { index: false, follow: false },
    };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || "";
  const canonicalUrl = siteUrl
    ? `${siteUrl}/products/${slug}`
    : undefined;

  const title =
    product.seo_title?.trim() || product.name;

  const description =
    product.seo_description?.trim() ||
    product.description?.replace(/\s+/g, " ").trim().slice(0, 160) ||
    `Discover ${product.name} at Health Focus. Explore our health and wellness collection in Juba, South Sudan.`;

  return {
    title,
    description,
    ...(canonicalUrl
      ? { alternates: { canonical: canonicalUrl } }
      : {}),
    openGraph: {
      title,
      description,
      type: "website",
      ...(canonicalUrl ? { url: canonicalUrl } : {}),
      ...(product.image_path ? { images: [product.image_path] } : {}),
    },
    twitter: {
      card: product.image_path ? "summary_large_image" : "summary",
      title,
      description,
      ...(product.image_path ? { images: [product.image_path] } : {}),
    },
  };
}

async function ProductContent({ slug }: { slug: string }) {
  const { data: product, error } = await supabase
    .from("products")
    .select(
      "id, name, slug, price, currency, image_path, image_alt_text, description, is_new, is_featured, category_id, seo_title, seo_description"
    )
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (error || !product) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-5 text-center">
        <h1 className="text-xl font-bold text-gray-900">Product not found</h1>
        <Link
          href="/shop"
          className="mt-4 rounded-lg bg-[#25BDB8] px-5 py-3 font-semibold text-white"
        >
          Back to Shop
        </Link>
      </div>
    );
  }

  let category: { id: string; name: string; slug: string } | null = null;
  let relatedProducts: any[] = [];

  if (product.category_id) {
    const { data: categoryData } = await supabase
      .from("categories")
      .select("id, name, slug")
      .eq("id", product.category_id)
      .single();

    category = categoryData;

    const { data: relatedData } = await supabase
      .from("products")
      .select(
        "id, name, slug, price, currency, image_path, image_alt_text, description, is_new, is_featured, category_id"
      )
      .eq("category_id", product.category_id)
      .eq("status", "published")
      .neq("id", product.id)
      .order("created_at", { ascending: false })
      .limit(8);

    relatedProducts = relatedData || [];
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || "";
  const productUrl = siteUrl
    ? `${siteUrl}/products/${product.slug}`
    : undefined;

  const structuredDescription =
    product.seo_description?.trim() ||
    product.description?.replace(/\s+/g, " ").trim() ||
    `Discover ${product.name} at Health Focus.`;

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: structuredDescription,
    ...(product.image_path ? { image: [product.image_path] } : {}),
    ...(productUrl ? { url: productUrl } : {}),
    offers: {
      "@type": "Offer",
      price: Number(product.price),
      priceCurrency: product.currency,
    },
  };

  const breadcrumbSchema = siteUrl
    ? {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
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
          ...(category
            ? [
                {
                  "@type": "ListItem",
                  position: 3,
                  name: category.name,
                  item: `${siteUrl}/shop/${category.slug}`,
                },
              ]
            : []),
          {
            "@type": "ListItem",
            position: category ? 4 : 3,
            name: product.name,
            item: `${siteUrl}/products/${product.slug}`,
          },
        ],
      }
    : null;

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F7F4EC]">
      <header className="flex items-center justify-between border-b border-gray-200 bg-white px-3 py-3 sm:px-6">
        <Link href="/" className="text-lg font-black text-gray-900">
          Health <span className="text-[#25BDB8]">Focus</span>
        </Link>

        <div className="flex items-center gap-4 text-sm font-semibold">
          <Link href="/shop" className="text-gray-600 hover:text-[#25BDB8]">
            Shop
          </Link>
          <Link href="/cart" className="text-gray-700 hover:text-[#25BDB8]">
            Cart
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-6 sm:py-6">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(productSchema).replace(/</g, "\\u003c"),
          }}
        />

        {breadcrumbSchema && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(breadcrumbSchema).replace(/</g, "\\u003c"),
            }}
          />
        )}

        <Link
          href={category ? `/shop/${category.slug}` : "/shop"}
          className="mb-3 inline-flex text-xs font-semibold text-gray-500 hover:text-[#25BDB8] sm:text-sm"
        >
          ← Back to {category ? category.name : "Shop"}
        </Link>

        <section className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-start gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:gap-6 sm:p-6 lg:gap-8 lg:p-8">
          <div className="relative flex aspect-[4/5] max-h-[390px] items-center justify-center overflow-hidden rounded-lg bg-[#F7F4EC] p-0">
            {product.image_path ? (
              <img
                src={product.image_path}
                alt={product.image_alt_text?.trim() || product.name}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="text-center text-xs text-gray-400">
                Product image unavailable
              </div>
            )}

            <div className="absolute left-2 top-2 flex flex-col gap-1">
              {product.is_new && (
                <span className="rounded-full bg-[#25BDB8] px-2 py-1 text-[9px] font-bold text-white sm:text-xs">
                  NEW
                </span>
              )}
              {product.is_featured && (
                <span className="rounded-full bg-[#25F4EE] px-2 py-1 text-[9px] font-bold text-gray-900 sm:text-xs">
                  FEATURED
                </span>
              )}
            </div>
          </div>

          <div className="min-w-0">
            {category && (
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#25BDB8] sm:text-xs">
                {category.name}
              </p>
            )}

            <h1 className="text-base font-bold leading-tight text-gray-900 sm:text-2xl lg:text-3xl">
              {product.name}
            </h1>

            <p className="mt-2 text-lg font-extrabold text-[#25BDB8] sm:mt-3 sm:text-2xl">
              {product.currency} {Number(product.price).toLocaleString()}
            </p>

            <div className="my-3 h-px bg-gray-100 sm:my-4" />

            <h2 className="mb-1 text-xs font-bold text-gray-900 sm:text-sm">
              Product Description
            </h2>

            <p className="whitespace-pre-line text-[11px] leading-relaxed text-gray-600 sm:text-sm">
              {product.description ||
                "Contact us for more information about this product."}
            </p>

            <div className="my-3 rounded-lg bg-[#F7F4EC] p-2 sm:my-4 sm:p-3">
              <p className="text-[10px] font-medium text-gray-700 sm:text-xs">
                ✓ Customer assistance available
              </p>
              <p className="mt-1 text-[10px] font-medium text-gray-700 sm:text-xs">
                ✓ Order securely through Health Focus
              </p>
            </div>

            <ProductActions
              product={{
                id: product.id,
                name: product.name,
                price: product.price,
                currency: product.currency,
                image_path: product.image_path,
              }}
            />
          </div>
        </section>

        {relatedProducts.length > 0 && category && (
          <section className="mt-8">
            <h2 className="mb-3 text-lg font-bold text-gray-900 sm:text-xl">
              More from {category.name}
            </h2>
            <ProductShelves
              categories={[category]}
              products={relatedProducts}
            />
          </section>
        )}
      </main>

      <footer className="mt-auto border-t border-gray-200 bg-white">
        <div className="grid w-full grid-cols-1 items-center gap-4 px-3 py-4 sm:grid-cols-2 sm:px-6 sm:py-6">
          <div className="hidden items-center gap-2 sm:flex">
            <h2 className="text-base font-black">
              Health <span className="text-[#25BDB8]">Focus</span>
            </h2>
            <span className="text-[10px] text-gray-400">
              Your health. Our focus.
            </span>
          </div>

          <div className="hidden items-center justify-end gap-5 text-xs font-medium text-gray-500 sm:flex">
            <Link href="/" className="hover:text-[#25BDB8]">
              Home
            </Link>
            <Link href="/cart" className="hover:text-[#25BDB8]">
              Shopping Cart
            </Link>
          </div>

          <div className="flex items-center justify-center gap-2 sm:justify-start">
            <span title="Facebook" className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 text-sm font-bold text-gray-600">f</span>
            <span title="Instagram" className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 text-gray-600">◎</span>
            <span title="TikTok" className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 text-sm font-black text-gray-600">♪</span>
            <span title="YouTube" className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 text-gray-600">▶</span>
            <span title="X" className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 text-sm font-bold text-gray-600">𝕏</span>
            <a
              href="https://wa.me/211924199916"
              target="_blank"
              rel="noopener noreferrer"
              title="WhatsApp"
              aria-label="WhatsApp"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 text-gray-600"
            >
              ☏
            </a>
          </div>

          <p className="text-center text-[10px] text-gray-400 sm:text-right">
            © {new Date().getFullYear()} Health Focus. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}

export default function ProductPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F7F4EC] text-sm text-gray-500">
          Loading product...
        </div>
      }
    >
      <ProductContentWrapper params={params} />
    </Suspense>
  );
}

async function ProductContentWrapper({ params }: Props) {
  const { slug } = await params;
  return <ProductContent slug={slug} />;
}
