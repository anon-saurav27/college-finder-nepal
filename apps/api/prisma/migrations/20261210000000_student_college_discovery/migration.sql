ALTER TABLE "College" ADD COLUMN "institutionType" TEXT CHECK ("institutionType" IN ('Public','Private','Community'));
ALTER TABLE "FeeStructure" ADD COLUMN "verifiedSourceUrl" TEXT;
CREATE TABLE "StudentCollegeActivity" (
  "id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "collegeId" TEXT NOT NULL REFERENCES "College"("id") ON DELETE CASCADE,
  "saved" BOOLEAN NOT NULL DEFAULT false, "interested" BOOLEAN NOT NULL DEFAULT false,
  "lastViewedAt" TIMESTAMP(3), UNIQUE ("userId", "collegeId")
);
CREATE INDEX "StudentCollegeActivity_userId_lastViewedAt_idx" ON "StudentCollegeActivity"("userId","lastViewedAt");
