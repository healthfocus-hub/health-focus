import StorefrontCartButton from "@/app/components/storefront-cart-button";
import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { supabase } from "@/lib/supabase";
import ProductActions from "@/app/components/product-actions";
import ProductImageViewer from "@/app/components/product-image-viewer";
import ProductShelves from "@/app/components/product-shelves";
import SocialLinks from "@/app/components/social-links";
import ProductReviews from "@/app/components/product-reviews";
import ProductViewTracker from "@/app/components/product-view-tracker";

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
      "id, name, slug, price, currency, image_path, image_alt_text, description, ingredients, directions_for_use, precautions, manufacturer, faqs, is_new, is_featured, category_id, seo_title, seo_description, track_inventory, stock_quantity"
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

  const { data: approvedReviews } = await supabase
    .from("product_reviews")
    .select("id, reviewer_name, rating, review_text, created_at")
    .eq("product_id", product.id)
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(50);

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
      ...(product.track_inventory
        ? {
            availability:
              Number(product.stock_quantity) > 0
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
          }
        : {}),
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
      <header className="border-b border-gray-200 bg-white px-3 sm:px-6">
  <div className="flex items-center justify-between gap-2 py-3 sm:hidden">
    <Link href="/" className="text-lg font-black text-gray-900">
      Health <span className="text-[#25BDB8]">Focus</span>
    </Link>
    <div className="flex items-center gap-2">
      <Link href="/shop" className="storefront-interactive -mr-1 rounded-full px-2 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100">
        Shop
      </Link>
      <Link href="/help" className="storefront-interactive rounded-full px-2 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100">
        Help
      </Link>
      <StorefrontCartButton />
    </div>
  </div>

  <div className="hidden items-center justify-between py-3 sm:flex">
    <Link href="/" className="text-lg font-black text-gray-900">
      Health <span className="text-[#25BDB8]">Focus</span>
    </Link>

    <div className="flex items-center gap-4 text-sm font-semibold">
      <Link href="/shop" className="text-gray-600 hover:text-[#25BDB8]">
        Shop
      </Link>
      <Link href="/track-order" className="text-xs font-semibold text-gray-600 hover:text-[#25BDB8] sm:text-sm">
        Track Order
      </Link>
      <Link href="/help" className="text-xs font-semibold text-gray-600 hover:text-[#25BDB8] sm:text-sm">
        Help
      </Link>
      <StorefrontCartButton />
    </div>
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
          <ProductImageViewer
            src={product.image_path}
            alt={product.image_alt_text?.trim() || product.name}
            isNew={product.is_new}
            isFeatured={product.is_featured}
          />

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

        {(product.ingredients || product.directions_for_use ||
          product.precautions || product.manufacturer ||
          (Array.isArray(product.faqs) && product.faqs.length > 0)) && (
          <section className="mt-6 space-y-4">
            <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
              <h2 className="text-lg font-bold text-gray-900">
                Product Information
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Refer to the product packaging and manufacturer instructions.
              </p>

              {product.ingredients && (
                <div className="mt-5 border-t border-gray-100 pt-4">
                  <h3 className="font-semibold text-gray-900">Ingredients / Composition</h3>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-600">
                    {product.ingredients}
                  </p>
                </div>
              )}

              {product.directions_for_use && (
                <div className="mt-5 border-t border-gray-100 pt-4">
                  <h3 className="font-semibold text-gray-900">Directions for Use</h3>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-600">
                    {product.directions_for_use}
                  </p>
                </div>
              )}

              {product.precautions && (
                <div className="mt-5 rounded-xl bg-[#F7F4EC] p-4">
                  <h3 className="font-semibold text-gray-900">Precautions & Warnings</h3>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-700">
                    {product.precautions}
                  </p>
                </div>
              )}

              {product.manufacturer && (
                <div className="mt-5 border-t border-gray-100 pt-4">
                  <h3 className="font-semibold text-gray-900">Manufacturer</h3>
                  <p className="mt-2 text-sm text-gray-600">{product.manufacturer}</p>
                </div>
              )}
            </div>

            {Array.isArray(product.faqs) && product.faqs.length > 0 && (
              <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
                <h2 className="text-lg font-bold text-gray-900">
                  Frequently Asked Questions
                </h2>
                <div className="mt-4 divide-y divide-gray-100">
                  {product.faqs.map((faq: { question: string; answer: string }, index: number) => (
                    <details key={index} className="py-4 first:pt-0 last:pb-0">
                      <summary className="cursor-pointer text-sm font-semibold text-gray-900">
                        {faq.question}
                      </summary>
                      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-600">
                        {faq.answer}
                      </p>
                    </details>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        <ProductViewTracker productId={product.id} slug={product.slug} />

        <ProductReviews
          productId={product.id}
          reviews={approvedReviews ?? []}
        />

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
            <Link href="/" className="hover:text-[#25BDB8]">
              Home
            </Link>
            <Link href="/track-order" className="hover:text-[#25BDB8]">
              Track Order
            </Link>
            <Link href="/cart" className="hover:text-[#25BDB8]">
              Shopping Cart
            </Link>
            <Link href="/help" className="hover:text-[#25BDB8]">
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
