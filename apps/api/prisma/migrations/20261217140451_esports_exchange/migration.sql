-- CreateEnum
CREATE TYPE "EsportsGame" AS ENUM ('CS2', 'VALORANT', 'DOTA_2', 'LEAGUE_OF_LEGENDS');

-- CreateEnum
CREATE TYPE "EsportsEventStatus" AS ENUM ('UPCOMING', 'LIVE', 'FINISHED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MarketStatus" AS ENUM ('OPEN', 'SUSPENDED', 'SETTLED', 'VOID');

-- CreateEnum
CREATE TYPE "Outcome" AS ENUM ('HOME', 'AWAY');

-- AlterEnum
ALTER TYPE "LedgerTransactionKind" ADD VALUE 'WINNINGS';

-- CreateTable
CREATE TABLE "EsportsEvent" (
    "id" UUID NOT NULL,
    "externalId" TEXT NOT NULL,
    "game" "EsportsGame" NOT NULL,
    "tournament" TEXT NOT NULL,
    "home" TEXT NOT NULL,
    "away" TEXT NOT NULL,
    "bestOf" INTEGER NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "status" "EsportsEventStatus" NOT NULL DEFAULT 'UPCOMING',
    "maps" JSONB NOT NULL DEFAULT '[]',
    "version" INTEGER NOT NULL DEFAULT 1,
    "seenAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "EsportsEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Market" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "map" INTEGER NOT NULL,
    "status" "MarketStatus" NOT NULL DEFAULT 'OPEN',
    "result" "Outcome",

    CONSTRAINT "Market_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BetOrder" (
    "id" UUID NOT NULL,
    "marketId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "outcome" "Outcome" NOT NULL,
    "price" INTEGER NOT NULL,
    "open" INTEGER NOT NULL,
    "filled" INTEGER NOT NULL,
    "filledCost" BIGINT NOT NULL,
    "priority" BIGSERIAL NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BetOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BetFill" (
    "id" UUID NOT NULL,
    "homeOrderId" UUID NOT NULL,
    "awayOrderId" UUID NOT NULL,
    "homePrice" INTEGER NOT NULL,
    "shares" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BetFill_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EsportsEvent_externalId_key" ON "EsportsEvent"("externalId");

-- CreateIndex
CREATE INDEX "EsportsEvent_status_startsAt_idx" ON "EsportsEvent"("status", "startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "Market_eventId_map_key" ON "Market"("eventId", "map");

-- CreateIndex
CREATE INDEX "BetOrder_marketId_outcome_price_priority_idx" ON "BetOrder"("marketId", "outcome", "price" DESC, "priority");

-- CreateIndex
CREATE INDEX "BetOrder_userId_id_idx" ON "BetOrder"("userId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "BetOrder_userId_clientId_key" ON "BetOrder"("userId", "clientId");

-- CreateIndex
CREATE INDEX "BetFill_homeOrderId_idx" ON "BetFill"("homeOrderId");

-- CreateIndex
CREATE INDEX "BetFill_awayOrderId_idx" ON "BetFill"("awayOrderId");

-- AddForeignKey
ALTER TABLE "Market" ADD CONSTRAINT "Market_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "EsportsEvent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BetOrder" ADD CONSTRAINT "BetOrder_marketId_fkey" FOREIGN KEY ("marketId") REFERENCES "Market"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BetFill" ADD CONSTRAINT "BetFill_homeOrderId_fkey" FOREIGN KEY ("homeOrderId") REFERENCES "BetOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BetFill" ADD CONSTRAINT "BetFill_awayOrderId_fkey" FOREIGN KEY ("awayOrderId") REFERENCES "BetOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A share costs less than it pays, and nobody can have fewer than no shares.
ALTER TABLE "BetOrder" ADD CONSTRAINT "BetOrder_amounts_check"
  CHECK ("price" BETWEEN 1 AND 99 AND "open" >= 0 AND "filled" >= 0 AND "filledCost" >= 0);
ALTER TABLE "BetFill" ADD CONSTRAINT "BetFill_amounts_check"
  CHECK ("homePrice" BETWEEN 1 AND 99 AND "shares" > 0);
