-- IntelliDrugs local names (spec D82, db-schema-v1.5). A reviewed list, keyed by ICD-11 XM code, of the name readers in
-- Bangladesh know a substance by when our stored name (the ICD-11 name) differs from it: the site then shows
-- "Paracetamol (acetaminophen)". A row with no local name records a decision that the DGDA name is only a salt form,
-- or another spelling of the same name, and needs none; the substances stage warns on a substance whose DGDA name
-- differs and that has no row. Additive: a new table and a new function; no existing row changes.
CREATE TABLE curated.local_name (
  xm_code     TEXT PRIMARY KEY CHECK (xm_code ~ '^XM[0-9A-Z]{4}$'),
  icd11_name  TEXT NOT NULL CHECK (icd11_name = btrim(icd11_name) AND icd11_name <> ''),
  local_name  TEXT CHECK (local_name IS NULL OR (local_name = btrim(local_name) AND local_name <> ''
                                                 AND lower(local_name) <> lower(icd11_name))),
  note        TEXT NOT NULL CHECK (note = btrim(note) AND note <> ''),
  decided_on  DATE NOT NULL
);

INSERT INTO curated.local_name (xm_code, icd11_name, local_name, note, decided_on) VALUES
  ('XM5DJ7', 'Acetaminophen',        'Paracetamol',  'INN and DGDA name; acetaminophen is the US name', DATE '2026-12-07'),
  ('XM4G06', 'Acetylsalicylic acid', 'Aspirin',      'DGDA name', DATE '2026-12-07'),
  ('XM8X72', 'Cefradine',            'Cephradine',   'DGDA spelling (BAN)', DATE '2026-12-07'),
  ('XM9608', 'Doxofylline',          'Doxophylline', 'DGDA spelling', DATE '2026-12-07'),
  ('XM50T4', 'Thiamine',             'Vitamin B1',   'DGDA name', DATE '2026-12-07'),
  ('XM8QC9', 'Bisoprolol',           NULL, 'DGDA name is the salt (hemifumarate)', DATE '2026-12-07'),
  ('XM0QD9', 'Cetirizine',           NULL, 'DGDA name is the salt (dihydrochloride)', DATE '2026-12-07'),
  ('XM8M52', 'Ketorolac',            NULL, 'DGDA name is the salt (tromethamine)', DATE '2026-12-07'),
  ('XM9WW9', 'Tiemonium',            NULL, 'DGDA name is the salt (methylsulphate)', DATE '2026-12-07'),
  ('XM11C6', 'Cholecalciferol',      'Vitamin D3',   'DGDA name on most products ("Calcium + Vitamin D3"); others say "Cholecalciferol (Vit. D3)"', DATE '2026-12-08');

-- The name to show for a substance: "{local} ({stored name, lower case})" when the list gives it a local name, else the
-- stored name unchanged (NULL stays NULL). Matching, sorting keys and approval views keep using the stored name.
CREATE FUNCTION curated.display_name(p_bds_id TEXT, p_name TEXT) RETURNS TEXT
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT coalesce(
    (SELECT ln.local_name || ' (' || lower(p_name) || ')'
       FROM curated.substance_code c JOIN curated.local_name ln ON ln.xm_code = c.code
      WHERE c.bds_id = p_bds_id AND c.system = 'ICD11_XM' AND ln.local_name IS NOT NULL
        AND lower(ln.local_name) <> lower(p_name)
      ORDER BY c.code LIMIT 1),
    p_name)
$$;
