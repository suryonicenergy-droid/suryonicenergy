-- SURYONIC ENERGY Payment Receipt Management
-- Run once in Supabase SQL Editor.
CREATE TABLE IF NOT EXISTS public.payment_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_no text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.customer_enquiries(id) ON DELETE RESTRICT,
  customer_name text NOT NULL,
  customer_mobile text,
  customer_city text,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  payment_mode text NOT NULL CHECK (payment_mode IN ('cash','upi','bank_transfer','cheque','other')),
  reference_number text,
  notes text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payment_receipts_customer_date_idx
  ON public.payment_receipts(customer_id, payment_date DESC);
CREATE INDEX IF NOT EXISTS payment_receipts_created_at_idx
  ON public.payment_receipts(created_at DESC);
ALTER TABLE public.payment_receipts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Suryonic admins manage payment receipts" ON public.payment_receipts;
CREATE POLICY "Suryonic admins manage payment receipts"
  ON public.payment_receipts
  FOR ALL TO authenticated
  USING (public.is_suryonic_admin())
  WITH CHECK (public.is_suryonic_admin());
