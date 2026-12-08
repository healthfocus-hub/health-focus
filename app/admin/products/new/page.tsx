
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import ProductForm from "./product-form";

async function NewProductContent() {
  await connection();

    const supabase = await createSupabaseServerClient();

      const { data: categories } = await supabase
          .from("categories")
              .select("id, name")
                  .order("name", { ascending: true });

                    return <ProductForm categories={categories ?? []} />;
                    }

                    export default function NewProductPage() {
                      return (
                          <main className="min-h-screen bg-[#F7F4EC] px-6 py-10 text-[#111111]">
                                <div className="mx-auto max-w-3xl">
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
                                                                                                                                                    Add Product
                                                                                                                                                              </h1>

                                                                                                                                                                        <p className="mt-2 text-sm text-gray-500">
                                                                                                                                                                                    Add a new product to your Health Focus store.
                                                                                                                                                                                              </p>
                                                                                                                                                                                                      </header>

                                                                                                                                                                                                              <Suspense
                                                                                                                                                                                                                        fallback={
                                                                                                                                                                                                                                    <section className="mt-8 rounded-2xl bg-white p-6">
                                                                                                                                                                                                                                                  <p className="text-sm text-gray-500">
                                                                                                                                                                                                                                                                  Loading product form...
                                                                                                                                                                                                                                                                                </p>
                                                                                                                                                                                                                                                                                            </section>
                                                                                                                                                                                                                                                                                                      }
                                                                                                                                                                                                                                                                                                              >
                                                                                                                                                                                                                                                                                                                        <NewProductContent />
                                                                                                                                                                                                                                                                                                                                </Suspense>
                                                                                                                                                                                                                                                                                                                                      </div>
                                                                                                                                                                                                                                                                                                                                          </main>
                                                                                                                                                                                                                                                                                                                                            );
                                                                                                                                                                                                                                                                                                                                            }
                                                                                                                                                                                                                                                                                                                                            