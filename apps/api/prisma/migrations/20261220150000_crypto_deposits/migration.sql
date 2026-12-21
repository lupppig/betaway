-- CreateEnum
CREATE TYPE "CryptoDepositStatus" AS ENUM ('PENDING', 'HELD', 'CREDITED', 'FAILED');

-- CreateTable
CREATE TABLE "CryptoAddress" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "asset" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deactivatedAt" TIMESTAMPTZ(3),

    CONSTRAINT "CryptoAddress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CryptoDeposit" (
    "id" UUID NOT NULL,
    "addressId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "providerRef" TEXT NOT NULL,
    "cryptoAmount" DECIMAL(38,18) NOT NULL,
    "status" "CryptoDepositStatus" NOT NULL DEFAULT 'PENDING',
    "credited" BIGINT,
    "txHash" TEXT,
    "reportedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creditedAt" TIMESTAMPTZ(3),

    CONSTRAINT "CryptoDeposit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CryptoAddress_provider_userId_asset_key" ON "CryptoAddress"("provider", "userId", "asset");

-- CreateIndex
CREATE UNIQUE INDEX "CryptoAddress_provider_asset_address_key" ON "CryptoAddress"("provider", "asset", "address");

-- CreateIndex
CREATE INDEX "CryptoDeposit_userId_createdAt_idx" ON "CryptoDeposit"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CryptoDeposit_provider_providerRef_key" ON "CryptoDeposit"("provider", "providerRef");

-- AddForeignKey
ALTER TABLE "CryptoDeposit" ADD CONSTRAINT "CryptoDeposit_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "CryptoAddress"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

