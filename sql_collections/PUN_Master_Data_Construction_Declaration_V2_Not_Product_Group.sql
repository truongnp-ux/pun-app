
SELECT
    d."id",

    d."declarationDate" AS "declarationDate",

    m."idProject" AS "idProject",

    m."id" AS "idMasterData",

    m."type" AS "masterDataType",

    bam."idArea" AS "idArea",

    CAST(ABS(HASHTEXT(m."type")) AS TEXT) AS "masterDataTypeId"

FROM "PUN_Construction_Declaration" d

INNER JOIN "PUN_Master_Data_App" m
    ON m."id" = d."idMasterDataApp"

INNER JOIN "PUN_BOQ_Area_Mapping" bam
    ON bam."id" = d."idBoqAreaMapping"

WHERE d."parentId" IS NOT NULL
