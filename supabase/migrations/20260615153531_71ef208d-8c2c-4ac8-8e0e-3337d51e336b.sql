
CREATE POLICY "Public read receipts bucket" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'receipts');
CREATE POLICY "Public insert receipts bucket" ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'receipts');
CREATE POLICY "Public update receipts bucket" ON storage.objects FOR UPDATE TO anon, authenticated USING (bucket_id = 'receipts') WITH CHECK (bucket_id = 'receipts');
CREATE POLICY "Public delete receipts bucket" ON storage.objects FOR DELETE TO anon, authenticated USING (bucket_id = 'receipts');
