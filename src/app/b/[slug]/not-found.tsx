import Link from "next/link";
import { ArrowLeftIcon, Building2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export default function BuildingNotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <Empty className="border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2Icon />
            </EmptyMedia>
            <EmptyTitle>Gedung Tidak Ditemukan</EmptyTitle>
            <EmptyDescription>
              Halaman gedung atau warung yang Anda tuju tidak tersedia atau
              sedang dinonaktifkan.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link href="/">
                <ArrowLeftIcon data-icon="inline-start" />
                <span>Kembali ke Daftar Gedung</span>
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    </main>
  );
}
