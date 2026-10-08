-- [PUN] Phân Bổ KVLĐ Chưa Khai Báo	
-- PUN_BOQ_Area_Mapping_Not_Construction_Declaration

SELECT
    bam."id" AS "idBoqAreaMapping",
    bam."idMasterDataApp" AS "idMasterDataApp",
    bam."createdAt" AS "createdAt",
    m."itemCode" AS "itemCode",
    m."itemName" AS "itemName",
    m."idProject" AS "idProject",
    m."projectCode" AS "projectCode",
    m."projectName" AS "projectName",
    m."unit" AS "unit",

    a."fullName" AS "areaName",

    bam."quantity" AS "quantity",
    m."costPrice" AS "costPrice",

    (
        COALESCE(bam."quantity", 0)
        * COALESCE(m."costPrice", 0)
    ) AS "boqValue"

FROM "PUN_BOQ_Area_Mapping" bam

LEFT JOIN "PUN_Master_Data_App" m
    ON m."id" = bam."idMasterDataApp"
    AND m."parentId" IS NULL

LEFT JOIN "PUN_Areas" a
    ON a."id" = bam."idArea"

LEFT JOIN "PUN_Construction_Declaration" cd
    ON cd."idBoqAreaMapping" = bam."id"
    AND cd."parentId" IS NULL

WHERE cd."id" IS NULL

ORDER BY bam."id";