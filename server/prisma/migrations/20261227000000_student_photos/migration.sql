-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "photoId" TEXT;

-- CreateTable
CREATE TABLE "StudentPhoto" (
    "studentId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "StudentPhoto_pkey" PRIMARY KEY ("studentId")
);

-- CreateIndex
CREATE UNIQUE INDEX "StudentPhoto_ownerId_studentId_key" ON "StudentPhoto"("ownerId", "studentId");

-- AddForeignKey
ALTER TABLE "StudentPhoto" ADD CONSTRAINT "StudentPhoto_ownerId_studentId_fkey" FOREIGN KEY ("ownerId", "studentId") REFERENCES "Student"("ownerId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
