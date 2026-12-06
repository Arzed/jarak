ALTER TABLE "orders" DROP CONSTRAINT "orders_tracking_token_unique";--> statement-breakpoint
ALTER TABLE "orders" DROP COLUMN "tracking_token";--> statement-breakpoint
ALTER TABLE "orders" DROP COLUMN "buyer_whatsapp";