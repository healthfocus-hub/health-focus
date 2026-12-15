BEGIN;

CREATE TABLE IF NOT EXISTS public.store_analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id UUID NOT NULL,
  session_id UUID NOT NULL,
  event_type TEXT NOT NULL
    CHECK (event_type IN ('page_view', 'product_view')),
  page_path TEXT NOT NULL
    CHECK (char_length(page_path) BETWEEN 1 AND 500),
  product_id UUID,
  product_name_snapshot TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT store_analytics_event_details_check CHECK (
    (
      event_type = 'page_view'
      AND product_id IS NULL
      AND product_name_snapshot IS NULL
    )
    OR
    (
      event_type = 'product_view'
      AND product_id IS NOT NULL
      AND product_name_snapshot IS NOT NULL
      AND char_length(product_name_snapshot) BETWEEN 1 AND 300
    )
  )
);

CREATE INDEX IF NOT EXISTS store_analytics_events_created_at_idx
  ON public.store_analytics_events (created_at DESC);

CREATE INDEX IF NOT EXISTS store_analytics_events_product_views_idx
  ON public.store_analytics_events (product_id, created_at DESC)
  WHERE event_type = 'product_view';

CREATE INDEX IF NOT EXISTS store_analytics_events_visitor_idx
  ON public.store_analytics_events (visitor_id, created_at DESC);

ALTER TABLE public.store_analytics_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.store_analytics_events
  FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.store_analytics_events TO service_role;

CREATE OR REPLACE FUNCTION public.record_store_analytics_event(
  p_visitor_id UUID,
  p_session_id UUID,
  p_event_type TEXT,
  p_page_path TEXT,
  p_product_id UUID DEFAULT NULL,
  p_product_name TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event_id UUID;
  v_lock_key BIGINT;
BEGIN
  IF p_visitor_id IS NULL OR p_session_id IS NULL THEN
    RAISE EXCEPTION 'Visitor and session identifiers are required';
  END IF;

  IF p_event_type NOT IN ('page_view', 'product_view') THEN
    RAISE EXCEPTION 'Invalid analytics event type';
  END IF;

  IF p_page_path IS NULL
     OR p_page_path NOT LIKE '/%'
     OR char_length(p_page_path) > 500
     OR p_page_path = '/admin'
     OR p_page_path LIKE '/admin/%' THEN
    RAISE EXCEPTION 'Invalid analytics page path';
  END IF;

  IF p_event_type = 'product_view' THEN
    IF p_product_id IS NULL
       OR p_product_name IS NULL
       OR char_length(btrim(p_product_name)) = 0
       OR char_length(p_product_name) > 300 THEN
      RAISE EXCEPTION 'Valid product details are required';
    END IF;
  ELSIF p_product_id IS NOT NULL OR p_product_name IS NOT NULL THEN
    RAISE EXCEPTION 'Page views cannot include product details';
  END IF;

  v_lock_key := hashtextextended(
    concat_ws(
      '|',
      p_visitor_id::TEXT,
      p_session_id::TEXT,
      p_event_type,
      p_page_path,
      COALESCE(p_product_id::TEXT, '')
    ),
    0
  );

  PERFORM pg_advisory_xact_lock(v_lock_key);

  IF EXISTS (
    SELECT 1
    FROM public.store_analytics_events e
    WHERE e.visitor_id = p_visitor_id
      AND e.session_id = p_session_id
      AND e.event_type = p_event_type
      AND e.page_path = p_page_path
      AND e.product_id IS NOT DISTINCT FROM p_product_id
      AND e.created_at > NOW() - INTERVAL '30 minutes'
  ) THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.store_analytics_events (
    visitor_id,
    session_id,
    event_type,
    page_path,
    product_id,
    product_name_snapshot
  )
  VALUES (
    p_visitor_id,
    p_session_id,
    p_event_type,
    p_page_path,
    p_product_id,
    CASE
      WHEN p_event_type = 'product_view' THEN btrim(p_product_name)
      ELSE NULL
    END
  )
  RETURNING id INTO v_event_id;

  RETURN v_event_id IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.record_store_analytics_event(
  UUID, UUID, TEXT, TEXT, UUID, TEXT
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.record_store_analytics_event(
  UUID, UUID, TEXT, TEXT, UUID, TEXT
) TO service_role;

COMMIT;
