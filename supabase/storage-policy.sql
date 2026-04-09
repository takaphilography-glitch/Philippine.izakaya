-- ============================================================
-- Storage RLS Policies for delivery-photos bucket
-- Run AFTER creating the bucket in Supabase Storage
-- ============================================================

-- Allow authenticated users to upload photos
create policy "delivery_photos: upload"
on storage.objects for insert
with check (
  bucket_id = 'delivery-photos'
  and auth.role() = 'authenticated'
);

-- Allow authenticated users to read photos
create policy "delivery_photos: read"
on storage.objects for select
using (
  bucket_id = 'delivery-photos'
  and auth.role() = 'authenticated'
);

-- Allow authenticated users to delete their photos
create policy "delivery_photos: delete"
on storage.objects for delete
using (
  bucket_id = 'delivery-photos'
  and auth.role() = 'authenticated'
);
