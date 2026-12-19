-- CreateEnum
CREATE TYPE "MarketKind" AS ENUM ('WINNER', 'HOME_WIN', 'DRAW', 'AWAY_WIN', 'OVER_2_5', 'BOTH_SCORE');

-- AlterEnum
ALTER TYPE "EsportsGame" ADD VALUE 'FOOTBALL';

-- DropIndex
DROP INDEX "Market_eventId_map_key";

-- AlterTable
ALTER TABLE "EsportsEvent" ADD COLUMN     "clock" JSONB;

-- AlterTable
ALTER TABLE "Market" ADD COLUMN     "kind" "MarketKind" NOT NULL DEFAULT 'WINNER';

-- CreateIndex
CREATE UNIQUE INDEX "Market_eventId_map_kind_key" ON "Market"("eventId", "map", "kind");

