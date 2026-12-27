-- Records used to belong to the teacher who typed them in. Now they belong to a
-- department, which a head of department runs. Every record is kept.

ALTER TYPE "UserRole" ADD VALUE 'hod';

-- The old links and rules, all of them by owner.
ALTER TABLE "Teacher" DROP CONSTRAINT "Teacher_ownerId_departmentId_fkey", DROP CONSTRAINT "Teacher_ownerId_fkey";
ALTER TABLE "Student" DROP CONSTRAINT "Student_ownerId_departmentId_fkey", DROP CONSTRAINT "Student_ownerId_fkey";
ALTER TABLE "Course" DROP CONSTRAINT "Course_ownerId_departmentId_fkey", DROP CONSTRAINT "Course_ownerId_fkey";
ALTER TABLE "Semester" DROP CONSTRAINT "Semester_ownerId_courseId_fkey", DROP CONSTRAINT "Semester_ownerId_fkey";
ALTER TABLE "Subject" DROP CONSTRAINT "Subject_ownerId_semesterId_fkey", DROP CONSTRAINT "Subject_ownerId_teacherId_fkey", DROP CONSTRAINT "Subject_ownerId_fkey";
ALTER TABLE "Enrollment" DROP CONSTRAINT "Enrollment_ownerId_studentId_fkey", DROP CONSTRAINT "Enrollment_ownerId_subjectId_fkey", DROP CONSTRAINT "Enrollment_ownerId_fkey";
ALTER TABLE "Attendance" DROP CONSTRAINT "Attendance_ownerId_studentId_fkey", DROP CONSTRAINT "Attendance_ownerId_subjectId_fkey", DROP CONSTRAINT "Attendance_ownerId_fkey";
ALTER TABLE "Result" DROP CONSTRAINT "Result_ownerId_studentId_fkey", DROP CONSTRAINT "Result_ownerId_subjectId_fkey", DROP CONSTRAINT "Result_ownerId_fkey";
ALTER TABLE "StudentPhoto" DROP CONSTRAINT "StudentPhoto_ownerId_studentId_fkey";
ALTER TABLE "TeacherPhoto" DROP CONSTRAINT "TeacherPhoto_ownerId_teacherId_fkey";
ALTER TABLE "Department" DROP CONSTRAINT "Department_ownerId_fkey";

-- Requests were for one class of one teacher. They are now for a semester of a course.
DROP TABLE "JoinRequest";
DROP TYPE "RequestStatus";
CREATE TYPE "RequestStatus" AS ENUM ('PENDING', 'DECLINED');
DELETE FROM "Notification" WHERE "kind" IN ('request', 'declined');

-- Departments stand on their own. Two teachers may both have had "Computer Science".
ALTER TABLE "Department" ADD COLUMN "minimumAttendance" INTEGER NOT NULL DEFAULT 75, ADD COLUMN "headId" TEXT;
UPDATE "Department" d SET "minimumAttendance" = u."minimumAttendance" FROM "User" u WHERE u."id" = d."ownerId";

WITH numbered AS (SELECT "id", row_number() OVER (PARTITION BY "name" ORDER BY "createdAt", "id") AS place FROM "Department")
UPDATE "Department" d SET "name" = d."name" || ' (' || numbered.place || ')' FROM numbered WHERE numbered."id" = d."id" AND numbered.place > 1;
WITH numbered AS (SELECT "id", row_number() OVER (PARTITION BY "code" ORDER BY "createdAt", "id") AS place FROM "Department")
UPDATE "Department" d SET "code" = d."code" || '-' || numbered.place FROM numbered WHERE numbered."id" = d."id" AND numbered.place > 1;

ALTER TABLE "Department" DROP COLUMN "ownerId";
ALTER TABLE "User" DROP COLUMN "minimumAttendance";

-- The records that did not name a department find it through their course.
ALTER TABLE "Semester" ADD COLUMN "departmentId" TEXT, ADD COLUMN "openToRequests" BOOLEAN NOT NULL DEFAULT true;
UPDATE "Semester" s SET "departmentId" = c."departmentId" FROM "Course" c WHERE c."id" = s."courseId";
ALTER TABLE "Subject" ADD COLUMN "departmentId" TEXT;
UPDATE "Subject" j SET "departmentId" = s."departmentId" FROM "Semester" s WHERE s."id" = j."semesterId";
ALTER TABLE "Enrollment" ADD COLUMN "departmentId" TEXT;
UPDATE "Enrollment" x SET "departmentId" = j."departmentId" FROM "Subject" j WHERE j."id" = x."subjectId";
ALTER TABLE "Attendance" ADD COLUMN "departmentId" TEXT;
UPDATE "Attendance" x SET "departmentId" = j."departmentId" FROM "Subject" j WHERE j."id" = x."subjectId";
ALTER TABLE "Result" ADD COLUMN "departmentId" TEXT;
UPDATE "Result" x SET "departmentId" = j."departmentId" FROM "Subject" j WHERE j."id" = x."subjectId";
ALTER TABLE "StudentPhoto" ADD COLUMN "departmentId" TEXT;
UPDATE "StudentPhoto" x SET "departmentId" = p."departmentId" FROM "Student" p WHERE p."id" = x."studentId";
ALTER TABLE "TeacherPhoto" ADD COLUMN "departmentId" TEXT;
UPDATE "TeacherPhoto" x SET "departmentId" = p."departmentId" FROM "Teacher" p WHERE p."id" = x."teacherId";

ALTER TABLE "Semester" ALTER COLUMN "departmentId" SET NOT NULL, DROP COLUMN "ownerId";
ALTER TABLE "Subject" ALTER COLUMN "departmentId" SET NOT NULL, DROP COLUMN "ownerId", DROP COLUMN "openToRequests";
ALTER TABLE "Enrollment" ALTER COLUMN "departmentId" SET NOT NULL, DROP COLUMN "ownerId";
ALTER TABLE "Attendance" ALTER COLUMN "departmentId" SET NOT NULL, DROP COLUMN "ownerId";
ALTER TABLE "Result" ALTER COLUMN "departmentId" SET NOT NULL, DROP COLUMN "ownerId";
ALTER TABLE "StudentPhoto" ALTER COLUMN "departmentId" SET NOT NULL, DROP COLUMN "ownerId";
ALTER TABLE "TeacherPhoto" ALTER COLUMN "departmentId" SET NOT NULL, DROP COLUMN "ownerId";
ALTER TABLE "Teacher" DROP COLUMN "ownerId";
ALTER TABLE "Student" DROP COLUMN "ownerId", ADD COLUMN "semesterId" TEXT;
ALTER TABLE "Course" DROP COLUMN "ownerId";

-- Someone who took or taught a subject of another department gets a record there too.
INSERT INTO "Teacher" ("id", "departmentId", "name", "email", "employeeId", "phone", "address", "designation", "qualification", "joiningDate", "profileImage", "photoId", "isActive", "createdAt", "updatedAt")
SELECT DISTINCT md5(t."id" || j."departmentId"), j."departmentId", t."name", t."email", t."employeeId", t."phone", t."address", t."designation", t."qualification", t."joiningDate", t."profileImage", t."photoId", t."isActive", t."createdAt", t."updatedAt"
FROM "Subject" j JOIN "Teacher" t ON t."id" = j."teacherId" WHERE t."departmentId" <> j."departmentId";
INSERT INTO "TeacherPhoto" ("teacherId", "departmentId", "data")
SELECT copy."id", copy."departmentId", x."data" FROM "TeacherPhoto" x JOIN "Teacher" copy ON copy."id" = md5(x."teacherId" || copy."departmentId");
UPDATE "Subject" j SET "teacherId" = md5(t."id" || j."departmentId") FROM "Teacher" t WHERE t."id" = j."teacherId" AND t."departmentId" <> j."departmentId";

INSERT INTO "Student" ("id", "departmentId", "name", "email", "registrationNumber", "gender", "phone", "address", "dateOfBirth", "profileImage", "photoId", "isActive", "createdAt", "updatedAt")
SELECT md5(p."id" || link."departmentId"), link."departmentId", p."name", p."email", p."registrationNumber", p."gender", p."phone", p."address", p."dateOfBirth", p."profileImage", p."photoId", p."isActive", p."createdAt", p."updatedAt"
FROM (
  SELECT "studentId", "departmentId" FROM "Enrollment"
  UNION SELECT "studentId", "departmentId" FROM "Attendance"
  UNION SELECT "studentId", "departmentId" FROM "Result"
) link
JOIN "Student" p ON p."id" = link."studentId" WHERE p."departmentId" <> link."departmentId";
INSERT INTO "StudentPhoto" ("studentId", "departmentId", "data")
SELECT copy."id", copy."departmentId", x."data" FROM "StudentPhoto" x JOIN "Student" copy ON copy."id" = md5(x."studentId" || copy."departmentId");
UPDATE "Enrollment" x SET "studentId" = md5(p."id" || x."departmentId") FROM "Student" p WHERE p."id" = x."studentId" AND p."departmentId" <> x."departmentId";
UPDATE "Attendance" x SET "studentId" = md5(p."id" || x."departmentId") FROM "Student" p WHERE p."id" = x."studentId" AND p."departmentId" <> x."departmentId";
UPDATE "Result" x SET "studentId" = md5(p."id" || x."departmentId") FROM "Student" p WHERE p."id" = x."studentId" AND p."departmentId" <> x."departmentId";

-- An address leads to one record in a department. The oldest keeps it.
UPDATE "Teacher" SET "email" = NULLIF(lower(trim("email")), '') WHERE "email" IS NOT NULL;
WITH numbered AS (SELECT "id", row_number() OVER (PARTITION BY "departmentId", "email" ORDER BY "createdAt", "id") AS place FROM "Teacher" WHERE "email" IS NOT NULL)
UPDATE "Teacher" t SET "email" = NULL FROM numbered WHERE numbered."id" = t."id" AND numbered.place > 1;
WITH numbered AS (SELECT "id", row_number() OVER (PARTITION BY "departmentId", "email" ORDER BY "createdAt", "id") AS place FROM "Student" WHERE "email" IS NOT NULL)
UPDATE "Student" p SET "email" = NULL FROM numbered WHERE numbered."id" = p."id" AND numbered.place > 1;

-- A student is in the semester most of their subjects are in, or the later one.
UPDATE "Student" p SET "semesterId" = (
  SELECT j."semesterId"
  FROM "Enrollment" e
  JOIN "Subject" j ON j."id" = e."subjectId"
  JOIN "Semester" s ON s."id" = j."semesterId"
  WHERE e."studentId" = p."id" AND e."status" = 'ENROLLED'
  GROUP BY j."semesterId", s."number"
  ORDER BY count(*) DESC, s."number" DESC, j."semesterId"
  LIMIT 1
);

CREATE TABLE "JoinRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "semesterId" TEXT,
    "gender" "Gender",
    "status" "RequestStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "JoinRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Department_name_key" ON "Department"("name");
CREATE UNIQUE INDEX "Department_code_key" ON "Department"("code");
CREATE UNIQUE INDEX "Department_headId_key" ON "Department"("headId");
CREATE INDEX "Teacher_email_idx" ON "Teacher"("email");
CREATE UNIQUE INDEX "Teacher_departmentId_id_key" ON "Teacher"("departmentId", "id");
CREATE UNIQUE INDEX "Teacher_departmentId_employeeId_key" ON "Teacher"("departmentId", "employeeId");
CREATE UNIQUE INDEX "Teacher_departmentId_email_key" ON "Teacher"("departmentId", "email");
CREATE UNIQUE INDEX "TeacherPhoto_departmentId_teacherId_key" ON "TeacherPhoto"("departmentId", "teacherId");
CREATE INDEX "Student_departmentId_semesterId_idx" ON "Student"("departmentId", "semesterId");
CREATE UNIQUE INDEX "Student_departmentId_id_key" ON "Student"("departmentId", "id");
CREATE UNIQUE INDEX "Student_departmentId_registrationNumber_key" ON "Student"("departmentId", "registrationNumber");
CREATE UNIQUE INDEX "Student_departmentId_email_key" ON "Student"("departmentId", "email");
CREATE UNIQUE INDEX "StudentPhoto_departmentId_studentId_key" ON "StudentPhoto"("departmentId", "studentId");
CREATE UNIQUE INDEX "Course_departmentId_id_key" ON "Course"("departmentId", "id");
CREATE UNIQUE INDEX "Course_departmentId_name_key" ON "Course"("departmentId", "name");
CREATE UNIQUE INDEX "Course_departmentId_code_key" ON "Course"("departmentId", "code");
CREATE UNIQUE INDEX "Semester_departmentId_id_key" ON "Semester"("departmentId", "id");
CREATE UNIQUE INDEX "Semester_departmentId_courseId_number_key" ON "Semester"("departmentId", "courseId", "number");
CREATE INDEX "Subject_departmentId_semesterId_idx" ON "Subject"("departmentId", "semesterId");
CREATE INDEX "Subject_departmentId_teacherId_idx" ON "Subject"("departmentId", "teacherId");
CREATE UNIQUE INDEX "Subject_departmentId_id_key" ON "Subject"("departmentId", "id");
CREATE UNIQUE INDEX "Subject_departmentId_code_key" ON "Subject"("departmentId", "code");
CREATE INDEX "Enrollment_departmentId_subjectId_idx" ON "Enrollment"("departmentId", "subjectId");
CREATE UNIQUE INDEX "Enrollment_departmentId_studentId_subjectId_key" ON "Enrollment"("departmentId", "studentId", "subjectId");
CREATE UNIQUE INDEX "JoinRequest_userId_key" ON "JoinRequest"("userId");
CREATE INDEX "JoinRequest_departmentId_status_idx" ON "JoinRequest"("departmentId", "status");
CREATE INDEX "Attendance_departmentId_date_idx" ON "Attendance"("departmentId", "date");
CREATE INDEX "Attendance_departmentId_subjectId_date_idx" ON "Attendance"("departmentId", "subjectId", "date");
CREATE UNIQUE INDEX "Attendance_departmentId_studentId_subjectId_date_key" ON "Attendance"("departmentId", "studentId", "subjectId", "date");
CREATE INDEX "Result_departmentId_subjectId_idx" ON "Result"("departmentId", "subjectId");
CREATE UNIQUE INDEX "Result_departmentId_studentId_subjectId_key" ON "Result"("departmentId", "studentId", "subjectId");

-- AddForeignKey
ALTER TABLE "Department" ADD CONSTRAINT "Department_headId_fkey" FOREIGN KEY ("headId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Teacher" ADD CONSTRAINT "Teacher_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TeacherPhoto" ADD CONSTRAINT "TeacherPhoto_departmentId_teacherId_fkey" FOREIGN KEY ("departmentId", "teacherId") REFERENCES "Teacher"("departmentId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Student" ADD CONSTRAINT "Student_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Student" ADD CONSTRAINT "Student_departmentId_semesterId_fkey" FOREIGN KEY ("departmentId", "semesterId") REFERENCES "Semester"("departmentId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StudentPhoto" ADD CONSTRAINT "StudentPhoto_departmentId_studentId_fkey" FOREIGN KEY ("departmentId", "studentId") REFERENCES "Student"("departmentId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Course" ADD CONSTRAINT "Course_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Semester" ADD CONSTRAINT "Semester_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Semester" ADD CONSTRAINT "Semester_departmentId_courseId_fkey" FOREIGN KEY ("departmentId", "courseId") REFERENCES "Course"("departmentId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Subject" ADD CONSTRAINT "Subject_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Subject" ADD CONSTRAINT "Subject_departmentId_semesterId_fkey" FOREIGN KEY ("departmentId", "semesterId") REFERENCES "Semester"("departmentId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Subject" ADD CONSTRAINT "Subject_departmentId_teacherId_fkey" FOREIGN KEY ("departmentId", "teacherId") REFERENCES "Teacher"("departmentId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_departmentId_studentId_fkey" FOREIGN KEY ("departmentId", "studentId") REFERENCES "Student"("departmentId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_departmentId_subjectId_fkey" FOREIGN KEY ("departmentId", "subjectId") REFERENCES "Subject"("departmentId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JoinRequest" ADD CONSTRAINT "JoinRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JoinRequest" ADD CONSTRAINT "JoinRequest_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JoinRequest" ADD CONSTRAINT "JoinRequest_departmentId_semesterId_fkey" FOREIGN KEY ("departmentId", "semesterId") REFERENCES "Semester"("departmentId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_departmentId_studentId_fkey" FOREIGN KEY ("departmentId", "studentId") REFERENCES "Student"("departmentId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_departmentId_subjectId_fkey" FOREIGN KEY ("departmentId", "subjectId") REFERENCES "Subject"("departmentId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Result" ADD CONSTRAINT "Result_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Result" ADD CONSTRAINT "Result_departmentId_studentId_fkey" FOREIGN KEY ("departmentId", "studentId") REFERENCES "Student"("departmentId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Result" ADD CONSTRAINT "Result_departmentId_subjectId_fkey" FOREIGN KEY ("departmentId", "subjectId") REFERENCES "Subject"("departmentId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
