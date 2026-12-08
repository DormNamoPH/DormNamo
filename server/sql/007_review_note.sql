-- 007: why a listing was sent back to its owner.
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/007_review_note.sql
--
-- An admin who turns a listing down sends it back as a draft with a short reason, so the owner
-- can fix it and submit again. No new status: "sent back" is a draft that carries a note.
-- The note is cleared when the owner submits again and when the listing is published.

BEGIN;

ALTER TABLE listings
  ADD COLUMN review_note text
    CHECK (char_length(review_note) BETWEEN 1 AND 300);

COMMIT;
