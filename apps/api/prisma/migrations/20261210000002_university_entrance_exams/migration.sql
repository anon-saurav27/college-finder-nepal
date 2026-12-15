BEGIN;
ALTER TABLE "EntranceExam" ADD COLUMN "universityId" TEXT REFERENCES "University"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "EntranceExam_universityId_examDate_idx" ON "EntranceExam" ("universityId", "examDate");
DROP TABLE "NoticeReminder";
DROP TABLE "AdmissionNotice";
DROP TYPE "NoticeCategory";
COMMIT;
