-- [PUN] Master Data Đã Khai Báo Thi Công	
-- PUN_Master_Data_Construction_Declaration

SELECT
    d.id,

    m."idProject" AS "idProject",

    m."id" AS "idMasterData",

    m."type" AS "masterDataType",

    bam."idArea" AS "idArea",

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

FROM "PUN_Construction_Declaration" d

INNER JOIN "PUN_Master_Data_App" m
    ON m."id" = d."idMasterDataApp"

INNER JOIN "PUN_BOQ_Area_Mapping" bam
    ON bam."id" = d."idBoqAreaMapping"

LEFT JOIN "PUN_Product_Groups" pg
    ON m."idProdGroup" = pg."id"

LEFT JOIN "MD_Material_SAP" sap
    ON m."idProductGroupIPO" = sap."id"

WHERE d."parentId" IS NOT NULL;