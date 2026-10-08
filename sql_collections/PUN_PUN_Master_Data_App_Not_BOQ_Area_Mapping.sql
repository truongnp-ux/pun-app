-- [PUN] Hạng Mục Chưa Phân Bổ	
-- PUN_PUN_Master_Data_App_Not_BOQ_Area_Mapping

SELECT
    m."id" AS "id",
    m."costPrice" AS "costPrice",
    m."remainingQuantity" AS "remainingQuantity",
    m."itemCode" AS "itemCode",
    m."itemName" AS "itemName",
    m."idProject" AS "idProject",
    m."projectCode" AS "projectCode",
    m."projectName" AS "projectName",
    m."unit" AS "unit",
    m."createdAt" AS "createdAt",
   'Khu vực chưa xác định' AS "areaName",

    (
        COALESCE(m."remainingQuantity", 0)
        * COALESCE(m."costPrice", 0)
    ) AS "boqValue"

FROM "PUN_Master_Data_App" m

WHERE m."parentId" IS NULL
  AND COALESCE(m."remainingQuantity", 0) > 0

ORDER BY m."id";