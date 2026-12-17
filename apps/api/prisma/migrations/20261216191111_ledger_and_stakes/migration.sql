-- CreateEnum
CREATE TYPE "Currency" AS ENUM ('TEST_NGN');

-- CreateEnum
CREATE TYPE "LedgerAccountKind" AS ENUM ('PLAYER', 'POT', 'ISSUER');

-- CreateEnum
CREATE TYPE "LedgerTransactionKind" AS ENUM ('GRANT', 'STAKE', 'RETURN', 'PRIZE');

-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "prizeSplit" INTEGER[] DEFAULT ARRAY[100]::INTEGER[],
ADD COLUMN     "stake" BIGINT NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "LedgerAccount" (
    "id" UUID NOT NULL,
    "kind" "LedgerAccountKind" NOT NULL,
    "ownerId" UUID NOT NULL,
    "currency" "Currency" NOT NULL,
    "balance" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "LedgerAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LedgerTransaction" (
    "id" UUID NOT NULL,
    "kind" "LedgerTransactionKind" NOT NULL,
    "key" TEXT NOT NULL,
    "matchId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LedgerTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LedgerEntry" (
    "id" UUID NOT NULL,
    "transactionId" UUID NOT NULL,
    "accountId" UUID NOT NULL,
    "amount" BIGINT NOT NULL,

    CONSTRAINT "LedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LedgerAccount_kind_ownerId_currency_key" ON "LedgerAccount"("kind", "ownerId", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerTransaction_key_key" ON "LedgerTransaction"("key");

-- CreateIndex
CREATE INDEX "LedgerTransaction_matchId_idx" ON "LedgerTransaction"("matchId");

-- CreateIndex
CREATE INDEX "LedgerEntry_accountId_id_idx" ON "LedgerEntry"("accountId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerEntry_transactionId_accountId_key" ON "LedgerEntry"("transactionId", "accountId");

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "LedgerTransaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "LedgerAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Only the issuer of test money may be negative.
ALTER TABLE "LedgerAccount" ADD CONSTRAINT "LedgerAccount_balance_check"
  CHECK ("kind" = 'ISSUER' OR "balance" >= 0);

ALTER TABLE "Match" ADD CONSTRAINT "Match_stake_check" CHECK ("stake" >= 0);

-- A transaction's entries must add up to zero when it commits, whatever code wrote them.
CREATE FUNCTION "ledger_entries_balance"() RETURNS trigger AS $$
BEGIN
  IF (SELECT sum("amount") FROM "LedgerEntry" WHERE "transactionId" = NEW."transactionId") <> 0 THEN
    RAISE EXCEPTION 'Ledger transaction % is unbalanced', NEW."transactionId";
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER "LedgerEntry_balance"
  AFTER INSERT OR UPDATE ON "LedgerEntry"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION "ledger_entries_balance"();
