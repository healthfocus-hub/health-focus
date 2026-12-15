export type WishlistProduct = {
  id: string;
  name: string;
  slug: string;
  price: number;
  currency: string;
  image_path: string | null;
};

export const WISHLIST_KEY = "health-focus-wishlist";
export const WISHLIST_SYNC_KEY = "health-focus-wishlist-sync-code";

export function getWishlist(): WishlistProduct[] {
  try {
    const saved = localStorage.getItem(WISHLIST_KEY);
    const items = saved ? JSON.parse(saved) : [];

    return Array.isArray(items)
      ? items.filter(
          (item) =>
            item &&
            typeof item.id === "string" &&
            typeof item.slug === "string" &&
            typeof item.name === "string"
        )
      : [];
  } catch {
    return [];
  }
}

export function getWishlistSyncCode(): string {
  return localStorage.getItem(WISHLIST_SYNC_KEY) || "";
}

export function saveWishlist(items: WishlistProduct[]) {
  const uniqueItems = Array.from(
    new Map(items.map((item) => [item.id, item])).values()
  );

  localStorage.setItem(WISHLIST_KEY, JSON.stringify(uniqueItems));
  window.dispatchEvent(new Event("wishlist-updated"));

  const code = getWishlistSyncCode();

  if (code) {
    void fetch("/api/wishlist-sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save",
        code,
        productIds: uniqueItems.map((item) => item.id),
      }),
    }).catch((error) => {
      console.error("Wishlist cloud sync failed:", error);
    });
  }
}

async function wishlistRequest(body: Record<string, unknown>) {
  const response = await fetch("/api/wishlist-sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Wishlist sync failed.");
  }

  return result;
}

export async function createWishlistSync(): Promise<string> {
  const result = await wishlistRequest({
    action: "create",
    productIds: getWishlist().map((item) => item.id),
  });

  if (typeof result.code !== "string") {
    throw new Error("Could not create a sync code.");
  }

  localStorage.setItem(WISHLIST_SYNC_KEY, result.code);
  return result.code;
}

export async function connectWishlistSync(code: string): Promise<void> {
  const cleanCode = code.trim();

  const result = await wishlistRequest({
    action: "get",
    code: cleanCode,
  });

  if (!Array.isArray(result.products)) {
    throw new Error("Could not retrieve the shared Wishlist.");
  }

  const cloudProducts = result.products as WishlistProduct[];
  const localProducts = getWishlist();

  const merged = Array.from(
    new Map(
      [...cloudProducts, ...localProducts].map((item) => [item.id, item])
    ).values()
  );

  localStorage.setItem(WISHLIST_SYNC_KEY, cleanCode);
  saveWishlist(merged);
}

export async function refreshWishlistFromCloud(): Promise<void> {
  const code = getWishlistSyncCode();

  if (!code) return;

  const result = await wishlistRequest({
    action: "get",
    code,
  });

  if (!Array.isArray(result.products)) {
    throw new Error("Could not retrieve the shared Wishlist.");
  }

  saveWishlist(result.products as WishlistProduct[]);
}
