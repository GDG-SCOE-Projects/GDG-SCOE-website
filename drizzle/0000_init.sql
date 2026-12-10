CREATE TYPE "public"."quiz_kind" AS ENUM('weekly', 'live');--> statement-breakpoint
CREATE TYPE "public"."room_status" AS ENUM('lobby', 'running', 'ended');--> statement-breakpoint
CREATE TABLE "attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"quiz_id" uuid NOT NULL,
	"quiz_kind" "quiz_kind" DEFAULT 'weekly' NOT NULL,
	"participant_id" uuid NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"submitted_at" timestamp with time zone,
	"elapsed_ms" integer,
	"correct_count" integer,
	"score" integer,
	"max_score" integer NOT NULL,
	CONSTRAINT "attempts_one_per_participant_uq" UNIQUE("quiz_id","participant_id"),
	CONSTRAINT "attempts_quiz_is_weekly" CHECK ("attempts"."quiz_kind" = 'weekly'),
	CONSTRAINT "attempts_result_complete" CHECK (("attempts"."submitted_at" IS NULL) = ("attempts"."score" IS NULL) AND ("attempts"."submitted_at" IS NULL) = ("attempts"."elapsed_ms" IS NULL) AND ("attempts"."submitted_at" IS NULL) = ("attempts"."correct_count" IS NULL)),
	CONSTRAINT "attempts_score_range" CHECK ("attempts"."score" IS NULL OR ("attempts"."score" >= 0 AND "attempts"."score" <= "attempts"."max_score")),
	CONSTRAINT "attempts_elapsed_non_negative" CHECK ("attempts"."elapsed_ms" IS NULL OR "attempts"."elapsed_ms" >= 0)
);
--> statement-breakpoint
CREATE TABLE "hosts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" text NOT NULL,
	"display_name" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hosts_username_unique" UNIQUE("username"),
	CONSTRAINT "hosts_username_format" CHECK ("hosts"."username" ~ '^[a-z0-9_.-]{3,32}$')
);
--> statement-breakpoint
CREATE TABLE "options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"label" text NOT NULL,
	"is_correct" boolean DEFAULT false NOT NULL,
	CONSTRAINT "options_question_position_uq" UNIQUE("question_id","position"),
	CONSTRAINT "options_id_question_uq" UNIQUE("id","question_id")
);
--> statement-breakpoint
CREATE TABLE "participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"google_sub" text NOT NULL,
	"email" text NOT NULL,
	"display_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "participants_google_sub_unique" UNIQUE("google_sub"),
	CONSTRAINT "participants_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"quiz_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"prompt" text NOT NULL,
	"points" integer DEFAULT 1 NOT NULL,
	"time_limit_seconds" integer,
	CONSTRAINT "questions_quiz_position_uq" UNIQUE("quiz_id","position"),
	CONSTRAINT "questions_points_positive" CHECK ("questions"."points" > 0),
	CONSTRAINT "questions_time_limit_positive" CHECK ("questions"."time_limit_seconds" IS NULL OR "questions"."time_limit_seconds" > 0)
);
--> statement-breakpoint
CREATE TABLE "quizzes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"kind" "quiz_kind" NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"instructions" text,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"time_limit_seconds" integer,
	"is_published" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quizzes_slug_unique" UNIQUE("slug"),
	CONSTRAINT "quizzes_id_kind_uq" UNIQUE("id","kind"),
	CONSTRAINT "quizzes_weekly_fields_required" CHECK ("quizzes"."kind" <> 'weekly' OR ("quizzes"."starts_at" IS NOT NULL AND "quizzes"."ends_at" IS NOT NULL AND "quizzes"."time_limit_seconds" IS NOT NULL)),
	CONSTRAINT "quizzes_window_valid" CHECK ("quizzes"."starts_at" IS NULL OR "quizzes"."ends_at" IS NULL OR "quizzes"."ends_at" > "quizzes"."starts_at"),
	CONSTRAINT "quizzes_time_limit_positive" CHECK ("quizzes"."time_limit_seconds" IS NULL OR "quizzes"."time_limit_seconds" > 0)
);
--> statement-breakpoint
CREATE TABLE "responses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"option_id" uuid NOT NULL,
	"is_correct" boolean NOT NULL,
	"points" integer NOT NULL,
	CONSTRAINT "responses_one_per_question_uq" UNIQUE("attempt_id","question_id"),
	CONSTRAINT "responses_points_non_negative" CHECK ("responses"."points" >= 0)
);
--> statement-breakpoint
CREATE TABLE "room_answers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"option_id" uuid NOT NULL,
	"is_correct" boolean NOT NULL,
	"points" integer NOT NULL,
	"response_ms" integer NOT NULL,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "room_answers_one_per_question_uq" UNIQUE("player_id","question_id"),
	CONSTRAINT "room_answers_points_non_negative" CHECK ("room_answers"."points" >= 0),
	CONSTRAINT "room_answers_response_ms_non_negative" CHECK ("room_answers"."response_ms" >= 0)
);
--> statement-breakpoint
CREATE TABLE "room_players" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_id" uuid NOT NULL,
	"display_name" text NOT NULL,
	"rejoin_key_hash" text NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "room_players_id_room_uq" UNIQUE("id","room_id")
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"quiz_id" uuid NOT NULL,
	"quiz_kind" "quiz_kind" DEFAULT 'live' NOT NULL,
	"host_id" uuid NOT NULL,
	"status" "room_status" DEFAULT 'lobby' NOT NULL,
	"current_index" integer DEFAULT -1 NOT NULL,
	"opens_at" timestamp with time zone,
	"closes_at" timestamp with time zone,
	"revealed_at" timestamp with time zone,
	"auto_run" boolean DEFAULT false NOT NULL,
	"auto_reveal_ms" integer DEFAULT 6000 NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	CONSTRAINT "rooms_code_unique" UNIQUE("code"),
	CONSTRAINT "rooms_quiz_is_live" CHECK ("rooms"."quiz_kind" = 'live'),
	CONSTRAINT "rooms_code_format" CHECK ("rooms"."code" ~ '^[A-HJKMNP-Z2-9]{6}$'),
	CONSTRAINT "rooms_running_has_question" CHECK ("rooms"."status" <> 'running' OR ("rooms"."current_index" >= 0 AND "rooms"."opens_at" IS NOT NULL AND "rooms"."closes_at" IS NOT NULL AND "rooms"."closes_at" > "rooms"."opens_at")),
	CONSTRAINT "rooms_auto_reveal_positive" CHECK ("rooms"."auto_reveal_ms" > 0)
);
--> statement-breakpoint
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_weekly_quiz_fk" FOREIGN KEY ("quiz_id","quiz_kind") REFERENCES "public"."quizzes"("id","kind") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "options" ADD CONSTRAINT "options_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_quiz_id_quizzes_id_fk" FOREIGN KEY ("quiz_id") REFERENCES "public"."quizzes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "responses" ADD CONSTRAINT "responses_attempt_id_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "responses" ADD CONSTRAINT "responses_option_belongs_to_question_fk" FOREIGN KEY ("option_id","question_id") REFERENCES "public"."options"("id","question_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_answers" ADD CONSTRAINT "room_answers_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_answers" ADD CONSTRAINT "room_answers_player_in_room_fk" FOREIGN KEY ("player_id","room_id") REFERENCES "public"."room_players"("id","room_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_answers" ADD CONSTRAINT "room_answers_option_belongs_to_question_fk" FOREIGN KEY ("option_id","question_id") REFERENCES "public"."options"("id","question_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_players" ADD CONSTRAINT "room_players_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_host_id_hosts_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."hosts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_live_quiz_fk" FOREIGN KEY ("quiz_id","quiz_kind") REFERENCES "public"."quizzes"("id","kind") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attempts_leaderboard_idx" ON "attempts" USING btree ("quiz_id","score" DESC NULLS LAST) WHERE "attempts"."submitted_at" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "attempts_participant_idx" ON "attempts" USING btree ("participant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "options_one_correct_per_question_uq" ON "options" USING btree ("question_id") WHERE "options"."is_correct";--> statement-breakpoint
CREATE INDEX "quizzes_kind_window_idx" ON "quizzes" USING btree ("kind","is_published","starts_at","ends_at");--> statement-breakpoint
CREATE INDEX "room_answers_room_question_idx" ON "room_answers" USING btree ("room_id","question_id");--> statement-breakpoint
CREATE UNIQUE INDEX "room_players_name_uq" ON "room_players" USING btree ("room_id",lower("display_name"));--> statement-breakpoint
CREATE INDEX "rooms_host_idx" ON "rooms" USING btree ("host_id");