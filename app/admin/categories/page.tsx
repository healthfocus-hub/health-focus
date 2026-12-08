
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import CategoriesManager from "./categories-manager";

async function CategoriesContent() {
  await connection();

    const supabase = await createSupabaseServerClient();

      const { data: categories, error } = await supabase
          .from("categories")
              .select("id, name, seo_title, seo_description")
                  .order("name", { ascending: true });

                    if (error) {
                        return (
                              <div className="rounded-2xl bg-white p-6 text-sm text-red-600">
                                      Unable to load categories: {error.message}
                                            </div>
                                                );
                                                  }

                                                    const { data: products, error: productsError } = await supabase
                                                        .from("products")
                                                            .select("category_id");

                                                              if (productsError) {
                                                                  return (
                                                                        <div className="rounded-2xl bg-white p-6 text-sm text-red-600">
                                                                                Unable to load product counts: {productsError.message}
                                                                                      </div>
                                                                                          );
                                                                                            }

                                                                                              const categoryList = (categories ?? []).map((category) => ({
                                                                                                  ...category,
                                                                                                      product_count: (products ?? []).filter(
                                                                                                            (product) => product.category_id === category.id
                                                                                                                ).length,
                                                                                                                  }));

                                                                                                                    return <CategoriesManager categories={categoryList} />;
                                                                                                                    }

                                                                                                                    export default function CategoriesPage() {
                                                                                                                      return (
                                                                                                                          <main className="min-h-screen bg-[#F7F4EC] px-6 py-10 text-[#111111]">
                                                                                                                                <div className="mx-auto max-w-5xl">
                                                                                                                                        <Link
                                                                                                                                                  href="/admin/products"
                                                                                                                                                            className="text-sm text-gray-500 hover:text-black"
                                                                                                                                                                    >
                                                                                                                                                                              ← Back to Products
                                                                                                                                                                                      </Link>

                                                                                                                                                                                              <header className="mt-8">
                                                                                                                                                                                                        <p className="text-sm text-gray-500">
                                                                                                                                                                                                                    Inventory Management
                                                                                                                                                                                                                              </p>

                                                                                                                                                                                                                                        <h1 className="mt-2 text-3xl font-semibold">
                                                                                                                                                                                                                                                    Categories
                                                                                                                                                                                                                                                              </h1>

                                                                                                                                                                                                                                                                        <p className="mt-2 text-sm text-gray-500">
                                                                                                                                                                                                                                                                                    Organize and manage your product categories.
                                                                                                                                                                                                                                                                                              </p>
                                                                                                                                                                                                                                                                                                      </header>

                                                                                                                                                                                                                                                                                                              <Suspense
                                                                                                                                                                                                                                                                                                                        fallback={
                                                                                                                                                                                                                                                                                                                                    <div className="mt-8 rounded-2xl bg-white p-6 text-sm text-gray-500">
                                                                                                                                                                                                                                                                                                                                                  Loading categories...
                                                                                                                                                                                                                                                                                                                                                              </div>
                                                                                                                                                                                                                                                                                                                                                                        }
                                                                                                                                                                                                                                                                                                                                                                                >
                                                                                                                                                                                                                                                                                                                                                                                          <CategoriesContent />
                                                                                                                                                                                                                                                                                                                                                                                                  </Suspense>
                                                                                                                                                                                                                                                                                                                                                                                                        </div>
                                                                                                                                                                                                                                                                                                                                                                                                            </main>
                                                                                                                                                                                                                                                                                                                                                                                                              );
                                                                                                                                                                                                                                                                                                                                                                                                              }
                                                                                                                                                                                                                                                                                                                                                                                                              