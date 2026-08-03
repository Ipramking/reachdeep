
-- Create research-attachments storage bucket (public)
INSERT INTO storage.buckets (id, name, public)
VALUES ('research-attachments', 'research-attachments', true);

-- Allow authenticated users to upload to their own folder
CREATE POLICY "Users can upload to own folder"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'research-attachments' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow public read access
CREATE POLICY "Public read access for research-attachments"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'research-attachments');

-- Allow users to delete their own files
CREATE POLICY "Users can delete own files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'research-attachments'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
