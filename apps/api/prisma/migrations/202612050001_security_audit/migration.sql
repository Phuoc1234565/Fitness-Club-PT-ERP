BEGIN;
-- A failed login has no authenticated actor or established branch.
ALTER TABLE "AuditLog"
  ALTER COLUMN "actorId" DROP NOT NULL,
  ALTER COLUMN "branchId" DROP NOT NULL,
  ALTER COLUMN "resourceId" DROP NOT NULL,
  ADD COLUMN "requestId" UUID,
  ADD COLUMN "outcome" TEXT CHECK ("outcome" IN ('success', 'denied'));
CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog" ("action", "createdAt");

-- Covers provisioning and maintenance as well as the member registration API.
CREATE FUNCTION audit_role_assignment() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  correlation uuid := coalesce(nullif(current_setting('club.request_id', true), '')::uuid, gen_random_uuid());
  actor text := nullif(current_setting('club.actor_id', true), '');
BEGIN
  IF TG_OP = 'UPDATE' AND (OLD."userId", OLD."branchId", OLD.role)
      IS NOT DISTINCT FROM (NEW."userId", NEW."branchId", NEW.role) THEN
    RETURN NULL;
  END IF;
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    INSERT INTO "AuditLog" (id, "updatedAt", "actorId", "branchId", action, "resourceId", reason, "requestId", outcome)
    VALUES (gen_random_uuid()::text, now(), actor, OLD."branchId", 'ROLE_REMOVED', OLD."userId", OLD.role::text, correlation, 'success');
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    INSERT INTO "AuditLog" (id, "updatedAt", "actorId", "branchId", action, "resourceId", reason, "requestId", outcome)
    VALUES (gen_random_uuid()::text, now(), actor, NEW."branchId", 'ROLE_GRANTED', NEW."userId", NEW.role::text, correlation, 'success');
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER role_assignment_audit AFTER INSERT OR UPDATE OR DELETE ON "RoleAssignment"
FOR EACH ROW EXECUTE FUNCTION audit_role_assignment();
COMMIT;
