-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "seats" INTEGER;

-- CreateIndex
CREATE INDEX "Match_status_seats_id_idx" ON "Match"("status", "seats", "id");
