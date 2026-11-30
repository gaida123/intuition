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
CREATE TABLE waitlist_email_sends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  waitlist_id uuid UNIQUE REFERENCES waitlist(id) ON DELETE SET NULL,
  recipient text UNIQUE NOT NULL,
  status text NOT NULL CHECK (status IN ('sending', 'sent', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Keep the send ledger across demo resets so resets cannot bypass send limits.
CREATE TABLE claim_email_sends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id uuid UNIQUE REFERENCES claims(id) ON DELETE SET NULL,
  recipient text NOT NULL,
  message_key text UNIQUE NOT NULL,
  message_id text,
  status text NOT NULL CHECK (status IN ('sending', 'sent', 'unknown', 'failed')),
  sent_on text,
  created_at timestamptz NOT NULL DEFAULT now()
);
