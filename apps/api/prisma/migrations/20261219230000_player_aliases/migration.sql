-- Existing users draw an alias first. Draws again for any that clash, so the unique index
-- below cannot fail.
ALTER TABLE "User" ADD COLUMN "alias" TEXT;
UPDATE "User" SET "alias" = ('Player '::text || upper(substr(md5((random())::text), 1, 6)));
DO $$
BEGIN
  LOOP
    UPDATE "User" SET "alias" = ('Player '::text || upper(substr(md5((random())::text), 1, 6)))
    WHERE "id" IN (
      SELECT "id" FROM (
        SELECT "id", row_number() OVER (PARTITION BY "alias" ORDER BY "id") AS "position"
        FROM "User"
      ) AS "drawn"
      WHERE "position" > 1
    );
    EXIT WHEN NOT FOUND;
  END LOOP;
END $$;

-- New users draw theirs from the default. A clash there is retried by the API.
ALTER TABLE "User" ALTER COLUMN "alias" SET DEFAULT ('Player '::text || upper(substr(md5((random())::text), 1, 6))),
  ALTER COLUMN "alias" SET NOT NULL;

-- AlterTable
ALTER TABLE "RoomMember" ADD COLUMN     "showName" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "User_alias_key" ON "User"("alias");
