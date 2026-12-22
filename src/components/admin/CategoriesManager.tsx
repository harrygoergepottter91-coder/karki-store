"use client";

import { useState, useRef, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Search,
  Tags,
  Package,
  Loader2,
} from "lucide-react";
import {
  createCategoryAction,
  updateCategoryAction,
  deleteCategoryAction,
} from "@/app/admin/categories/actions";

export type CategoryRecord = {
  id: string;
  name: string;
  slug: string;
  productCount: number;
};

function toSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export default function CategoriesManager({
  initialCategories,
}: {
  initialCategories: CategoryRecord[];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [categories, setCategories] =
    useState<CategoryRecord[]>(initialCategories);
  const [newName, setNewName] = useState("");
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const filtered = categories.filter((cat) =>
    cat.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();

    if (!trimmed) {
      setFeedback({
        type: "error",
        message: "Type a category name first (e.g. Power Banks).",
      });
      inputRef.current?.focus();
      return;
    }

    const duplicate = categories.some(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setFeedback({
        type: "error",
        message: `"${trimmed}" already exists.`,
      });
      return;
    }

    setCreating(true);
    setFeedback(null);

    const res = await createCategoryAction(trimmed);
    setCreating(false);

    if (!res.ok || !res.data) {
      setFeedback({
        type: "error",
        message: res.error || "Could not create category.",
      });
      return;
    }

    const created: CategoryRecord = {
      ...res.data,
      productCount: 0,
    };

    setCategories((prev) =>
      [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
    );
    setNewName("");
    setFeedback({
      type: "success",
      message: `Added "${created.name}" category.`,
    });
    router.refresh();
  }

  function startEdit(cat: CategoryRecord) {
    setEditingId(cat.id);
    setEditName(cat.name);
    setFeedback(null);
  }

  async function handleSaveEdit(id: string) {
    const trimmed = editName.trim();
    if (!trimmed) return;

    setSavingId(id);
    setFeedback(null);

    const res = await updateCategoryAction(id, trimmed);
    setSavingId(null);

    if (!res.ok || !res.data) {
      setFeedback({
        type: "error",
        message: res.error || "Failed to update category.",
      });
      return;
    }

    setCategories((prev) =>
      prev
        .map((c) =>
          c.id === id
            ? { ...c, name: res.data!.name, slug: res.data!.slug }
            : c
        )
        .sort((a, b) => a.name.localeCompare(b.name))
    );
    setEditingId(null);
    setFeedback({
      type: "success",
      message: `Updated category to "${res.data.name}".`,
    });
    router.refresh();
  }

  async function handleDelete(cat: CategoryRecord) {
    if (cat.productCount > 0) {
      setFeedback({
        type: "error",
        message: `Cannot delete "${cat.name}" while ${cat.productCount} product(s) are assigned to it.`,
      });
      return;
    }

    const confirmed = window.confirm(
      `Delete category "${cat.name}"? This cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingId(cat.id);
    setFeedback(null);

    const res = await deleteCategoryAction(cat.id);
    setDeletingId(null);

    if (!res.ok) {
      setFeedback({
        type: "error",
        message: res.error || "Could not delete category.",
      });
      return;
    }

    setCategories((prev) => prev.filter((c) => c.id !== cat.id));
    setFeedback({
      type: "success",
      message: `Deleted "${cat.name}".`,
    });
    router.refresh();
  }

  return (
    <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Add New Category Card */}
      <section className="lg:col-span-4">
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-6"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C5E879]/10 text-[#C5E879]">
              <Plus size={19} />
            </div>
            <div>
              <h2 className="text-base font-semibold">New Category</h2>
              <p className="text-xs text-[#929E9B]">
                Create a group for your products
              </p>
            </div>
          </div>

          <div className="mt-5">
            <label
              htmlFor="category-name"
              className="mb-2 block text-xs font-medium text-[#929E9B]"
            >
              Category name
            </label>
            <input
              ref={inputRef}
              id="category-name"
              type="text"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (feedback?.type === "error") setFeedback(null);
              }}
              placeholder="e.g. Power Banks, Audio, Wearables"
              className="w-full rounded-xl border border-white/[0.12] bg-[#0B1519] px-4 py-3 text-sm text-[#F2F4F1] placeholder-[#71817D] outline-none transition focus:border-[#C5E879]"
            />
            {newName.trim() && (
              <p className="mt-2 text-[11px] text-[#71817D]">
                Slug: <span className="text-[#C5E879]">{toSlug(newName)}</span>
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={creating}
            className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#C5E879] px-4 py-3 text-sm font-semibold text-[#0B1519] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {creating ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Plus size={16} />
            )}
            {creating ? "Adding..." : "Add Category"}
          </button>

          {feedback && (
            <div
              className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs ${
                feedback.type === "error"
                  ? "border-red-500/30 bg-red-500/10 text-red-300"
                  : "border-[#C5E879]/30 bg-[#C5E879]/10 text-[#C5E879]"
              }`}
            >
              {feedback.message}
            </div>
          )}
        </form>
      </section>

      {/* Right: Existing Categories List */}
      <section className="lg:col-span-8">
        <div className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
            <div>
              <h2 className="text-base font-semibold">All Categories</h2>
              <p className="mt-0.5 text-xs text-[#929E9B]">
                Edit names or remove unused categories
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#71817D]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter categories..."
                className="w-full rounded-xl border border-white/[0.08] bg-[#0B1519] py-2 pl-9 pr-3.5 text-xs text-[#F2F4F1] placeholder-[#71817D] outline-none transition focus:border-[#C5E879]/50"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="py-14 text-center">
              <Tags size={28} className="mx-auto text-[#71817D]" />
              <p className="mt-3 text-sm font-medium text-[#F2F4F1]">
                No categories found
              </p>
              <p className="mt-1 text-xs text-[#929E9B]">
                {search
                  ? "Try a different search term."
                  : "Create your first category on the left to organize your store."}
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-white/[0.06]">
              {filtered.map((cat) => {
                const isEditing = editingId === cat.id;

                return (
                  <div
                    key={cat.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleSaveEdit(cat.id);
                            } else if (e.key === "Escape") {
                              setEditingId(null);
                            }
                          }}
                          autoFocus
                          className="w-full max-w-xs rounded-xl border border-[#C5E879]/50 bg-[#0B1519] px-3.5 py-2 text-sm text-[#F2F4F1] outline-none"
                        />

                        <button
                          type="button"
                          onClick={() => handleSaveEdit(cat.id)}
                          disabled={savingId === cat.id || !editName.trim()}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#C5E879] text-[#0B1519] transition hover:brightness-105 disabled:opacity-50"
                          aria-label="Save category"
                        >
                          {savingId === cat.id ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <Check size={16} />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-[#0B1519] text-[#929E9B] transition hover:text-[#F2F4F1]"
                          aria-label="Cancel edit"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-3.5">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C5E879]/10 text-[#C5E879]">
                            <Tags size={17} />
                          </div>

                          <div>
                            <p className="text-sm font-semibold text-[#F2F4F1]">
                              {cat.name}
                            </p>
                            <div className="mt-0.5 flex items-center gap-2 text-xs text-[#71817D]">
                              {cat.slug && <span>/{cat.slug}</span>}
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 text-[#929E9B]">
                                <Package size={12} className="text-[#C5E879]" />
                                {cat.productCount}{" "}
                                {cat.productCount === 1
                                  ? "product"
                                  : "products"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(cat)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#0B1519] px-3 py-2 text-xs font-medium text-[#929E9B] transition hover:border-[#C5E879]/40 hover:text-[#F2F4F1]"
                          >
                            <Pencil size={13} />
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(cat)}
                            disabled={deletingId === cat.id}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#0B1519] px-3 py-2 text-xs font-medium text-[#929E9B] transition hover:border-red-500/40 hover:text-red-300 disabled:opacity-50"
                          >
                            {deletingId === cat.id ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <Trash2 size={13} />
                            )}
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}