CREATE TABLE IF NOT EXISTS public.wishlist_syncs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token_hash TEXT NOT NULL UNIQUE
        CHECK (token_hash ~ '^[a-f0-9]{64}$'),
    product_ids UUID[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.wishlist_syncs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.wishlist_syncs
FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.wishlist_syncs TO service_role;

CREATE INDEX IF NOT EXISTS wishlist_syncs_updated_at_idx
ON public.wishlist_syncs (updated_at DESC);
