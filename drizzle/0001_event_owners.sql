ALTER TABLE "quizzes" ADD COLUMN "host_id" uuid;--> statement-breakpoint
ALTER TABLE "quizzes" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_host_id_hosts_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."hosts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "quizzes_host_idx" ON "quizzes" USING btree ("host_id");