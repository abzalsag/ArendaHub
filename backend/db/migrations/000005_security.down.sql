BEGIN;
DROP TABLE auth_limits,security_audit,auth_challenges,auth_sessions;
ALTER TABLE users DROP COLUMN account_role,DROP COLUMN verified_at;
COMMIT;
