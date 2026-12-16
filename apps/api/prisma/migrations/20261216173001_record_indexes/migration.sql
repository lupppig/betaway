-- DropIndex
DROP INDEX "Match_roomId_createdAt_idx";

-- DropIndex
DROP INDEX "MatchPlayer_userId_idx";

-- CreateIndex
CREATE INDEX "Match_roomId_id_idx" ON "Match"("roomId", "id");

-- CreateIndex
CREATE INDEX "MatchPlayer_userId_matchId_idx" ON "MatchPlayer"("userId", "matchId");
