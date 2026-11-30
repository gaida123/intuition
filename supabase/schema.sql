-- Legacy reference only. The current PostgreSQL claims.data JSONB record also
-- carries optional emailDelivery (recipient, messageId, sentAt) after Gmail accepts
-- a demo send. See server/schema.sql for the active claims and send-ledger schema.
-- Intuition: Supabase schema for when the prototype moves off browser storage.
-- Mirrors src/types.ts. Money is always integer cents. Run in the Supabase SQL editor.

create table businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  owner_name text,
  industry text,
  broker_id uuid, -- later: brokers see their clients' claims
  created_at timestamptz not null default now()
);

create table claims (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  insurer text,
  policy_number text,
  claim_number text,
  adjuster_name text,
  adjuster_email text,
  adjuster_phone text,
  deductible_cents bigint,
  property_limit_cents bigint,
  bi_limit_cents bigint, -- business interruption limit
  proof_of_loss_days int, -- null = the usual 30
  cause text,
  description text,
  loss_date date,
  closed_from date,
  closed_to date,
  growth_override numeric, -- 0.05 = +5%
  growth_note text,
  onboarding_step int, -- null once guided setup is finished
  package_downloaded_at timestamptz,
  status text not null default 'open' check (status in ('open', 'submitted', 'settled')),
  created_at timestamptz not null default now()
);

create table documents (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references claims (id) on delete cascade,
  kind text not null check (kind in ('receipt', 'insurer_letter', 'sales_export')),
  storage_path text not null, -- private bucket "claim-files"
  file_name text,
  mime_type text,
  file_hash text, -- catches duplicate uploads
  uploaded_at timestamptz not null default now(),
  unique (claim_id, file_hash)
);

create table cost_items (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references claims (id) on delete cascade,
  document_id uuid references documents (id) on delete set null,
  vendor text not null default '',
  date date,
  amount_cents bigint not null default 0,
  category text not null check (category in ('repairs', 'stock_equipment', 'extra_expense')),
  confirmed boolean not null default false, -- only confirmed rows count
  confidence jsonb,
  status text not null default 'logged' check (status in ('logged', 'submitted', 'paid'))
);

create table sales_records (
  id bigint generated always as identity primary key,
  claim_id uuid not null references claims (id) on delete cascade,
  date date not null,
  amount_cents bigint not null,
  source text not null default 'csv' check (source in ('csv', 'typed')),
  unique (claim_id, date)
);

create table stopped_costs (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references claims (id) on delete cascade,
  name text not null,
  monthly_cents bigint not null default 0,
  stopped boolean not null default true
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references claims (id) on delete cascade,
  document_id uuid references documents (id) on delete set null,
  type text not null check (type in ('advance', 'partial', 'final', 'held_back')),
  amount_cents bigint not null,
  date date not null,
  note text
);

create table insurer_requests (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references claims (id) on delete cascade,
  description text not null,
  due_date date,
  done boolean not null default false
);

-- Row-level security: an owner only ever sees their own business's data.
alter table businesses enable row level security;
alter table claims enable row level security;
alter table documents enable row level security;
alter table cost_items enable row level security;
alter table sales_records enable row level security;
alter table stopped_costs enable row level security;
alter table payments enable row level security;
alter table insurer_requests enable row level security;

create policy "own businesses" on businesses for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "own claims" on claims for all
  using (exists (select 1 from businesses b where b.id = claims.business_id and b.owner_id = auth.uid()))
  with check (exists (select 1 from businesses b where b.id = claims.business_id and b.owner_id = auth.uid()));

-- Same rule for every table that hangs off a claim.
create or replace function owns_claim(cid uuid) returns boolean language sql security definer stable as $$
  select exists (
    select 1 from claims c join businesses b on b.id = c.business_id
    where c.id = cid and b.owner_id = auth.uid()
  );
$$;

create policy "own documents" on documents for all using (owns_claim(claim_id)) with check (owns_claim(claim_id));
create policy "own cost items" on cost_items for all using (owns_claim(claim_id)) with check (owns_claim(claim_id));
create policy "own sales" on sales_records for all using (owns_claim(claim_id)) with check (owns_claim(claim_id));
create policy "own stopped costs" on stopped_costs for all using (owns_claim(claim_id)) with check (owns_claim(claim_id));
create policy "own payments" on payments for all using (owns_claim(claim_id)) with check (owns_claim(claim_id));
create policy "own requests" on insurer_requests for all using (owns_claim(claim_id)) with check (owns_claim(claim_id));
