"use client";

import { useEffect, useState } from "react";
import type { FormEvent, ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import ProductTrustFields from "../../product-trust-fields";

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

type Category = {
  id: string;
  name: string;
};

type Product = {
  id: string;
  name: string;
  slug: string;
  category_id: string;
  price: number;
  currency: string;
  description: string | null;
  ingredients?: string | null;
  directions_for_use?: string | null;
  precautions?: string | null;
  manufacturer?: string | null;
  faqs?: { question: string; answer: string }[] | null;
  seo_title?: string | null;
  seo_description?: string | null;
  image_alt_text?: string | null;
  image_path: string | null;
  is_featured: boolean;
  is_new: boolean;
  status: string;
  track_inventory?: boolean;
  stock_quantity?: number;
  low_stock_threshold?: number;
};

type ProductBatch = {
  id: string;
  batch_number: string;
  expiry_date: string | null;
  quantity_remaining: number;
  is_legacy: boolean;
  received_date: string;
};

type InventoryMovement = {
  id: string;
  product_batch_id?: string | null;
  movement_type: string;
  quantity_change: number;
  reason: string | null;
  reference_type: string | null;
  reference_id: string | null;
  stock_before: number | null;
  stock_after: number | null;
  created_by: string | null;
  created_at: string;
};

export default function EditProductForm({
  product,
  categories,
}: {
  product: Product;
  categories: Category[];
}) {
  const router = useRouter();

  const [imagePath, setImagePath] = useState(product.image_path || "");
  const [preview, setPreview] = useState(product.image_path || "");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [seoTitle, setSeoTitle] = useState(product.seo_title || "");
  const [seoDescription, setSeoDescription] = useState(
    product.seo_description || ""
  );
  const [imageAltText, setImageAltText] = useState(
    product.image_alt_text || ""
  );
  const [ingredients, setIngredients] = useState(product.ingredients || "");
  const [directions, setDirections] = useState(product.directions_for_use || "");
  const [precautions, setPrecautions] = useState(product.precautions || "");
  const [manufacturer, setManufacturer] = useState(product.manufacturer || "");
  const [faqs, setFaqs] = useState<{ question: string; answer: string }[]>(
    product.faqs || []
  );

  const [stockQuantity, setStockQuantity] = useState(
    product.stock_quantity ?? 0
  );
  const [receiveQuantity, setReceiveQuantity] = useState("");
  const [receiveBatchNumber, setReceiveBatchNumber] = useState("");
  const [receiveExpiryDate, setReceiveExpiryDate] = useState("");
  const [receiveReason, setReceiveReason] = useState("");
  const [receiving, setReceiving] = useState(false);
  const [stockMessage, setStockMessage] = useState("");
  const [stockError, setStockError] = useState("");

  const [adjustmentQuantity, setAdjustmentQuantity] = useState("");
  const [adjustmentBatchId, setAdjustmentBatchId] = useState("");
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [adjustmentMessage, setAdjustmentMessage] = useState("");
  const [adjustmentError, setAdjustmentError] = useState("");

  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [batches, setBatches] = useState<ProductBatch[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState("");

  useEffect(() => {
    if (!preview.startsWith("blob:")) return;

    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  async function loadInventoryHistory() {
    setLoadingHistory(true);
    setHistoryError("");

    try {
      const response = await fetch(
        `/api/admin/products/${product.id}/inventory`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load inventory history.");
      }

      setMovements(result.movements ?? []);
      setBatches(result.batches ?? []);
    } catch (err) {
      setHistoryError(
        err instanceof Error ? err.message : "Unable to load inventory history."
      );
    } finally {
      setLoadingHistory(false);
    }
  }

  useEffect(() => {
    loadInventoryHistory();
  }, [product.id]);

  async function handleImageChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Please upload a JPG, PNG, or WEBP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must not exceed 5MB.");
      return;
    }

    setPreview(URL.createObjectURL(file));
    setUploading(true);

    try {
      const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(filePath, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from("product-images")
        .getPublicUrl(filePath);

      setImagePath(data.publicUrl);
      setPreview(data.publicUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Image upload failed."
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleReceiveStock() {
    const quantity = Number(receiveQuantity);
    const batchNumber = receiveBatchNumber.trim();

    if (!batchNumber || batchNumber.length > 100) {
      setStockError("Enter a batch number (maximum 100 characters).");
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000000) {
      setStockError("Enter a valid quantity greater than zero.");
      return;
    }

    setReceiving(true);
    setStockError("");
    setStockMessage("");

    try {
      const response = await fetch(
        `/api/admin/products/${product.id}/inventory`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            quantity,
            batchNumber,
            expiryDate: receiveExpiryDate || null,
            reason: receiveReason.trim(),
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to receive stock.");
      }

      const newBalance = Number(result.inventory?.stock_after);

      if (!Number.isFinite(newBalance)) {
        throw new Error("Stock was received, but the updated balance was not returned. Refresh the page to verify it.");
      }

      setStockQuantity(newBalance);
      setReceiveQuantity("");
      setReceiveBatchNumber("");
      setReceiveExpiryDate("");
      setReceiveReason("");
      setStockMessage(
        `${quantity} units received successfully. New stock balance: ${newBalance}.`
      );

      await loadInventoryHistory();
      router.refresh();
    } catch (err) {
      setStockError(
        err instanceof Error ? err.message : "Unable to receive stock."
      );
    } finally {
      setReceiving(false);
    }
  }

  async function handleAdjustStock() {
    const quantityChange = Number(adjustmentQuantity);

    if (
      !Number.isInteger(quantityChange) ||
      quantityChange === 0 ||
      Math.abs(quantityChange) > 1000000
    ) {
      setAdjustmentError("Enter a positive or negative whole number, not zero.");
      return;
    }

    setAdjusting(true);
    setAdjustmentError("");
    setAdjustmentMessage("");

    try {
      const response = await fetch(
        `/api/admin/products/${product.id}/inventory`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            quantityChange,
            batchId: quantityChange < 0 ? adjustmentBatchId || null : null,
            reason: adjustmentReason.trim(),
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to adjust stock.");
      }

      const newBalance = Number(result.inventory?.stock_after);

      if (!Number.isFinite(newBalance)) {
        throw new Error(
          "Adjustment was submitted, but the updated balance was not returned. Refresh the page to verify it."
        );
      }

      setStockQuantity(newBalance);
      setAdjustmentQuantity("");
      setAdjustmentBatchId("");
      setAdjustmentReason("");
      setAdjustmentMessage(
        `Stock adjusted successfully. New balance: ${newBalance}.`
      );

      await loadInventoryHistory();
      router.refresh();
    } catch (err) {
      setAdjustmentError(
        err instanceof Error ? err.message : "Unable to adjust stock."
      );
    } finally {
      setAdjusting(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError("");

    const formData = new FormData(event.currentTarget);

    const payload = {
      name: String(formData.get("name") || "").trim(),
      slug: String(formData.get("slug") || "").trim(),
      category_id: String(formData.get("category_id") || ""),
      price: Number(formData.get("price")),
      currency: String(formData.get("currency") || "USD"),
      description: String(formData.get("description") || "").trim(),
      ingredients,
      directions_for_use: directions,
      precautions,
      manufacturer,
      faqs: faqs.filter((faq) => faq.question.trim() && faq.answer.trim()),
      image_path: imagePath || null,
      is_featured: formData.get("is_featured") === "on",
      is_new: formData.get("is_new") === "on",
      status: String(formData.get("status") || "draft"),
      track_inventory: formData.get("track_inventory") === "on",
      low_stock_threshold: Number(
        formData.get("low_stock_threshold") ?? 5
      ),
      seo_title: seoTitle.trim(),
      seo_description: seoDescription.trim(),
      image_alt_text: imageAltText.trim(),
    };

    try {
      const response = await fetch(
        `/api/admin/products/${product.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to update product.");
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

  async function handleDelete() {
    const confirmed = window.confirm(
      "Are you sure you want to delete this product? This action cannot be undone."
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/products/${product.id}`,
        {
          method: "DELETE",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to delete product.");
      }

      router.push("/admin/products");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete product."
      );
    } finally {
      setSaving(false);
    }
  }

  function movementLabel(type: string) {
    const labels: Record<string, string> = {
      opening: "Opening stock",
      restock: "Stock received",
      adjustment: "Manual adjustment",
      reservation: "Checkout deduction",
      release: "Stock released",
      sale: "Sale",
      return: "Stock returned",
    };

    return labels[type] || type;
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-8">

      {/* Product Information */}
      <section className="rounded-2xl border border-gray-100 bg-white p-6">
        <h2 className="text-lg font-semibold">Product Information</h2>
        <p className="mt-1 text-sm text-gray-500">
          Update the basic details of your product.
        </p>

        <div className="mt-6 space-y-5">
          <div>
            <label className="text-sm font-medium">Product Name</label>
            <input
              name="name"
              defaultValue={product.name}
              required
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
            />
          </div>

          <div>
            <label className="text-sm font-medium">Product Slug</label>
            <input
              name="slug"
              defaultValue={product.slug}
              required
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
            />
          </div>

          <div>
            <label className="text-sm font-medium">Category</label>
            <select
              name="category_id"
              defaultValue={product.category_id}
              required
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
            >
              <option value="">Select category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-sm font-medium">Description</label>
            <textarea
              name="description"
              defaultValue={product.description || ""}
              rows={5}
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
            />
          </div>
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

      {/* SEO Settings */}
      <section className="rounded-2xl border border-[#25BDB8]/30 bg-white p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">SEO Settings</h2>
            <span className="rounded-full bg-[#25BDB8]/10 px-3 py-1 text-xs font-medium text-[#168F8B]">
              Optional
            </span>
          </div>
          <p className="mt-1 text-sm text-gray-500">
            Improve how this product appears in Google search results and help
            visitors using screen readers understand its image.
          </p>
        </div>

        <div className="mt-6 space-y-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="seo_title" className="text-sm font-medium">
                SEO Title
              </label>
              <span className={`text-xs ${
                seoTitle.length > 60 ? "text-amber-600" : "text-gray-400"
              }`}>
                {seoTitle.length}/70 characters
              </span>
            </div>
            <input
              id="seo_title"
              type="text"
              value={seoTitle}
              onChange={(event) => setSeoTitle(event.target.value)}
              maxLength={70}
              placeholder="Example: Product Name | Health Focus Juba"
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
            />
            <p className="mt-1 text-xs text-gray-500">
              Use the product name and, where natural, a relevant search term.
              Aim for around 50–60 characters.
            </p>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="seo_description" className="text-sm font-medium">
                SEO Meta Description
              </label>
              <span className={`text-xs ${
                seoDescription.length > 155 ? "text-amber-600" : "text-gray-400"
              }`}>
                {seoDescription.length}/160 characters
              </span>
            </div>
            <textarea
              id="seo_description"
              value={seoDescription}
              onChange={(event) => setSeoDescription(event.target.value)}
              maxLength={160}
              rows={3}
              placeholder="Write a clear, accurate summary of this product."
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
            />
            <p className="mt-1 text-xs text-gray-500">
              Briefly describe what the product is. Keep the wording accurate
              and avoid unsupported health or treatment claims.
            </p>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="image_alt_text" className="text-sm font-medium">
                Product Image Alt Text
              </label>
              <span className="text-xs text-gray-400">
                {imageAltText.length}/250 characters
              </span>
            </div>
            <input
              id="image_alt_text"
              type="text"
              value={imageAltText}
              onChange={(event) => setImageAltText(event.target.value)}
              maxLength={250}
              placeholder="Describe what is visibly shown in the product image"
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
            />
            <p className="mt-1 text-xs text-gray-500">
              Describe the actual image clearly, for example its product name,
              packaging, and visible features. Leave blank to use the product name.
            </p>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="rounded-2xl border border-gray-100 bg-white p-6">
        <h2 className="text-lg font-semibold">Pricing</h2>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium">Price</label>
            <input
              name="price"
              type="number"
              min="0"
              step="0.01"
              defaultValue={product.price}
              required
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
            />
          </div>

          <div>
            <label className="text-sm font-medium">Currency</label>
            <select
              name="currency"
              defaultValue={product.currency}
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
            >
              <option value="USD">USD ($)</option>
              <option value="SSP">SSP</option>
            </select>
          </div>
        </div>
      </section>

      {/* Inventory Management */}
      <section className="rounded-2xl border border-gray-100 bg-white p-6">
        <h2 className="text-lg font-semibold">Inventory Management</h2>
        <p className="mt-1 text-sm text-gray-500">
          Control available stock and receive inventory alerts.
        </p>

        <div className="mt-5 space-y-5">
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="track_inventory"
              defaultChecked={product.track_inventory ?? false}
              className="mt-1 h-4 w-4 accent-[#25BDB8]"
            />
            <span>
              <span className="block font-medium">Track Inventory</span>
              <span className="mt-1 block text-gray-500">
                Enable stock tracking and low-stock or out-of-stock alerts.
              </span>
            </span>
          </label>

          <div className="rounded-xl border border-[#25BDB8]/30 bg-[#25BDB8]/5 p-4 space-y-4">
            <div>
              <label className="text-sm font-medium">
                Stock Quantity
              </label>
              <input
                name="stock_quantity"
                type="number"
                min="0"
                step="1"
                value={stockQuantity}
                readOnly
                required
                className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3"
              />
              <p className="mt-1 text-xs text-gray-500">
                Current number of units available. Receiving stock updates this balance automatically.
              </p>
            </div>

            <div>
              <label className="text-sm font-medium">
                Low Stock Alert Threshold
              </label>
              <input
                name="low_stock_threshold"
                type="number"
                min="0"
                step="1"
                defaultValue={product.low_stock_threshold ?? 5}
                required
                className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3"
              />
              <p className="mt-1 text-xs text-gray-500">
                Alert when stock reaches this quantity or lower.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Receive Stock */}
      <section className="rounded-2xl border border-[#25BDB8]/30 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Receive Stock</h2>
            <p className="mt-1 text-sm text-gray-500">
              Add newly received units to the existing stock balance.
            </p>
          </div>

          <div className="rounded-xl bg-[#25BDB8]/10 px-4 py-3">
            <p className="text-xs text-gray-500">Available stock</p>
            <p className="text-2xl font-bold text-[#168F8B]">
              {stockQuantity}
            </p>
          </div>
        </div>

        {product.track_inventory ? (
          <div className="mt-5 space-y-4">
            <div>
              <label className="text-sm font-medium">
                Batch number
              </label>
              <input
                type="text"
                maxLength={100}
                required
                value={receiveBatchNumber}
                onChange={(event) => setReceiveBatchNumber(event.target.value)}
                placeholder="Enter supplier batch number"
                className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
              />
            </div>

            <div>
              <label className="text-sm font-medium">
                Expiry date (optional)
              </label>
              <input
                type="date"
                value={receiveExpiryDate}
                onChange={(event) => setReceiveExpiryDate(event.target.value)}
                className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
              />
              <p className="mt-1 text-xs text-gray-500">
                Leave blank if the batch expiry date is unknown.
              </p>
            </div>

            <div>
              <label className="text-sm font-medium">
                Quantity received
              </label>
              <input
                type="number"
                min="1"
                max="1000000"
                step="1"
                value={receiveQuantity}
                onChange={(event) => setReceiveQuantity(event.target.value)}
                placeholder="Enter quantity to add"
                className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
              />
            </div>

            <div>
              <label className="text-sm font-medium">
                Reason or supplier note (optional)
              </label>
              <input
                type="text"
                maxLength={500}
                value={receiveReason}
                onChange={(event) => setReceiveReason(event.target.value)}
                placeholder="e.g. New supplier delivery"
                className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
              />
            </div>

            {stockError && (
              <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">
                {stockError}
              </p>
            )}

            {stockMessage && (
              <p className="rounded-xl bg-[#25BDB8]/10 p-3 text-sm text-[#168F8B]">
                {stockMessage}
              </p>
            )}

            <button
              type="button"
              onClick={handleReceiveStock}
              disabled={receiving || saving || uploading}
              className="rounded-xl bg-[#25BDB8] px-6 py-3 text-sm font-semibold text-white hover:bg-[#168F8B] disabled:opacity-50"
            >
              {receiving ? "Receiving Stock..." : "Receive Stock"}
            </button>
          </div>
        ) : (
          <p className="mt-5 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
            Enable Track Inventory above and save the product before receiving stock.
          </p>
        )}
      </section>

      {/* Manual Stock Adjustment */}
      <section className="rounded-2xl border border-gray-100 bg-white p-6">
        <h2 className="text-lg font-semibold">Manual Stock Adjustment</h2>
        <p className="mt-1 text-sm text-gray-500">
          Correct the stock balance when your physical count differs from the system.
        </p>

        {product.track_inventory ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="text-xs text-gray-500">Current available stock</p>
              <p className="mt-1 text-2xl font-bold">{stockQuantity} units</p>
            </div>

            <div>
              <label className="text-sm font-medium">
                Adjustment quantity
              </label>
              <input
                type="number"
                step="1"
                value={adjustmentQuantity}
                onChange={(event) =>
                  setAdjustmentQuantity(event.target.value)
                }
                placeholder="Example: 5 to add or -3 to remove"
                className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
              />
              <p className="mt-1 text-xs text-gray-500">
                Use a positive number to add stock or a negative number to remove stock.
              </p>
            </div>

            <div>
              <label className="text-sm font-medium">
                Batch for removal (optional)
              </label>
              <select
                value={adjustmentBatchId}
                onChange={(event) => setAdjustmentBatchId(event.target.value)}
                disabled={Number(adjustmentQuantity) > 0}
                className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 disabled:bg-gray-50 disabled:text-gray-400"
              >
                <option value="">Automatic (earliest expiry first)</option>
                {batches.filter((batch) => batch.quantity_remaining > 0).map((batch) => (
                  <option key={batch.id} value={batch.id}>
                    {batch.batch_number}
                    {batch.is_legacy ? " (Legacy — unknown expiry)" : ""}
                    {batch.expiry_date ? ` — Expires ${batch.expiry_date}` : " — Unknown expiry"}
                    {` — ${batch.quantity_remaining} units`}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-gray-500">
                For stock removal, choose a batch or leave automatic selected to remove across batches in expiry order. Positive adjustments create a separate unknown-expiry adjustment batch.
              </p>
            </div>

            <div>
              <label className="text-sm font-medium">
                Reason for adjustment
              </label>
              <input
                type="text"
                maxLength={500}
                value={adjustmentReason}
                onChange={(event) =>
                  setAdjustmentReason(event.target.value)
                }
                placeholder="e.g. Physical stock count correction"
                className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
              />
            </div>

            {adjustmentError && (
              <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">
                {adjustmentError}
              </p>
            )}

            {adjustmentMessage && (
              <p className="rounded-xl bg-[#25BDB8]/10 p-3 text-sm text-[#168F8B]">
                {adjustmentMessage}
              </p>
            )}

            <button
              type="button"
              onClick={handleAdjustStock}
              disabled={adjusting || saving || uploading || receiving}
              className="rounded-xl bg-[#111111] px-6 py-3 text-sm font-semibold text-white hover:bg-[#333333] disabled:opacity-50"
            >
              {adjusting ? "Adjusting Stock..." : "Apply Stock Adjustment"}
            </button>
          </div>
        ) : (
          <p className="mt-5 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
            Enable Track Inventory and save the product before adjusting stock.
          </p>
        )}
      </section>

      {/* Inventory History */}
      <section className="rounded-2xl border border-gray-100 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Inventory History</h2>
            <p className="mt-1 text-sm text-gray-500">
              Recent stock movements for this product.
            </p>
          </div>

          <button
            type="button"
            onClick={loadInventoryHistory}
            disabled={loadingHistory}
            className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            {loadingHistory ? "Loading..." : "Refresh History"}
          </button>
        </div>

        {historyError && (
          <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">
            {historyError}
          </p>
        )}

        {loadingHistory ? (
          <p className="mt-5 text-sm text-gray-500">
            Loading inventory history...
          </p>
        ) : movements.length === 0 ? (
          <p className="mt-5 rounded-xl bg-gray-50 p-4 text-sm text-gray-500">
            No inventory movements have been recorded for this product yet.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {movements.map((movement) => (
              <div
                key={movement.id}
                className="rounded-xl border border-gray-100 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      {movementLabel(movement.movement_type)}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {new Date(movement.created_at).toLocaleString()}
                    </p>
                  </div>

                  <span
                    className={`rounded-lg px-3 py-1 text-sm font-semibold ${
                      movement.quantity_change > 0
                        ? "bg-[#25BDB8]/10 text-[#168F8B]"
                        : movement.quantity_change < 0
                          ? "bg-red-50 text-red-600"
                          : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {movement.quantity_change > 0 ? "+" : ""}
                    {movement.quantity_change}
                  </span>
                </div>

                {movement.product_batch_id && (
                  <p className="mt-2 text-xs text-gray-500">
                    Batch: {batches.find((batch) => batch.id === movement.product_batch_id)?.batch_number || "Recorded batch"}
                  </p>
                )}

                <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-gray-500">Stock before</p>
                    <p className="mt-1 font-medium">
                      {movement.stock_before ?? "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Stock after</p>
                    <p className="mt-1 font-medium">
                      {movement.stock_after ?? "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Reference</p>
                    <p className="mt-1 break-all font-medium">
                      {movement.reference_type || "—"}
                    </p>
                  </div>
                </div>

                {movement.reason && (
                  <p className="mt-3 text-sm text-gray-600">
                    {movement.reason}
                  </p>
                )}

                {movement.reference_id && (
                  <p className="mt-2 break-all text-xs text-gray-400">
                    Reference ID: {movement.reference_id}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Product Image */}
      <section className="rounded-2xl border border-gray-100 bg-white p-6">
        <h2 className="text-lg font-semibold">Product Image</h2>
        <p className="mt-1 text-sm text-gray-500">
          Upload a new image or keep the existing one.
        </p>

        {preview && (
          <div className="mt-5">
            <img
              src={preview}
              alt={imageAltText.trim() || product.name}
              className="h-48 w-48 rounded-xl border border-gray-100 object-cover"
            />
          </div>
        )}

        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleImageChange}
          disabled={uploading || saving}
          className="mt-5 block w-full text-sm"
        />

        <p className="mt-2 text-xs text-gray-500">
          JPG, PNG or WEBP. Maximum size: 5MB.
        </p>

        {uploading && (
          <p className="mt-3 text-sm text-gray-500">
            Uploading image...
          </p>
        )}
      </section>

      {/* Product Settings */}
      <section className="rounded-2xl border border-gray-100 bg-white p-6">
        <h2 className="text-lg font-semibold">Product Settings</h2>

        <div className="mt-5 space-y-4">
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="is_featured"
              defaultChecked={product.is_featured}
              className="h-4 w-4"
            />
            Featured product
          </label>

          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="is_new"
              defaultChecked={product.is_new}
              className="h-4 w-4"
            />
            Mark as new
          </label>

          <div>
            <label className="text-sm font-medium">Status</label>
            <select
              name="status"
              defaultValue={product.status}
              className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3"
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
          </div>
        </div>
      </section>

      {/* Error Message */}
      {error && (
        <p className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
          {error}
        </p>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-6">
        <button
          type="submit"
          disabled={saving || uploading || receiving}
          className="rounded-xl bg-[#111111] px-6 py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {saving ? "Saving Changes..." : "Save Changes"}
        </button>

        <button
          type="button"
          onClick={() => router.push("/admin/products")}
          disabled={saving || uploading || receiving}
          className="rounded-xl border border-gray-200 px-6 py-3 text-sm font-medium disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={handleDelete}
          disabled={saving || uploading || receiving}
          className="rounded-xl border border-red-200 px-6 py-3 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          {saving ? "Please wait..." : "Delete Product"}
        </button>
      </div>
    </form>
  );
}
