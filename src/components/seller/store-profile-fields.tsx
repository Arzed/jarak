"use client";

import {
  Controller,
  type Control,
  type FieldErrors,
  type Path,
  type UseFormRegister,
} from "react-hook-form";
import type { StoreEditFormValues } from "@/lib/validators/stores";
import { StoreLogoField } from "@/components/seller/store-logo-field";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function StoreProfileFields<TValues extends StoreEditFormValues>({
  register,
  control,
  errors,
  idPrefix,
  whatsappDescription,
  deliveryFeeDescription,
}: {
  register: UseFormRegister<TValues>;
  control: Control<TValues>;
  errors: FieldErrors<StoreEditFormValues>;
  idPrefix: string;
  whatsappDescription: string;
  deliveryFeeDescription: string;
}) {
  const nameKey = "name" as Path<TValues>;
  const descriptionKey = "description" as Path<TValues>;
  const whatsappKey = "whatsappNumber" as Path<TValues>;
  const deliveryFeeKey = "deliveryFee" as Path<TValues>;
  const logoKey = "logoUrl" as Path<TValues>;

  return (
    <>
      <Field data-invalid={Boolean(errors.name) || undefined}>
        <FieldLabel htmlFor={`${idPrefix}-store-name`}>Nama Store</FieldLabel>
        <Input
          id={`${idPrefix}-store-name`}
          placeholder="Kopi Lantai 3"
          className="min-h-10"
          aria-invalid={Boolean(errors.name)}
          {...register(nameKey)}
        />
        <FieldError errors={[errors.name]} />
      </Field>

      <Field data-invalid={Boolean(errors.description) || undefined}>
        <FieldLabel htmlFor={`${idPrefix}-store-desc`}>
          Deskripsi Store (Opsional)
        </FieldLabel>
        <Textarea
          id={`${idPrefix}-store-desc`}
          placeholder="Kopi susu, roti panggang, dan camilan hangat"
          aria-invalid={Boolean(errors.description)}
          {...register(descriptionKey)}
        />
        <FieldError errors={[errors.description]} />
      </Field>

      <FieldGroup className="grid grid-cols-1 sm:grid-cols-2">
        <Field data-invalid={Boolean(errors.whatsappNumber) || undefined}>
          <FieldLabel htmlFor={`${idPrefix}-store-wa`}>
            Nomor WhatsApp
          </FieldLabel>
          <Input
            id={`${idPrefix}-store-wa`}
            type="tel"
            placeholder="081234567890"
            className="min-h-10"
            aria-invalid={Boolean(errors.whatsappNumber)}
            {...register(whatsappKey)}
          />
          <FieldDescription>{whatsappDescription}</FieldDescription>
          <FieldError errors={[errors.whatsappNumber]} />
        </Field>

        <Field data-invalid={Boolean(errors.deliveryFee) || undefined}>
          <FieldLabel htmlFor={`${idPrefix}-store-fee`}>
            Delivery Fee (Rp)
          </FieldLabel>
          <Input
            id={`${idPrefix}-store-fee`}
            type="number"
            min="0"
            step="1"
            placeholder="0"
            className="min-h-10"
            aria-invalid={Boolean(errors.deliveryFee)}
            {...register(deliveryFeeKey)}
          />
          <FieldDescription>{deliveryFeeDescription}</FieldDescription>
          <FieldError errors={[errors.deliveryFee]} />
        </Field>
      </FieldGroup>

      <Controller
        name={logoKey}
        control={control}
        render={({ field }) => (
          <StoreLogoField
            value={typeof field.value === "string" ? field.value : ""}
            onChange={(url) => field.onChange(url)}
            error={errors.logoUrl}
          />
        )}
      />
    </>
  );
}
