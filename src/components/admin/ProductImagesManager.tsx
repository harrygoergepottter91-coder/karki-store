"use client";

import React, { useState, useRef, useMemo } from "react";
import {
  Upload,
  Link2,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Loader2,
  ImageIcon,
  AlertCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type ProductImagesManagerProps = {
  initialUrls?: string[];
};

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_SIZE_MB = 8;

export default function ProductImagesManager({
  initialUrls = [],
}: ProductImagesManagerProps) {
  const supabase = useMemo(() => createClient(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [urls, setUrls] = useState<string[]>(
    initialUrls.map((u) => u.trim()).filter(Boolean)
  );
  const [urlInput, setUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setError(null);
    setUploading(true);

    try {
      const uploadedUrls: string[] = [];

      for (const file of files) {
        if (!ALLOWED_TYPES.includes(file.type)) {
          throw new Error(
            `"${file.name}" is not supported. Use JPEG, PNG, or WebP.`
          );
        }

        if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
          throw new Error(
            `"${file.name}" exceeds ${MAX_FILE_SIZE_MB}MB max file size.`
          );
        }

        const ext =
          file.name.split(".").pop()?.toLowerCase() ||
          file.type.split("/")[1] ||
          "jpg";
        const filePath = `products/${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("product-images")
          .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
            contentType: file.type,
          });

        if (uploadError) {
          throw new Error(uploadError.message);
        }

        const { data: publicData } = supabase.storage
          .from("product-images")
          .getPublicUrl(filePath);

        if (publicData?.publicUrl) {
          uploadedUrls.push(publicData.publicUrl);
        }
      }

      setUrls((prev) => [...prev, ...uploadedUrls]);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Image upload failed.";
      setError(message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleAddUrl = () => {
    setError(null);
    const trimmed = urlInput.trim();
    if (!trimmed) return;

    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error();
      }
    } catch {
      setError("Please enter a valid HTTP or HTTPS image URL.");
      return;
    }

    setUrls((prev) => [...prev, trimmed]);
    setUrlInput("");
  };

  const removeUrl = (index: number) => {
    setUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const moveUrl = (index: number, direction: "left" | "right") => {
    const target = direction === "left" ? index - 1 : index + 1;
    if (target < 0 || target >= urls.length) return;

    const updated = [...urls];
    const [moved] = updated.splice(index, 1);
    updated.splice(target, 0, moved);
    setUrls(updated);
  };

  return (
    <div className="space-y-5">
      {/* Hidden textarea synced with your existing createProduct / updateProduct Server Actions */}
      <textarea
        name="image_urls"
        readOnly
        value={urls.join("\n")}
        className="hidden"
        aria-hidden="true"
      />

      {/* Device Upload Dropzone / Button */}
      <div>
        <span className="mb-2 block text-sm font-medium text-[#D8DEDA]">
          Upload from device (JPEG, PNG, WebP)
        </span>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handleFileChange}
          disabled={uploading}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#C5E879]/40 bg-[#18262B]/70 px-4 py-6 text-center transition hover:border-[#C5E879] hover:bg-[#18262B] disabled:opacity-60"
        >
          {uploading ? (
            <>
              <Loader2 size={24} className="animate-spin text-[#C5E879]" />
              <span className="text-sm font-medium text-[#F2F4F1]">
                Uploading to KARKI storage...
              </span>
            </>
          ) : (
            <>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#C5E879]/10 text-[#C5E879]">
                <Upload size={20} />
              </div>
              <span className="text-sm font-semibold text-[#F2F4F1]">
                Tap to choose photos from phone or computer
              </span>
              <span className="text-xs text-[#929E9B]">
                Supports JPEG, PNG, and WebP · Select one or multiple images
              </span>
            </>
          )}
        </button>
      </div>

      {/* Optional Direct URL Input */}
      <div>
        <span className="mb-2 block text-sm font-medium text-[#D8DEDA]">
          Or paste an image URL
        </span>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link2
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#71817D]"
            />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddUrl();
                }
              }}
              placeholder="https://example.com/product-photo.webp"
              className="w-full rounded-xl border border-[#26363A] bg-[#18262B] py-3 pl-10 pr-4 text-sm text-[#F2F4F1] outline-none placeholder:text-[#71817D] focus:border-[#C5E879]"
            />
          </div>

          <button
            type="button"
            onClick={handleAddUrl}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#C5E879]/30 bg-[#C5E879]/10 px-4 text-xs font-semibold text-[#C5E879] transition hover:bg-[#C5E879]/20"
          >
            <Plus size={15} />
            Add URL
          </button>
        </div>
      </div>

      {/* Error Feedback */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          <AlertCircle size={15} className="mt-0.5 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Live Preview Gallery */}
      {urls.length > 0 ? (
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-medium text-[#929E9B]">
              Product gallery ({urls.length}{" "}
              {urls.length === 1 ? "image" : "images"})
            </span>
            <span className="text-[11px] text-[#71817D]">
              First image is the main cover photo
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {urls.map((url, idx) => (
              <div
                key={`${url}-${idx}`}
                className="group relative overflow-hidden rounded-xl border border-[#26363A] bg-[#18262B]"
              >
                <div className="aspect-square w-full overflow-hidden bg-[#0B1519]">
                  <img
                    src={url}
                    alt={`Product preview ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </div>

                {idx === 0 && (
                  <span className="absolute left-2 top-2 rounded-md bg-[#C5E879] px-2 py-0.5 text-[10px] font-extrabold text-[#0B1519]">
                    COVER
                  </span>
                )}

                {/* Reorder & Delete Controls */}
                <div className="flex items-center justify-between border-t border-[#26363A] bg-[#121F23] px-2 py-1.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveUrl(idx, "left")}
                      disabled={idx === 0}
                      title="Move earlier"
                      className="rounded p-1 text-[#929E9B] hover:bg-white/5 hover:text-white disabled:opacity-30"
                    >
                      <ArrowLeft size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveUrl(idx, "right")}
                      disabled={idx === urls.length - 1}
                      title="Move later"
                      className="rounded p-1 text-[#929E9B] hover:bg-white/5 hover:text-white disabled:opacity-30"
                    >
                      <ArrowRight size={13} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeUrl(idx)}
                    title="Remove image"
                    className="rounded p-1 text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#26363A] bg-[#18262B]/40 px-4 py-3 text-xs text-[#71817D]">
          <ImageIcon size={16} />
          <span>No product images added yet.</span>
        </div>
      )}
    </div>
  );
}