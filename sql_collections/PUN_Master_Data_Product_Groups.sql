-- [PUN] Master Data Product Groups
-- PUN_Master_Data_Product_Groups
SELECT
    m."id",

    m."type" AS "masterDataType",

    REGEXP_REPLACE(
        m."type",
        '\s+',
        '',
        'g'
    ) AS "masterDataTypeId",

    CASE
        WHEN pg."id" IS NOT NULL
            THEN pg."name"
        WHEN sap."id" IS NOT NULL
            THEN sap."productHierarchyDesc"
        ELSE NULL
    END AS "masterDataProductGroup",

    CASE
        WHEN pg."id" IS NOT NULL
            THEN pg."id"::text
        WHEN sap."id" IS NOT NULL
            THEN sap."productHierarchy"
        ELSE NULL
    END AS "masterDataProductGroupId"

FROM "PUN_Master_Data_App" m

LEFT JOIN "PUN_Product_Groups" pg
    ON m."idProdGroup" = pg."id"

LEFT JOIN "MD_Material_SAP" sap
    ON m."idProductGroupIPO" = sap."id"

WHERE m."parentId" IS NULL