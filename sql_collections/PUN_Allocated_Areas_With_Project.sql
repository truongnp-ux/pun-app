SELECT
    a.*,
    p."Project_definition" AS "projectCode",
    p."Name" AS "projectName",
    h."updatedAt" AS "handoverUpdatedAt",
    h."createdAt" AS "handoverCreatedAt",
    h."createdById" AS "handoverCreatedById",
    u."nickname" AS "creatorNickname",
    COALESCE(h."status", 'PENDING') AS "status",
    CASE COALESCE(h."status", 'PENDING')
        WHEN 'PENDING' THEN 'Chưa bàn giao'
        WHEN 'HANDED_OVER' THEN 'Đã bàn giao'
        ELSE NULL
    END AS "statusName"
FROM "PUN_Areas" AS a
LEFT JOIN "MD_Project" AS p
    ON p."id" = a."f_IDProject"
LEFT JOIN "PUN_Area_Handover_Confirmation" AS h
    ON h."idArea" = a."id"
LEFT JOIN "users" AS u
    ON u."id" = h."createdById"
WHERE EXISTS (
    SELECT 1
    FROM "PUN_BOQ_Area_Mapping" AS m
    WHERE m."idArea" = a."id"
)
ORDER BY p."Name", a."fullName";