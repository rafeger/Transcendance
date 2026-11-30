CREATE INDEX "Game_status_endedAt_idx" ON "Game"("status", "endedAt");
CREATE INDEX "GamePlayer_userId_gameId_idx" ON "GamePlayer"("userId", "gameId");
