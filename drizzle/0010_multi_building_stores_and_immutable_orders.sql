CREATE TABLE "store_buildings" (
	"store_id" uuid NOT NULL,
	"building_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_buildings_store_id_building_id_pk" PRIMARY KEY("store_id","building_id")
);
--> statement-breakpoint
ALTER TABLE "stores" DROP CONSTRAINT "stores_building_id_buildings_id_fk";
--> statement-breakpoint
DROP INDEX "orders_store_status_idx";--> statement-breakpoint
DROP INDEX "stores_building_id_idx";--> statement-breakpoint
ALTER TABLE "store_buildings" ADD CONSTRAINT "store_buildings_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_buildings" ADD CONSTRAINT "store_buildings_building_id_buildings_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."buildings"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "store_buildings_building_id_idx" ON "store_buildings" USING btree ("building_id");--> statement-breakpoint
INSERT INTO "store_buildings" ("store_id", "building_id") SELECT "id", "building_id" FROM "stores" ON CONFLICT DO NOTHING;--> statement-breakpoint
CREATE INDEX "orders_store_created_at_idx" ON "orders" USING btree ("store_id","created_at");--> statement-breakpoint
ALTER TABLE "orders" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "stores" DROP COLUMN "building_id";--> statement-breakpoint
DROP TYPE "public"."order_status";