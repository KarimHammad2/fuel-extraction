
CREATE TABLE public.receipts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  local_id TEXT UNIQUE,
  receipt_number TEXT,
  station_name TEXT,
  receipt_date DATE,
  receipt_time TIME,
  fuel_type TEXT,
  fuel_grade TEXT,
  quantity NUMERIC(10,3),
  unit_price NUMERIC(10,4),
  total_amount NUMERIC(12,2),
  vat_amount NUMERIC(12,2),
  vat_percentage NUMERIC(5,2),
  currency TEXT,
  payment_method TEXT,
  address TEXT,
  merchant_phone TEXT,
  vehicle_registration TEXT,
  image_url TEXT,
  confidence_score NUMERIC(4,3),
  sync_status TEXT NOT NULL DEFAULT 'synced',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.receipts TO anon, authenticated;
GRANT ALL ON public.receipts TO service_role;

ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read receipts" ON public.receipts FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public insert receipts" ON public.receipts FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Public update receipts" ON public.receipts FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Public delete receipts" ON public.receipts FOR DELETE TO anon, authenticated USING (true);

CREATE INDEX receipts_created_at_idx ON public.receipts (created_at DESC);
CREATE INDEX receipts_receipt_date_idx ON public.receipts (receipt_date DESC);

CREATE OR REPLACE FUNCTION public.update_receipts_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_receipts_updated_at BEFORE UPDATE ON public.receipts
FOR EACH ROW EXECUTE FUNCTION public.update_receipts_updated_at();
