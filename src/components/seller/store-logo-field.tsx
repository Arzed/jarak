"use client";

import { ImageUploadField } from "@/components/media/image-upload-field";

export function StoreLogoField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (url: string) => void;
  error?: { message?: string };
}) {
  return (
    <ImageUploadField
      idPrefix="store-logo"
      label="Foto / Logo Store (Opsional)"
      alt="Logo Store"
      value={value}
      onChange={onChange}
      error={error}
      successToast="Foto Store berhasil diunggah"
      errorToast="Gagal mengunggah foto Store"
    />
  );
}
