-- [PUN] Công Việc Được Giao
-- PUN_Employee_Assigned_Works


SELECT
    -- =====================================================
    -- ID
    -- =====================================================
    p.id AS id,

    -- =====================================================
    -- NHÂN VIÊN
    -- =====================================================
    p."idEmployee" AS "idEmployee",
    e.id AS "employeeId",
    e."name" AS "employeeName",
   e."phoneNumber" AS "employeePhone",

    -- =====================================================
    -- CÔNG VIỆC ĐƯỢC GIAO
    -- =====================================================
    p."idExecutionPlanItem" AS "idExecutionPlanItem",

    -- =====================================================
    -- HẠNG MỤC
    -- =====================================================
    i."idMasterDataApp" AS "idMasterDataApp",
    m.id AS "masterDataId",
    m."itemCode" AS "itemCode",
    m."itemName" AS "itemName",

    -- =====================================================
    -- KẾ HOẠCH THỰC HIỆN
    -- =====================================================
    i."idExecutionPlan" AS "idExecutionPlan",
    ep.id AS "executionPlanId",

    ep."startDate" AS "startDate",
    ep."endDate" AS "endDate",
    ep."status" AS "status",

    -- =====================================================
    -- DỰ ÁN
    -- =====================================================
    ep."idProject" AS "idProject",
    pr.id AS "projectId",
    pr."Name" AS "projectName",

    -- =====================================================
    -- KHU VỰC
    -- =====================================================
    ep."idArea" AS "idArea",
    a.id AS "areaId",
    a."fullName" AS "areaName"

FROM "PUN_Execution_Plan_Participants" p

-- =========================================================
-- 1. PARTICIPANT → EMPLOYEE
-- =========================================================
LEFT JOIN "PUN_Employees" e
    ON e.id = p."idEmployee"

-- =========================================================
-- 2. PARTICIPANT → EXECUTION PLAN ITEM
-- =========================================================
LEFT JOIN "PUN_Execution_Plan_Items" i
    ON i.id = p."idExecutionPlanItem"

-- =========================================================
-- 3. PLAN ITEM → MASTER DATA
-- =========================================================
LEFT JOIN "PUN_Master_Data_App" m
    ON m.id = i."idMasterDataApp"

-- =========================================================
-- 4. PLAN ITEM → EXECUTION PLAN
-- =========================================================
LEFT JOIN "PUN_Execution_Plans" ep
    ON ep.id = i."idExecutionPlan"

-- =========================================================
-- 5. EXECUTION PLAN → PROJECT
-- =========================================================
LEFT JOIN "MD_Project" pr
    ON pr.id = ep."idProject"

-- =========================================================
-- 6. EXECUTION PLAN → AREA
-- =========================================================
LEFT JOIN "PUN_Areas" a
    ON a.id = ep."idArea";