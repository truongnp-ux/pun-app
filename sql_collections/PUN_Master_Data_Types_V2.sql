-- [PUN] Master Data Types V2
-- PUN_Master_Data_Types_V2
SELECT DISTINCT
    ABS(HASHTEXT("type"))::text AS "id",
    "type" AS title,
    "idProject" AS "idProject"
FROM "PUN_Master_Data_App"
WHERE "type" IS NOT NULL
  AND TRIM("type") <> ''
ORDER BY "type";