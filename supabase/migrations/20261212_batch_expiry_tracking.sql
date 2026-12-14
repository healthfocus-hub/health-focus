-- Health Focus: Batch and Expiry-Date Tracking
-- Draft migration. Do not execute until the complete migration is reviewed.

BEGIN;

-- 1. Create the product batch ledger.
CREATE TABLE IF NOT EXISTS public.product_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL
        REFERENCES public.products(id) ON DELETE RESTRICT,
    batch_number TEXT NOT NULL,
    expiry_date DATE,
    received_date DATE NOT NULL DEFAULT CURRENT_DATE,
    quantity_received INTEGER NOT NULL,
    quantity_remaining INTEGER NOT NULL,
    is_legacy BOOLEAN NOT NULL DEFAULT FALSE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT product_batches_number_nonempty
        CHECK (length(btrim(batch_number)) > 0),

    CONSTRAINT product_batches_received_nonnegative
        CHECK (quantity_received >= 0),

    CONSTRAINT product_batches_remaining_nonnegative
        CHECK (quantity_remaining >= 0),

    CONSTRAINT product_batches_remaining_lte_received
        CHECK (quantity_remaining <= quantity_received)
);

-- 2. Indexes for batch lookup and FEFO allocation.
CREATE INDEX IF NOT EXISTS product_batches_product_expiry_idx
ON public.product_batches (
    product_id,
    expiry_date ASC NULLS LAST,
    received_date,
    created_at
)
WHERE quantity_remaining > 0;

CREATE INDEX IF NOT EXISTS product_batches_expiry_remaining_idx
ON public.product_batches (expiry_date)
WHERE quantity_remaining > 0
  AND expiry_date IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS product_batches_one_legacy_per_product_idx
ON public.product_batches (product_id)
WHERE is_legacy = TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS product_batches_product_batch_number_normalized_idx
ON public.product_batches (product_id, lower(btrim(batch_number)));

-- 3. Link inventory movements to their originating batch.
ALTER TABLE public.inventory_movements
ADD COLUMN IF NOT EXISTS product_batch_id UUID
REFERENCES public.product_batches(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS inventory_movements_batch_created_idx
ON public.inventory_movements (product_batch_id, created_at DESC)
WHERE product_batch_id IS NOT NULL;

-- 4. Protect batch records with admin-only RLS.
ALTER TABLE public.product_batches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage product_batches"
ON public.product_batches;

CREATE POLICY "Admins manage product_batches"
ON public.product_batches
FOR ALL
TO authenticated
USING (public.is_active_admin())
WITH CHECK (public.is_active_admin());

-- 5. Preserve existing tracked stock as legacy stock.
-- No expiry dates are invented and product totals are not changed.
INSERT INTO public.product_batches (
    product_id,
    batch_number,
    expiry_date,
    received_date,
    quantity_received,
    quantity_remaining,
    is_legacy
)
SELECT
    p.id,
    'LEGACY-' || upper(substr(replace(p.id::text, '-', ''), 1, 12)),
    NULL,
    CURRENT_DATE,
    p.stock_quantity,
    p.stock_quantity,
    TRUE
FROM public.products p
WHERE p.track_inventory = TRUE
  AND p.stock_quantity > 0
  AND NOT EXISTS (
      SELECT 1
      FROM public.product_batches b
      WHERE b.product_id = p.id
        AND b.is_legacy = TRUE
  );

-- 6. Helper for restoring historical orders that predate batch tracking.
CREATE OR REPLACE FUNCTION public.ensure_legacy_product_batch(
    p_product_id UUID,
    p_initialize_from_stock BOOLEAN
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_batch_id UUID;
    v_stock INTEGER;
BEGIN
    SELECT stock_quantity
    INTO v_stock
    FROM public.products
    WHERE id = p_product_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'PRODUCT_NOT_FOUND';
    END IF;

    SELECT id
    INTO v_batch_id
    FROM public.product_batches
    WHERE product_id = p_product_id
      AND is_legacy = TRUE
    FOR UPDATE;

    IF v_batch_id IS NULL THEN
        INSERT INTO public.product_batches (
            product_id,
            batch_number,
            expiry_date,
            received_date,
            quantity_received,
            quantity_remaining,
            is_legacy
        )
        VALUES (
            p_product_id,
            'LEGACY-' || upper(substr(replace(p_product_id::text, '-', ''), 1, 12)),
            NULL,
            CURRENT_DATE,
            CASE WHEN p_initialize_from_stock THEN v_stock ELSE 0 END,
            CASE WHEN p_initialize_from_stock THEN v_stock ELSE 0 END,
            TRUE
        )
        RETURNING id INTO v_batch_id;
    END IF;

    RETURN v_batch_id;
END;
$function$;


-- 6A. Automatically create an unknown-expiry opening batch when
-- inventory tracking is enabled for a product with existing stock.
CREATE OR REPLACE FUNCTION public.create_product_opening_batch()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
    IF NEW.track_inventory = TRUE
       AND NEW.stock_quantity > 0
    THEN
        IF TG_OP = 'INSERT' THEN
            PERFORM public.ensure_legacy_product_batch(NEW.id, TRUE);
        ELSIF TG_OP = 'UPDATE'
              AND OLD.track_inventory IS DISTINCT FROM NEW.track_inventory THEN
            PERFORM public.ensure_legacy_product_batch(NEW.id, TRUE);
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS products_create_opening_batch
ON public.products;

CREATE TRIGGER products_create_opening_batch
AFTER INSERT OR UPDATE
ON public.products
FOR EACH ROW
EXECUTE FUNCTION public.create_product_opening_batch();

-- 7. Receive stock into a specific product batch.
CREATE OR REPLACE FUNCTION public.receive_product_batch(
    p_product_id UUID,
    p_batch_number TEXT,
    p_quantity INTEGER,
    p_expiry_date DATE,
    p_reason TEXT,
    p_admin_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_before INTEGER;
    v_after INTEGER;
    v_batch_id UUID;
    v_existing_expiry DATE;
    v_batch_total INTEGER;
BEGIN
    IF p_quantity IS NULL OR p_quantity < 1 THEN
        RAISE EXCEPTION 'INVALID_RESTOCK_QUANTITY';
    END IF;

    IF p_admin_id IS NULL THEN
        RAISE EXCEPTION 'INVALID_ADMIN_ID';
    END IF;

    IF p_batch_number IS NULL
       OR length(btrim(p_batch_number)) = 0
       OR length(btrim(p_batch_number)) > 100
       OR upper(btrim(p_batch_number)) LIKE 'LEGACY-%'
       OR upper(btrim(p_batch_number)) LIKE 'ADJUST-%' THEN
        RAISE EXCEPTION 'INVALID_BATCH_NUMBER';
    END IF;

    IF p_expiry_date IS NOT NULL
       AND p_expiry_date < CURRENT_DATE THEN
        RAISE EXCEPTION 'BATCH_ALREADY_EXPIRED';
    END IF;

    SELECT stock_quantity
    INTO v_before
    FROM public.products
    WHERE id = p_product_id
      AND track_inventory = TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'PRODUCT_NOT_FOUND_OR_INVENTORY_DISABLED';
    END IF;

    -- Verify batch totals before changing product stock.
    SELECT COALESCE(SUM(quantity_remaining), 0)::INTEGER
    INTO v_batch_total
    FROM public.product_batches
    WHERE product_id = p_product_id;

    IF v_batch_total <> v_before THEN
        RAISE EXCEPTION 'BATCH_STOCK_OUT_OF_SYNC';
    END IF;

    -- The product row is locked above, serializing receipts for this product.
    SELECT id, expiry_date
    INTO v_batch_id, v_existing_expiry
    FROM public.product_batches
    WHERE product_id = p_product_id
      AND lower(btrim(batch_number)) = lower(btrim(p_batch_number))
      AND is_legacy = FALSE
    FOR UPDATE;

    IF v_batch_id IS NOT NULL THEN
        IF v_existing_expiry IS DISTINCT FROM p_expiry_date THEN
            RAISE EXCEPTION 'BATCH_EXPIRY_MISMATCH';
        END IF;

        UPDATE public.product_batches
        SET quantity_received = quantity_received + p_quantity,
            quantity_remaining = quantity_remaining + p_quantity,
            updated_at = NOW()
        WHERE id = v_batch_id;
    ELSE
        INSERT INTO public.product_batches (
            product_id,
            batch_number,
            expiry_date,
            received_date,
            quantity_received,
            quantity_remaining,
            is_legacy
        )
        VALUES (
            p_product_id,
            btrim(p_batch_number),
            p_expiry_date,
            CURRENT_DATE,
            p_quantity,
            p_quantity,
            FALSE
        )
        RETURNING id INTO v_batch_id;
    END IF;

    v_after := v_before + p_quantity;

    UPDATE public.products
    SET stock_quantity = v_after,
        updated_at = NOW()
    WHERE id = p_product_id;

    INSERT INTO public.inventory_movements (
        product_id,
        product_batch_id,
        movement_type,
        quantity_change,
        reason,
        reference_type,
        created_by,
        stock_before,
        stock_after
    )
    VALUES (
        p_product_id,
        v_batch_id,
        'restock',
        p_quantity,
        COALESCE(NULLIF(btrim(p_reason), ''), 'Batch stock received'),
        'manual_restock',
        p_admin_id,
        v_before,
        v_after
    );

    RETURN jsonb_build_object(
        'product_id', p_product_id,
        'batch_id', v_batch_id,
        'batch_number', btrim(p_batch_number),
        'expiry_date', p_expiry_date,
        'quantity_added', p_quantity,
        'stock_before', v_before,
        'stock_after', v_after
    );
END;
$function$;

-- 8. Adjust stock while keeping batch quantities synchronized.
CREATE OR REPLACE FUNCTION public.adjust_product_batch_stock(
    p_product_id UUID,
    p_quantity_change INTEGER,
    p_reason TEXT,
    p_admin_id UUID,
    p_product_batch_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_before INTEGER;
    v_after INTEGER;
    v_left INTEGER;
    v_take INTEGER;
    v_batch RECORD;
    v_batch_id UUID;
    v_batch_total INTEGER;
    v_batch_expiry DATE;
    v_movement_before INTEGER;
    v_movement_after INTEGER;
    v_changes JSONB := '[]'::JSONB;
BEGIN
    IF p_quantity_change IS NULL OR p_quantity_change = 0 THEN
        RAISE EXCEPTION 'INVALID_ADJUSTMENT_QUANTITY';
    END IF;

    IF p_admin_id IS NULL THEN
        RAISE EXCEPTION 'INVALID_ADMIN_ID';
    END IF;

    SELECT stock_quantity
    INTO v_before
    FROM public.products
    WHERE id = p_product_id
      AND track_inventory = TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'PRODUCT_NOT_FOUND_OR_INVENTORY_DISABLED';
    END IF;

    SELECT COALESCE(SUM(quantity_remaining), 0)
    INTO v_batch_total
    FROM public.product_batches
    WHERE product_id = p_product_id;

    IF v_batch_total <> v_before THEN
        RAISE EXCEPTION 'BATCH_STOCK_OUT_OF_SYNC';
    END IF;

    v_after := v_before + p_quantity_change;

    IF v_after < 0 THEN
        RAISE EXCEPTION 'INSUFFICIENT_STOCK_FOR_ADJUSTMENT';
    END IF;

    -- Positive adjustment: increase a selected batch or create an
    -- explicitly unknown-expiry adjustment batch.
    IF p_quantity_change > 0 THEN
        IF p_product_batch_id IS NOT NULL THEN
            SELECT id, expiry_date
            INTO v_batch_id, v_batch_expiry
            FROM public.product_batches
            WHERE id = p_product_batch_id
              AND product_id = p_product_id
              AND is_legacy = FALSE
            FOR UPDATE;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'BATCH_NOT_FOUND';
            END IF;

            IF v_batch_expiry IS NOT NULL
               AND v_batch_expiry < CURRENT_DATE THEN
                RAISE EXCEPTION 'BATCH_ALREADY_EXPIRED';
            END IF;

            UPDATE public.product_batches
            SET quantity_received = quantity_received + p_quantity_change,
                quantity_remaining = quantity_remaining + p_quantity_change,
                updated_at = NOW()
            WHERE id = v_batch_id;
        ELSE
            INSERT INTO public.product_batches (
                product_id,
                batch_number,
                expiry_date,
                received_date,
                quantity_received,
                quantity_remaining,
                is_legacy,
                notes
            )
            VALUES (
                p_product_id,
                'ADJUST-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
                NULL,
                CURRENT_DATE,
                p_quantity_change,
                p_quantity_change,
                FALSE,
                'Positive manual adjustment; expiry unknown'
            )
            RETURNING id INTO v_batch_id;
        END IF;

        UPDATE public.products
        SET stock_quantity = v_after,
            updated_at = NOW()
        WHERE id = p_product_id;

        INSERT INTO public.inventory_movements (
            product_id,
            product_batch_id,
            movement_type,
            quantity_change,
            reason,
            reference_type,
            created_by,
            stock_before,
            stock_after
        )
        VALUES (
            p_product_id,
            v_batch_id,
            'adjustment',
            p_quantity_change,
            COALESCE(NULLIF(btrim(p_reason), ''), 'Manual stock adjustment'),
            'manual_adjustment',
            p_admin_id,
            v_before,
            v_after
        );

        RETURN jsonb_build_object(
            'product_id', p_product_id,
            'quantity_change', p_quantity_change,
            'stock_before', v_before,
            'stock_after', v_after,
            'batch_id', v_batch_id
        );
    END IF;

    -- Negative adjustment: remove stock from a specified batch, or FEFO.
    v_left := -p_quantity_change;

    IF p_product_batch_id IS NOT NULL THEN
        SELECT id, quantity_remaining
        INTO v_batch
        FROM public.product_batches
        WHERE id = p_product_batch_id
          AND product_id = p_product_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'BATCH_NOT_FOUND';
        END IF;

        IF v_batch.quantity_remaining < v_left THEN
            RAISE EXCEPTION 'INSUFFICIENT_BATCH_STOCK';
        END IF;

        UPDATE public.product_batches
        SET quantity_remaining = quantity_remaining - v_left,
            updated_at = NOW()
        WHERE id = v_batch.id;

        v_changes := jsonb_build_array(jsonb_build_object(
            'batch_id', v_batch.id,
            'quantity_change', -v_left
        ));

        v_left := 0;
    ELSE
        FOR v_batch IN
            SELECT id, quantity_remaining
            FROM public.product_batches
            WHERE product_id = p_product_id
              AND quantity_remaining > 0
            ORDER BY expiry_date ASC NULLS LAST,
                     received_date,
                     created_at,
                     id
            FOR UPDATE
        LOOP
            EXIT WHEN v_left = 0;

            v_take := LEAST(v_left, v_batch.quantity_remaining);

            UPDATE public.product_batches
            SET quantity_remaining = quantity_remaining - v_take,
                updated_at = NOW()
            WHERE id = v_batch.id;

            v_changes := v_changes || jsonb_build_array(jsonb_build_object(
                'batch_id', v_batch.id,
                'quantity_change', -v_take
            ));

            v_left := v_left - v_take;
        END LOOP;

        IF v_left > 0 THEN
            RAISE EXCEPTION 'BATCH_STOCK_OUT_OF_SYNC';
        END IF;
    END IF;

    UPDATE public.products
    SET stock_quantity = v_after,
        updated_at = NOW()
    WHERE id = p_product_id;

    -- Record one movement per affected batch with sequential stock snapshots.
    v_movement_before := v_before;

    FOR v_batch IN
        SELECT
            (x->>'batch_id')::UUID AS batch_id,
            (x->>'quantity_change')::INTEGER AS quantity_change
        FROM jsonb_array_elements(v_changes) AS x
    LOOP
        v_movement_after := v_movement_before + v_batch.quantity_change;

        INSERT INTO public.inventory_movements (
            product_id,
            product_batch_id,
            movement_type,
            quantity_change,
            reason,
            reference_type,
            created_by,
            stock_before,
            stock_after
        )
        VALUES (
            p_product_id,
            v_batch.batch_id,
            'adjustment',
            v_batch.quantity_change,
            COALESCE(NULLIF(btrim(p_reason), ''), 'Manual stock adjustment'),
            'manual_adjustment',
            p_admin_id,
            v_movement_before,
            v_movement_after
        );

        v_movement_before := v_movement_after;
    END LOOP;

    RETURN jsonb_build_object(
        'product_id', p_product_id,
        'quantity_change', p_quantity_change,
        'stock_before', v_before,
        'stock_after', v_after,
        'batch_changes', v_changes
    );
END;
$function$;


-- 9. Reserve checkout stock from eligible batches using FEFO.
CREATE OR REPLACE FUNCTION public.reserve_checkout_stock(
    p_items JSONB,
    p_order_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_item RECORD;
    v_product RECORD;
    v_batch RECORD;
    v_batch_total INTEGER;
    v_available INTEGER;
    v_left INTEGER;
    v_take INTEGER;
    v_current_stock INTEGER;
    v_new_stock INTEGER;
    v_threshold INTEGER;
    v_notifications JSONB := '[]'::JSONB;
BEGIN
    IF p_order_id IS NULL THEN
        RAISE EXCEPTION 'INVALID_ORDER_ID';
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
        RAISE EXCEPTION 'INVALID_CHECKOUT_ITEMS';
    END IF;

    FOR v_item IN
        SELECT x.id, SUM(x.quantity)::INTEGER AS quantity
        FROM jsonb_to_recordset(p_items)
             AS x(id UUID, quantity INTEGER)
        GROUP BY x.id
        ORDER BY x.id
    LOOP
        IF v_item.id IS NULL OR v_item.quantity IS NULL
           OR v_item.quantity < 1 THEN
            RAISE EXCEPTION 'INVALID_CHECKOUT_QUANTITY';
        END IF;

        SELECT
            id,
            stock_quantity,
            track_inventory,
            low_stock_threshold
        INTO v_product
        FROM public.products
        WHERE id = v_item.id
          AND status = 'published'
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'PRODUCT_UNAVAILABLE';
        END IF;

        IF v_product.track_inventory = TRUE THEN
            SELECT COALESCE(SUM(quantity_remaining), 0)::INTEGER
            INTO v_batch_total
            FROM public.product_batches
            WHERE product_id = v_item.id;

            IF v_batch_total <> v_product.stock_quantity THEN
                RAISE EXCEPTION 'BATCH_STOCK_OUT_OF_SYNC';
            END IF;

            SELECT COALESCE(SUM(quantity_remaining), 0)::INTEGER
            INTO v_available
            FROM public.product_batches
            WHERE product_id = v_item.id
              AND quantity_remaining > 0
              AND (
                  expiry_date IS NULL
                  OR expiry_date >= CURRENT_DATE
              );

            IF v_available < v_item.quantity THEN
                RAISE EXCEPTION 'INSUFFICIENT_STOCK';
            END IF;

            v_left := v_item.quantity;
            v_current_stock := v_product.stock_quantity;

            FOR v_batch IN
                SELECT
                    id,
                    quantity_remaining
                FROM public.product_batches
                WHERE product_id = v_item.id
                  AND quantity_remaining > 0
                  AND (
                      expiry_date IS NULL
                      OR expiry_date >= CURRENT_DATE
                  )
                ORDER BY
                    expiry_date ASC NULLS LAST,
                    received_date ASC,
                    created_at ASC,
                    id ASC
                FOR UPDATE
            LOOP
                EXIT WHEN v_left = 0;

                v_take := LEAST(
                    v_left,
                    v_batch.quantity_remaining
                );

                UPDATE public.product_batches
                SET quantity_remaining = quantity_remaining - v_take,
                    updated_at = NOW()
                WHERE id = v_batch.id;

                v_new_stock := v_current_stock - v_take;

                INSERT INTO public.inventory_movements (
                    product_id,
                    product_batch_id,
                    movement_type,
                    quantity_change,
                    reason,
                    reference_type,
                    reference_id,
                    stock_before,
                    stock_after
                )
                VALUES (
                    v_item.id,
                    v_batch.id,
                    'reservation',
                    -v_take,
                    'Stock reserved for checkout order',
                    'order',
                    p_order_id,
                    v_current_stock,
                    v_new_stock
                );

                v_current_stock := v_new_stock;
                v_left := v_left - v_take;
            END LOOP;

            IF v_left > 0 THEN
                RAISE EXCEPTION 'BATCH_STOCK_OUT_OF_SYNC';
            END IF;

            UPDATE public.products
            SET stock_quantity = v_current_stock,
                updated_at = NOW()
            WHERE id = v_item.id;

            v_threshold := COALESCE(
                v_product.low_stock_threshold,
                0
            );

            v_notifications := v_notifications || jsonb_build_array(
                jsonb_build_object(
                    'product_id', v_item.id,
                    'old_quantity', v_product.stock_quantity,
                    'new_quantity', v_current_stock,
                    'threshold', v_threshold,
                    'low_stock_crossed',
                        v_product.stock_quantity > v_threshold
                        AND v_current_stock <= v_threshold,
                    'out_of_stock_crossed',
                        v_product.stock_quantity > 0
                        AND v_current_stock = 0
                )
            );
        END IF;
    END LOOP;

    RETURN v_notifications;
END;
$function$;


-- 10. Restore cancelled orders to their original inventory batches.
CREATE OR REPLACE FUNCTION public.cancel_order_and_restore_inventory(
    p_order_id UUID,
    p_admin_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_order RECORD;
    v_product RECORD;
    v_reservation RECORD;
    v_batch_id UUID;
    v_current_stock INTEGER;
    v_new_stock INTEGER;
    v_restored_products INTEGER := 0;
BEGIN
    IF p_order_id IS NULL OR p_admin_id IS NULL THEN
        RAISE EXCEPTION 'INVALID_CANCELLATION_ARGUMENTS';
    END IF;

    IF auth.role() = 'authenticated' THEN
        IF auth.uid() IS NULL
           OR auth.uid() <> p_admin_id
           OR NOT public.is_active_admin() THEN
            RAISE EXCEPTION 'UNAUTHORIZED';
        END IF;
    ELSIF auth.role() IS DISTINCT FROM 'service_role' THEN
        RAISE EXCEPTION 'UNAUTHORIZED';
    END IF;

    SELECT id, order_status
    INTO v_order
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'ORDER_NOT_FOUND';
    END IF;

    IF v_order.order_status = 'cancelled' THEN
        RETURN jsonb_build_object(
            'success', TRUE,
            'already_cancelled', TRUE,
            'restored_products', 0
        );
    END IF;

    UPDATE public.orders
    SET order_status = 'cancelled',
        updated_at = NOW()
    WHERE id = p_order_id;

    INSERT INTO public.order_status_history (
        order_id, old_status, new_status, note, changed_by
    )
    VALUES (
        p_order_id,
        v_order.order_status,
        'cancelled',
        'Order cancelled. Reserved inventory restored.',
        p_admin_id
    );

    FOR v_product IN
        SELECT DISTINCT product_id
        FROM public.inventory_movements
        WHERE reference_type = 'order'
          AND reference_id = p_order_id
          AND movement_type = 'reservation'
          AND quantity_change < 0
        ORDER BY product_id
    LOOP
        SELECT stock_quantity
        INTO v_current_stock
        FROM public.products
        WHERE id = v_product.product_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'PRODUCT_NOT_FOUND_DURING_RESTORATION';
        END IF;

        FOR v_reservation IN
            SELECT
                product_batch_id,
                SUM(-quantity_change)::INTEGER AS restore_quantity
            FROM public.inventory_movements
            WHERE product_id = v_product.product_id
              AND reference_type = 'order'
              AND reference_id = p_order_id
              AND movement_type = 'reservation'
              AND quantity_change < 0
            GROUP BY product_batch_id
            ORDER BY product_batch_id NULLS FIRST
        LOOP
            IF v_reservation.product_batch_id IS NULL THEN
                -- Historical reservations have no batch ID.
                v_batch_id := public.ensure_legacy_product_batch(
                    v_product.product_id,
                    FALSE
                );

                UPDATE public.product_batches
                SET quantity_received = quantity_received + v_reservation.restore_quantity,
                    quantity_remaining = quantity_remaining + v_reservation.restore_quantity,
                    updated_at = NOW()
                WHERE id = v_batch_id;
            ELSE
                UPDATE public.product_batches
                SET quantity_remaining = quantity_remaining + v_reservation.restore_quantity,
                    updated_at = NOW()
                WHERE id = v_reservation.product_batch_id
                  AND product_id = v_product.product_id;

                IF NOT FOUND THEN
                    RAISE EXCEPTION 'RESERVED_BATCH_NOT_FOUND';
                END IF;

                v_batch_id := v_reservation.product_batch_id;
            END IF;

            v_new_stock := v_current_stock + v_reservation.restore_quantity;

            INSERT INTO public.inventory_movements (
                product_id,
                product_batch_id,
                movement_type,
                quantity_change,
                reason,
                reference_type,
                reference_id,
                created_by,
                stock_before,
                stock_after
            )
            VALUES (
                v_product.product_id,
                v_batch_id,
                'release',
                v_reservation.restore_quantity,
                'Stock restored because order was cancelled',
                'order',
                p_order_id,
                p_admin_id,
                v_current_stock,
                v_new_stock
            );

            v_current_stock := v_new_stock;
        END LOOP;

        UPDATE public.products
        SET stock_quantity = v_current_stock,
            updated_at = NOW()
        WHERE id = v_product.product_id;

        v_restored_products := v_restored_products + 1;
    END LOOP;

    RETURN jsonb_build_object(
        'success', TRUE,
        'already_cancelled', FALSE,
        'restored_products', v_restored_products
    );
END;
$function$;


-- 11. Restrict execution of batch-tracking functions.
-- Private helper and trigger functions are callable only internally.
REVOKE ALL ON FUNCTION public.ensure_legacy_product_batch(UUID, BOOLEAN)
FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.create_product_opening_batch()
FROM PUBLIC, anon, authenticated, service_role;

-- Batch receiving and adjustment are called by the authenticated admin API
-- through the server-side service-role client.
REVOKE ALL ON FUNCTION public.receive_product_batch(UUID, TEXT, INTEGER, DATE, TEXT, UUID)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.receive_product_batch(UUID, TEXT, INTEGER, DATE, TEXT, UUID)
TO service_role;

REVOKE ALL ON FUNCTION public.adjust_product_batch_stock(UUID, INTEGER, TEXT, UUID, UUID)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.adjust_product_batch_stock(UUID, INTEGER, TEXT, UUID, UUID)
TO service_role;

-- Checkout reservation is called by the server-side service-role client.
REVOKE ALL ON FUNCTION public.reserve_checkout_stock(JSONB, UUID)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reserve_checkout_stock(JSONB, UUID)
TO service_role;

-- Remove the obsolete one-argument checkout overload and old stock-only RPCs.
REVOKE ALL ON FUNCTION public.reserve_checkout_stock(JSONB)
FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.receive_product_stock(UUID, INTEGER, TEXT, UUID)
FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.adjust_product_stock(UUID, INTEGER, TEXT, UUID)
FROM PUBLIC, anon, authenticated, service_role;

-- Cancellation is called by the authenticated admin route.
-- Its function body verifies the caller's identity and active-admin status.
REVOKE ALL ON FUNCTION public.cancel_order_and_restore_inventory(UUID, UUID)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.cancel_order_and_restore_inventory(UUID, UUID)
TO authenticated, service_role;

-- Allow the server-side admin API to read product batches.
GRANT SELECT ON TABLE public.product_batches TO service_role;

COMMIT;
