-- ============================================================================
-- BizPilot AI — Supabase pgvector RAG migration (Phase 11)
-- ----------------------------------------------------------------------------
-- Apply once after supabase/schema.sql:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/rag_migration.sql
--
-- Safe to re-run. Adds:
--   * vector extension
--   * business_embeddings table with per-business RLS
--   * match_business_embeddings RPC (cosine similarity, strictly business scoped)
-- ============================================================================

-- Supabase installs pgvector in the `extensions` schema; self-hosted installs
-- usually use `public`. Including both keeps this file portable.
set search_path = public, extensions;

create extension if not exists vector;

create table if not exists public.business_embeddings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  entity_type text not null check (entity_type in ('product', 'client', 'transaction', 'expense', 'document')),
  entity_id uuid not null,
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  embedding vector(768) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, entity_type, entity_id)
);

create index if not exists business_embeddings_business_idx
  on public.business_embeddings (business_id);
create index if not exists business_embeddings_entity_idx
  on public.business_embeddings (business_id, entity_type, entity_id);

-- IVFFlat index is optional at small scale; HNSW gives good recall without
-- needing a training pass. cosign distance matches the <=> operator below.
create index if not exists business_embeddings_embedding_idx
  on public.business_embeddings using hnsw (embedding vector_cosine_ops);

alter table public.business_embeddings enable row level security;

grant select, insert, update, delete on public.business_embeddings to service_role;
grant select, insert, update, delete on public.business_embeddings to authenticated;

drop policy if exists business_embeddings_select on public.business_embeddings;
create policy business_embeddings_select on public.business_embeddings
  for select to authenticated using (public.is_business_member(business_id));

drop policy if exists business_embeddings_write on public.business_embeddings;
create policy business_embeddings_write on public.business_embeddings
  for all to authenticated
  using (public.is_business_member(business_id))
  with check (public.is_business_member(business_id));

-- The service role (used by the API) bypasses RLS but the function still
-- filters by p_business_id so a query can never cross tenant boundaries.
create or replace function public.match_business_embeddings(
  p_query_embedding vector(768),
  p_business_id uuid,
  p_match_count int default 8,
  p_entity_type text default null
)
returns table (
  id uuid,
  entity_type text,
  entity_id uuid,
  content text,
  metadata jsonb,
  similarity float
)
language sql
stable
set search_path = public
as $$
  select
    e.id,
    e.entity_type,
    e.entity_id,
    e.content,
    e.metadata,
    (1 - (e.embedding <=> p_query_embedding))::float as similarity
  from public.business_embeddings e
  where e.business_id = p_business_id
    and (p_entity_type is null or e.entity_type = p_entity_type)
  order by e.embedding <=> p_query_embedding
  limit least(greatest(p_match_count, 1), 50);
$$;

revoke all on function public.match_business_embeddings(vector, uuid, int, text) from public;
grant execute on function public.match_business_embeddings(vector, uuid, int, text) to service_role;
grant execute on function public.match_business_embeddings(vector, uuid, int, text) to authenticated;

comment on table public.business_embeddings is
  'Tenant-scoped embeddings for BizPilot RAG. Written server-side with Gemini embeddings.';

-- Uploaded documents and their searchable chunks -----------------------------
create table if not exists public.business_documents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null,
  mime_type text not null default 'text/plain',
  size_bytes integer not null default 0,
  extracted_text text not null default '',
  status text not null default 'ready' check (status in ('processing', 'ready', 'failed')),
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists business_documents_business_idx
  on public.business_documents (business_id, created_at desc);

create table if not exists public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  document_id uuid not null references public.business_documents (id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  embedding vector(768),
  created_at timestamptz not null default now(),
  unique (document_id, chunk_index)
);

create index if not exists document_chunks_business_idx
  on public.document_chunks (business_id, document_id);

alter table public.business_documents enable row level security;
alter table public.document_chunks enable row level security;

grant select, insert, update, delete on public.business_documents to service_role;
grant select, insert, update, delete on public.document_chunks to service_role;
grant select on public.business_documents to authenticated;
grant select on public.document_chunks to authenticated;

drop policy if exists business_documents_select on public.business_documents;
create policy business_documents_select on public.business_documents
  for select to authenticated using (public.is_business_member(business_id));

drop policy if exists document_chunks_select on public.document_chunks;
create policy document_chunks_select on public.document_chunks
  for select to authenticated using (public.is_business_member(business_id));

reset search_path;
