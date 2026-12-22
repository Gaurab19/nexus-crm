CREATE TYPE "public"."note_kind" AS ENUM('note', 'call', 'meeting', 'email');--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "currency" text DEFAULT 'NPR' NOT NULL;--> statement-breakpoint
ALTER TABLE "deals" ADD COLUMN "lost_reason" text;--> statement-breakpoint
ALTER TABLE "notes" ADD COLUMN "kind" "note_kind" DEFAULT 'note' NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_currency_format" CHECK ("organizations"."currency" ~ '^[A-Z]{3}$');