-- Accounts that keep their own records are teachers. The column default follows the new name.
ALTER TYPE "UserRole" RENAME VALUE 'user' TO 'teacher';
ALTER TYPE "UserRole" ADD VALUE 'student';

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- AlterTable
ALTER TABLE "Subject" ADD COLUMN     "openToRequests" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "JoinRequest" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "registrationNumber" TEXT,
    "gender" "Gender",
    "status" "RequestStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "JoinRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JoinRequest_ownerId_status_idx" ON "JoinRequest"("ownerId", "status");

-- CreateIndex
CREATE INDEX "JoinRequest_userId_idx" ON "JoinRequest"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "JoinRequest_subjectId_userId_key" ON "JoinRequest"("subjectId", "userId");

-- Students are found by comparing addresses exactly, so every stored one is in lower case.
UPDATE "Student" SET "email" = NULLIF(lower(trim("email")), '') WHERE "email" IS NOT NULL;

-- CreateIndex
CREATE INDEX "Student_email_idx" ON "Student"("email");

-- AddForeignKey
ALTER TABLE "JoinRequest" ADD CONSTRAINT "JoinRequest_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JoinRequest" ADD CONSTRAINT "JoinRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JoinRequest" ADD CONSTRAINT "JoinRequest_ownerId_subjectId_fkey" FOREIGN KEY ("ownerId", "subjectId") REFERENCES "Subject"("ownerId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
