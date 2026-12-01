ALTER TYPE "PlanKind" ADD VALUE 'DAY';
ALTER TABLE "Plan" ADD COLUMN "publicListing" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "Plan_publicListing_branchId_idx" ON "Plan" ("publicListing","branchId");
