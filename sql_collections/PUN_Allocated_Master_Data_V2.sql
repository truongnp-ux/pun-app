-- [PUN] Master Data Đã Phân Bổ	
-- PUN_Allocated_Master_Data_V2

SELECT
    m."id" AS "ID",

    m."idProject" AS "idProject",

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

FROM "PUN_Master_Data_App" m

LEFT JOIN "PUN_Master_Data_App" mparent
    ON m."parentId" = mparent."id"

LEFT JOIN "PUN_BOQ_Area_Mapping" bam
    ON bam."idMasterDataApp" = mparent."id"

LEFT JOIN "PUN_Product_Groups" pg
    ON m."idProdGroup" = pg."id"

LEFT JOIN "MD_Material_SAP" sap
    ON m."idProductGroupIPO" = sap."id"

WHERE m."parentId" IS NOT NULL AND m."weightRatio" > 0;