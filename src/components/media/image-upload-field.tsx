"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ImageIcon, Trash2Icon, UploadIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

export interface ImageUploadFieldProps {
  idPrefix: string;
  label: string;
  alt: string;
  value: string;
  onChange: (url: string) => void;
  error?: { message?: string };
  successToast?: string;
  errorToast?: string;
}

export function ImageUploadField({
  idPrefix,
  label,
  alt,
  value,
  onChange,
  error,
  successToast = "Foto berhasil diunggah",
  errorToast = "Gagal mengunggah foto",
}: ImageUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        toast.error(data.error ?? errorToast);
        return;
      }
      onChange(data.url);
      toast.success(successToast);
    } catch {
      toast.error("Terjadi gangguan jaringan saat mengunggah foto");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  return (
    <Field data-invalid={Boolean(error) || undefined}>
      <FieldLabel htmlFor={`${idPrefix}-file`}>{label}</FieldLabel>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
          {value ? (
            <Image
              src={value}
              alt={alt}
              width={64}
              height={64}
              unoptimized
              className="size-16 object-cover"
            />
          ) : (
            <ImageIcon className="size-6 text-muted-foreground" />
          )}
        </div>

        <div className="flex flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              ref={fileInputRef}
              id={`${idPrefix}-file`}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="sr-only"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <UploadIcon data-icon="inline-start" />
              )}
              <span>{uploading ? "Mengunggah..." : "Unggah Foto"}</span>
            </Button>

            {value && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onChange("")}
              >
                <Trash2Icon data-icon="inline-start" />
                <span>Hapus</span>
              </Button>
            )}
          </div>

          <Input
            id={`${idPrefix}-url`}
            type="url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Atau tempel URL gambar https://..."
            className="min-h-10"
            aria-invalid={Boolean(error)}
          />
        </div>
      </div>

      <FieldDescription>
        Format JPG, PNG, atau WebP maksimal 4 MB.
      </FieldDescription>
      <FieldError errors={[error]} />
    </Field>
  );
}
