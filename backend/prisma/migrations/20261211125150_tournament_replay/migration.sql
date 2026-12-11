-- DropIndex
DROP INDEX "Game_tournamentId_round_position_key";

-- CreateIndex
CREATE INDEX "Game_tournamentId_round_position_idx" ON "Game"("tournamentId", "round", "position");
