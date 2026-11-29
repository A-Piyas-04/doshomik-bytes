-- Up Migration

-- Outside courses pay 1 XP (docs/prototype-2-implementation-notes.md §2.12).
--
-- "I finished this course" on a free outside course is self-reported: nothing proves the course
-- was taken, so a reward worth having invites false claims. The owner set it to 1 XP (30 Nov 2026)
-- until there is a way to verify completion. Data only: one rule row changes, and only if staff
-- haven't retuned it. Awards already paid keep their amount (the ledger is history).

UPDATE xp_rules SET xp = 1, updated_at = now()
WHERE code = 'external_course.completed' AND xp = 40;

-- Down Migration

UPDATE xp_rules SET xp = 40, updated_at = now()
WHERE code = 'external_course.completed' AND xp = 1;
