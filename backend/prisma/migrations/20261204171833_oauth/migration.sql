/*
  Warnings:

  - A unique constraint covering the columns `[fortytwoId]` on the table `User` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "User" ADD COLUMN     "fortytwoId" INTEGER,
ALTER COLUMN "passHash" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "User_fortytwoId_key" ON "User"("fortytwoId");
