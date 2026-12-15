-- CreateEnum
CREATE TYPE "NoticeCategory" AS ENUM ('ADMISSION_OPEN', 'ENTRANCE_DATE', 'SCHOLARSHIP', 'RESULT');

-- CreateEnum
CREATE TYPE "VisitType" AS ENUM ('CAMPUS_TOUR', 'COUNSELING_CALLBACK');

-- CreateEnum
CREATE TYPE "VisitStatus" AS ENUM ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Program" ADD COLUMN "accreditationBody" TEXT,
ADD COLUMN "eligibleStreams" TEXT[] NOT NULL DEFAULT ARRAY['Science', 'Management', 'Humanities']::TEXT[];

-- AlterTable
ALTER TABLE "College" ADD COLUMN "accreditations" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "StudentProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "phone" TEXT,
    "dateOfBirth" TEXT,
    "gender" TEXT,
    "address" TEXT,
    "seeGpa" DOUBLE PRECISION,
    "plusTwoGpa" DOUBLE PRECISION,
    "plusTwoStream" TEXT,
    "plusTwoBoard" TEXT,
    "previousInstitution" TEXT,
    "passingYear" INTEGER,
    "entranceExamName" TEXT,
    "entranceScore" TEXT,
    "citizenshipNo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EntranceExam" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortCode" TEXT NOT NULL,
    "conductingBody" TEXT NOT NULL,
    "applicableStreams" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "minGpa" DOUBLE PRECISION NOT NULL DEFAULT 2.0,
    "examDate" TIMESTAMP(3) NOT NULL,
    "formOpenDate" TIMESTAMP(3) NOT NULL,
    "formDeadline" TIMESTAMP(3) NOT NULL,
    "examFeeNpr" INTEGER NOT NULL DEFAULT 1500,
    "syllabusSummary" TEXT NOT NULL,
    "cutoffNotes" TEXT NOT NULL,
    "officialUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EntranceExam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdmissionNotice" (
    "id" TEXT NOT NULL,
    "universityId" TEXT,
    "collegeId" TEXT,
    "title" TEXT NOT NULL,
    "category" "NoticeCategory" NOT NULL,
    "summary" TEXT NOT NULL,
    "deadline" TIMESTAMP(3) NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sourceUrl" TEXT,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdmissionNotice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NoticeReminder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "noticeId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NoticeReminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollegeReview" (
    "id" TEXT NOT NULL,
    "collegeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "programAttended" TEXT,
    "graduationYear" INTEGER,
    "academicsRating" INTEGER NOT NULL,
    "infrastructureRating" INTEGER NOT NULL,
    "placementsRating" INTEGER NOT NULL,
    "valueRating" INTEGER NOT NULL,
    "campusLifeRating" INTEGER NOT NULL,
    "overallRating" DOUBLE PRECISION NOT NULL,
    "title" TEXT NOT NULL,
    "comment" TEXT NOT NULL,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CollegeReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollegeQuestion" (
    "id" TEXT NOT NULL,
    "collegeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT,
    "answeredByName" TEXT,
    "answeredByRole" TEXT,
    "answeredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CollegeQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampusVisit" (
    "id" TEXT NOT NULL,
    "collegeId" TEXT NOT NULL,
    "userId" TEXT,
    "visitorName" TEXT NOT NULL,
    "visitorEmail" TEXT NOT NULL,
    "visitorPhone" TEXT NOT NULL,
    "visitType" "VisitType" NOT NULL,
    "preferredDate" TEXT NOT NULL,
    "preferredSlot" TEXT NOT NULL,
    "programInterest" TEXT,
    "notes" TEXT,
    "status" "VisitStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampusVisit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InquiryMessage" (
    "id" TEXT NOT NULL,
    "collegeId" TEXT NOT NULL,
    "studentUserId" TEXT NOT NULL,
    "senderUserId" TEXT NOT NULL,
    "senderName" TEXT NOT NULL,
    "senderRole" "UserRole" NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InquiryMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StudentProfile_userId_key" ON "StudentProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "EntranceExam_slug_key" ON "EntranceExam"("slug");

-- CreateIndex
CREATE INDEX "AdmissionNotice_category_deadline_idx" ON "AdmissionNotice"("category", "deadline");

-- CreateIndex
CREATE UNIQUE INDEX "NoticeReminder_userId_noticeId_key" ON "NoticeReminder"("userId", "noticeId");

-- CreateIndex
CREATE INDEX "CollegeReview_collegeId_createdAt_idx" ON "CollegeReview"("collegeId", "createdAt");

-- CreateIndex
CREATE INDEX "CollegeQuestion_collegeId_createdAt_idx" ON "CollegeQuestion"("collegeId", "createdAt");

-- CreateIndex
CREATE INDEX "CampusVisit_collegeId_status_createdAt_idx" ON "CampusVisit"("collegeId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "InquiryMessage_collegeId_studentUserId_createdAt_idx" ON "InquiryMessage"("collegeId", "studentUserId", "createdAt");

-- AddForeignKey
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdmissionNotice" ADD CONSTRAINT "AdmissionNotice_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdmissionNotice" ADD CONSTRAINT "AdmissionNotice_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "College"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoticeReminder" ADD CONSTRAINT "NoticeReminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoticeReminder" ADD CONSTRAINT "NoticeReminder_noticeId_fkey" FOREIGN KEY ("noticeId") REFERENCES "AdmissionNotice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollegeReview" ADD CONSTRAINT "CollegeReview_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "College"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollegeReview" ADD CONSTRAINT "CollegeReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollegeQuestion" ADD CONSTRAINT "CollegeQuestion_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "College"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollegeQuestion" ADD CONSTRAINT "CollegeQuestion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusVisit" ADD CONSTRAINT "CampusVisit_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "College"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusVisit" ADD CONSTRAINT "CampusVisit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryMessage" ADD CONSTRAINT "InquiryMessage_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "College"("id") ON DELETE CASCADE ON UPDATE CASCADE;
