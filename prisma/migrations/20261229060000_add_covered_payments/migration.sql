-- Loans and recurring payments that someone else pays back. Existing rows stay the user's own.
ALTER TABLE "Debt"
ADD COLUMN "coveredBy" TEXT,
ADD COLUMN "coveredAmount" DECIMAL(15,2),
ADD COLUMN "coverMode" TEXT NOT NULL DEFAULT 'EXCLUDE',
ADD COLUMN "coveredFrom" TIMESTAMP(3);

ALTER TABLE "PaymentPlan"
ADD COLUMN "coveredBy" TEXT,
ADD COLUMN "coveredAmount" DECIMAL(15,2),
ADD COLUMN "coverMode" TEXT NOT NULL DEFAULT 'EXCLUDE',
ADD COLUMN "coveredFrom" TIMESTAMP(3);

CREATE TABLE "Reimbursement" (
    "id" TEXT NOT NULL,
    "debtId" TEXT,
    "paymentPlanId" TEXT,
    "occurrenceKey" TEXT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "receivedDate" TIMESTAMP(3) NOT NULL,
    "accountId" TEXT,
    "transactionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Reimbursement_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Reimbursement_debtId_idx" ON "Reimbursement"("debtId");
CREATE INDEX "Reimbursement_paymentPlanId_idx" ON "Reimbursement"("paymentPlanId");

ALTER TABLE "Reimbursement" ADD CONSTRAINT "Reimbursement_debtId_fkey" FOREIGN KEY ("debtId") REFERENCES "Debt"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Reimbursement" ADD CONSTRAINT "Reimbursement_paymentPlanId_fkey" FOREIGN KEY ("paymentPlanId") REFERENCES "PaymentPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
