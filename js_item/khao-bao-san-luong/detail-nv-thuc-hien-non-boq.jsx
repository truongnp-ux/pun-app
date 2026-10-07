const { React, antd } = ctx.libs;

const { Spin, Typography, message, Tag, Flex } = antd;
const { Text } = Typography;

const { useState, useEffect } = React;

// =========================================================
// CONFIG
// =========================================================

const DECLARATION_WORKER_COLLECTION =
  "PUN_Construction_Declaration_Non_BOQ_Workers";

const formatCurrency = (value) => {
  if (value === null || value === undefined || value === "") return "";
  const number = Number(value);
  if (!Number.isFinite(number)) return "";
  return number.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
};

// =========================================================
// APP
// =========================================================

const App = () => {
  // =======================================================
  // STATE
  // =======================================================

  const [loading, setLoading] = useState(true);

  const [employees, setEmployees] = useState([]);

  // =======================================================
  // LOAD EMPLOYEES
  // =======================================================

  const loadEmployees = async () => {
    try {
      setLoading(true);

      // =================================================
      // GET CURRENT RECORD
      // =================================================

      const record = await ctx.getVar("ctx.popup.record");

      console.log("record", record);

      const declarationId = Number(record?.id);

      // =================================================
      // CHECK DECLARATION ID
      // =================================================

      if (!declarationId) {
        setEmployees([]);

        return;
      }

      // =================================================
      // LOAD DECLARATION WORKERS
      // =================================================

      const response = await ctx.request({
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

      const workers = response?.data?.data || [];

      console.log("workers", workers);

      // =================================================
      // GET EMPLOYEES AND ACTUAL AMOUNTS
      // =================================================

      setEmployees(
        workers.map((worker) => {
          const employee = worker?.employee || {};
          const employeeId = employee.id ?? worker.idEmployee;
          return {
            id: worker.id,
            name:
              employee.name ||
              employee.fullName ||
              employee.employeeName ||
              employee.code ||
              (employeeId != null ? `ID: ${employeeId}` : "Chưa có nhân viên"),
            amount: formatCurrency(worker.actualTotalAmount),
            skillLevel: employee?.skillLevel?.name || "",
          };
        }),
      );
    } catch (error) {
      console.error("Load employees error:", error);

      message.error("Không thể tải danh sách nhân viên.");
    } finally {
      setLoading(false);
    }
  };

  // =======================================================
  // INITIAL LOAD
  // =======================================================

  useEffect(() => {
    loadEmployees();
  }, []);

  // =======================================================
  // RENDER
  // =======================================================

  return (
    <Spin spinning={loading}>
      <div>
        {/* =========================================== */}
        {/* LABEL */}
        {/* =========================================== */}

        <Typography.Text
          strong
          style={{
            display: "block",

            marginBottom: 8,
          }}
        >
          Nhân viên thực hiện :
        </Typography.Text>

        {/* =========================================== */}
        {/* EMPLOYEE LIST */}
        {/* =========================================== */}

        {employees.length > 0 ? (
          <Flex wrap="wrap" gap={8} align="center">
            {employees.map((employee, index) => {
              const employeeName = employee.name;
              const amount = employee.amount;
              const employeeSkillLevel = employee.skillLevel;
              return (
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
                </Tag>
              );
            })}
          </Flex>
        ) : (
          <Text type="secondary">-</Text>
        )}
      </div>
    </Spin>
  );
};

// =========================================================
// RENDER
// =========================================================

ctx.render(<App />);
