SELECT
    p.id AS id,
    p."createdById" AS "createdById",
    u."nickname" AS "createdByNickname",
    p."createdAt" AS "createdAt",
    p."idEmployee" AS "idEmployee",
    e.id AS "employeeId",
    e."name" AS "employeeName",
    e."phoneNumber" AS "employeePhone",
    p."idExecutionPlanItem" AS "idExecutionPlanItem",
    i."idMasterDataApp" AS "idMasterDataApp",
    m.id AS "masterDataId",
    m."itemCode" AS "itemCode",
    m."itemName" AS "itemName",
    i."idExecutionPlan" AS "idExecutionPlan",
    ep.id AS "executionPlanId",
    ep."startDate" AS "startDate",
    ep."endDate" AS "endDate",
    ep."status" AS "status",
    ep."idProject" AS "idProject",
    pr.id AS "projectId",
    pr."Name" AS "projectName",
    ep."idArea" AS "idArea",
    a.id AS "areaId",
    a."fullName" AS "areaName"
FROM "PUN_Execution_Plan_Participants" p
LEFT JOIN "users" u
    ON u.id = p."createdById"
LEFT JOIN "PUN_Employees" e
    ON e.id = p."idEmployee"
LEFT JOIN "PUN_Execution_Plan_Items" i
    ON i.id = p."idExecutionPlanItem"
LEFT JOIN "PUN_Master_Data_App" m
    ON m.id = i."idMasterDataApp"
LEFT JOIN "PUN_Execution_Plans" ep
    ON ep.id = i."idExecutionPlan"
LEFT JOIN "MD_Project" pr
    ON pr.id = ep."idProject"
LEFT JOIN "PUN_Areas" a
    ON a.id = ep."idArea";