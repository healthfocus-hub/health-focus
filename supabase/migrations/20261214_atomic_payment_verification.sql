CREATE OR REPLACE FUNCTION public.verify_order_payment(
    p_order_id UUID,
    p_payment_method TEXT,
    p_admin_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_order public.orders%ROWTYPE;
    v_payment public.payments%ROWTYPE;
    v_payment_id UUID;
    v_now TIMESTAMPTZ := NOW();
BEGIN
    IF p_order_id IS NULL OR p_admin_id IS NULL THEN
        RAISE EXCEPTION 'Order and administrator IDs are required.';
    END IF;

    IF p_payment_method NOT IN ('bank_transfer', 'mtn_mobile_money') THEN
        RAISE EXCEPTION 'This payment method cannot be verified.';
    END IF;

    SELECT *
    INTO v_order
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found.';
    END IF;

    IF LOWER(TRIM(COALESCE(v_order.payment_method, '')))
       <> p_payment_method THEN
        RAISE EXCEPTION 'The payment method does not match the order.';
    END IF;

    SELECT *
    INTO v_payment
    FROM public.payments
    WHERE order_id = p_order_id
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;

    IF FOUND THEN
        IF LOWER(TRIM(v_payment.payment_method_code))
           <> p_payment_method THEN
            RAISE EXCEPTION 'The payment method does not match the payment record.';
        END IF;

        v_payment_id := v_payment.id;

        IF v_payment.status = 'successful' THEN
            NULL;
        ELSIF v_payment.status IN ('pending', 'awaiting_verification') THEN
            UPDATE public.payments
            SET
                status = 'successful',
                verified_by = p_admin_id,
                verified_at = v_now
            WHERE id = v_payment.id;
        ELSE
            RAISE EXCEPTION
                'This payment is not awaiting verification and cannot be verified.';
        END IF;
    ELSE
        INSERT INTO public.payments (
            order_id,
            payment_method_code,
            provider_reference,
            amount,
            currency,
            status,
            verified_by,
            verified_at
        )
        VALUES (
            p_order_id,
            p_payment_method,
            v_order.payment_reference,
            v_order.total,
            COALESCE(v_order.currency, 'SSP'),
            'successful',
            p_admin_id,
            v_now
        )
        RETURNING id INTO v_payment_id;
    END IF;

    IF v_order.payment_status IS DISTINCT FROM 'paid' THEN
        UPDATE public.orders
        SET payment_status = 'paid'
        WHERE id = p_order_id;
    END IF;

    RETURN jsonb_build_object(
        'success', TRUE,
        'alreadyVerified',
            v_payment.status = 'successful'
            AND v_order.payment_status = 'paid',
        'payment_id', v_payment_id,
        'message', 'Payment verified successfully.'
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.verify_order_payment(UUID, TEXT, UUID)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.verify_order_payment(UUID, TEXT, UUID)
TO service_role;
