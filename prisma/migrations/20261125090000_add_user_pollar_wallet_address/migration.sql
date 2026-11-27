-- AlterTable
ALTER TABLE "User" ADD COLUMN "pollarWalletAddress" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_pollarWalletAddress_key" ON "User"("pollarWalletAddress");

-- CreateIndex
CREATE INDEX "User_pollarWalletAddress_idx" ON "User"("pollarWalletAddress");
