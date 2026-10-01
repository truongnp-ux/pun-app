-- [PUN] Master Data Đã Phân Bổ	
-- PUN_Allocated_Master_Data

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

    pg."name" AS "masterDataProductGroup",
    pg."id" AS "masterDataProductGroupId"

FROM "PUN_Master_Data_App" m

LEFT JOIN "PUN_Master_Data_App" mparent
    ON m."parentId" = mparent."id"

LEFT JOIN "PUN_BOQ_Area_Mapping" bam
    ON bam."idMasterDataApp" = mparent."id"

LEFT JOIN "PUN_Product_Groups" pg
    ON m."idProdGroup" = pg."id"

WHERE m."parentId" IS NOT NULL;