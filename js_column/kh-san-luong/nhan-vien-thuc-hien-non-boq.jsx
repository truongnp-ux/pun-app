const { React, antd } = ctx.libs;

// =========================================================
// ANT DESIGN
// =========================================================

const { Tag, Typography, Flex } = antd;
const { Text } = Typography;

// =========================================================
// CONFIG
// =========================================================

const DECLARATION_WORKER_COLLECTION =
  "PUN_Construction_Declaration_Non_BOQ_Workers";

const formatCurrency = (value) => {
  if (value === null || value === undefined || value === "") {
    return "";
  }

  const number = Number(value);
  if (!Number.isFinite(number)) return "";

  return number.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
};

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

        fields: [
          "id",
          "idConstructionDeclarationNonBOQ",
          "idEmployee",
          "actualTotalAmount",
        ],

        appends: ["employee", "employee.skillLevel"],

        filter: JSON.stringify({
          idConstructionDeclarationNonBOQ: {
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
      // Mỗi bản ghi hiển thị nhân viên và số tiền thực hiện tương ứng.
      declarationWorkers.forEach((worker) => {
        const employee = worker.employee;
        const employeeId = employee?.id ?? worker.idEmployee;
        const employeeSkillLevel = employee?.skillLevel?.name || "";
        const employeeName =
          employee?.name ||
          employee?.fullName ||
          employee?.code ||
          (employeeId != null ? `ID: ${employeeId}` : "Chưa có nhân viên");
        const amount = formatCurrency(worker.actualTotalAmount);

        const tagContainer = document.createElement("span");
        tagContainer.style.display = "inline-flex";
        tagContainer.style.maxWidth = "100%";

        ctx.render(
          <Tag color="blue">
            <Flex gap="small">
              <Text style={{ color: "inherit" }}>
                {employeeName}({employeeSkillLevel})
              </Text>
              {amount && (
                <>
                  {" - "}
                  <Text style={{ color: "#52c41a" }}>{amount} VNĐ</Text>
                </>
              )}
            </Flex>
          </Tag>,
          tagContainer,
        );

        result.appendChild(tagContainer);
      });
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
