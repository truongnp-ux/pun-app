-- [PUN] Khai Báo Xác Nhận(Not SM)

WITH ranked AS (
    SELECT
        CONCAT(
            d."id",
            '_',
            smp."id"
        ) AS "primaryId",
        d.*,
        bam."quantity" AS "areaQuantity",
        a."fullName" AS "areaFullName",
        m."id" AS "idMasterData",
        m."idProject",
        m."projectCode",
        m."projectName",
        m."itemCode",
        m."itemName",
        m."weightRatio",
        pt."name" AS "processTypeName",
        smp."id" AS "idSMMDProject",
        smp."idEmployee",
        e."code" AS "employeeCode",
        e."name" AS "employeeName",
        e."phoneNumber" AS "employeePhone",
        ROW_NUMBER() OVER (
            PARTITION BY d."id"
            ORDER BY smp."id" DESC
        ) AS rn
    FROM "PUN_Construction_Declaration" d
    LEFT JOIN "PUN_BOQ_Area_Mapping" bam
        ON bam."id" = d."idBoqAreaMapping"
    LEFT JOIN "PUN_Areas" a
        ON a."id" = bam."idArea"
    LEFT JOIN "PUN_Master_Data_App" m
        ON m."id" = d."idMasterDataApp"
    LEFT JOIN "PUN_Process_Types" pt
        ON pt."id" = m."idProcessType"
    INNER JOIN "PUN_SM_MDProjects" smp
        ON smp."projectId" = m."idProject"
    INNER JOIN "PUN_Employees" e
        ON e."id" = smp."idEmployee"
    WHERE d."parentId" IS NOT NULL
)
SELECT *
FROM ranked
WHERE rn = 1;