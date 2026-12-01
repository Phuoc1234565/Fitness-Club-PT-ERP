ALTER TABLE "MemberProfile" ADD COLUMN "photoPath" TEXT;

ALTER TABLE "MembershipContract" ADD CONSTRAINT "contract_balance" CHECK (remaining >= 0 AND remaining <= total);
ALTER TABLE "PtBooking" ADD CONSTRAINT "pt_interval" CHECK ("startsAt" < "endsAt" AND rate >= 0);
ALTER TABLE "ClassSession" ADD CONSTRAINT "class_capacity_time" CHECK (capacity > 0 AND "startsAt" < "endsAt");
ALTER TABLE "TrainerAvailability" ADD CONSTRAINT "availability_window" CHECK (weekday BETWEEN 0 AND 6 AND "fromMinute" >= 0 AND "fromMinute" < "toMinute" AND "toMinute" <= 1440);
ALTER TABLE "SessionLedger" ADD CONSTRAINT "completed_session_debit" CHECK (delta = -1);
