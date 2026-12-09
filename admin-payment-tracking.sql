-- SURYONIC ENERGY: Installation & Payment Tracking
-- Run once in Supabase SQL Editor. Existing customer records are preserved.
ALTER TABLE public.customer_enquiries
  ADD COLUMN IF NOT EXISTS installation_date date,
  ADD COLUMN IF NOT EXISTS installation_completed_date date,
  ADD COLUMN IF NOT EXISTS advance_payment numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pending';

-- Keep payment status consistent with the saved deal amount and advance.
UPDATE public.customer_enquiries
SET payment_status = CASE
  WHEN COALESCE(deal_amount,0) > 0 AND COALESCE(advance_payment,0) >= deal_amount THEN 'paid'
  WHEN COALESCE(advance_payment,0) > 0 THEN 'partial'
  ELSE 'pending'
END;
