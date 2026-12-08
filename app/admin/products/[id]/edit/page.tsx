
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import EditProductForm from "./edit-product-form";

async function EditProductContent({
  params,
  }: {
    params: Promise<{ id: string }>;
    }) {
      await connection();

        const { id } = await params;

          const supabase = await createSupabaseServerClient();

            const { data: product, error } = await supabase
                .from("products")
                    .select("*")
                        .eq("id", id)
                            .single();

                              if (error || !product) {
                                  notFound();
                                    }

                                      const { data: categories } = await supabase
                                          .from("categories")
                                              .select("id, name")
                                                  .order("name", { ascending: true });

                                                    return (
                                                        <EditProductForm
                                                              product={product}
                                                                    categories={categories ?? []}
                                                                        />
                                                                          );
                                                                          }

                                                                          export default function EditProductPage({
                                                                            params,
                                                                            }: {
                                                                              params: Promise<{ id: string }>;
                                                                              }) {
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
                                                                                                                                                                                                              Edit Product
                                                                                                                                                                                                                        </h1>

                                                                                                                                                                                                                                  <p className="mt-2 text-sm text-gray-500">
                                                                                                                                                                                                                                              Update your product information.
                                                                                                                                                                                                                                                        </p>
                                                                                                                                                                                                                                                                </header>

                                                                                                                                                                                                                                                                        <Suspense
                                                                                                                                                                                                                                                                                  fallback={
                                                                                                                                                                                                                                                                                              <section className="mt-8 rounded-2xl bg-white p-6">
                                                                                                                                                                                                                                                                                                            <p className="text-sm text-gray-500">
                                                                                                                                                                                                                                                                                                                            Loading product...
                                                                                                                                                                                                                                                                                                                                          </p>
                                                                                                                                                                                                                                                                                                                                                      </section>
                                                                                                                                                                                                                                                                                                                                                                }
                                                                                                                                                                                                                                                                                                                                                                        >
                                                                                                                                                                                                                                                                                                                                                                                  <EditProductContent params={params} />
                                                                                                                                                                                                                                                                                                                                                                                          </Suspense>
                                                                                                                                                                                                                                                                                                                                                                                                </div>
                                                                                                                                                                                                                                                                                                                                                                                                    </main>
                                                                                                                                                                                                                                                                                                                                                                                                      );
                                                                                                                                                                                                                                                                                                                                                                                                      }
                                                                                                                                                                                                                                                                                                                                                                                                      