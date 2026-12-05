CREATE TABLE "buildings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"address" text NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"radius_meters" integer DEFAULT 200 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "buildings_slug_unique" UNIQUE("slug"),
	CONSTRAINT "buildings_latitude_check" CHECK ("buildings"."latitude" >= -90 AND "buildings"."latitude" <= 90),
	CONSTRAINT "buildings_longitude_check" CHECK ("buildings"."longitude" >= -180 AND "buildings"."longitude" <= 180),
	CONSTRAINT "buildings_radius_check" CHECK ("buildings"."radius_meters" > 0)
);
