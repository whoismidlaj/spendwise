ALTER TABLE "Transaction" ADD COLUMN "category" TEXT;

CREATE INDEX "Transaction_userId_category_date_idx" ON "Transaction"("userId", "category", "date");
