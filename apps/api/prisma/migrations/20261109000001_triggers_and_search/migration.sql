-- ============================================================================
-- CollegeNepal Initial Schema Migration + Affiliation Integrity Trigger
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Trigger Function: Enforce CollegeProgram.program.universityId == College.universityId
-- Guarantees at the database level that a College can NEVER offer a Program from another University.
CREATE OR REPLACE FUNCTION enforce_college_program_affiliation()
RETURNS TRIGGER AS $$
DECLARE
  v_college_university_id TEXT;
  v_program_university_id TEXT;
BEGIN
  SELECT "universityId" INTO v_college_university_id FROM "College" WHERE "id" = NEW."collegeId";
  SELECT "universityId" INTO v_program_university_id FROM "Program" WHERE "id" = NEW."programId";

  IF v_college_university_id IS NULL OR v_program_university_id IS NULL THEN
    RAISE EXCEPTION 'Invalid collegeId or programId in CollegeProgram';
  END IF;

  IF v_college_university_id <> v_program_university_id THEN
    RAISE EXCEPTION 'AFFILIATION_VIOLATION: College (universityId=%) cannot offer Program (universityId=%) from a different university',
      v_college_university_id, v_program_university_id
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger Function: Prevent non-admin updates to College.universityId unless session variable app.is_admin = 'true'
CREATE OR REPLACE FUNCTION enforce_college_university_immutable()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD."universityId" IS DISTINCT FROM NEW."universityId" THEN
    IF current_setting('app.is_admin', true) IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'IMMUTABLE_AFFILIATION: College.universityId cannot be changed except by an Administrator'
        USING ERRCODE = 'P0002';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Attach triggers to CollegeProgram and College tables
DROP TRIGGER IF EXISTS trg_enforce_college_program_affiliation ON "CollegeProgram";
CREATE TRIGGER trg_enforce_college_program_affiliation
BEFORE INSERT OR UPDATE ON "CollegeProgram"
FOR EACH ROW EXECUTE FUNCTION enforce_college_program_affiliation();

DROP TRIGGER IF EXISTS trg_enforce_college_university_immutable ON "College";
CREATE TRIGGER trg_enforce_college_university_immutable
BEFORE UPDATE ON "College"
FOR EACH ROW EXECUTE FUNCTION enforce_college_university_immutable();

-- Full-Text Search & Trigram GIN Indexes for fast search
CREATE INDEX IF NOT EXISTS idx_college_name_trgm ON "College" USING gin ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_university_name_trgm ON "University" USING gin ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_program_name_trgm ON "Program" USING gin ("name" gin_trgm_ops);
