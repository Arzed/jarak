"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircleIcon, LogInIcon } from "lucide-react";
import { ROLE_LABELS, type UserRole } from "@/lib/auth/roles";
import { loginSchema, type LoginInput } from "@/lib/validators/auth";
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
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

export function LoginForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [redirectState, setRedirectState] = useState<{
    redirectTo: string;
    userName?: string;
    role?: UserRole;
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
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginInput) {
    setServerError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = (await response.json()) as {
        error?: string;
        redirectTo?: string;
        user?: { name?: string; role?: UserRole };
      };
      if (!response.ok) {
        setServerError(data.error ?? "Gagal masuk ke sistem");
        return;
      }
      setRedirectState({
        redirectTo: data.redirectTo ?? "/",
        userName: data.user?.name,
        role: data.user?.role,
      });
    } catch {
      setServerError("Terjadi gangguan jaringan. Silakan coba lagi.");
    }
  }

  if (redirectState) {
    const roleLabel = redirectState.role
      ? ROLE_LABELS[redirectState.role]
      : undefined;
    const subtitle =
      redirectState.userName && roleLabel
        ? `Halo ${redirectState.userName}, memuat dashboard ${roleLabel}...`
        : "Mengambil data terbaru sebelum membuka dashboard...";

    return (
      <AuthRedirectLoading
        badgeLabel="Login berhasil"
        title="Menyiapkan Dashboard Anda..."
        subtitle={subtitle}
      />
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Masuk ke jarak.id</CardTitle>
        <CardDescription>
          Gunakan email atau nomor HP yang terdaftar beserta password Anda.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="flex flex-col gap-4">
          {serverError && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Gagal Masuk</AlertTitle>
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}

          <FieldGroup>
            <Field data-invalid={Boolean(errors.identifier) || undefined}>
              <FieldLabel htmlFor="identifier">Email atau Nomor HP</FieldLabel>
              <Input
                id="identifier"
                type="text"
                autoComplete="username"
                placeholder="admin@jarak.id atau 0812..."
                className="min-h-11"
                aria-invalid={Boolean(errors.identifier)}
                {...register("identifier")}
              />
              <FieldError errors={[errors.identifier]} />
            </Field>

            <Field data-invalid={Boolean(errors.password) || undefined}>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="Masukkan password"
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
              <LogInIcon data-icon="inline-start" />
            )}
            <span>{isSubmitting ? "Memproses..." : "Masuk"}</span>
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Ingin berjualan di Building Anda?{" "}
            <Link
              href="/register/seller"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Daftar sebagai Seller
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
