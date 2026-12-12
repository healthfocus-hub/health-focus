-- Health Focus: delivery pricing and order snapshots

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_area TEXT,
  ADD COLUMN IF NOT EXISTS delivery_location TEXT,
  ADD COLUMN IF NOT EXISTS exchange_rate_used NUMERIC(14,4);

COMMENT ON COLUMN public.orders.delivery_area IS
  'Delivery area selected at checkout: juba or outside_juba';

COMMENT ON COLUMN public.orders.delivery_location IS
  'Town or location supplied for deliveries outside Juba';

COMMENT ON COLUMN public.orders.exchange_rate_used IS
  'SSP per USD exchange rate used when calculating this order';
