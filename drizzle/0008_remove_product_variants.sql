ALTER TABLE "product_variants" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE IF EXISTS "product_variants" CASCADE;--> statement-breakpoint
ALTER TABLE "order_items" DROP CONSTRAINT IF EXISTS "order_items_variant_id_product_variants_id_fk";--> statement-breakpoint
ALTER TABLE "order_items" DROP COLUMN IF EXISTS "variant_id";--> statement-breakpoint
ALTER TABLE "order_items" DROP COLUMN IF EXISTS "variant_name_snapshot";