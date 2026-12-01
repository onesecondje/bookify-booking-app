ALTER TABLE "businesses"
ADD COLUMN "public_phone" TEXT,
ADD CONSTRAINT "businesses_public_phone_format"
CHECK ("public_phone" ~ '^\+[1-9][0-9]{6,14}$');
