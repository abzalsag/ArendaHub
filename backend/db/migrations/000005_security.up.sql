BEGIN;
ALTER TABLE users ADD COLUMN account_role text NOT NULL DEFAULT 'user' CHECK(account_role IN ('user','moderator','admin')),
 ADD COLUMN verified_at timestamptz;
CREATE TABLE auth_sessions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 access_digest bytea NOT NULL UNIQUE,
 refresh_digest bytea NOT NULL UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(),
 refreshed_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '14 days',
 revoked_at timestamptz
);
CREATE INDEX sessions_by_user ON auth_sessions(user_id,expires_at) WHERE revoked_at IS NULL;
CREATE TABLE auth_challenges(
 user_id uuid REFERENCES users ON DELETE CASCADE,
 purpose text CHECK(purpose IN ('verify','reset')),
 digest bytea NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL DEFAULT now()+interval '15 minutes',
 PRIMARY KEY(user_id,purpose)
);
CREATE TABLE security_audit(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor uuid REFERENCES users ON DELETE SET NULL,
 event text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX security_recent ON security_audit(created_at DESC);
CREATE TABLE auth_limits(bucket text PRIMARY KEY,hits integer NOT NULL,until_at timestamptz NOT NULL);
COMMIT;
