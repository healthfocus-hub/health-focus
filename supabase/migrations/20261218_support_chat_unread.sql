alter table public.support_conversations
add column if not exists admin_last_read_at timestamptz;
