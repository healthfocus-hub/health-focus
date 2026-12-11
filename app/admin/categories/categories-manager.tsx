"use client";

import { useState } from "react";

type Category = {
  id: string;
  name: string;
  product_count: number;
  seo_title: string | null;
  seo_description: string | null;
};

export default function CategoriesManager({
  categories: initialCategories,
}: {
  categories: Category[];
}) {
  const [categories, setCategories] = useState(initialCategories);
  const [name, setName] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();
    const trimmedSeoTitle = seoTitle.trim();
    const trimmedSeoDescription = seoDescription.trim();

    if (!trimmedName) {
      setError("Please enter a category name.");
      return;
    }

    if (trimmedSeoTitle.length > 70) {
      setError("SEO title must not exceed 70 characters.");
      return;
    }

    if (trimmedSeoDescription.length > 160) {
      setError("SEO description must not exceed 160 characters.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        editingId
          ? `/api/admin/categories/${editingId}`
          : "/api/admin/categories",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: trimmedName,
            seo_title: trimmedSeoTitle || null,
            seo_description: trimmedSeoDescription || null,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save category.");
      }

      if (editingId) {
        setCategories((current) =>
          current.map((category) =>
            category.id === editingId
              ? {
                  ...category,
                  name: result.category.name,
                  seo_title: result.category.seo_title,
                  seo_description: result.category.seo_description,
                }
              : category
          )
        );
        setSuccess("Category updated successfully.");
      } else {
        setCategories((current) =>
          [
            {
              ...result.category,
              product_count: 0,
            },
            ...current,
          ].sort((a, b) => a.name.localeCompare(b.name))
        );
        setSuccess("Category added successfully.");
      }

      setName("");
      setSeoTitle("");
      setSeoDescription("");
      setEditingId(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(category: Category) {
    setEditingId(category.id);
    setName(category.name);
    setSeoTitle(category.seo_title ?? "");
    setSeoDescription(category.seo_description ?? "");
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(category: Category) {
    if (deletingId) return;

    if (category.product_count > 0) {
      setError(
        "This category contains products. Move or remove those products before deleting it."
      );
      setSuccess("");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete "${category.name}"?`
    );

    if (!confirmed) return;

    setDeletingId(category.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/categories/${category.id}`,
        { method: "DELETE" }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to delete category.");
      }

      setCategories((current) =>
        current.filter((item) => item.id !== category.id)
      );

      if (editingId === category.id) {
        setEditingId(null);
        setName("");
        setSeoTitle("");
        setSeoDescription("");
      }

      setSuccess("Category deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setDeletingId(null);
    }
  }

  function cancelEdit() {
    setEditingId(null);
    setName("");
    setSeoTitle("");
    setSeoDescription("");
    setError("");
    setSuccess("");
  }

  return (
    <section className="mt-8 space-y-6">
      <div className="rounded-2xl bg-white p-6">
        <h2 className="text-lg font-semibold">
          {editingId ? "Edit Category" : "Add New Category"}
        </h2>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Category Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Enter category name"
              maxLength={60}
              required
              className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25BDB8]/15"
            />
            <p className="mt-1 text-xs text-gray-400">
              {name.length}/60 characters
            </p>
          </div>

          <div className="rounded-xl border border-[#25BDB8]/25 bg-[#F7F4EC] p-4">
            <h3 className="font-semibold text-gray-900">
              Search Engine Optimization (SEO)
            </h3>
            <p className="mt-1 text-sm text-gray-600">
              Customize how this category appears in Google search results.
              Leave either field blank to use an automatic fallback.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  SEO Title
                </label>
                <input
                  type="text"
                  value={seoTitle}
                  onChange={(event) => setSeoTitle(event.target.value)}
                  placeholder={`${name.trim() || "Category name"} | Health Focus`}
                  maxLength={70}
                  className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25BDB8]/15"
                />
                <p className="mt-1 text-right text-xs text-gray-500">
                  {seoTitle.length}/70 characters
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  SEO Description
                </label>
                <textarea
                  value={seoDescription}
                  onChange={(event) =>
                    setSeoDescription(event.target.value)
                  }
                  placeholder="Write a clear description of this category for search engines..."
                  maxLength={160}
                  rows={3}
                  className="w-full resize-y rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25BDB8]/15"
                />
                <p className="mt-1 text-right text-xs text-gray-500">
                  {seoDescription.length}/160 characters
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#111111] px-6 py-3 text-sm font-medium text-white disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Save Changes"
                  : "Add Category"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={cancelEdit}
                className="rounded-xl border border-gray-200 px-6 py-3 text-sm"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {error && (
          <p className="mt-4 text-sm text-red-600">{error}</p>
        )}

        {success && (
          <p className="mt-4 text-sm text-green-700">{success}</p>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl bg-white">
        <div className="border-b border-gray-100 px-6 py-5">
          <h2 className="text-lg font-semibold">All Categories</h2>
          <p className="mt-1 text-sm text-gray-500">
            {categories.length} categories
          </p>
        </div>

        {categories.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-gray-500">
            No categories yet. Add your first category above.
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {categories.map((category) => (
              <div
                key={category.id}
                className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <h3 className="font-medium">{category.name}</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    {category.product_count} products
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    {category.seo_title
                      ? "Custom SEO title saved"
                      : "Using automatic SEO title"}
                    {" · "}
                    {category.seo_description
                      ? "Custom SEO description saved"
                      : "Using automatic SEO description"}
                  </p>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => handleEdit(category)}
                    className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium hover:bg-gray-50"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(category)}
                    disabled={category.product_count > 0 || deletingId !== null}
                    aria-busy={deletingId === category.id}
                    className="rounded-xl border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {deletingId === category.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
