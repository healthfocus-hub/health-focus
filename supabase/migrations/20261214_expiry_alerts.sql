-- Expiry alert deduplication ledger.
CREATE TABLE IF NOT EXISTS public.product_batch_expiry_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID NOT NULL
        REFERENCES public.product_batches(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL
        CHECK (event_type IN ('expiry_warning', 'expired_stock')),
    expiry_date DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT product_batch_expiry_alerts_batch_event_key
        UNIQUE (batch_id, event_type)
);

ALTER TABLE public.product_batch_expiry_alerts
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.product_batch_expiry_alerts
FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.product_batch_expiry_alerts
TO service_role;

-- Update notification event constraints.
DO $$
DECLARE
    item RECORD;
BEGIN
    FOR item IN
        SELECT conrelid::regclass AS table_name, conname
        FROM pg_constraint
        WHERE contype = 'c'
          AND conrelid IN (
              'public.admin_notifications'::regclass,
              'public.admin_notification_preferences'::regclass
          )
          AND pg_get_constraintdef(oid) ILIKE '%event_type%'
    LOOP
        EXECUTE format(
            'ALTER TABLE %s DROP CONSTRAINT %I',
            item.table_name,
            item.conname
        );
    END LOOP;
END;
$$;

ALTER TABLE public.admin_notifications
ADD CONSTRAINT admin_notifications_event_type_check
CHECK (
    event_type IN (
        'order_created',
        'payment_submitted',
        'low_stock',
        'out_of_stock',
        'video_comment',
        'expiry_warning',
        'expired_stock'
    )
);

ALTER TABLE public.admin_notification_preferences
ADD CONSTRAINT admin_notification_preferences_event_type_check
CHECK (
    event_type IN (
        'order_created',
        'payment_submitted',
        'low_stock',
        'out_of_stock',
        'video_comment',
        'expiry_warning',
        'expired_stock'
    )
);
