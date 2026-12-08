-- 010: Tenant groups (Messages, phase 3).
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/010_tenant_groups.sql
--
-- A place has at most one group chat: its landowner and the students who agreed a deal there.
-- Agreeing adds the student; cancelling the deal takes them out again. The tables are 008's;
-- this only adds two rules.

BEGIN;

-- one group per place, so two students agreeing at the same moment end up in the same group
CREATE UNIQUE INDEX threads_one_group_per_listing ON threads (listing_id) WHERE kind = 'group';

-- When this person joined the chat. A new tenant sees the group from the day they join, not
-- what earlier tenants said before them. NULL means "from the start", which is right for the
-- two people of a direct chat and for every row that exists today.
ALTER TABLE thread_members ADD COLUMN joined_at timestamptz;

COMMIT;
