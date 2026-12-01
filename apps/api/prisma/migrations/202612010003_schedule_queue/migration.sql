ALTER TABLE "ClassSession" ADD COLUMN "cancelledAt" timestamptz(3);
ALTER TABLE "AuditLog" ADD COLUMN "reason" text;
ALTER TABLE "ClassBooking" ADD COLUMN "status" text NOT NULL DEFAULT 'BOOKED',
 ADD COLUMN "queuedAt" timestamptz(3), ADD COLUMN "offerUntil" timestamptz(3), ADD COLUMN "reason" text,
 ADD CONSTRAINT "class_booking_status" CHECK ("status" IN ('BOOKED','WAITING','OFFERED','EXPIRED','SKIPPED','CANCELLED','NO_SHOW')),
 ADD CONSTRAINT "class_offer_expiry" CHECK (("status"='OFFERED') = ("offerUntil" IS NOT NULL));
CREATE INDEX "ClassBooking_classId_status_queuedAt_id_idx" ON "ClassBooking" ("classId","status","queuedAt","id");
