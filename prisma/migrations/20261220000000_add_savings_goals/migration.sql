CREATE TYPE "SavingsGoalPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

CREATE TABLE "SavingsGoal" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "targetAmount" DECIMAL(15,2) NOT NULL,
  "currentAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
  "targetDate" TIMESTAMP(3),
  "priority" "SavingsGoalPriority" NOT NULL DEFAULT 'MEDIUM',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SavingsGoal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SavingsGoal_userId_isActive_idx" ON "SavingsGoal"("userId", "isActive");
ALTER TABLE "SavingsGoal" ADD CONSTRAINT "SavingsGoal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
