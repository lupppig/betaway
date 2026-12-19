-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "checkedAt" TIMESTAMPTZ(3),
ADD COLUMN     "checkoutUrl" TEXT;

-- CreateIndex
CREATE INDEX "Payment_status_direction_checkedAt_idx" ON "Payment"("status", "direction", "checkedAt");
