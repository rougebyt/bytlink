-- Remove obsolete Chapa schema artifacts, add webhook replay deduplication,
-- and enforce profile billing / paid-invoice integrity at the database layer.

-- 1. Remove Chapa column from invoices
ALTER TABLE public.invoices
  DROP COLUMN IF EXISTS chapa_tx_ref;

-- 2. Narrow webhook_logs provider constraint to Stripe and add event_id deduplication
DELETE FROM public.webhook_logs
WHERE provider = 'chapa';

ALTER TABLE public.webhook_logs
  DROP CONSTRAINT IF EXISTS webhook_logs_provider_check;

ALTER TABLE public.webhook_logs
  ADD CONSTRAINT webhook_logs_provider_check
  CHECK (provider = 'stripe');

ALTER TABLE public.webhook_logs
  ADD COLUMN IF NOT EXISTS event_id text;

CREATE UNIQUE INDEX IF NOT EXISTS webhook_logs_provider_event_id_key
  ON public.webhook_logs (provider, event_id)
  WHERE event_id IS NOT NULL;

-- 3. Prevent authenticated/anon users from modifying billing fields on profiles
CREATE OR REPLACE FUNCTION public.protect_profile_billing_fields()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.role() IN ('authenticated', 'anon') THEN
    IF NEW.plan IS DISTINCT FROM OLD.plan
       OR NEW.stripe_customer_id IS DISTINCT FROM OLD.stripe_customer_id THEN
      RAISE EXCEPTION 'Profile billing fields cannot be modified directly';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_billing_fields_trigger ON public.profiles;
CREATE TRIGGER protect_profile_billing_fields_trigger
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_billing_fields();

-- 4. Enforce paid-invoice immutability and payment-state integrity for non-service roles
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
         OR NEW.stripe_session_id IS DISTINCT FROM OLD.stripe_session_id THEN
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

DROP TRIGGER IF EXISTS protect_paid_invoices_trigger ON public.invoices;
CREATE TRIGGER protect_paid_invoices_trigger
  BEFORE UPDATE OR DELETE ON public.invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_paid_invoices();
