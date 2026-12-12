"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ProductImageUpload from "./product-image-upload";
import ProductTrustFields from "../product-trust-fields";

type Category = {
  id: string;
  name: string;
};

export default function ProductForm({
  categories,
}: {
  categories: Category[];
}) {
  const router = useRouter();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [ingredients, setIngredients] = useState("");
  const [directions, setDirections] = useState("");
  const [precautions, setPrecautions] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [faqs, setFaqs] = useState<{ question: string; answer: string }[]>([]);
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [imageAltText, setImageAltText] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [categoryId, setCategoryId] = useState("");
  const [imagePath, setImagePath] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [status, setStatus] = useState("draft");

  const [trackInventory, setTrackInventory] = useState(false);
  const [stockQuantity, setStockQuantity] = useState("0");
  const [lowStockThreshold, setLowStockThreshold] = useState("5");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function createSlug(value: string) {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/admin/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          slug: createSlug(name),
          category_id: categoryId,
          price,
          currency,
          description,
          ingredients,
          directions_for_use: directions,
          precautions,
          manufacturer,
          faqs: faqs.filter((faq) => faq.question.trim() && faq.answer.trim()),
          seo_title: seoTitle.trim(),
          seo_description: seoDescription.trim(),
          image_alt_text: imageAltText.trim(),
          image_path: imagePath || null,
          is_featured: isFeatured,
          is_new: isNew,
          status,
          track_inventory: trackInventory,
          stock_quantity: Number(stockQuantity),
          low_stock_threshold: Number(lowStockThreshold),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save product.");
      }

      router.push("/admin/products");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-8 space-y-6"
    >
      <section className="rounded-2xl bg-white p-6 space-y-5">
        <h2 className="text-lg font-semibold">Product Information</h2>

        <div>
          <label className="text-sm font-medium">Product Name</label>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={120}
            placeholder="Enter product name"
            className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
          />
        </div>

        <div>
          <label className="text-sm font-medium">Category</label>
          <select
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            required
            className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
          >
            <option value="">Select a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>

          {categories.length === 0 && (
            <p className="mt-2 text-sm text-red-600">
              No categories available. Create a category first.
            </p>
          )}
        </div>

        <div>
          <label className="text-sm font-medium">Description</label>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={5}
            placeholder="Describe your product..."
            className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
          />
        </div>
      </section>

      <ProductTrustFields
        ingredients={ingredients}
        setIngredients={setIngredients}
        directions={directions}
        setDirections={setDirections}
        precautions={precautions}
        setPrecautions={setPrecautions}
        manufacturer={manufacturer}
        setManufacturer={setManufacturer}
        faqs={faqs}
        setFaqs={setFaqs}
      />

      <section className="rounded-2xl bg-white p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold">SEO Settings</h2>
          <p className="mt-1 text-sm text-gray-500">
            Optional settings to help search engines understand your product.
          </p>
        </div>

        <div>
          <label className="text-sm font-medium">SEO Title</label>
          <input
            value={seoTitle}
            onChange={(event) => setSeoTitle(event.target.value)}
            maxLength={70}
            placeholder="Enter a search-friendly product title"
            className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
          />
          <p className="mt-1 text-xs text-gray-500">
            {seoTitle.length}/70 characters. Aim for around 50–60 characters.
          </p>
        </div>

        <div>
          <label className="text-sm font-medium">SEO Meta Description</label>
          <textarea
            value={seoDescription}
            onChange={(event) => setSeoDescription(event.target.value)}
            maxLength={160}
            rows={3}
            placeholder="Write a clear summary of this product for search results"
            className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
          />
          <p className="mt-1 text-xs text-gray-500">
            {seoDescription.length}/160 characters. Describe the product accurately without unsupported health claims.
          </p>
        </div>

        <div>
          <label className="text-sm font-medium">Product Image Alt Text</label>
          <input
            value={imageAltText}
            onChange={(event) => setImageAltText(event.target.value)}
            maxLength={250}
            placeholder="Describe what is visible in the product image"
            className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
          />
          <p className="mt-1 text-xs text-gray-500">
            {imageAltText.length}/250 characters. Describe the actual image clearly.
          </p>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 space-y-5">
        <h2 className="text-lg font-semibold">Pricing</h2>

        <div>
          <label className="text-sm font-medium">Price</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            required
            placeholder="Enter price"
            className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
          />
        </div>

        <div>
          <label className="text-sm font-medium">Currency</label>
          <select
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
            className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
          >
            <option value="USD">USD ($)</option>
            <option value="SSP">SSP</option>
          </select>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 space-y-5">
        <h2 className="text-lg font-semibold">Inventory Management</h2>

        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={trackInventory}
            onChange={(event) => setTrackInventory(event.target.checked)}
            className="mt-1 h-4 w-4 accent-[#25BDB8]"
          />
          <span>
            <span className="block font-medium">Track Inventory</span>
            <span className="mt-1 block text-gray-500">
              Enable stock tracking and receive low-stock and out-of-stock
              notifications.
            </span>
          </span>
        </label>

        {trackInventory && (
          <div className="space-y-4 rounded-xl border border-[#25BDB8]/30 bg-[#25BDB8]/5 p-4">
            <div>
              <label className="text-sm font-medium">
                Stock Quantity
              </label>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={stockQuantity}
                onChange={(event) => setStockQuantity(event.target.value)}
                className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
              />
              <p className="mt-1 text-xs text-gray-500">
                How many units are currently available?
              </p>
            </div>

            <div>
              <label className="text-sm font-medium">
                Low Stock Alert Threshold
              </label>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={lowStockThreshold}
                onChange={(event) =>
                  setLowStockThreshold(event.target.value)
                }
                className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
              />
              <p className="mt-1 text-xs text-gray-500">
                Receive a low-stock alert when available stock reaches
                this quantity or lower.
              </p>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white p-6 space-y-5">
        <h2 className="text-lg font-semibold">Product Image</h2>

        <ProductImageUpload
          onUpload={(url) => setImagePath(url)}
        />
      </section>

      <section className="rounded-2xl bg-white p-6 space-y-5">
        <h2 className="text-lg font-semibold">Product Settings</h2>

        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(event) => setIsFeatured(event.target.checked)}
            className="h-4 w-4"
          />
          Feature this product
        </label>

        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={isNew}
            onChange={(event) => setIsNew(event.target.checked)}
            className="h-4 w-4"
          />
          Mark as new product
        </label>

        <div>
          <label className="text-sm font-medium">Product Status</label>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </div>
      </section>

      {error && (
        <p className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={saving || categories.length === 0}
        className="w-full rounded-xl bg-[#111111] px-6 py-4 text-sm font-medium text-white disabled:opacity-50"
      >
        {saving ? "Saving Product..." : "Save Product"}
      </button>
    </form>
  );
}
