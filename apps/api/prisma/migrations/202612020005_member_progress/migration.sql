CREATE TABLE "TrainerAssignment" (
 "id" TEXT PRIMARY KEY, "branchId" TEXT NOT NULL REFERENCES "Branch"("id"),
 "memberId" TEXT NOT NULL REFERENCES "MemberProfile"("id"), "trainerId" TEXT NOT NULL REFERENCES "User"("id"),
 "enabled" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMPTZ(3) NOT NULL,
 UNIQUE ("branchId","memberId","trainerId"));
CREATE INDEX "TrainerAssignment_branchId_trainerId_idx" ON "TrainerAssignment"("branchId","trainerId");
CREATE TABLE "BodyMeasurement" (
 "id" TEXT PRIMARY KEY, "branchId" TEXT NOT NULL REFERENCES "Branch"("id"),
 "memberId" TEXT NOT NULL REFERENCES "MemberProfile"("id"), "trainerId" TEXT NOT NULL REFERENCES "User"("id"),
 "measuredAt" TEXT NOT NULL, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "weightKg" DOUBLE PRECISION NOT NULL, "fatPercent" DOUBLE PRECISION,
 "muscleKg" DOUBLE PRECISION, "bmi" DOUBLE PRECISION, "visceralFat" DOUBLE PRECISION);
CREATE INDEX "BodyMeasurement_branchId_memberId_measuredAt_idx" ON "BodyMeasurement"("branchId","memberId","measuredAt");
CREATE TABLE "WorkoutPlan" (
 "id" TEXT PRIMARY KEY, "branchId" TEXT NOT NULL REFERENCES "Branch"("id"),
 "memberId" TEXT NOT NULL REFERENCES "MemberProfile"("id"), "trainerId" TEXT NOT NULL REFERENCES "User"("id"),
 "title" TEXT NOT NULL, "exercises" JSONB NOT NULL, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "WorkoutPlan_branchId_memberId_createdAt_idx" ON "WorkoutPlan"("branchId","memberId","createdAt");
