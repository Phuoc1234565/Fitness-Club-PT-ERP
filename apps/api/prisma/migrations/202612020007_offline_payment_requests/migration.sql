CREATE TYPE "RequestState" AS ENUM ('PENDING', 'PAID', 'FAILED', 'EXPIRED');
CREATE TABLE "PaymentRequest" (
  id TEXT PRIMARY KEY, "transactionId" TEXT NOT NULL UNIQUE,
  "contractId" TEXT NOT NULL REFERENCES "MembershipContract"(id) ON UPDATE CASCADE,
  "actorId" TEXT NOT NULL REFERENCES "User"(id) ON UPDATE CASCADE,
  amount INTEGER NOT NULL CHECK (amount > 0), currency TEXT NOT NULL CHECK (currency = 'VND'),
  state "RequestState" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "PaymentRequest_contractId_state_idx" ON "PaymentRequest" ("contractId",state);
CREATE UNIQUE INDEX "pending_payment_request" ON "PaymentRequest" ("contractId") WHERE state='PENDING';
CREATE TABLE "PaymentEvent" (
  id TEXT PRIMARY KEY, "requestId" TEXT NOT NULL REFERENCES "PaymentRequest"(id) ON UPDATE CASCADE,
  outcome "RequestState" NOT NULL, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
