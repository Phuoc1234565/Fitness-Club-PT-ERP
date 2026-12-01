ALTER TABLE "Plan" ADD COLUMN "freezeAllowed" BOOLEAN NOT NULL DEFAULT true, ADD COLUMN "transferAllowed" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "MembershipContract" ADD COLUMN "freezeAllowed" BOOLEAN NOT NULL DEFAULT true, ADD COLUMN "transferAllowed" BOOLEAN NOT NULL DEFAULT true;
CREATE TABLE "ContractChange" (
"id" TEXT PRIMARY KEY, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "contractId" TEXT NOT NULL REFERENCES "MembershipContract"(id),
"kind" TEXT NOT NULL CHECK (kind IN ('FREEZE','TRANSFER')), "state" TEXT NOT NULL DEFAULT 'PENDING' CHECK (state IN ('PENDING','APPROVED','REJECTED')),
"reason" TEXT NOT NULL, "startsAt" TIMESTAMPTZ(3), "endsAt" TIMESTAMPTZ(3), "recipientId" TEXT REFERENCES "MemberProfile"(id),
"acceptedAt" TIMESTAMPTZ(3), "reviewerId" TEXT REFERENCES "User"(id), "reviewedAt" TIMESTAMPTZ(3), "decisionReason" TEXT, "successorId" TEXT REFERENCES "MembershipContract"(id),
CHECK ((kind='FREEZE' AND "startsAt" IS NOT NULL AND "endsAt">"startsAt" AND "recipientId" IS NULL) OR (kind='TRANSFER' AND "recipientId" IS NOT NULL AND "startsAt" IS NULL AND "endsAt" IS NULL))
);
CREATE INDEX "ContractChange_contractId_state_idx" ON "ContractChange" ("contractId",state);
CREATE INDEX "ContractChange_recipientId_idx" ON "ContractChange" ("recipientId");
CREATE UNIQUE INDEX "ContractChange_successorId_key" ON "ContractChange" ("successorId");
CREATE UNIQUE INDEX "pending_transfer" ON "ContractChange" ("contractId") WHERE kind='TRANSFER' AND state='PENDING';
