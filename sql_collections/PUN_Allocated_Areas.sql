-- [PUN] Khu Vực Đã Phân Bổ
-- PUN_Allocated_Areas

SELECT
    MIN(bam."id") AS "id",
    bam."idArea" AS "idArea",
    area."fullName" AS "fullName",
    mda."idProject" AS "idProject"
FROM "PUN_BOQ_Area_Mapping" AS bam
INNER JOIN "PUN_Areas" AS area
    ON area."id" = bam."idArea"
INNER JOIN "PUN_Master_Data_App" AS mda
    ON mda."id" = bam."idMasterDataApp"
GROUP BY
    bam."idArea",
    area."fullName",
    mda."idProject";