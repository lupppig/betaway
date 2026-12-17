-- CreateEnum
CREATE TYPE "PaymentDirection" AS ENUM ('DEPOSIT', 'WITHDRAWAL');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED');

-- AlterEnum
ALTER TYPE "LedgerAccountKind" ADD VALUE 'PROVIDER';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LedgerTransactionKind" ADD VALUE 'DEPOSIT';
ALTER TYPE "LedgerTransactionKind" ADD VALUE 'WITHDRAWAL';
ALTER TYPE "LedgerTransactionKind" ADD VALUE 'WITHDRAWAL_RETURN';

-- CreateTable
CREATE TABLE "Payment" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "direction" "PaymentDirection" NOT NULL,
    "amount" BIGINT NOT NULL,
    "currency" "Currency" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMPTZ(3),

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Payment_userId_status_createdAt_idx" ON "Payment"("userId", "status", "createdAt");

-- Compared as text, because a new enum value cannot be used in the transaction that adds it.
ALTER TABLE "LedgerAccount" DROP CONSTRAINT "LedgerAccount_balance_check";
ALTER TABLE "LedgerAccount" ADD CONSTRAINT "LedgerAccount_balance_check"
  CHECK ("kind"::text IN ('ISSUER', 'PROVIDER') OR "balance" >= 0);

ALTER TABLE "Payment" ADD CONSTRAINT "Payment_amount_check" CHECK ("amount" > 0);
