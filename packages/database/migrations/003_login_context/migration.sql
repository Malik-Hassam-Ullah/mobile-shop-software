ALTER TABLE users ADD COLUMN email text UNIQUE CHECK (email=lower(trim(email)) AND position('@' in email)>1);
ALTER TABLE sessions
 ADD COLUMN branch_id uuid REFERENCES branches(id),
 ADD COLUMN role_id uuid REFERENCES roles(id);
-- A null role identifies an older session. The application requires a new sign-in.
CREATE INDEX sessions_branch_id_idx ON sessions(branch_id);
