-- AlterTable
ALTER TABLE "User" ADD COLUMN     "address" TEXT,
ADD COLUMN     "idNumber" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "photoId" TEXT;

-- AlterTable
ALTER TABLE "Teacher" ADD COLUMN     "address" TEXT,
ADD COLUMN     "photoId" TEXT;

-- CreateTable
CREATE TABLE "UserPhoto" (
    "userId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "UserPhoto_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "TeacherPhoto" (
    "teacherId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "TeacherPhoto_pkey" PRIMARY KEY ("teacherId")
);

-- CreateIndex
CREATE UNIQUE INDEX "TeacherPhoto_ownerId_teacherId_key" ON "TeacherPhoto"("ownerId", "teacherId");

-- AddForeignKey
ALTER TABLE "UserPhoto" ADD CONSTRAINT "UserPhoto_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherPhoto" ADD CONSTRAINT "TeacherPhoto_ownerId_teacherId_fkey" FOREIGN KEY ("ownerId", "teacherId") REFERENCES "Teacher"("ownerId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
