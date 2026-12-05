"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  FolderOpenIcon,
  ImageIcon,
  LayersIcon,
  PackageIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CATEGORY_NONE_VALUE } from "@/lib/validators/catalog";
import type {
  CatalogCategoryItem,
  CatalogProductItem,
  CatalogProductVariantItem,
} from "@/components/seller/catalog-types";
import { CategoryFormDialog } from "@/components/seller/category-form-dialog";
import { ProductFormDialog } from "@/components/seller/product-form-dialog";
import { VariantManagerDialog } from "@/components/seller/variant-manager-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type CategoryFilterValue = "ALL" | typeof CATEGORY_NONE_VALUE | string;

type DeleteTarget =
  | { kind: "category"; item: CatalogCategoryItem }
  | { kind: "product"; item: CatalogProductItem }
  | null;

function formatProductPriceSummary(product: CatalogProductItem): string {
  if (product.variants.length === 0) {
    return formatRupiah(product.basePrice);
  }
  const prices = product.variants.map((v) => v.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  if (min === max) {
    return formatRupiah(min);
  }
  return `${formatRupiah(min)} - ${formatRupiah(max)}`;
}

export function SellerCatalogManager({
  storeName,
  initialCategories,
  initialProducts,
}: {
  storeName: string;
  initialCategories: CatalogCategoryItem[];
  initialProducts: CatalogProductItem[];
}) {
  const [categories, setCategories] =
    useState<CatalogCategoryItem[]>(initialCategories);
  const [products, setProducts] =
    useState<CatalogProductItem[]>(initialProducts);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] =
    useState<CategoryFilterValue>("ALL");

  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] =
    useState<CatalogCategoryItem | null>(null);

  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] =
    useState<CatalogProductItem | null>(null);

  const [variantProductId, setVariantProductId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [deleting, setDeleting] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [togglingProductId, setTogglingProductId] = useState<string | null>(
    null,
  );

  const categoryNameById = useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat.name])),
    [categories],
  );

  const productCountByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of products) {
      if (product.categoryId) {
        counts.set(product.categoryId, (counts.get(product.categoryId) ?? 0) + 1);
      }
    }
    return counts;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      if (categoryFilter === CATEGORY_NONE_VALUE && product.categoryId !== null) {
        return false;
      }
      if (
        categoryFilter !== "ALL" &&
        categoryFilter !== CATEGORY_NONE_VALUE &&
        product.categoryId !== categoryFilter
      ) {
        return false;
      }
      if (!needle) return true;
      return (
        product.name.toLowerCase().includes(needle) ||
        (product.description ?? "").toLowerCase().includes(needle)
      );
    });
  }, [products, searchQuery, categoryFilter]);

  const variantModalProduct = useMemo(
    () => products.find((p) => p.id === variantProductId) ?? null,
    [products, variantProductId],
  );

  function handleCategorySaved(
    saved: CatalogCategoryItem,
    mode: "create" | "edit",
  ) {
    setCategories((prev) =>
      mode === "create"
        ? [...prev, saved]
        : prev.map((c) => (c.id === saved.id ? saved : c)),
    );
  }

  function handleProductSaved(
    saved: CatalogProductItem,
    mode: "create" | "edit",
  ) {
    setProducts((prev) =>
      mode === "create"
        ? [saved, ...prev]
        : prev.map((p) => (p.id === saved.id ? saved : p)),
    );
  }

  function handleVariantsChange(
    productId: string,
    nextVariants: CatalogProductVariantItem[],
  ) {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, variants: nextVariants } : p,
      ),
    );
  }

  async function handleToggleProductAvailable(
    product: CatalogProductItem,
    checked: boolean,
  ) {
    setTogglingProductId(product.id);
    try {
      const response = await fetch(`/api/seller/products/${product.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isAvailable: checked }),
      });
      const data = (await response.json()) as {
        product?: CatalogProductItem;
        error?: string;
      };
      if (!response.ok || !data.product) {
        toast.error(data.error ?? "Gagal mengubah status Product");
        return;
      }
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? data.product! : p)),
      );
      toast.success(
        checked
          ? `${product.name} ditandai Available`
          : `${product.name} ditandai Unavailable`,
      );
    } catch {
      toast.error("Terjadi gangguan jaringan saat mengubah status Product");
    } finally {
      setTogglingProductId(null);
    }
  }

  async function handleMoveCategory(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= categories.length) return;

    const reordered = [...categories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    setReordering(true);
    try {
      const response = await fetch("/api/seller/categories/reorder", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          categoryIds: reordered.map((c) => c.id),
        }),
      });
      const data = (await response.json()) as {
        categories?: CatalogCategoryItem[];
        error?: string;
      };
      if (!response.ok || !data.categories) {
        toast.error(data.error ?? "Gagal mengubah urutan Product Category");
        return;
      }
      setCategories(data.categories);
      toast.success("Urutan Product Category diperbarui");
    } catch {
      toast.error("Terjadi gangguan jaringan saat mengurutkan kategori");
    } finally {
      setReordering(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === "category") {
        const categoryId = deleteTarget.item.id;
        const response = await fetch(`/api/seller/categories/${categoryId}`, {
          method: "DELETE",
        });
        const data = (await response.json()) as { error?: string };
        if (!response.ok) {
          toast.error(data.error ?? "Gagal menghapus Product Category");
          return;
        }
        setCategories((prev) => prev.filter((c) => c.id !== categoryId));
        setProducts((prev) =>
          prev.map((p) =>
            p.categoryId === categoryId ? { ...p, categoryId: null } : p,
          ),
        );
        if (categoryFilter === categoryId) {
          setCategoryFilter("ALL");
        }
        toast.success(`Product Category ${deleteTarget.item.name} dihapus`);
      } else {
        const productId = deleteTarget.item.id;
        const response = await fetch(`/api/seller/products/${productId}`, {
          method: "DELETE",
        });
        const data = (await response.json()) as { error?: string };
        if (!response.ok) {
          toast.error(data.error ?? "Gagal menghapus Product");
          return;
        }
        setProducts((prev) => prev.filter((p) => p.id !== productId));
        toast.success(`Product ${deleteTarget.item.name} dihapus`);
      }
      setDeleteTarget(null);
    } catch {
      toast.error("Terjadi gangguan jaringan saat menghapus item");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Katalog {storeName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola Product Category, Product, dan Product Variant untuk Store
            Anda.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{products.length} Product</Badge>
          <Badge variant="outline">
            {categories.length} Product Category
          </Badge>
        </div>
      </div>

      <Tabs defaultValue="products" className="gap-4">
        <TabsList className="h-auto w-full justify-start sm:w-fit">
          <TabsTrigger value="products" className="min-h-9 px-3">
            <PackageIcon data-icon="inline-start" />
            <span>Product</span>
          </TabsTrigger>
          <TabsTrigger value="categories" className="min-h-9 px-3">
            <FolderOpenIcon data-icon="inline-start" />
            <span>Product Category</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="products" className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
              <InputGroup className="min-h-10 sm:max-w-xs">
                <InputGroupAddon align="inline-start">
                  <SearchIcon />
                </InputGroupAddon>
                <InputGroupInput
                  placeholder="Cari nama atau deskripsi Product..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </InputGroup>

              <Select
                value={categoryFilter}
                onValueChange={(val) => setCategoryFilter(val)}
              >
                <SelectTrigger className="min-h-10 w-full sm:w-52">
                  <SelectValue placeholder="Filter kategori" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="ALL">Semua Kategori</SelectItem>
                    <SelectItem value={CATEGORY_NONE_VALUE}>
                      Tanpa Kategori
                    </SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              className="min-h-10"
              onClick={() => {
                setEditingProduct(null);
                setProductDialogOpen(true);
              }}
            >
              <PlusIcon data-icon="inline-start" />
              <span>Tambah Product</span>
            </Button>
          </div>

          {filteredProducts.length === 0 ? (
            <Card>
              <CardContent className="py-10">
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <PackageIcon />
                    </EmptyMedia>
                    <EmptyTitle>
                      {products.length === 0
                        ? "Belum Ada Product"
                        : "Tidak Ada Product yang Cocok"}
                    </EmptyTitle>
                    <EmptyDescription>
                      {products.length === 0
                        ? "Tambahkan Product pertama agar Buyer dapat melihat katalog Store Anda."
                        : "Ubah kata kunci pencarian atau filter kategori untuk melihat Product lain."}
                    </EmptyDescription>
                  </EmptyHeader>
                  {products.length === 0 && (
                    <EmptyContent>
                      <Button
                        type="button"
                        onClick={() => {
                          setEditingProduct(null);
                          setProductDialogOpen(true);
                        }}
                      >
                        <PlusIcon data-icon="inline-start" />
                        <span>Tambah Product</span>
                      </Button>
                    </EmptyContent>
                  )}
                </Empty>
              </CardContent>
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredProducts.map((product) => {
                const categoryName = product.categoryId
                  ? categoryNameById.get(product.categoryId)
                  : undefined;

                return (
                  <Card key={product.id}>
                    <CardContent className="flex flex-col gap-4 pt-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
                          {product.imageUrl ? (
                            <Image
                              src={product.imageUrl}
                              alt={product.name}
                              width={64}
                              height={64}
                              unoptimized
                              className="size-16 object-cover"
                            />
                          ) : (
                            <ImageIcon className="size-6 text-muted-foreground" />
                          )}
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-heading text-base font-semibold text-foreground">
                              {product.name}
                            </span>
                            <Badge variant="outline">
                              {categoryName ?? "Tanpa Kategori"}
                            </Badge>
                            <Badge
                              variant={
                                product.isAvailable ? "secondary" : "destructive"
                              }
                            >
                              {product.isAvailable
                                ? "Available"
                                : "Unavailable"}
                            </Badge>
                          </div>

                          {product.description && (
                            <p className="line-clamp-2 text-sm text-muted-foreground">
                              {product.description}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold tabular-nums text-foreground">
                              {formatProductPriceSummary(product)}
                            </span>
                            {product.variants.length > 0 && (
                              <span className="text-xs text-muted-foreground">
                                ({product.variants.length} varian)
                              </span>
                            )}
                          </div>

                          {product.variants.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {product.variants.map((variant) => (
                                <Badge
                                  key={variant.id}
                                  variant="outline"
                                  className={cn(
                                    !variant.isAvailable &&
                                      "line-through opacity-60",
                                  )}
                                >
                                  {variant.name}: {formatRupiah(variant.price)}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Switch
                          aria-label={`Ketersediaan ${product.name}`}
                          checked={product.isAvailable}
                          disabled={togglingProductId === product.id}
                          onCheckedChange={(checked) =>
                            handleToggleProductAvailable(product, checked)
                          }
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setVariantProductId(product.id)}
                        >
                          <LayersIcon data-icon="inline-start" />
                          <span>Varian ({product.variants.length})</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingProduct(product);
                            setProductDialogOpen(true);
                          }}
                        >
                          <PencilIcon data-icon="inline-start" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Hapus ${product.name}`}
                          onClick={() =>
                            setDeleteTarget({ kind: "product", item: product })
                          }
                        >
                          <Trash2Icon />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="categories" className="flex flex-col gap-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-1">
                <CardTitle>Daftar Product Category</CardTitle>
                <CardDescription>
                  Atur urutan kategori sebagaimana akan tampil di halaman Store.
                </CardDescription>
              </div>
              <Button
                type="button"
                className="min-h-10"
                onClick={() => {
                  setEditingCategory(null);
                  setCategoryDialogOpen(true);
                }}
              >
                <PlusIcon data-icon="inline-start" />
                <span>Tambah Product Category</span>
              </Button>
            </CardHeader>

            <CardContent>
              {categories.length === 0 ? (
                <Empty className="py-8">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <FolderOpenIcon />
                    </EmptyMedia>
                    <EmptyTitle>Belum Ada Product Category</EmptyTitle>
                    <EmptyDescription>
                      Buat kategori seperti Minuman atau Makanan Berat untuk
                      merapikan daftar Product.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <div className="flex flex-col gap-2">
                  {categories.map((cat, index) => (
                    <div
                      key={cat.id}
                      className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Badge variant="outline" className="tabular-nums">
                          {index + 1}
                        </Badge>
                        <span className="truncate font-medium text-foreground">
                          {cat.name}
                        </span>
                        <Badge variant="secondary">
                          {productCountByCategory.get(cat.id) ?? 0} Product
                        </Badge>
                      </div>

                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={reordering || index === 0}
                          aria-label={`Naikkan ${cat.name}`}
                          onClick={() => handleMoveCategory(index, -1)}
                        >
                          <ArrowUpIcon />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={
                            reordering || index === categories.length - 1
                          }
                          aria-label={`Turunkan ${cat.name}`}
                          onClick={() => handleMoveCategory(index, 1)}
                        >
                          <ArrowDownIcon />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingCategory(cat);
                            setCategoryDialogOpen(true);
                          }}
                        >
                          <PencilIcon data-icon="inline-start" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Hapus ${cat.name}`}
                          onClick={() =>
                            setDeleteTarget({ kind: "category", item: cat })
                          }
                        >
                          <Trash2Icon />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <CategoryFormDialog
        open={categoryDialogOpen}
        category={editingCategory}
        onOpenChange={(open) => {
          setCategoryDialogOpen(open);
          if (!open) setEditingCategory(null);
        }}
        onSaved={handleCategorySaved}
      />

      <ProductFormDialog
        open={productDialogOpen}
        product={editingProduct}
        categories={categories}
        onOpenChange={(open) => {
          setProductDialogOpen(open);
          if (!open) setEditingProduct(null);
        }}
        onSaved={handleProductSaved}
      />

      <VariantManagerDialog
        product={variantModalProduct}
        onOpenChange={(open) => {
          if (!open) setVariantProductId(null);
        }}
        onVariantsChange={handleVariantsChange}
      />

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteTarget?.kind === "category"
                ? `Hapus Product Category "${deleteTarget.item.name}"?`
                : `Hapus Product "${deleteTarget?.item.name ?? ""}"?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget?.kind === "category"
                ? "Product di dalam kategori ini tidak akan terhapus dan akan berubah menjadi Tanpa Kategori."
                : "Product beserta seluruh Product Variant di dalamnya akan dihapus permanen."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleting}
              onClick={handleConfirmDelete}
            >
              {deleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
