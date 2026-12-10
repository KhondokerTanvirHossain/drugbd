-- IntelliDrugs ambiguous DrugBank ids (spec D84, db-schema-v1.7). RxNav gives niacinamide (RxCUI 7405) two DrugBank ids:
-- DB02701 (nicotinamide) and DB00627, which RxNav also gives niacin (RxCUI 7393). The substances stage now keeps only
-- the ids that map to the ingredient alone; this removes the niacin id the stage stored before. Keyed by the RxCUI, not
-- by BDS id: a database without that substance changes nothing. DrugBank ids are covered by approvals, so an approved
-- product with nicotinamide goes back to review on its next run (the reopen rule); the DDInter mapping is unchanged,
-- since it was confirmed by DB02701.
DELETE FROM curated.substance_code c
 WHERE c.system = 'DRUGBANK' AND c.code = 'DB00627'
   AND EXISTS (SELECT 1 FROM curated.substance_code r
                WHERE r.bds_id = c.bds_id AND r.system = 'RXCUI' AND r.code = '7405');
