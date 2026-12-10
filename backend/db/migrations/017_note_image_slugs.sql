-- Images get an unguessable public slug.
--
-- An <img> tag cannot send the guest session header, so image bytes are served
-- by that slug instead of by session: 128 random bits make the URL itself the
-- capability, which is how image hosts and Notion-style apps do it.

ALTER TABLE note_images ADD COLUMN IF NOT EXISTS public_slug TEXT;
UPDATE note_images SET public_slug = encode(gen_random_bytes(16), 'hex') WHERE public_slug IS NULL;
ALTER TABLE note_images ALTER COLUMN public_slug SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_note_images_public_slug'
  ) THEN
    ALTER TABLE note_images ADD CONSTRAINT uq_note_images_public_slug UNIQUE (public_slug);
  END IF;
END $$;

COMMENT ON COLUMN note_images.public_slug IS 'Unguessable URL capability; the only way to fetch image bytes.';