CREATE TABLE "owner_accounts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    CONSTRAINT "owner_accounts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "owner_accounts_email_key" ON "owner_accounts"("email");

CREATE TABLE "owner_sessions" (
    "token_hash" TEXT NOT NULL,
    "owner_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "owner_sessions_pkey" PRIMARY KEY ("token_hash"),
    CONSTRAINT "owner_sessions_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owner_accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);

CREATE INDEX "owner_sessions_owner_id_expires_at_idx" ON "owner_sessions"("owner_id", "expires_at");

ALTER TABLE "businesses" ADD COLUMN "owner_id" UUID;
CREATE UNIQUE INDEX "businesses_owner_id_key" ON "businesses"("owner_id");
ALTER TABLE "businesses" ADD CONSTRAINT "businesses_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owner_accounts"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
