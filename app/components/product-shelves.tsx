"use client";

import Link from "next/link";
import AddToCartButton from "@/app/components/add-to-cart-button";
import WishlistButton from "@/app/components/wishlist-button";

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

type Category = {
  id: string;
  name: string;
  slug: string;
};

export default function ProductShelves({
  categories,
  products,
  layout = "grid",
}: {
  categories: Category[];
  products: Product[];
  layout?: "grid" | "horizontal";
}) {
  if (products.length === 0) {
    return (
      <div className="px-5 py-8 text-center">
        <p className="text-sm text-gray-500">
          No products are available at the moment.
        </p>
      </div>
    );
  }

  const showCollectionHeading = categories.length > 1;
  const isCategoryPage = categories.length === 1;
  const isHorizontal = layout === "horizontal";

  return (
    <div className="space-y-8 pb-8 sm:space-y-12 sm:pb-10">
      {categories.map((category) => {
        const categoryProducts = products.filter(
          (product) => product.category_id === category.id
        );

        if (categoryProducts.length === 0) return null;

        const hasSingleProduct =
          isCategoryPage && categoryProducts.length === 1;

        return (
          <section
            key={category.id}
            id={`category-${category.slug}`}
            className="scroll-mt-28 px-3 sm:px-5"
          >
            {showCollectionHeading && (
              <div className="mb-4 flex items-end justify-between gap-3 sm:mb-5">
                <h2 className="text-lg font-bold tracking-tight text-[#111111] sm:text-2xl">
                  {category.name}
                </h2>

                <span className="shrink-0 text-[10px] font-medium text-gray-500 sm:text-xs">
                  {categoryProducts.length}{" "}
                  {categoryProducts.length === 1 ? "product" : "products"}
                </span>
              </div>
            )}

            <div
              className={
                isHorizontal
                  ? "flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-4 sm:gap-4"
                  : "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5"
              }
            >
              {categoryProducts.map((product) => (
                <article
                  key={product.id}
                  className={`group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#25BDB8]/20 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#25BDB8]/60 hover:shadow-md focus-within:border-[#25BDB8] focus-within:ring-2 focus-within:ring-[#25BDB8]/30 motion-reduce:transition-none ${
                    isHorizontal
                      ? "w-[170px] shrink-0 snap-start sm:w-[210px] lg:w-[230px]"
                      : hasSingleProduct
                        ? "col-span-2 w-full max-w-[420px] sm:col-span-2"
                        : "w-full"
                  }`}
                >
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
                  <Link
                    href={`/products/${product.slug}`}
                    aria-label={`View ${product.name} product details`}
                    className="storefront-interactive block rounded-t-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#25BDB8]"
                  >
                    <div className="relative flex h-[165px] items-center justify-center overflow-hidden bg-[#F7F4EC] sm:h-[205px] lg:h-[220px]">
                      {product.image_path ? (
                        <img
                          src={product.image_path}
                          alt={product.image_alt_text?.trim() || product.name}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          sizes={
                            isHorizontal
                              ? "(max-width: 639px) 170px, (max-width: 1023px) 210px, 230px"
                              : "(max-width: 639px) 50vw, (max-width: 1023px) 33vw, (max-width: 1279px) 25vw, 20vw"
                          }
                          className="h-full w-full object-contain p-3 transition-transform duration-300 group-hover:scale-[1.04] sm:p-4 motion-reduce:transition-none"
                        />
                      ) : (
                        <div className="text-center text-3xl sm:text-4xl">
                          🌿
                          <p className="mt-1 text-[10px] text-gray-500">
                            Image coming soon
                          </p>
                        </div>
                      )}

                      <div className="pointer-events-none absolute left-2 top-2 flex flex-col gap-1">
                        {product.is_new && (
                          <span className="rounded-full bg-[#25BDB8] px-2.5 py-1 text-[9px] font-bold tracking-wide text-white sm:text-[10px]">
                            NEW
                          </span>
                        )}

                        {product.is_featured && (
                          <span className="rounded-full bg-[#25F4EE] px-2.5 py-1 text-[9px] font-bold tracking-wide text-[#111111] sm:text-[10px]">
                            FEATURED
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="px-3 pb-2 pt-3 sm:px-4 sm:pt-4">
                      <h3 className="line-clamp-2 min-h-[40px] text-xs font-semibold leading-5 text-[#111111] transition-colors group-hover:text-[#25BDB8] sm:min-h-[44px] sm:text-sm">
                        {product.name}
                      </h3>

                      <p className="mt-1 text-sm font-extrabold text-[#25BDB8] sm:mt-2 sm:text-base">
                        {product.currency}{" "}
                        {Number(product.price).toFixed(2)}
                      </p>
                    </div>
                  </Link>

                  <div className="mt-auto px-3 pb-3 pt-2 sm:px-4 sm:pb-4">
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
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
