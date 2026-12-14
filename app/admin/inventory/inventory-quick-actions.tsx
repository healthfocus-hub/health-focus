"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Product = {
  id: string;
  name: string;
  stock_quantity: number;
};

type ProductBatch = {
  id: string;
  batch_number: string;
  expiry_date: string | null;
  quantity_remaining: number;
  is_legacy: boolean;
  received_date: string;
};

type ActionType = "receive" | "adjust";

export default function InventoryQuickActions({
  products,
}: {
  products: Product[];
}) {
  const router = useRouter();

  const [action, setAction] = useState<ActionType | null>(null);
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [batchId, setBatchId] = useState("");
  const [batches, setBatches] = useState<ProductBatch[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const selectedProduct = products.find(
    (product) => product.id === productId
  );

  useEffect(() => {
    if (action !== "adjust" || !productId) {
      setBatches([]);
      setBatchId("");
      return;
    }

    let active = true;

    async function loadBatches() {
      setLoadingBatches(true);
      setBatches([]);
      setBatchId("");

      try {
        const response = await fetch(
          `/api/admin/products/${productId}/inventory`,
          { cache: "no-store" }
        );
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Unable to load product batches.");
        }

        if (active) setBatches(result.batches ?? []);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Unable to load product batches.");
        }
      } finally {
        if (active) setLoadingBatches(false);
      }
    }

    loadBatches();

    return () => {
      active = false;
    };
  }, [action, productId]);

  function openAction(type: ActionType) {
    setAction(type);
    setProductId(products[0]?.id ?? "");
    setQuantity("");
    setReason("");
    setBatchNumber("");
    setExpiryDate("");
    setBatchId("");
    setBatches([]);
    setError("");
    setSuccess("");
  }

  function closeAction() {
    if (loading) return;
    setAction(null);
    setError("");
    setSuccess("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!action || !productId) {
      setError("Please select a product.");
      return;
    }

    const amount = Number(quantity);
    const cleanBatchNumber = batchNumber.trim();

    if (
      action === "receive" &&
      (!cleanBatchNumber || cleanBatchNumber.length > 100)
    ) {
      setError("Enter a batch number (maximum 100 characters).");
      return;
    }

    if (
      !Number.isInteger(amount) ||
      amount === 0 ||
      Math.abs(amount) > 1000000 ||
      (action === "receive" && amount < 1)
    ) {
      setError(
        action === "receive"
          ? "Enter a quantity between 1 and 1,000,000."
          : "Enter a positive or negative whole number."
      );
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/products/${productId}/inventory`,
        {
          method: action === "receive" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            action === "receive"
              ? {
                  quantity: amount,
                  batchNumber: cleanBatchNumber,
                  expiryDate: expiryDate || null,
                  reason,
                }
              : {
                  quantityChange: amount,
                  batchId: amount < 0 ? batchId || null : null,
                  reason,
                }
          ),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to update stock.");
      }

      const stockAfter = result.inventory?.stock_after;

      setSuccess(
        `Stock updated successfully.${
          stockAfter !== undefined
            ? ` New available stock: ${stockAfter} units.`
            : ""
        }`
      );

      setQuantity("");
      setReason("");
      setBatchNumber("");
      setExpiryDate("");
      setBatchId("");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <section className="mt-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold">Quick Actions</h2>
        <p className="mt-1 text-sm text-gray-400">
          Manage stock directly from your inventory report
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => openAction("receive")}
            disabled={products.length === 0}
            className="rounded-xl bg-[#25BDB8] px-5 py-4 text-sm font-semibold text-white transition hover:bg-[#159F9A] disabled:opacity-50"
          >
            + Receive Stock
          </button>

          <button
            type="button"
            onClick={() => openAction("adjust")}
            disabled={products.length === 0}
            className="rounded-xl bg-[#111111] px-5 py-4 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:opacity-50"
          >
            Adjust Stock
          </button>

          <a
            href="/admin/products"
            className="rounded-xl border border-gray-200 px-5 py-4 text-center text-sm font-semibold transition hover:border-[#25BDB8] hover:text-[#159F9A]"
          >
            View All Products
          </a>
        </div>

        {products.length === 0 && (
          <p className="mt-3 text-sm text-gray-500">
            Enable inventory tracking on a product to use these actions.
          </p>
        )}
      </section>

      {action && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeAction();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="inventory-action-title"
            className="my-auto w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#159F9A]">
                  Health Focus Inventory
                </p>
                <h2
                  id="inventory-action-title"
                  className="mt-1 text-2xl font-semibold"
                >
                  {action === "receive" ? "Receive Stock" : "Adjust Stock"}
                </h2>
                <p className="mt-2 text-sm text-gray-500">
                  {action === "receive"
                    ? "Record new stock received for a product."
                    : "Correct the available stock quantity."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeAction}
                disabled={loading}
                aria-label="Close"
                className="rounded-full px-3 py-1 text-2xl text-gray-400 hover:bg-gray-100"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="inventory-product"
                  className="mb-2 block text-sm font-medium"
                >
                  Select Product
                </label>
                <select
                  id="inventory-product"
                  value={productId}
                  onChange={(event) => setProductId(event.target.value)}
                  required
                  disabled={loading || success !== ""}
                  className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
                >
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}
                </select>

                {selectedProduct && (
                  <p className="mt-2 text-xs text-gray-500">
                    Current stock:{" "}
                    <strong>{selectedProduct.stock_quantity} units</strong>
                  </p>
                )}
              </div>

              {action === "receive" && (
                <>
                  <div>
                    <label htmlFor="inventory-batch-number" className="mb-2 block text-sm font-medium">
                      Batch Number
                    </label>
                    <input
                      id="inventory-batch-number"
                      type="text"
                      maxLength={100}
                      value={batchNumber}
                      onChange={(event) => setBatchNumber(event.target.value)}
                      required
                      disabled={loading || success !== ""}
                      placeholder="Enter supplier batch number"
                      className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
                    />
                  </div>

                  <div>
                    <label htmlFor="inventory-expiry-date" className="mb-2 block text-sm font-medium">
                      Expiry Date (optional)
                    </label>
                    <input
                      id="inventory-expiry-date"
                      type="date"
                      value={expiryDate}
                      onChange={(event) => setExpiryDate(event.target.value)}
                      disabled={loading || success !== ""}
                      className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
                    />
                    <p className="mt-2 text-xs text-gray-400">
                      Leave blank if the expiry date is unknown.
                    </p>
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="inventory-quantity"
                  className="mb-2 block text-sm font-medium"
                >
                  {action === "receive"
                    ? "Quantity to add"
                    : "Quantity adjustment"}
                </label>
                <input
                  id="inventory-quantity"
                  type="number"
                  step="1"
                  min={action === "receive" ? "1" : undefined}
                  max="1000000"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  required
                  disabled={loading || success !== ""}
                  placeholder={
                    action === "receive"
                      ? "Example: 10"
                      : "Example: 5 or -3"
                  }
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
                />
                {action === "adjust" && (
                  <p className="mt-2 text-xs text-gray-400">
                    Positive numbers add stock. Negative numbers remove stock.
                  </p>
                )}
              </div>

              {action === "adjust" && (
                <div>
                  <label htmlFor="inventory-adjustment-batch" className="mb-2 block text-sm font-medium">
                    Batch for Removal (optional)
                  </label>
                  <select
                    id="inventory-adjustment-batch"
                    value={batchId}
                    onChange={(event) => setBatchId(event.target.value)}
                    disabled={loading || loadingBatches || success !== "" || Number(quantity) > 0}
                    className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8] disabled:bg-gray-50 disabled:text-gray-400"
                  >
                    <option value="">
                      {loadingBatches ? "Loading batches..." : "Automatic (earliest expiry first)"}
                    </option>
                    {batches.filter((batch) => batch.quantity_remaining > 0).map((batch) => (
                      <option key={batch.id} value={batch.id}>
                        {batch.batch_number}
                        {batch.is_legacy ? " (Legacy — unknown expiry)" : ""}
                        {batch.expiry_date ? ` — Expires ${batch.expiry_date}` : " — Unknown expiry"}
                        {` — ${batch.quantity_remaining} units`}
                      </option>
                    ))}
                  </select>
                  <p className="mt-2 text-xs text-gray-400">
                    For stock removal, choose a batch or leave automatic selected to remove across batches in expiry order. Positive adjustments create a separate unknown-expiry adjustment batch.
                  </p>
                </div>
              )}

              <div>
                <label
                  htmlFor="inventory-reason"
                  className="mb-2 block text-sm font-medium"
                >
                  Reason
                </label>
                <input
                  id="inventory-reason"
                  type="text"
                  maxLength={500}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  disabled={loading || success !== ""}
                  placeholder={
                    action === "receive"
                      ? "Example: New supplier delivery"
                      : "Example: Damaged products"
                  }
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8]"
                />
              </div>

              {error && (
                <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">
                  {error}
                </p>
              )}

              {success && (
                <div className="rounded-xl border border-[#25BDB8]/30 bg-[#25BDB8]/10 p-4">
                  <p className="text-sm font-medium text-[#117D79]">
                    {success}
                  </p>
                  <button
                    type="button"
                    onClick={closeAction}
                    className="mt-3 rounded-lg bg-[#111111] px-5 py-2.5 text-sm font-medium text-white"
                  >
                    Done
                  </button>
                </div>
              )}

              {!success && (
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeAction}
                    disabled={loading}
                    className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-medium disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading || !productId}
                    className="rounded-xl bg-[#25BDB8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#159F9A] disabled:opacity-50"
                  >
                    {loading
                      ? "Processing..."
                      : action === "receive"
                        ? "Receive Stock"
                        : "Apply Adjustment"}
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}
    </>
  );
}
