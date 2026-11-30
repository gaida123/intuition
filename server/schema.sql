-- Reference schema, applied to the development database using Replit's SQL tool.
-- Replit Publish applies schema changes to production; never run at app startup.
CREATE TABLE claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_email text UNIQUE NOT NULL,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  business text NOT NULL,
  city text NOT NULL,
  email text UNIQUE NOT NULL,
  had_claim boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
