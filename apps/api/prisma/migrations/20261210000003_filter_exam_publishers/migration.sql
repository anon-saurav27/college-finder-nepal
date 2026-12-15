BEGIN;
UPDATE "EntranceExam" AS exam
SET "universityId" = university.id
FROM "University" AS university
WHERE exam."universityId" IS NULL AND (
  (university.id = '10000000-0000-4000-8000-000000000001' AND exam.slug IN ('ioe-entrance-tu','tu-bsc-csit-entrance','tu-fom-cmat'))
  OR (university.id = '10000000-0000-4000-8000-000000000002' AND exam.slug = 'kucat-cbt-ku')
);
DELETE FROM "EntranceExam" WHERE "universityId" IS NULL AND slug IN ('mec-cee-medical','ctevt-diploma-entrance');
COMMIT;
