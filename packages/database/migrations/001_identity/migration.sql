CREATE TABLE organizations(id uuid PRIMARY KEY, name text NOT NULL UNIQUE);
CREATE TABLE branches(
 id uuid PRIMARY KEY, org_id uuid NOT NULL REFERENCES organizations ON UPDATE CASCADE,
 code text NOT NULL, name text NOT NULL, address text NOT NULL, active boolean NOT NULL DEFAULT true,
 UNIQUE(org_id,id), UNIQUE(org_id,code)
);
CREATE TABLE locations(
 id uuid PRIMARY KEY, org_id uuid NOT NULL, branch_id uuid NOT NULL, code text NOT NULL,
 FOREIGN KEY(org_id,branch_id) REFERENCES branches(org_id,id) ON UPDATE CASCADE,
 UNIQUE(branch_id,code)
);
CREATE TABLE roles(
 id uuid PRIMARY KEY,org_id uuid NOT NULL REFERENCES organizations ON UPDATE CASCADE,
 name text NOT NULL,grants text[] NOT NULL,UNIQUE(org_id,id),UNIQUE(org_id,name)
);
CREATE TABLE users(
 id uuid PRIMARY KEY,org_id uuid NOT NULL REFERENCES organizations ON UPDATE CASCADE,
 login text NOT NULL UNIQUE CHECK(login=lower(trim(login)) AND length(login)>0),
 password_hash text NOT NULL, active boolean NOT NULL DEFAULT true, role_id uuid NOT NULL,
 FOREIGN KEY(org_id,role_id) REFERENCES roles(org_id,id) ON UPDATE CASCADE, UNIQUE(org_id,id)
);
CREATE TABLE user_branches(
 org_id uuid NOT NULL,user_id uuid NOT NULL,branch_id uuid NOT NULL,
 PRIMARY KEY(user_id,branch_id),
 FOREIGN KEY(org_id,user_id) REFERENCES users(org_id,id) ON UPDATE CASCADE,
 FOREIGN KEY(org_id,branch_id) REFERENCES branches(org_id,id) ON UPDATE CASCADE
);
CREATE TABLE sessions(
 id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES users ON UPDATE CASCADE,
 access text NOT NULL UNIQUE, refresh text NOT NULL UNIQUE,
 expires timestamptz NOT NULL, until timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false
);
CREATE INDEX sessions_user_id_idx ON sessions(user_id);
CREATE TABLE audit_events(
 id uuid PRIMARY KEY,actor uuid,org_id uuid, action text NOT NULL,request_id text NOT NULL,
 created timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(org_id,actor) REFERENCES users(org_id,id) MATCH FULL
);
CREATE FUNCTION reject_history_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Immutable history' USING ERRCODE='23514'; END $$;
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON audit_events
FOR EACH ROW EXECUTE FUNCTION reject_history_change();
