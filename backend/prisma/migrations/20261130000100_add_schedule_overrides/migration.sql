BEGIN;

CREATE TABLE "specialist_schedule_overrides" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "business_id" UUID NOT NULL,
    "specialist_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    CONSTRAINT "specialist_schedule_overrides_day_key" UNIQUE ("business_id", "specialist_id", "date"),
    CONSTRAINT "specialist_schedule_overrides_specialist_fkey"
        FOREIGN KEY ("business_id", "specialist_id") REFERENCES "specialists"("business_id", "id")
        ON DELETE RESTRICT ON UPDATE NO ACTION
);

CREATE TABLE "specialist_override_periods" (
    "override_id" UUID NOT NULL,
    "start_minute" INTEGER NOT NULL,
    "end_minute" INTEGER NOT NULL,
    CONSTRAINT "specialist_override_periods_pkey" PRIMARY KEY ("override_id", "start_minute"),
    CONSTRAINT "specialist_override_periods_override_fkey"
        FOREIGN KEY ("override_id") REFERENCES "specialist_schedule_overrides"("id")
        ON DELETE CASCADE ON UPDATE NO ACTION,
    CONSTRAINT "specialist_override_periods_minutes_check"
        CHECK ("start_minute" >= 0 AND "start_minute" < "end_minute" AND "end_minute" <= 1440),
    CONSTRAINT "specialist_override_periods_no_overlap" EXCLUDE USING gist (
        "override_id" public.gist_uuid_ops WITH =,
        int4range("start_minute", "end_minute", '[)') WITH &&
    )
);

COMMIT;
