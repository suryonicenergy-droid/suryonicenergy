-- SURYONIC ENERGY Customer Portal: email OR verified mobile OTP access.
-- Run this updated script in Supabase SQL Editor after enabling Phone Auth.
-- Customer-facing snapshot excludes private admin_notes and internal messages.

ALTER TABLE public.customer_portal_tracking
  ALTER COLUMN customer_email DROP NOT NULL;

ALTER TABLE public.customer_portal_tracking
  ADD COLUMN IF NOT EXISTS customer_phone text;

ALTER TABLE public.customer_portal_tracking ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS customer_read_own_tracking ON public.customer_portal_tracking;
CREATE POLICY customer_read_own_tracking
ON public.customer_portal_tracking
FOR SELECT TO authenticated
USING (
  (
    customer_email IS NOT NULL
    AND lower(customer_email) = lower(coalesce(auth.jwt()->>'email',''))
  )
  OR
  (
    customer_phone IS NOT NULL
    AND right(regexp_replace(customer_phone, '\D', '', 'g'), 10)
        = right(regexp_replace(coalesce(auth.jwt()->>'phone',''), '\D', '', 'g'), 10)
    AND length(regexp_replace(coalesce(auth.jwt()->>'phone',''), '\D', '', 'g')) >= 10
  )
);

REVOKE ALL ON public.customer_portal_tracking FROM anon, authenticated;
GRANT SELECT ON public.customer_portal_tracking TO authenticated;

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

  IF (NEW.email IS NOT NULL AND btrim(NEW.email) <> '')
     OR (NEW.mobile IS NOT NULL AND btrim(NEW.mobile) <> '') THEN
    INSERT INTO public.customer_portal_tracking (
      id, customer_email, customer_phone, customer_name, mobile, city, service,
      system_size_kw, enquiry_status, installation_stage,
      installation_date, installation_completed_date,
      deal_amount, advance_payment, payment_status, updated_at
    ) VALUES (
      NEW.id,
      nullif(lower(btrim(coalesce(NEW.email,''))), ''),
      nullif(btrim(coalesce(NEW.mobile,'')), ''),
      NEW.name, NEW.mobile, NEW.city, NEW.service,
      NEW.system_size_kw, NEW.status, NEW.installation_stage,
      NEW.installation_date, NEW.installation_completed_date,
      coalesce(NEW.deal_amount,0), coalesce(NEW.advance_payment,0),
      NEW.payment_status, now()
    )
    ON CONFLICT (id) DO UPDATE SET
      customer_email = EXCLUDED.customer_email,
      customer_phone = EXCLUDED.customer_phone,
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

-- Backfill existing enquiry records that have an email OR mobile number.
INSERT INTO public.customer_portal_tracking (
  id, customer_email, customer_phone, customer_name, mobile, city, service,
  system_size_kw, enquiry_status, installation_stage,
  installation_date, installation_completed_date,
  deal_amount, advance_payment, payment_status, updated_at
)
SELECT
  id,
  nullif(lower(btrim(coalesce(email,''))), ''),
  nullif(btrim(coalesce(mobile,'')), ''),
  name, mobile, city, service,
  system_size_kw, status, installation_stage,
  installation_date, installation_completed_date,
  coalesce(deal_amount,0), coalesce(advance_payment,0),
  payment_status, now()
FROM public.customer_enquiries
WHERE (email IS NOT NULL AND btrim(email) <> '')
   OR (mobile IS NOT NULL AND btrim(mobile) <> '')
ON CONFLICT (id) DO UPDATE SET
  customer_email = EXCLUDED.customer_email,
  customer_phone = EXCLUDED.customer_phone,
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
