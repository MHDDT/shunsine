CREATE TABLE "alerts" (
	"id" text PRIMARY KEY,
	"created" bigint NOT NULL,
	"signal" jsonb NOT NULL,
	"delivery" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "snapshots" (
	"symbol" text PRIMARY KEY,
	"checked" bigint NOT NULL,
	"feed" jsonb NOT NULL,
	"tracks" jsonb NOT NULL
);
