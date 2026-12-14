-- Private rate-limit counters for public product review submissions.

CREATE TABLE IF NOT EXISTS public.product_review_rate_limits (
    identifier_hash TEXT PRIMARY KEY
        CHECK (identifier_hash ~ '^[a-f0-9]{64}$'),
    window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    request_count INTEGER NOT NULL DEFAULT 0
        CHECK (request_count >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.product_review_rate_limits
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.product_review_rate_limits
    FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.product_review_rate_limits
    TO service_role;

CREATE OR REPLACE FUNCTION public.consume_product_review_rate_limit(
    p_identifier_hash TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_window_started_at TIMESTAMPTZ;
    v_request_count INTEGER;
    v_now TIMESTAMPTZ := NOW();
    v_retry_after INTEGER;
BEGIN
    IF p_identifier_hash IS NULL
       OR p_identifier_hash !~ '^[a-f0-9]{64}$' THEN
        RAISE EXCEPTION 'Invalid rate-limit identifier.';
    END IF;

    INSERT INTO public.product_review_rate_limits (
        identifier_hash,
        window_started_at,
        request_count,
        updated_at
    )
    VALUES (
        p_identifier_hash,
        v_now,
        1,
        v_now
    )
    ON CONFLICT (identifier_hash)
    DO UPDATE SET
        request_count = CASE
            WHEN public.product_review_rate_limits.window_started_at
                 <= v_now - INTERVAL '60 minutes'
            THEN 1
            ELSE public.product_review_rate_limits.request_count + 1
        END,
        window_started_at = CASE
            WHEN public.product_review_rate_limits.window_started_at
                 <= v_now - INTERVAL '60 minutes'
            THEN v_now
            ELSE public.product_review_rate_limits.window_started_at
        END,
        updated_at = v_now
    RETURNING window_started_at, request_count
    INTO v_window_started_at, v_request_count;

    v_retry_after := GREATEST(
        1,
        CEIL(EXTRACT(
            EPOCH FROM (
                v_window_started_at + INTERVAL '60 minutes' - v_now
            )
        ))::INTEGER
    );

    RETURN jsonb_build_object(
        'allowed', v_request_count <= 5,
        'remaining', GREATEST(0, 5 - v_request_count),
        'retry_after_seconds',
            CASE WHEN v_request_count > 5
                 THEN v_retry_after
                 ELSE 0
            END
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_product_review_rate_limit(TEXT)
    FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.consume_product_review_rate_limit(TEXT)
    TO service_role;
