CREATE TYPE "public"."session_kind" AS ENUM('study', 'review');--> statement-breakpoint
CREATE TYPE "public"."session_status" AS ENUM('planned', 'done', 'missed');--> statement-breakpoint
CREATE TABLE "plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"exam_date" date NOT NULL,
	"time_zone" text NOT NULL,
	"availability" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"topic_id" uuid NOT NULL,
	"date" date NOT NULL,
	"position" integer NOT NULL,
	"minutes" integer NOT NULL,
	"kind" "session_kind" NOT NULL,
	"status" "session_status" DEFAULT 'planned' NOT NULL,
	"confidence" integer,
	"completed_at" timestamp with time zone,
	CONSTRAINT "sessions_confidence" CHECK ("sessions"."confidence" between 1 and 4)
);
--> statement-breakpoint
CREATE TABLE "topics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"subject" text NOT NULL,
	"name" text NOT NULL,
	"difficulty" integer NOT NULL,
	"estimated_minutes" integer NOT NULL,
	CONSTRAINT "topics_difficulty" CHECK ("topics"."difficulty" between 1 and 3)
);
--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topics" ADD CONSTRAINT "topics_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sessions_plan_id_date_index" ON "sessions" USING btree ("plan_id","date");--> statement-breakpoint
CREATE INDEX "topics_plan_id_index" ON "topics" USING btree ("plan_id");