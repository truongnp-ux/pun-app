
SELECT
    m."id" AS "ID",
    m."idProject" AS "idProject",
    m."type" AS "masterDataType",
    m."createdAt" AS "createdAt",
    bam."idArea" AS "idArea",
    CAST(ABS(HASHTEXT(m."type")) AS TEXT) AS "masterDataTypeId"
FROM "PUN_Master_Data_App" m
LEFT JOIN "PUN_Master_Data_App" mparent
    ON m."parentId" = mparent."id"
LEFT JOIN "PUN_BOQ_Area_Mapping" bam
    ON bam."idMasterDataApp" = mparent."id"
WHERE m."parentId" IS NOT NULL
    AND m."weightRatio" > 0
