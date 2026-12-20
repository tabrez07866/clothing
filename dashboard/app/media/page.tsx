"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UPLOAD_URL } from "@/lib/graphql";

export default function MediaPage() {
  const router = useRouter();
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [deletingUrl, setDeletingUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("uploaded_images");
    if (saved) setUploadedImages(JSON.parse(saved));
  }, []);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const token = localStorage.getItem("admin_token");
    if (!file || !token) return;
    try {
      setUploading(true);
      setUploadError("");
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(UPLOAD_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (data.url) {
        setUploadedImages((prev) => {
          const updated = [data.url, ...prev];
          localStorage.setItem("uploaded_images", JSON.stringify(updated));
          return updated;
        });
      } else {
        setUploadError(data.error || "Upload failed");
      }
    } catch {
      setUploadError("Could not reach upload server");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function copyImageUrl(url: string) {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
  }

  async function handleDeleteImage(url: string) {
    const token = localStorage.getItem("admin_token");
    if (!token) return;
    setDeletingUrl(url);
    setUploadError("");
    try {
      const res = await fetch(UPLOAD_URL, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setUploadError(data.error || "Could not delete from Cloudinary");
        return;
      }
      setUploadedImages((prev) => {
        const updated = prev.filter((item) => item !== url);
        localStorage.setItem("uploaded_images", JSON.stringify(updated));
        return updated;
      });
    } catch {
      setUploadError("Could not reach upload server");
    } finally {
      setDeletingUrl(null);
    }
  }

  return (
    <main className="mx-auto max-w-5xl p-8 text-zinc-900">
      <h1 className="mb-6 text-2xl font-bold">Media Library</h1>

      <section className="mb-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="mb-2 text-lg font-bold">Upload Image to Cloudinary</h2>
        <p className="mb-4 text-sm text-zinc-500">
          Upload a product photo to generate a permanent URL you can copy and paste anywhere.
        </p>
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 p-8 text-center transition hover:border-blue-500 hover:bg-blue-50/40">
          <span className="text-sm font-semibold text-zinc-700">
            {uploading ? "Uploading to Cloudinary..." : "Click to select an image file"}
          </span>
          <span className="mt-1 text-xs text-zinc-500">PNG, JPG, WEBP</span>
          <input
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            disabled={uploading}
            className="hidden"
          />
        </label>
        {uploadError && <p className="mt-3 text-sm text-red-600">{uploadError}</p>}
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold">Uploaded Images ({uploadedImages.length})</h2>
        {uploadedImages.length === 0 ? (
          <p className="text-sm text-zinc-500">No images uploaded yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {uploadedImages.map((url) => (
              <div key={url} className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                <img src={url} alt="Uploaded" className="mb-3 aspect-square w-full rounded-lg bg-white object-contain" />
                <input
                  readOnly
                  value={url}
                  onClick={(e) => e.currentTarget.select()}
                  className="mb-2 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-600"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => copyImageUrl(url)}
                    className="flex-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700"
                  >
                    {copiedUrl === url ? "Copied!" : "Copy URL"}
                  </button>
                  <button
                    onClick={() => router.push(`/products?imageUrl=${encodeURIComponent(url)}`)}
                    className="flex-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    Use in Product
                  </button>
                  <button
                    onClick={() => handleDeleteImage(url)}
                    disabled={deletingUrl === url}
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {deletingUrl === url ? "..." : "Delete"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
