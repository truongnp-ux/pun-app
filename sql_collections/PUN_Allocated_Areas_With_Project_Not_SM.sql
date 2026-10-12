SELECT
    a."id" AS "primaryId",
    a.*,

    p."Project_definition" AS "projectCode",
    p."Name" AS "projectName",

    h."id" AS "idHandover",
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

INNER JOIN "MD_Project" AS p
    ON p."id" = a."f_IDProject"

LEFT JOIN LATERAL (
    SELECT h1.*
    FROM "PUN_Area_Handover_Confirmation" AS h1
    WHERE h1."idArea" = a."id"
    ORDER BY
        CASE
            WHEN h1."status" = 'HANDED_OVER' THEN 0
            ELSE 1
        END,
        h1."createdAt" DESC,
        h1."id" DESC
    LIMIT 1
) AS h ON TRUE

LEFT JOIN "users" AS u
    ON u."id" = h."createdById"

WHERE EXISTS (
    SELECT 1
    FROM "PUN_BOQ_Area_Mapping" AS m
    WHERE m."idArea" = a."id"
)

ORDER BY
    p."Name",
    a."fullName";