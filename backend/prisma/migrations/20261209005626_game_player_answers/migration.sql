-- AlterTable
ALTER TABLE "GamePlayer" ADD COLUMN     "answeredCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "avgResponseMs" INTEGER;
