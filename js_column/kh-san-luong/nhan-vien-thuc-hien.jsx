const { React, antd } = ctx.libs;

// =========================================================
// ANT DESIGN
// =========================================================

const { Tag } = antd;

// =========================================================
// CONFIG
// =========================================================

const DECLARATION_WORKER_COLLECTION = "PUN_Construction_Declaration_Workers";

const EMPLOYEE_COLLECTION = "PUN_Employees";

// =========================================================
// TẠO ELEMENT HIỂN THỊ
// =========================================================

const result = document.createElement("div");

// =========================================================
// CSS CONTAINER
// =========================================================

result.style.width = "100%";

result.style.maxWidth = "none";

result.style.whiteSpace = "normal";

result.style.wordBreak = "break-word";

result.style.overflowWrap = "anywhere";

result.style.overflow = "visible";

result.style.textOverflow = "clip";

result.style.lineHeight = "1.6";

result.style.height = "auto";

result.style.minHeight = "auto";

result.style.display = "flex";

result.style.flexWrap = "wrap";

result.style.gap = "4px";

result.style.alignItems = "center";

// =========================================================
// LẤY DECLARATION ID TỪ RECORD HIỆN TẠI
// =========================================================

const declarationId = Number(ctx.record?.id);

// =========================================================
// KIỂM TRA DECLARATION ID
// =========================================================

if (!declarationId || Number.isNaN(declarationId)) {
  ctx.render(result);
} else {
  try {
    // =================================================
    // LOAD DANH SÁCH NHÂN VIÊN THEO DECLARATION ID
    //
    // PUN_Construction_Declaration_Workers
    //
    // idConstructionDeclaration = record.id
    // =================================================

    const declarationWorkerResponse = await ctx.request({
      url: `${DECLARATION_WORKER_COLLECTION}:list`,

      method: "get",

      params: {
        page: 1,

        pageSize: 1000,

        fields: ["id", "idConstructionDeclaration", "idEmployee"],

        filter: JSON.stringify({
          idConstructionDeclaration: {
            $eq: declarationId,
          },
        }),
      },
    });

    const declarationWorkers = declarationWorkerResponse?.data?.data || [];

    // =================================================
    // KHÔNG CÓ NHÂN VIÊN
    // =================================================

    if (!Array.isArray(declarationWorkers) || declarationWorkers.length === 0) {
      ctx.render(result);
    } else {
      // =============================================
      // LẤY DANH SÁCH ID NHÂN VIÊN
      // =============================================

      const employeeIds = declarationWorkers

        .map((item) => Number(item?.idEmployee))

        .filter((id) => !Number.isNaN(id) && id > 0);

      // =============================================
      // LOẠI BỎ ID TRÙNG
      // NHƯNG GIỮ NGUYÊN THỨ TỰ
      // =============================================

      const uniqueEmployeeIds = [...new Set(employeeIds)];

      // =============================================
      // KHÔNG CÓ ID NHÂN VIÊN HỢP LỆ
      // =============================================

      if (uniqueEmployeeIds.length === 0) {
        ctx.render(result);
      } else {
        // =========================================
        // LOAD DANH SÁCH NHÂN VIÊN
        // =========================================

        const response = await ctx.request({
          url: `${EMPLOYEE_COLLECTION}:list`,

          method: "get",

          params: {
            page: 1,

            pageSize: uniqueEmployeeIds.length,

            fields: ["id", "name", "fullName", "code"],

            filter: JSON.stringify({
              id: {
                $in: uniqueEmployeeIds,
              },
            }),
          },
        });

        const employees = response?.data?.data || [];

        // =========================================
        // TẠO MAP
        //
        // employee ID
        //        ↓
        // employee info
        // =========================================

        const employeeMap = new Map(
          employees.map((employee) => [Number(employee.id), employee]),
        );

        // =========================================
        // CLEAR NỘI DUNG CŨ
        // =========================================

        result.innerHTML = "";

        // =========================================
        // TẠO TAG CHO TỪNG NHÂN VIÊN
        //
        // GIỮ NGUYÊN THỨ TỰ
        // TRONG
        // PUN_Construction_Declaration_Workers
        // =========================================

        uniqueEmployeeIds.forEach((employeeId) => {
          const employee = employeeMap.get(employeeId);

          const employeeName =
            employee?.name ||
            employee?.fullName ||
            employee?.code ||
            `ID: ${employeeId}`;

          // =====================================
          // TẠO CONTAINER CHO TAG
          // =====================================

          const tagContainer = document.createElement("span");

          tagContainer.style.display = "inline-flex";

          tagContainer.style.maxWidth = "100%";

          // =====================================
          // RENDER ANT DESIGN TAG
          // =====================================

          ctx.render(
            <Tag color="blue">{employeeName}</Tag>,

            tagContainer,
          );

          result.appendChild(tagContainer);
        });
      }
    }
  } catch (error) {
    console.error("Load declaration worker names error:", error);

    result.innerHTML = "";
  }
}

// =========================================================
// RENDER
// =========================================================

ctx.render(result);
