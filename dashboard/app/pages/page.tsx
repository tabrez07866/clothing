"use client";

import { useEffect, useState } from "react";
import { adminGraphql, UPLOAD_URL } from "@/lib/graphql";

type PageSection = {
  heading: string;
  body: string;
  imageUrl?: string;
};

type StaticPage = {
  id: string;
  title: string;
  slug: string;
  imageUrl?: string;
  sections: PageSection[] | string;
  showInFooter: boolean;
  isPublished: boolean;
  updatedAt: string;
};

function parseSections(raw: PageSection[] | string | null | undefined): PageSection[] {
  if (!raw) return [{ heading: "", body: "", imageUrl: "" }];
  if (Array.isArray(raw)) {
    return raw.length > 0 ? raw : [{ heading: "", body: "", imageUrl: "" }];
  }
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : [{ heading: "", body: "", imageUrl: "" }];
  } catch {
    return [{ heading: "", body: "", imageUrl: "" }];
  }
}

export default function StaticPagesManager() {
  const [pages, setPages] = useState<StaticPage[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [sections, setSections] = useState<PageSection[]>([
    { heading: "", body: "", imageUrl: "" },
  ]);
  const [showInFooter, setShowInFooter] = useState(true);
  const [isPublished, setIsPublished] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function loadPages() {
    try {
      setError("");
      const data = await adminGraphql<{ staticPages: StaticPage[] }>(`{
        staticPages(includeUnpublished: true) {
          id title slug imageUrl sections showInFooter isPublished updatedAt
        }
      }`);
      setPages(data.staticPages || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load pages");
    }
  }

  useEffect(() => {
    loadPages();
  }, []);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setSlug("");
    setImageUrl("");
    setSections([{ heading: "", body: "", imageUrl: "" }]);
    setShowInFooter(true);
    setIsPublished(true);
    setError("");
  }

  function startEdit(p: StaticPage) {
    setEditingId(p.id);
    setTitle(p.title);
    setSlug(p.slug);
    setImageUrl(p.imageUrl || "");
    setSections(parseSections(p.sections));
    setShowInFooter(p.showInFooter);
    setIsPublished(p.isPublished);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function uploadImageFile(file: File): Promise<string | null> {
    const token = localStorage.getItem("admin_token");
    if (!token) return null;
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(UPLOAD_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      return data.url || null;
    } finally {
      setUploading(false);
    }
  }

  function updateSection(idx: number, field: "heading" | "body" | "imageUrl", val: string) {
    setSections((prev) =>
      prev.map((sec, i) => (i === idx ? { ...sec, [field]: val } : sec))
    );
  }

  function addSection() {
    setSections((prev) => [...prev, { heading: "", body: "", imageUrl: "" }]);
  }

  function removeSection(idx: number) {
    setSections((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      setError("");
      const cleanedSections = sections.filter(
        (s) => s.heading.trim() || s.body.trim() || s.imageUrl?.trim()
      );
      if (editingId) {
        await adminGraphql(
          `mutation (
            $id: ID!, $title: String, $slug: String, $imageUrl: String,
            $sections: JSONString, $showInFooter: Boolean, $isPublished: Boolean
          ) {
            updateStaticPage(
              id: $id, title: $title, slug: $slug, imageUrl: $imageUrl,
              sections: $sections, showInFooter: $showInFooter, isPublished: $isPublished
            ) { page { id } }
          }`,
          {
            id: editingId,
            title: title.trim(),
            slug: slug.trim(),
            imageUrl: imageUrl.trim(),
            sections: JSON.stringify(cleanedSections),
            showInFooter,
            isPublished,
          }
        );
      } else {
        await adminGraphql(
          `mutation (
            $title: String!, $slug: String, $imageUrl: String,
            $sections: JSONString, $showInFooter: Boolean, $isPublished: Boolean
          ) {
            createStaticPage(
              title: $title, slug: $slug, imageUrl: $imageUrl,
              sections: $sections, showInFooter: $showInFooter, isPublished: $isPublished
            ) { page { id } }
          }`,
          {
            title: title.trim(),
            slug: slug.trim() || undefined,
            imageUrl: imageUrl.trim(),
            sections: JSON.stringify(cleanedSections),
            showInFooter,
            isPublished,
          }
        );
      }
      resetForm();
      loadPages();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save page");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await adminGraphql(`mutation ($id: ID!) { deleteStaticPage(id: $id) { ok } }`, { id });
    if (editingId === id) resetForm();
    loadPages();
  }

  return (
    <main className="mx-auto max-w-5xl p-8 text-zinc-900">
      <h1 className="mb-6 text-2xl font-bold">Static Pages</h1>

      <section className="mb-8 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">
            {editingId ? "Edit Static Page" : "Create Static Page"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-zinc-500 hover:underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p>}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              placeholder="Page Title (e.g. Privacy Policy)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
            <input
              placeholder="Slug (e.g. privacy-policy, optional)"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              placeholder="Hero / Cover Image URL (optional)"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="flex-1 min-w-[220px] rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
            <label className="cursor-pointer rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100">
              {uploading ? "Uploading..." : "Upload Cover"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  const url = await uploadImageFile(file);
                  if (url) setImageUrl(url);
                }}
              />
            </label>
            {imageUrl && (
              <img
                src={imageUrl}
                alt="Cover preview"
                className="h-10 w-16 rounded border object-cover"
              />
            )}
          </div>

          <div className="flex flex-wrap gap-6 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={showInFooter}
                onChange={(e) => setShowInFooter(e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
              <span>Show link in Footer</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
              <span>Published</span>
            </label>
          </div>

          <div className="space-y-3 border-t border-zinc-100 pt-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-zinc-800">
                Page Sections ({sections.length})
              </p>
              <button
                type="button"
                onClick={addSection}
                className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
              >
                + Add Section
              </button>
            </div>

            {sections.map((sec, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50/70 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    placeholder={`Section heading (e.g. ${idx + 1}. Information We Collect)`}
                    value={sec.heading}
                    onChange={(e) => updateSection(idx, "heading", e.target.value)}
                    className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-blue-600"
                  />
                  {sections.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSection(idx)}
                      className="rounded border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <textarea
                  rows={3}
                  placeholder="Section paragraph content..."
                  value={sec.body}
                  onChange={(e) => updateSection(idx, "body", e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    placeholder="Section image URL (optional)"
                    value={sec.imageUrl || ""}
                    onChange={(e) => updateSection(idx, "imageUrl", e.target.value)}
                    className="flex-1 min-w-[200px] rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-blue-600"
                  />
                  <label className="cursor-pointer rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100">
                    {uploading ? "..." : "Upload Image"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        const url = await uploadImageFile(file);
                        if (url) updateSection(idx, "imageUrl", url);
                      }}
                    />
                  </label>
                  {sec.imageUrl && (
                    <img
                      src={sec.imageUrl}
                      alt=""
                      className="h-9 w-14 rounded border object-cover"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Saving..." : editingId ? "Update Page" : "Create Page"}
          </button>
        </form>
      </section>

      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">URL Path</th>
              <th className="px-4 py-3">Footer</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {pages.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-semibold">{p.title}</td>
                <td className="px-4 py-3 font-mono text-xs text-zinc-600">/pages/{p.slug}</td>
                <td className="px-4 py-3">{p.showInFooter ? "Yes" : "No"}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      p.isPublished
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-zinc-100 text-zinc-500"
                    }`}
                  >
                    {p.isPublished ? "Published" : "Draft"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button
                    type="button"
                    onClick={() => startEdit(p)}
                    className="rounded border border-blue-300 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
                    className="rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {pages.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-zinc-400">
                  No static pages yet. Create one above!
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
