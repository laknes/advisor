ALTER TABLE "error_logs" ADD COLUMN "dedupeKey" TEXT;
CREATE UNIQUE INDEX "error_logs_dedupeKey_key" ON "error_logs"("dedupeKey");
