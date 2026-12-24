-- CreateEnum
CREATE TYPE "BankAccountType" AS ENUM ('SAVINGS', 'CURRENT', 'CHECKING', 'FIXED_DEPOSIT', 'OTHER');

-- AlterEnum
ALTER TYPE "TransactionType" ADD VALUE 'BANK_DEPOSIT';
ALTER TYPE "TransactionType" ADD VALUE 'BANK_WITHDRAWAL';

-- DropIndex
DROP INDEX "Account_userId_name_key";

-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "accountNumberMasked" TEXT,
ADD COLUMN     "allowOverdraft" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "bankAccountType" "BankAccountType",
ADD COLUMN     "bankId" TEXT,
ADD COLUMN     "branchName" TEXT,
ADD COLUMN     "description" TEXT;

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN     "referenceNumber" TEXT;

-- CreateTable
CREATE TABLE "Bank" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isCustom" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bank_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Bank_userId_isArchived_idx" ON "Bank"("userId", "isArchived");

-- CreateIndex
CREATE UNIQUE INDEX "Bank_userId_name_key" ON "Bank"("userId", "name");

-- CreateIndex
CREATE INDEX "Account_bankId_idx" ON "Account"("bankId");

-- CreateIndex
CREATE UNIQUE INDEX "Account_userId_bankId_name_key" ON "Account"("userId", "bankId", "name");

-- AddForeignKey
ALTER TABLE "Bank" ADD CONSTRAINT "Bank_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "Bank"("id") ON DELETE SET NULL ON UPDATE CASCADE;
