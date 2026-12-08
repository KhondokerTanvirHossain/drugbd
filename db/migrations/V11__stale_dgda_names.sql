-- IntelliDrugs stale DGDA names (spec D83, db-schema-v1.6). Before the parser fix of 17/10/2026 (#15) the parser knew
-- neither a leading-decimal strength (".5 mg") nor the "gm" unit, so it stored a product's whole content text as the
-- substance's DGDA name. Names are only ever added, so these three stayed and the site shows them as "Also listed as
-- Clonazepam .5 mg". Each is replaced by the name today's parser stores for the same text (salt stripped). Keyed by
-- the exact stale text, not by BDS id: a database without the row changes nothing. Names are outside every approval
-- view and snapshot, so no record goes back to review.
WITH stale (old_name, new_name) AS (VALUES
  ('Clonazepam .5 mg',              'Clonazepam'),
  ('Ceftriaxone 1 gm',              'Ceftriaxone'),
  ('Diclofenac Sodium 1 gm/100 gm', 'Diclofenac')),
gone AS (
  DELETE FROM curated.substance_name n USING stale
   WHERE n.name_type = 'dgda_content' AND n.name = stale.old_name
  RETURNING n.bds_id, stale.new_name, n.source)
INSERT INTO curated.substance_name (bds_id, name, name_type, source)
SELECT bds_id, new_name, 'dgda_content', source FROM gone
ON CONFLICT DO NOTHING;
