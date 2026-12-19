"use client";
import Image from "next/image";

import Link from "next/link";
import { useEffect, useState } from "react";
import AddToCartButton from "@/app/components/add-to-cart-button";
import ProductSearch from "@/app/components/product-search";
import {
  getWishlist,
  getWishlistSyncCode,
  saveWishlist,
  createWishlistSync,
  connectWishlistSync,
  refreshWishlistFromCloud,
  type WishlistProduct,
} from "@/lib/wishlist";

type SearchProduct = {
  id: string;
  name: string;
  slug: string;
  price: number;
  currency: string;
  image_path: string | null;
};

export default function WishlistPage({
  searchProducts,
}: {
  searchProducts: SearchProduct[];
}) {
  const [products, setProducts] = useState<WishlistProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncCode, setSyncCode] = useState("");
  const [connectCode, setConnectCode] = useState("");
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");

  useEffect(() => {
    const sync = () => setProducts(getWishlist());

    sync();
    setSyncCode(getWishlistSyncCode());

    window.addEventListener("wishlist-updated", sync);
    window.addEventListener("storage", sync);

    async function loadCloudWishlist() {
      try {
        await refreshWishlistFromCloud();
        setSyncCode(getWishlistSyncCode());
      } catch (error) {
        console.error("Could not refresh Wishlist:", error);
      } finally {
        setProducts(getWishlist());
        setLoading(false);
      }
    }

    void loadCloudWishlist();

    return () => {
      window.removeEventListener("wishlist-updated", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  async function handleCreateSync() {
    setSyncBusy(true);
    setSyncMessage("");

    try {
      const code = await createWishlistSync();
      setSyncCode(code);
      setSyncMessage("Your private sync code is ready. Use it on your other device.");
    } catch (error) {
      setSyncMessage(
        error instanceof Error ? error.message : "Could not create your sync code."
      );
    } finally {
      setSyncBusy(false);
    }
  }

  async function handleConnectSync() {
    if (!connectCode.trim()) {
      setSyncMessage("Enter your sync code first.");
      return;
    }

    setSyncBusy(true);
    setSyncMessage("");

    try {
      await connectWishlistSync(connectCode);
      setSyncCode(getWishlistSyncCode());
      setProducts(getWishlist());
      setConnectCode("");
      setSyncMessage("Your devices are now connected. Your Wishlist has been synchronized.");
    } catch (error) {
      setSyncMessage(
        error instanceof Error ? error.message : "Could not connect your Wishlist."
      );
    } finally {
      setSyncBusy(false);
    }
  }

  function removeProduct(id: string) {
    const updated = products.filter((product) => product.id !== id);
    saveWishlist(updated);
    setProducts(updated);
  }

  return (
    <main className="min-h-screen bg-[#F7F4EC] px-4 py-4 sm:px-6 sm:py-12">
      <header className="-mx-4 -mt-4 mb-5 w-[calc(100%+2rem)] border-b border-gray-100 bg-white sm:hidden">
        <div className="flex w-full items-center gap-2 px-3 py-2">
          <Link href="/" aria-label="Health Focus home" className="shrink-0">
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
            <ProductSearch products={searchProducts} variant="shop" />
          </div>

          <Link
            href="/help"
            aria-label="Help Centre"
            className="storefront-interactive flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#25BDB8] hover:bg-[#E9FAF8]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M9.09 9a3 3 0 0 1 5.82 1c0 2-3 3-3 3" />
              <path d="M12 17h.01" />
            </svg>
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#168C87]">
              Your saved products
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-[#111111] sm:text-3xl">
              My Wishlist
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              {products.length} {products.length === 1 ? "item" : "items"} saved
            </p>
          </div>
          <Link
            href="/shop"
            className="storefront-interactive rounded-full border border-[#25BDB8] bg-white px-4 py-2 text-xs font-bold text-[#111111] transition hover:bg-[#25F4EE] sm:text-sm"
          >
            Continue shopping
          </Link>
        </div>

        <section className="mb-8 rounded-2xl border border-[#25BDB8]/20 bg-white p-4 sm:p-5">
          <h2 className="text-base font-bold text-[#111111]">
            Sync across devices
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Use a private code to access the same Wishlist on your phone and computer. No account or login required.
          </p>

          {syncCode ? (
            <div className="mt-4">
              <p className="text-xs font-semibold text-gray-600">
                Your private sync code
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <code className="rounded-lg bg-[#F7F4EC] px-3 py-2 text-sm font-bold tracking-wide text-[#111111]">
                  {syncCode}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(syncCode);
                    setSyncMessage("Sync code copied.");
                  }}
                  className="storefront-interactive rounded-full border border-[#25BDB8] px-4 py-2 text-xs font-bold text-[#111111] transition hover:bg-[#25F4EE]"
                >
                  Copy code
                </button>
              </div>
              <p className="mt-2 text-xs text-gray-500">
                Keep this code private. Anyone with it can access your shared Wishlist.
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleCreateSync}
              disabled={syncBusy || loading}
              className="storefront-interactive mt-4 rounded-full bg-[#25BDB8] px-5 py-2.5 text-sm font-bold text-[#111111] transition hover:bg-[#25F4EE] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {syncBusy ? "Please wait..." : "Create sync code"}
            </button>
          )}

          <div className="mt-5 border-t border-gray-100 pt-4">
            <label
              htmlFor="wishlist-sync-code"
              className="text-sm font-semibold text-[#111111]"
            >
              Connect another device
            </label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                id="wishlist-sync-code"
                type="text"
                value={connectCode}
                onChange={(event) => setConnectCode(event.target.value)}
                placeholder="Enter your private sync code"
                autoComplete="off"
                className="storefront-interactive min-w-0 flex-1 rounded-full border border-gray-200 bg-white px-4 py-2.5 text-sm text-[#111111]"
              />
              <button
                type="button"
                onClick={handleConnectSync}
                disabled={syncBusy || loading || !connectCode.trim()}
                className="storefront-interactive rounded-full border border-[#25BDB8] px-5 py-2.5 text-sm font-bold text-[#111111] transition hover:bg-[#25F4EE] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {syncBusy ? "Connecting..." : "Connect"}
              </button>
            </div>
          </div>

          {syncMessage && (
            <p aria-live="polite" className="mt-3 text-sm text-[#168C87]">
              {syncMessage}
            </p>
          )}
        </section>

        {loading ? (
          <div className="rounded-2xl border border-[#25BDB8]/20 bg-white px-5 py-14 text-center">
            <p className="text-sm text-gray-500">Loading your Wishlist...</p>
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-[#25BDB8]/20 bg-white px-5 py-14 text-center">
            <p className="text-lg font-bold text-[#111111]">
              Your Wishlist is empty
            </p>
            <p className="mt-2 text-sm text-gray-500">
              Save products you like by tapping the heart on a product.
            </p>
            <Link
              href="/shop"
              className="storefront-interactive mt-5 inline-flex rounded-full bg-[#25BDB8] px-6 py-2.5 text-sm font-bold text-[#111111] transition hover:bg-[#25F4EE]"
            >
              Explore products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
            {products.map((product) => (
              <article
                key={product.id}
                className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#25BDB8]/20 bg-white shadow-sm"
              >
                <Link
                  href={`/products/${product.slug}`}
                  className="storefront-interactive block"
                >
                  <div className="flex h-40 items-center justify-center bg-[#F7F4EC] p-3 sm:h-52">
                    {product.image_path ? (
                      <img
                        src={product.image_path}
                        alt={product.name}
                        loading="lazy"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <span className="text-3xl">🌿</span>
                    )}
                  </div>
                  <div className="px-3 pt-3">
                    <h2 className="line-clamp-2 min-h-10 text-xs font-semibold leading-5 text-[#111111] sm:text-sm">
                      {product.name}
                    </h2>
                    <p className="mt-1 text-sm font-extrabold text-[#25BDB8]">
                      {product.currency} {Number(product.price).toFixed(2)}
                    </p>
                  </div>
                </Link>

                <div className="mt-auto space-y-2 px-3 pb-3 pt-3">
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
                  <button
                    type="button"
                    onClick={() => removeProduct(product.id)}
                    className="storefront-interactive w-full rounded-full border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 transition hover:border-red-300 hover:text-red-600"
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
