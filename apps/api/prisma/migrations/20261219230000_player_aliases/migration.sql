-- AlterTable
ALTER TABLE "User" ADD COLUMN     "alias" TEXT NOT NULL DEFAULT ('Player '::text || upper(substr(md5((random())::text), 1, 6)));

-- AlterTable
ALTER TABLE "RoomMember" ADD COLUMN     "showName" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "User_alias_key" ON "User"("alias");
