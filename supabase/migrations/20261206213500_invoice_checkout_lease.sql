-- Add short-lived checkout lease columns to serialize concurrent checkout creation
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS checkout_locked_until timestamptz,
  ADD COLUMN IF NOT EXISTS checkout_lock_token text;

CREATE OR REPLACE FUNCTION public.protect_paid_invoices()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.role() IN ('authenticated', 'anon') THEN
    IF TG_OP = 'DELETE' THEN
      IF OLD.status = 'paid' THEN
        RAISE EXCEPTION 'Paid invoices cannot be deleted';
      END IF;
      RETURN OLD;
    END IF;

    IF TG_OP = 'UPDATE' THEN
      IF OLD.status = 'paid' THEN
        RAISE EXCEPTION 'Paid invoices cannot be modified';
      END IF;
      IF NEW.status = 'paid'
         OR NEW.paid_at IS DISTINCT FROM OLD.paid_at
         OR NEW.stripe_session_id IS DISTINCT FROM OLD.stripe_session_id
         OR NEW.checkout_locked_until IS DISTINCT FROM OLD.checkout_locked_until
         OR NEW.checkout_lock_token IS DISTINCT FROM OLD.checkout_lock_token THEN
        RAISE EXCEPTION 'Invoice payment state can only be updated by verified payment webhooks';
      END IF;
      RETURN NEW;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
