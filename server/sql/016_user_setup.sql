-- 016: A new account is set up once, after its first Google sign-in.
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/016_user_setup.sql
--
-- Sign-in is Google only, so a new account arrives with Google's name and photo and the
-- default role. Until it is set up, the site shows a welcome step that asks the role (once,
-- then locked), a display name and a profile picture (account.js). The picture is Google's,
-- one the person uploaded to Cloudinary, or none.

BEGIN;

ALTER TABLE "user"
  ADD COLUMN onboarded_at    timestamptz,  -- NULL = still to see the welcome step
  ADD COLUMN photo_public_id text;         -- the uploaded picture at Cloudinary, NULL if not uploaded

-- Every account that exists already has its role and name: no welcome step for them.
UPDATE "user" SET onboarded_at = now();

COMMIT;
