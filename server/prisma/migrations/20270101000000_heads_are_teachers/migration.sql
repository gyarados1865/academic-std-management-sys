-- A head of department is a teacher an admin gave a department. Whoever signed up
-- as a head and has no department yet starts as a teacher like everyone else.
UPDATE "User" SET "role" = 'teacher'
WHERE "role" = 'hod' AND NOT EXISTS (SELECT 1 FROM "Department" d WHERE d."headId" = "User"."id");
