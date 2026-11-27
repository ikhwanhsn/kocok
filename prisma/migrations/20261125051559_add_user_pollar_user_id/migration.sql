-- AlterTable
ALTER TABLE "User" ADD COLUMN "pollarUserId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_pollarUserId_key" ON "User"("pollarUserId");
