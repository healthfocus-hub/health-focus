import type { MetadataRoute } from "next";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");

  // Wait until the real public domain is configured.
  if (!siteUrl) return [];

  const supabase = await createSupabaseServerClient();

  const [categoriesResult, productsResult] = await Promise.all([
    supabase
      .from("categories")
      .select("slug, updated_at")
      .eq("is_visible", true),

    supabase
      .from("products")
      .select("slug, updated_at")
      .eq("status", "published"),
  ]);

  if (categoriesResult.error || productsResult.error) {
    console.error("Sitemap query failed:", {
      categories: categoriesResult.error,
      products: productsResult.error,
    });
    return [];
  }

  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${siteUrl}/shop`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];

  const categoryPages: MetadataRoute.Sitemap = (
    categoriesResult.data ?? []
  )
    .filter((category) => category.slug)
    .map((category) => ({
      url: `${siteUrl}/shop/${category.slug}`,
      lastModified: category.updated_at
        ? new Date(category.updated_at)
        : now,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

  const productPages: MetadataRoute.Sitemap = (
    productsResult.data ?? []
  )
    .filter((product) => product.slug)
    .map((product) => ({
      url: `${siteUrl}/products/${product.slug}`,
      lastModified: product.updated_at
        ? new Date(product.updated_at)
        : now,
      changeFrequency: "weekly",
      priority: 0.8,
    }));

  return [...staticPages, ...categoryPages, ...productPages];
}
