-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Game" ADD VALUE 'CHESS';
ALTER TYPE "Game" ADD VALUE 'CHECKERS';
ALTER TYPE "Game" ADD VALUE 'LUDO';

-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "clockMinutes" INTEGER,
ALTER COLUMN "rounds" DROP NOT NULL;
