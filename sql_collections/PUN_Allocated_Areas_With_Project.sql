SELECT
    CONCAT(
        a."id",
        '_',
        smp."id"
    ) AS "primaryId",

    a.*,

    p."Project_definition" AS "projectCode",
    p."Name" AS "projectName",

    h."updatedAt" AS "handoverUpdatedAt",
    h."createdAt" AS "handoverCreatedAt",
    h."createdById" AS "handoverCreatedById",

    u."nickname" AS "creatorNickname",

    smp."id" AS "idSMMDProject",
    smp."idEmployee",

    e."code" AS "employeeCode",
    e."name" AS "employeeName",
    e."phoneNumber" AS "employeePhone",

    COALESCE(h."status", 'PENDING') AS "status",

    CASE COALESCE(h."status", 'PENDING')
        WHEN 'PENDING' THEN 'Chưa bàn giao'
        WHEN 'HANDED_OVER' THEN 'Đã bàn giao'
        ELSE NULL
    END AS "statusName"

FROM "PUN_Areas" AS a

INNER JOIN "MD_Project" AS p
    ON p."id" = a."f_IDProject"

INNER JOIN "PUN_SM_MDProjects" AS smp
    ON smp."projectId" = p."id"

INNER JOIN "PUN_Employees" AS e
    ON e."id" = smp."idEmployee"

LEFT JOIN "PUN_Area_Handover_Confirmation" AS h
    ON h."idArea" = a."id"

LEFT JOIN "users" AS u
    ON u."id" = h."createdById"

WHERE EXISTS (
    SELECT 1
    FROM "PUN_BOQ_Area_Mapping" AS m
    WHERE m."idArea" = a."id"
)

ORDER BY
    p."Name",
    a."fullName",
    e."name";