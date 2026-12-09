-- SURYONIC ENERGY Customer Portal: safe, read-only project tracking
-- Run this entire script once in Supabase SQL Editor.
-- Customers can only read the tracking snapshot for the email on their signed-in account.
-- Private admin_notes and internal enquiry messages are deliberately NOT copied.

CREATE TABLE IF NOT EXISTS public.customer_portal_tracking (
  id uuid PRIMARY KEY,
  customer_email text NOT NULL,
  customer_name text,
  mobile text,
  city text,
  service text,
  system_size_kw numeric,
  enquiry_status text,
  installation_stage text,
  installation_date date,
  installation_completed_date date,
  deal_amount numeric(12,2) NOT NULL DEFAULT 0,
  advance_payment numeric(12,2) NOT NULL DEFAULT 0,
  payment_status text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.customer_portal_tracking ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS customer_read_own_tracking ON public.customer_portal_tracking;
CREATE POLICY customer_read_own_tracking
ON public.customer_portal_tracking
FOR SELECT TO authenticated
USING (lower(customer_email) = lower(coalesce(auth.jwt()->>'email','')));

GRANT SELECT ON public.customer_portal_tracking TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.customer_portal_tracking FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.sync_customer_portal_tracking()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.customer_portal_tracking WHERE id = OLD.id;
    RETURN OLD;
  END IF;

  IF NEW.email IS NOT NULL AND btrim(NEW.email) <> '' THEN
    INSERT INTO public.customer_portal_tracking (
      id, customer_email, customer_name, mobile, city, service,
      system_size_kw, enquiry_status, installation_stage,
      installation_date, installation_completed_date,
      deal_amount, advance_payment, payment_status, updated_at
    ) VALUES (
      NEW.id, lower(btrim(NEW.email)), NEW.name, NEW.mobile, NEW.city, NEW.service,
      NEW.system_size_kw, NEW.status, NEW.installation_stage,
      NEW.installation_date, NEW.installation_completed_date,
      coalesce(NEW.deal_amount,0), coalesce(NEW.advance_payment,0),
      NEW.payment_status, now()
    )
    ON CONFLICT (id) DO UPDATE SET
      customer_email = EXCLUDED.customer_email,
      customer_name = EXCLUDED.customer_name,
      mobile = EXCLUDED.mobile,
      city = EXCLUDED.city,
      service = EXCLUDED.service,
      system_size_kw = EXCLUDED.system_size_kw,
      enquiry_status = EXCLUDED.enquiry_status,
      installation_stage = EXCLUDED.installation_stage,
      installation_date = EXCLUDED.installation_date,
      installation_completed_date = EXCLUDED.installation_completed_date,
      deal_amount = EXCLUDED.deal_amount,
      advance_payment = EXCLUDED.advance_payment,
      payment_status = EXCLUDED.payment_status,
      updated_at = now();
  ELSE
    DELETE FROM public.customer_portal_tracking WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS customer_enquiry_portal_sync ON public.customer_enquiries;
CREATE TRIGGER customer_enquiry_portal_sync
AFTER INSERT OR UPDATE OR DELETE ON public.customer_enquiries
FOR EACH ROW EXECUTE FUNCTION public.sync_customer_portal_tracking();

-- Backfill existing customer enquiries that already have an email address.
INSERT INTO public.customer_portal_tracking (
  id, customer_email, customer_name, mobile, city, service,
  system_size_kw, enquiry_status, installation_stage,
  installation_date, installation_completed_date,
  deal_amount, advance_payment, payment_status, updated_at
)
SELECT
  id, lower(btrim(email)), name, mobile, city, service,
  system_size_kw, status, installation_stage,
  installation_date, installation_completed_date,
  coalesce(deal_amount,0), coalesce(advance_payment,0),
  payment_status, now()
FROM public.customer_enquiries
WHERE email IS NOT NULL AND btrim(email) <> ''
ON CONFLICT (id) DO UPDATE SET
  customer_email = EXCLUDED.customer_email,
  customer_name = EXCLUDED.customer_name,
  mobile = EXCLUDED.mobile,
  city = EXCLUDED.city,
  service = EXCLUDED.service,
  system_size_kw = EXCLUDED.system_size_kw,
  enquiry_status = EXCLUDED.enquiry_status,
  installation_stage = EXCLUDED.installation_stage,
  installation_date = EXCLUDED.installation_date,
  installation_completed_date = EXCLUDED.installation_completed_date,
  deal_amount = EXCLUDED.deal_amount,
  advance_payment = EXCLUDED.advance_payment,
  payment_status = EXCLUDED.payment_status,
  updated_at = now();
