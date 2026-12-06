"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircleIcon, UserPlusIcon } from "lucide-react";
import {
  sellerRegisterFormSchema,
  type SellerRegisterFormValues,
} from "@/lib/validators/auth";
import { AuthRedirectLoading } from "@/components/auth/auth-redirect-loading";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

export function SellerRegisterForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [redirectState, setRedirectState] = useState<{
    redirectTo: string;
    userName?: string;
  } | null>(null);

  useEffect(() => {
    if (!redirectState) return;
    const timer = window.setTimeout(() => {
      router.push(redirectState.redirectTo);
      router.refresh();
    }, 450);
    return () => {
      window.clearTimeout(timer);
    };
  }, [redirectState, router]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SellerRegisterFormValues>({
    resolver: zodResolver(sellerRegisterFormSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      password: "",
    },
  });

  async function onSubmit(values: SellerRegisterFormValues) {
    setServerError(null);
    try {
      const response = await fetch("/api/auth/register-seller", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: values.name,
          email: values.email || undefined,
          phone: values.phone || undefined,
          password: values.password,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        redirectTo?: string;
        user?: { name?: string };
      };
      if (!response.ok) {
        setServerError(data.error ?? "Gagal mendaftar akun penjual");
        return;
      }
      setRedirectState({
        redirectTo: data.redirectTo ?? "/seller",
        userName: data.user?.name,
      });
    } catch {
      setServerError("Terjadi gangguan jaringan. Silakan coba lagi.");
    }
  }

  if (redirectState) {
    const subtitle = redirectState.userName
      ? `Halo ${redirectState.userName}, menyiapkan halaman pengaturan warung Anda...`
      : "Mengambil data terbaru sebelum membuka halaman warung...";

    return (
      <AuthRedirectLoading
        badgeLabel="Pendaftaran berhasil"
        title="Menyiapkan Halaman Warung..."
        subtitle={subtitle}
      />
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Daftar Akun Penjual</CardTitle>
        <CardDescription>
          Buat akun untuk menyiapkan warung Anda di salah satu gedung jarak.id.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="flex flex-col gap-4">
          {serverError && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Gagal Mendaftar</AlertTitle>
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}

          <FieldGroup>
            <Field data-invalid={Boolean(errors.name) || undefined}>
              <FieldLabel htmlFor="seller-name">Nama Lengkap</FieldLabel>
              <Input
                id="seller-name"
                placeholder="Nama pemilik atau penanggung jawab"
                className="min-h-11"
                aria-invalid={Boolean(errors.name)}
                {...register("name")}
              />
              <FieldError errors={[errors.name]} />
            </Field>

            <Field data-invalid={Boolean(errors.email) || undefined}>
              <FieldLabel htmlFor="seller-email">Email</FieldLabel>
              <Input
                id="seller-email"
                type="email"
                placeholder="pemilik@warung.id"
                className="min-h-11"
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
              <FieldError errors={[errors.email]} />
            </Field>

            <Field data-invalid={Boolean(errors.phone) || undefined}>
              <FieldLabel htmlFor="seller-phone">Nomor HP</FieldLabel>
              <Input
                id="seller-phone"
                type="tel"
                placeholder="081234567890"
                className="min-h-11"
                aria-invalid={Boolean(errors.phone)}
                {...register("phone")}
              />
              <FieldDescription>
                Isi minimal salah satu antara email atau nomor HP.
              </FieldDescription>
              <FieldError errors={[errors.phone]} />
            </Field>

            <Field data-invalid={Boolean(errors.password) || undefined}>
              <FieldLabel htmlFor="seller-password">Kata Sandi</FieldLabel>
              <Input
                id="seller-password"
                type="password"
                placeholder="Minimal 8 karakter"
                className="min-h-11"
                aria-invalid={Boolean(errors.password)}
                {...register("password")}
              />
              <FieldError errors={[errors.password]} />
            </Field>
          </FieldGroup>
        </CardContent>

        <CardFooter className="mt-4 flex flex-col gap-3">
          <Button
            type="submit"
            className="min-h-11 w-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <UserPlusIcon data-icon="inline-start" />
            )}
            <span>{isSubmitting ? "Mendaftar..." : "Daftar & Lanjut Atur Warung"}</span>
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Sudah punya akun?{" "}
            <Link
              href="/login"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Masuk di sini
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
