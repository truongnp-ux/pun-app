-- [PUN] Data Chi Tiết Ngày Công
-- PUN_Employee_Daily_Work_Detail_Data

SELECT
    x."id" AS "id",
    x."idDailyWork",
    x."projectName",
    x."projectCode",
    x."projectId",
    x."areaName",
    x."itemName",
    x."actualTotalAmount"
FROM (
    /* BOQ */
    SELECT
        d.id AS "id",
        d."idDailyWork" AS "idDailyWork",
        m."projectName" AS "projectName",
        m."projectCode" AS "projectCode",
        p."id" AS "projectId",
        a."fullName" AS "areaName",
        m."itemName" AS "itemName",
        w."actualTotalAmount" AS "actualTotalAmount"
    FROM "PUN_Employee_Daily_Work_Detail" d
    INNER JOIN "PUN_Construction_Declaration_Workers" w
        ON w.id = d."idConstructionDeclarationWorker"
    INNER JOIN "PUN_Construction_Declaration" cd
        ON cd.id = w."idConstructionDeclaration"
    INNER JOIN "PUN_Master_Data_App" m
        ON m.id = cd."idMasterDataApp"
    INNER JOIN "MD_Project" p
        ON p.id = m."idProject"
    INNER JOIN "PUN_BOQ_Area_Mapping" bam
        ON bam.id = cd."idBoqAreaMapping"
    INNER JOIN "PUN_Areas" a
        ON a.id = bam."idArea"
    WHERE d."source" = 'BOQ'
      AND d."idConstructionDeclarationWorker" IS NOT NULL

    UNION ALL

    /* NON BOQ */
    SELECT
        d.id AS "id",
        d."idDailyWork" AS "idDailyWork",
        p."Name" AS "projectName",
        p."Project_definition" AS "projectCode",
        p."id" AS "projectId",
        a."fullName" AS "areaName",
        n."itemName" AS "itemName",
        w."actualTotalAmount" AS "actualTotalAmount"
    FROM "PUN_Employee_Daily_Work_Detail" d
    INNER JOIN "PUN_Construction_Declaration_Non_BOQ_Workers" w
        ON w.id = d."idConstructionDeclarationNonBOQWorker"
    INNER JOIN "PUN_Construction_Declaration_Non_BOQ" n
        ON n.id = w."idConstructionDeclarationNonBOQ"
    INNER JOIN "MD_Project" p
        ON p.id = n."idProject"
    LEFT JOIN "PUN_Areas" a
        ON a.id = n."idArea"
    WHERE d."source" = 'NON_BOQ'
      AND d."idConstructionDeclarationNonBOQWorker" IS NOT NULL
) x
ORDER BY
    x."idDailyWork",
    x."id";