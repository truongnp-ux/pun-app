const { React, antd, antdIcons, dayjs: ctxDayjs } = ctx.libs;

const {
  Form,
  Select,
  Button,
  Tooltip,
  Flex,
  Card,
  Carousel,
  Typography,
  Spin,
  Table,
  Tag,
  Modal,
  Descriptions,
  Alert,
  message,
} = antd;

const {
  EyeOutlined,
  ReloadOutlined,
  SyncOutlined,
  FilterOutlined,
  CrownOutlined,
  DollarOutlined,
  FundOutlined,
  PieChartOutlined,
  FileExcelOutlined,
  CloudDownloadOutlined,
} = antdIcons;

const { useState, useEffect, useCallback, useRef, useMemo } = React;

// =========================================================
// CONFIG
// =========================================================

const PROJECT_COLLECTION = "PUN_Projects";
const PAYROLL_PERIOD_COLLECTION = "PUN_Payroll_Periods";
const CONSTRUCTION_DECLARATION_COLLECTION = "PUN_Construction_Declaration";
const NON_BOQ_DECLARATION_COLLECTION = "PUN_Construction_Declaration_Non_BOQ";
const WORKING_HOURS_COLLECTION = "PUN_Working_Hours";
const SALARY_RATES_COLLECTION = "PUN_Salary_Rates";

const PAGE_SIZE = 200;
const SEARCH_DEBOUNCE = 500;

// =========================================================
// DAYJS & HELPERS
// =========================================================

const dayjs = ctxDayjs || window.dayjs;

const formatCurrency = (value) => {
  if (value === null || value === undefined || value === "") {
    return "0đ";
  }
  const number = Number(value) || 0;
  return `${number.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}đ`;
};

const formatCompactCurrency = (value) => {
  if (value === null || value === undefined || value === "") return "0đ";
  const num = Number(value) || 0;
  if (Math.abs(num) >= 1e9) {
    return `${(num / 1e9).toFixed(1)} tỷ`;
  }
  if (Math.abs(num) >= 1e6) {
    return `${(num / 1e6).toFixed(1)} triệu`;
  }
  return formatCurrency(num);
};

const getResponseData = (response) => {
  return response?.data?.data || [];
};

// hasNext is authoritative when supplied; totalPage supports the other API shape.
const hasNextPage = (meta, requestedPage) => {
  if (typeof meta?.hasNext === "boolean") return meta.hasNext;
  const totalPage = Number(meta?.totalPage);
  const page = Number(meta?.page ?? requestedPage);
  return (
    Number.isFinite(totalPage) && Number.isFinite(page) && page < totalPage
  );
};

// Select options only need the first page, including keyword searches.
const fetchFirstPage = async (options, isCurrent = () => true) => {
  if (!isCurrent()) return [];
  const response = await ctx.request({
    ...options,
    params: { ...options.params, page: 1, pageSize: PAGE_SIZE },
  });
  return isCurrent() ? getResponseData(response) : [];
};

const fetchAllPages = async (options, isCurrent = () => true) => {
  const records = [];
  let page = 1;

  while (isCurrent()) {
    const response = await ctx.request({
      ...options,
      params: { ...options.params, page, pageSize: PAGE_SIZE },
    });
    if (!isCurrent()) return [];

    const rows = getResponseData(response);
    for (const row of rows) records.push(row);
    if (!hasNextPage(response?.data?.meta, page)) break;
    page += 1;
  }

  return records;
};

const normalizeId = (val) => {
  if (val === null || val === undefined || val === "") return null;
  if (typeof val === "object") return val.id ? String(val.id) : null;
  return String(val);
};

const getEmployeeName = (record) => {
  if (!record) return "-";
  if (typeof record === "string") return record;
  if (typeof record.employee === "string") return record.employee;
  if (record.employee && typeof record.employee === "object") {
    return (
      record.employee.name ||
      record.employee.employeeName ||
      record.employee.fullName ||
      record.employee.label ||
      record.employeeCode ||
      "-"
    );
  }
  return (
    record.name ||
    record.employeeName ||
    record.fullName ||
    record.label ||
    record.employeeCode ||
    "-"
  );
};

const getEmployeeCode = (record) => {
  if (!record) return "-";
  if (typeof record.employee === "object" && record.employee?.code) {
    return record.employee.code;
  }
  return record.code || record.employeeCode || record.idEmployee || "-";
};

const getProjectCode = (record) => {
  if (!record) return "-";
  if (
    typeof record.project === "object" &&
    (record.project?.Project_definition || record.project?.code)
  ) {
    return record.project.Project_definition || record.project.code;
  }
  return record.projectCode || record.idProject || "-";
};

// =========================================================
// SALARY COMPUTATION HELPER FROM DECLARATIONS & WORKING HOURS
// =========================================================

const calculateWorkerSalaries = (
  boqList = [],
  nonBoqList = [],
  workingHoursList = [],
  salaryRatesList = [],
  pendingBoqList = [],
  pendingNonBoqList = [],
) => {
  const workerMap = new Map();
  const workingHoursMap = new Map();

  // Map PUN_Salary_Rates (rateType = SKILL_LEVEL, status = ACTIVE)
  const salaryRatesBySkillId = new Map();
  const salaryRatesBySkillName = new Map();

  (salaryRatesList || []).forEach((r) => {
    const rateVal = Number(r.rate || 0);
    const skillId = normalizeId(r.idSkillLevel || r.skillLevel?.id);
    if (skillId) {
      salaryRatesBySkillId.set(String(skillId), rateVal);
    }
    if (r.skillLevel?.name || r.skillLevel?.code) {
      const nameKey = String(r.skillLevel.name || r.skillLevel.code)
        .trim()
        .toLowerCase();
      salaryRatesBySkillName.set(nameKey, rateVal);
    }
  });

  const getDailyRate = (empObj, w) => {
    const skillId = normalizeId(
      w.idSkillLevel ||
        w.skillLevel?.id ||
        empObj.idSkillLevel ||
        empObj.skillLevel?.id,
    );
    if (skillId && salaryRatesBySkillId.has(String(skillId))) {
      return salaryRatesBySkillId.get(String(skillId));
    }
    const skillName = String(w.skillLevel || empObj.skillLevel || "")
      .trim()
      .toLowerCase();
    if (skillName && salaryRatesBySkillName.has(skillName)) {
      return salaryRatesBySkillName.get(skillName);
    }
    return Number(
      w.standardSalary ||
        empObj.standardSalary ||
        empObj.standard_salary ||
        empObj.luongChuan ||
        0,
    );
  };

  const getOrCreateWorker = (w) => {
    const empObj = w.employee || {};
    const empId =
      normalizeId(w.idEmployee || w.employeeId || empObj.id) ||
      w.employeeCode ||
      getEmployeeName(w);

    if (!workerMap.has(empId)) {
      const name = getEmployeeName(w);
      const code = getEmployeeCode(w);
      const position = empObj.Position?.name || "-";
      const skillLevel = empObj.skillLevel?.name || "-";
      const dailyRate = getDailyRate(empObj, w);

      workerMap.set(empId, {
        id: empId,
        employee: empObj,
        employeeName: name,
        employeeCode: code,
        position,
        skillLevel,
        dailyRate,
        standardSalary: 0,
        workingHours: 0,
        workingDays: 0,
        boqSalary: 0,
        nonBoqSalary: 0,
        totalOutputValue: 0,
        pendingOutputValue: 0,
        productivityBonus: 0,
        totalIncome: 0,
      });
    }
    return workerMap.get(empId);
  };

  // 1. Track declaration dates per worker and overall
  const workerDeclDatesMap = new Map();
  const allDeclDatesSet = new Set();

  const addDeclDate = (empId, dateVal) => {
    if (!dateVal) return;
    const dStr = dayjs(dateVal).format("YYYY-MM-DD");
    allDeclDatesSet.add(dStr);
    if (empId) {
      if (!workerDeclDatesMap.has(empId)) {
        workerDeclDatesMap.set(empId, new Set());
      }
      workerDeclDatesMap.get(empId).add(dStr);
    }
  };

  // Process BOQ Declarations
  (boqList || []).forEach((decl) => {
    const declDate = decl.declarationDate;
    const workers = decl.employeeWorkers || [];
    workers.forEach((w) => {
      const entry = getOrCreateWorker(w);
      const empId = entry.id;
      addDeclDate(empId, declDate);

      const amount = Number(
        w.actualTotalAmount || w.totalAmount || w.amount || 0,
      );
      entry.boqSalary += amount;
      entry.totalOutputValue += amount;
    });
  });

  // Process Non-BOQ Declarations
  (nonBoqList || []).forEach((decl) => {
    const declDate = decl.declarationDate;
    const workers = decl.employeeWorkers || [];
    workers.forEach((w) => {
      const entry = getOrCreateWorker(w);
      const empId = entry.id;
      addDeclDate(empId, declDate);

      const amount = Number(
        w.actualTotalAmount || w.totalAmount || w.amount || 0,
      );
      entry.nonBoqSalary += amount;
      entry.totalOutputValue += amount;
    });
  });

  // Pending declarations are shown separately and excluded from confirmed output totals.
  [...(pendingBoqList || []), ...(pendingNonBoqList || [])].forEach((decl) => {
    (decl.employeeWorkers || []).forEach((w) => {
      const entry = getOrCreateWorker(w);
      entry.pendingOutputValue += Number(
        w.actualTotalAmount || w.totalAmount || w.amount || 0,
      );
    });
  });

  // 2. Process PUN_Working_Hours (chỉ lấy các ngày công có workingDate trùng với declarationDate)
  (workingHoursList || []).forEach((wh) => {
    const empObj = wh.employee || {};
    const empId =
      normalizeId(wh.idEmployee || wh.employeeId || empObj.id) ||
      wh.employeeCode ||
      getEmployeeName(wh);
    if (!empId) return;

    const whDateStr = wh.workingDate
      ? dayjs(wh.workingDate).format("YYYY-MM-DD")
      : null;
    if (!whDateStr) return;

    // Check if workingDate matches declarationDate
    const hasWorkerDecl =
      workerDeclDatesMap.has(empId) &&
      workerDeclDatesMap.get(empId).has(whDateStr);
    const hasAnyDecl = allDeclDatesSet.has(whDateStr);

    if (!hasWorkerDecl && !hasAnyDecl) {
      // Skip working hours on dates without matching declarationDate
      return;
    }

    const wHours = Number(wh.workingHours || 0);
    const coef =
      wh.salaryCoefficient != null && wh.salaryCoefficient !== ""
        ? Number(wh.salaryCoefficient)
        : 1;
    const weightedHours = wHours * coef;

    workingHoursMap.set(
      empId,
      (workingHoursMap.get(empId) || 0) + weightedHours,
    );

    if (!workerMap.has(empId)) {
      const name = getEmployeeName(wh);
      const code = getEmployeeCode(wh);
      const position = empObj.Position?.name || "-";
      const skillLevel = empObj.skillLevel?.name || "-";
      const dailyRate = getDailyRate(empObj, wh);

      workerMap.set(empId, {
        id: empId,
        employee: empObj,
        employeeName: name,
        employeeCode: code,
        position,
        skillLevel,
        dailyRate,
        standardSalary: 0,
        workingHours: 0,
        workingDays: 0,
        boqSalary: 0,
        nonBoqSalary: 0,
        totalOutputValue: 0,
        pendingOutputValue: 0,
        productivityBonus: 0,
        totalIncome: 0,
      });
    }
  });

  // 3. Finalize calculations for each worker
  const results = Array.from(workerMap.values()).map((worker) => {
    const empId = worker.id;
    const totalWeightedHours = workingHoursMap.get(empId) || 0;
    const workingDays = totalWeightedHours / 8; // Ngày công

    // Cột "Lương Chuẩn": = Ngày công * Đơn giá tiền lương (từ PUN_Salary_Rates)
    const standardSalary = workingDays * (worker.dailyRate || 0);

    const totalOut = Number(worker.totalOutputValue || 0);
    const diff = totalOut - standardSalary;

    let productivityBonus = 0;
    let totalIncome = 0;

    // Cột "Giá trị vượt năng xuất": Trị giá lắp đặt - Lương chuẩn. Nếu nhỏ hơn 0 thì mặc định bằng 0.
    // Cột "Tính Thu nhập sau thưởng": nếu "Giá trị vượt năng xuất" < 0 thì = Lương chuẩn. Ngược lại thì = (Giá trị vượt năng xuất*1.5) + Lương chuẩn.
    if (diff < 0) {
      productivityBonus = 0;
      totalIncome = standardSalary;
    } else {
      productivityBonus = diff;
      totalIncome = productivityBonus * 1.5 + standardSalary;
    }

    return {
      ...worker,
      workingHours: totalWeightedHours,
      workingDays,
      standardSalary,
      productivityBonus,
      totalIncome,
    };
  });

  results.sort((a, b) => b.totalOutputValue - a.totalOutputValue);
  return results;
};

// =========================================================
// APP COMPONENT
// =========================================================

const App = () => {
  const [form] = Form.useForm();

  const [payrollPeriods, setPayrollPeriods] = useState([]);
  const [projects, setProjects] = useState([]);

  const [periodLoading, setPeriodLoading] = useState(false);
  const [projectLoading, setProjectLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [yearLoading, setYearLoading] = useState(false);

  const [salaries, setSalaries] = useState([]);
  const [boqDeclarations, setBoqDeclarations] = useState([]);
  const [yearChartData, setYearChartData] = useState({
    outputSeries: Array(12).fill(0),
    salarySeries: Array(12).fill(0),
  });

  const projectSearchTimerRef = useRef(null);
  const fetchRequestRef = useRef(0);
  const projectRequestRef = useRef(0);
  const yearRequestRef = useRef(0);
  const periodRequestRef = useRef(0);

  // Load Projects
  const loadProjects = useCallback(async (keyword = "") => {
    const requestId = ++projectRequestRef.current;
    try {
      setProjectLoading(true);
      const search = String(keyword || "").trim();
      const filter = {};

      if (search) {
        filter.$or = [
          { Project_definition: { $includes: search } },
          { Name: { $includes: search } },
        ];
      }

      const response = await fetchFirstPage(
        {
          url: `${PROJECT_COLLECTION}:list`,
          method: "get",
          params: {
            sort: ["-id"],
            fields: ["id", "Project_definition", "Name"],
            filter: JSON.stringify(filter),
          },
        },
        () => requestId === projectRequestRef.current,
      );

      if (requestId !== projectRequestRef.current) return;
      setProjects(response);
    } catch (error) {
      console.error("Load projects error:", error);
      if (requestId === projectRequestRef.current)
        message.error("Không thể tải danh sách dự án.");
    } finally {
      if (requestId === projectRequestRef.current) setProjectLoading(false);
    }
  }, []);

  const loadYearData = useCallback(async (projectId = null) => {
    const requestId = ++yearRequestRef.current;
    setYearLoading(true);
    try {
      const currentYear = dayjs().year();
      const yearStartDate = `${currentYear}-01-01`;
      const yearEndDate = `${currentYear}-12-31`;

      const yearBoqConditions = [
        { status: { $in: ["CONFIRMED", "LOCKED"] } },
        { declarationDate: { $dateBetween: [yearStartDate, yearEndDate] } },
      ];
      if (projectId) {
        yearBoqConditions.push({
          $or: [{ "masterDataApp.idProject": { $eq: Number(projectId) } }],
        });
      }

      const yearNonBoqConditions = [
        { status: { $in: ["CONFIRMED", "LOCKED"] } },
        { declarationDate: { $dateBetween: [yearStartDate, yearEndDate] } },
      ];
      if (projectId) {
        yearNonBoqConditions.push({
          $or: [
            { idProject: { $eq: Number(projectId) } },
            { "project.id": { $eq: Number(projectId) } },
          ],
        });
      }

      const [boqRes, nonBoqRes, workingHoursRes, salaryRatesRes] =
        await Promise.all([
          fetchAllPages(
            {
              url: `${CONSTRUCTION_DECLARATION_COLLECTION}:list`,
              method: "get",
              params: {
                sort: ["id"],
                fields: ["id", "declarationDate", "productionAmount", "status"],
                appends: [
                  "employeeWorkers",
                  "employeeWorkers.employee",
                  "employeeWorkers.employee.Position",
                  "employeeWorkers.employee.skillLevel",
                  "masterDataApp",
                ],
                filter: JSON.stringify({ $and: yearBoqConditions }),
              },
            },
            () => requestId === yearRequestRef.current,
          ),
          fetchAllPages(
            {
              url: `${NON_BOQ_DECLARATION_COLLECTION}:list`,
              method: "get",
              params: {
                sort: ["id"],
                fields: ["id", "declarationDate", "status"],
                appends: [
                  "employeeWorkers",
                  "employeeWorkers.employee",
                  "employeeWorkers.employee.Position",
                  "employeeWorkers.employee.skillLevel",
                  "project",
                ],
                filter: JSON.stringify({ $and: yearNonBoqConditions }),
              },
            },
            () => requestId === yearRequestRef.current,
          ),
          fetchAllPages(
            {
              url: `${WORKING_HOURS_COLLECTION}:list`,
              method: "get",
              params: {
                sort: ["id"],
                fields: [
                  "id",
                  "idEmployee",
                  "workingDate",
                  "workingHours",
                  "salaryCoefficient",
                  "dayType",
                ],
                appends: [
                  "employee",
                  "employee.Position",
                  "employee.skillLevel",
                ],
                filter: JSON.stringify(
                  {
                    $and: [
                      {
                        workingDate: {
                          $dateBetween: [yearStartDate, yearEndDate],
                        },
                      },
                    ],
                  },
                  () => requestId === yearRequestRef.current,
                ),
              },
            },
            () => requestId === yearRequestRef.current,
          ),
          fetchAllPages(
            {
              url: `${SALARY_RATES_COLLECTION}:list`,
              method: "get",
              params: {
                sort: ["id"],
                fields: ["id", "idSkillLevel", "rateType", "rate", "status"],
                appends: ["skillLevel"],
                filter: JSON.stringify(
                  {
                    $and: [
                      { rateType: { $eq: "SKILL_LEVEL" } },
                      { status: { $eq: "ACTIVE" } },
                    ],
                  },
                  () => requestId === yearRequestRef.current,
                ),
              },
            },
            () => requestId === yearRequestRef.current,
          ),
        ]);

      if (requestId !== yearRequestRef.current) return;

      const yearBoq = boqRes;
      const yearNonBoq = nonBoqRes;
      const yearWorkingHours = workingHoursRes;
      const yearSalaryRates = salaryRatesRes;

      const outputSeries = Array(12).fill(0);
      const salarySeries = Array(12).fill(0);

      const boqByMonth = Array.from({ length: 12 }, () => []);
      const nonBoqByMonth = Array.from({ length: 12 }, () => []);
      const workingHoursByMonth = Array.from({ length: 12 }, () => []);

      yearBoq.forEach((item) => {
        if (!item.declarationDate) return;
        const m = dayjs(item.declarationDate).month();
        if (m >= 0 && m < 12) boqByMonth[m].push(item);
      });

      yearNonBoq.forEach((item) => {
        if (!item.declarationDate) return;
        const m = dayjs(item.declarationDate).month();
        if (m >= 0 && m < 12) nonBoqByMonth[m].push(item);
      });

      yearWorkingHours.forEach((item) => {
        if (!item.workingDate) return;
        const m = dayjs(item.workingDate).month();
        if (m >= 0 && m < 12) workingHoursByMonth[m].push(item);
      });

      for (let m = 0; m < 12; m++) {
        const monthSalaries = calculateWorkerSalaries(
          boqByMonth[m],
          nonBoqByMonth[m],
          workingHoursByMonth[m],
          yearSalaryRates,
        );

        // Cùng cách tính với thẻ Tổng Trị giá BOQ - Cost, theo tháng khai báo.
        const monthOutputSum = boqByMonth[m].reduce(
          (sum, item) => sum + Number(item.productionAmount || 0),
          0,
        );
        let monthSalarySum = 0;

        monthSalaries.forEach((w) => {
          monthSalarySum += Number(w.totalIncome || 0);
        });

        outputSeries[m] = monthOutputSum;
        salarySeries[m] = monthSalarySum;
      }

      setYearChartData({ outputSeries, salarySeries });
    } catch (error) {
      if (requestId !== yearRequestRef.current) return;
      console.error("Load year declarations error:", error);
      setYearChartData({
        outputSeries: Array(12).fill(0),
        salarySeries: Array(12).fill(0),
      });
    } finally {
      if (requestId === yearRequestRef.current) setYearLoading(false);
    }
  }, []);

  // Load Declarations, Working Hours & Salary Rates for selected Payroll Period and Project
  const loadDataForPeriod = useCallback(async (periodObj, projectId) => {
    const requestId = ++fetchRequestRef.current;
    if (!periodObj) {
      setDataLoading(false);
      setSalaries([]);
      setBoqDeclarations([]);
      return;
    }

    setDataLoading(true);

    try {
      const startDateStr = periodObj.startDate
        ? dayjs(periodObj.startDate).format("YYYY-MM-DD")
        : null;
      const endDateStr = periodObj.endDate
        ? dayjs(periodObj.endDate).format("YYYY-MM-DD")
        : null;

      // Build filter for PUN_Construction_Declaration
      const boqConditions = [{ status: { $in: ["CONFIRMED", "LOCKED"] } }];
      if (startDateStr && endDateStr) {
        boqConditions.push({
          declarationDate: {
            $dateBetween: [startDateStr, endDateStr],
          },
        });
      }
      if (projectId) {
        boqConditions.push({
          $or: [{ "masterDataApp.idProject": { $eq: Number(projectId) } }],
        });
      }

      // Build filter for PUN_Construction_Declaration_Non_BOQ
      const nonBoqConditions = [{ status: { $in: ["CONFIRMED", "LOCKED"] } }];
      if (startDateStr && endDateStr) {
        nonBoqConditions.push({
          declarationDate: {
            $dateBetween: [startDateStr, endDateStr],
          },
        });
      }
      if (projectId) {
        nonBoqConditions.push({
          $or: [
            { idProject: { $eq: Number(projectId) } },
            { "project.id": { $eq: Number(projectId) } },
          ],
        });
      }

      const pendingBoqConditions = [
        { status: { $eq: "PENDING" } },
        ...boqConditions.filter((condition) => !condition.status),
      ];
      const pendingNonBoqConditions = [
        { status: { $eq: "PENDING" } },
        ...nonBoqConditions.filter((condition) => !condition.status),
      ];

      // Build filter for PUN_Working_Hours
      const workingHoursConditions = [];
      if (startDateStr && endDateStr) {
        workingHoursConditions.push({
          workingDate: {
            $dateBetween: [startDateStr, endDateStr],
          },
        });
      }

      const [
        boqRes,
        nonBoqRes,
        pendingBoqRes,
        pendingNonBoqRes,
        workingHoursRes,
        salaryRatesRes,
      ] =
        await Promise.all([
          fetchAllPages(
            {
              url: `${CONSTRUCTION_DECLARATION_COLLECTION}:list`,
              method: "get",
              params: {
                sort: ["declarationDate", "-id"],
                fields: [
                  "id",
                  "declarationDate",
                  "productionAmount",
                  "status",
                  "createdAt",
                ],
                appends: [
                  "employeeWorkers",
                  "employeeWorkers.employee",
                  "employeeWorkers.employee.Position",
                  "employeeWorkers.employee.skillLevel",
                  "masterDataApp",
                  "masterDataApp.project",
                ],
                filter: JSON.stringify({ $and: boqConditions }),
              },
            },
            () => requestId === fetchRequestRef.current,
          ),
          fetchAllPages(
            {
              url: `${NON_BOQ_DECLARATION_COLLECTION}:list`,
              method: "get",
              params: {
                sort: ["declarationDate", "-id"],
                fields: [
                  "id",
                  "idProject",
                  "idConstructionCode",
                  "declarationDate",
                  "status",
                  "createdAt",
                  "quantity",
                  "unit",
                  "itemName",
                ],
                appends: [
                  "employeeWorkers",
                  "employeeWorkers.employee",
                  "employeeWorkers.employee.Position",
                  "employeeWorkers.employee.skillLevel",
                  "project",
                ],
                filter: JSON.stringify({ $and: nonBoqConditions }),
              },
            },
            () => requestId === fetchRequestRef.current,
          ),
          fetchAllPages(
            {
              url: `${CONSTRUCTION_DECLARATION_COLLECTION}:list`,
              method: "get",
              params: {
                sort: ["declarationDate", "-id"],
                fields: ["id", "declarationDate", "status", "createdAt"],
                appends: [
                  "employeeWorkers",
                  "employeeWorkers.employee",
                  "employeeWorkers.employee.Position",
                  "employeeWorkers.employee.skillLevel",
                  "masterDataApp",
                  "masterDataApp.project",
                ],
                filter: JSON.stringify({ $and: pendingBoqConditions }),
              },
            },
            () => requestId === fetchRequestRef.current,
          ),
          fetchAllPages(
            {
              url: `${NON_BOQ_DECLARATION_COLLECTION}:list`,
              method: "get",
              params: {
                sort: ["declarationDate", "-id"],
                fields: ["id", "idProject", "declarationDate", "status", "createdAt"],
                appends: [
                  "employeeWorkers",
                  "employeeWorkers.employee",
                  "employeeWorkers.employee.Position",
                  "employeeWorkers.employee.skillLevel",
                  "project",
                ],
                filter: JSON.stringify({ $and: pendingNonBoqConditions }),
              },
            },
            () => requestId === fetchRequestRef.current,
          ),
          fetchAllPages(
            {
              url: `${WORKING_HOURS_COLLECTION}:list`,
              method: "get",
              params: {
                sort: ["workingDate", "-id"],
                fields: [
                  "id",
                  "idEmployee",
                  "workingDate",
                  "workingHours",
                  "salaryCoefficient",
                  "dayType",
                ],
                appends: [
                  "employee",
                  "employee.Position",
                  "employee.skillLevel",
                ],
                filter: JSON.stringify(
                  workingHoursConditions.length > 0
                    ? { $and: workingHoursConditions }
                    : {},
                ),
              },
            },
            () => requestId === fetchRequestRef.current,
          ),
          fetchAllPages(
            {
              url: `${SALARY_RATES_COLLECTION}:list`,
              method: "get",
              params: {
                sort: ["id"],
                fields: ["id", "idSkillLevel", "rateType", "rate", "status"],
                appends: ["skillLevel"],
                filter: JSON.stringify(
                  {
                    $and: [
                      { rateType: { $eq: "SKILL_LEVEL" } },
                      { status: { $eq: "ACTIVE" } },
                    ],
                  },
                  () => requestId === fetchRequestRef.current,
                ),
              },
            },
            () => requestId === fetchRequestRef.current,
          ),
        ]);

      if (requestId !== fetchRequestRef.current) return;

      const fetchedBoq = boqRes;
      const fetchedNonBoq = nonBoqRes;
      const fetchedWorkingHours = workingHoursRes;
      const fetchedSalaryRates = salaryRatesRes;

      setBoqDeclarations(fetchedBoq);

      const workerSalaries = calculateWorkerSalaries(
        fetchedBoq,
        fetchedNonBoq,
        fetchedWorkingHours,
        fetchedSalaryRates,
        pendingBoqRes,
        pendingNonBoqRes,
      );
      setSalaries(workerSalaries);
    } catch (error) {
      console.error("Load data error:", error);
      if (requestId === fetchRequestRef.current) {
        message.error("Không thể tải dữ liệu.");
        setSalaries([]);
        setBoqDeclarations([]);
      }
    } finally {
      if (requestId === fetchRequestRef.current) {
        setDataLoading(false);
      }
    }
  }, []);

  // Load Payroll Periods
  const loadPayrollPeriods = useCallback(async () => {
    const requestId = ++periodRequestRef.current;
    try {
      setPeriodLoading(true);
      const response = await fetchFirstPage(
        {
          url: `${PAYROLL_PERIOD_COLLECTION}:list`,
          method: "get",
          params: {
            sort: ["-startDate", "-id"],
            fields: ["id", "name", "startDate", "endDate", "status"],
          },
        },
        () => requestId === periodRequestRef.current,
      );

      if (requestId !== periodRequestRef.current) return;
      const list = response;
      setPayrollPeriods(list);

      // Determine default payroll period for current month
      const todayStr = dayjs().format("YYYY-MM-DD");
      const currentMonthStr = dayjs().format("YYYY-MM");

      let defaultPeriod = list.find((p) => {
        if (!p.startDate || !p.endDate) return false;
        const start = dayjs(p.startDate).format("YYYY-MM-DD");
        const end = dayjs(p.endDate).format("YYYY-MM-DD");
        return todayStr >= start && todayStr <= end;
      });

      if (!defaultPeriod) {
        defaultPeriod = list.find(
          (p) =>
            p.startDate &&
            dayjs(p.startDate).format("YYYY-MM") === currentMonthStr,
        );
      }

      if (!defaultPeriod && list.length > 0) {
        defaultPeriod = list[0];
      }

      if (defaultPeriod) {
        form.setFieldsValue({
          payrollPeriodId: defaultPeriod.id,
          projectId: form.getFieldValue("projectId") ?? null,
        });
        loadDataForPeriod(
          defaultPeriod,
          form.getFieldValue("projectId") ?? null,
        );
      }
    } catch (error) {
      console.error("Load payroll periods error:", error);
      if (requestId === periodRequestRef.current)
        message.error("Không thể tải danh sách kỳ lương.");
    } finally {
      if (requestId === periodRequestRef.current) setPeriodLoading(false);
    }
  }, [form, loadDataForPeriod]);

  // Initial Load
  useEffect(() => {
    loadProjects();
    loadPayrollPeriods();
    loadYearData(null);
    return () => {
      fetchRequestRef.current += 1;
      projectRequestRef.current += 1;
      yearRequestRef.current += 1;
      periodRequestRef.current += 1;
      clearTimeout(projectSearchTimerRef.current);
    };
  }, [loadProjects, loadPayrollPeriods, loadYearData]);

  const handleProjectSearch = (value) => {
    if (projectSearchTimerRef.current) {
      clearTimeout(projectSearchTimerRef.current);
    }
    projectSearchTimerRef.current = setTimeout(() => {
      loadProjects(value);
    }, SEARCH_DEBOUNCE);
  };

  const handleValuesChange = (_, allValues) => {
    const { payrollPeriodId, projectId } = allValues;
    const periodObj = payrollPeriods.find(
      (p) => String(p.id) === String(payrollPeriodId),
    );
    loadDataForPeriod(periodObj, projectId);
    loadYearData(projectId);
  };

  const handleReset = () => {
    const todayStr = dayjs().format("YYYY-MM-DD");
    const currentMonthStr = dayjs().format("YYYY-MM");

    let defaultPeriod = payrollPeriods.find((p) => {
      if (!p.startDate || !p.endDate) return false;
      const start = dayjs(p.startDate).format("YYYY-MM-DD");
      const end = dayjs(p.endDate).format("YYYY-MM-DD");
      return todayStr >= start && todayStr <= end;
    });

    if (!defaultPeriod) {
      defaultPeriod = payrollPeriods.find(
        (p) =>
          p.startDate &&
          dayjs(p.startDate).format("YYYY-MM") === currentMonthStr,
      );
    }

    if (!defaultPeriod && payrollPeriods.length > 0) {
      defaultPeriod = payrollPeriods[0];
    }

    if (defaultPeriod) {
      form.setFieldsValue({
        payrollPeriodId: defaultPeriod.id,
        projectId: null,
      });
      loadDataForPeriod(defaultPeriod, null);
    } else {
      loadDataForPeriod(null, null);
    }
    loadYearData(null);
  };

  const handleRefresh = () => {
    const { payrollPeriodId, projectId } = form.getFieldsValue();
    const periodObj = payrollPeriods.find(
      (p) => String(p.id) === String(payrollPeriodId),
    );
    loadDataForPeriod(periodObj, projectId);
    loadYearData(projectId);
  };

  // Total BOQ Value from PUN_Construction_Declaration
  const totalBoqValue = useMemo(() => {
    let sum = 0;
    (boqDeclarations || []).forEach((item) => {
      sum += Number(item.productionAmount || 0);
    });
    return sum;
  }, [boqDeclarations]);

  // Calculate aggregated metrics over calculated worker salaries matching current filters
  const {
    top3Workers,
    totalBoqInstallation,
    totalNonBoqInstallation,
    totalInstallationValue,
    totalSalaryCost,
    avgOutputPerWorker,
  } = useMemo(() => {
    const sorted = [...(salaries || [])].sort(
      (a, b) =>
        Number(b.totalOutputValue || 0) - Number(a.totalOutputValue || 0),
    );
    const top3 = sorted.slice(0, 3);

    let boqInstSum = 0;
    let nonBoqInstSum = 0;
    let outputValSum = 0;
    let salaryCostSum = 0;

    (salaries || []).forEach((item) => {
      boqInstSum += Number(item.boqSalary || 0);
      nonBoqInstSum += Number(item.nonBoqSalary || 0);
      outputValSum += Number(item.totalOutputValue || 0);
      salaryCostSum += Number(item.totalIncome || 0);
    });

    const workerCount = salaries.length;
    const avgOutput = workerCount > 0 ? totalBoqValue / workerCount : 0;

    return {
      top3Workers: top3,
      totalBoqInstallation: boqInstSum,
      totalNonBoqInstallation: nonBoqInstSum,
      totalInstallationValue: outputValSum,
      totalSalaryCost: salaryCostSum,
      avgOutputPerWorker: avgOutput,
    };
  }, [salaries, totalBoqValue]);

  // Selected period display name
  const selectedProjectId = Form.useWatch("projectId", form);
  const selectedPeriodId = Form.useWatch("payrollPeriodId", form);
  const selectedPeriodObj = useMemo(() => {
    return payrollPeriods.find(
      (p) => String(p.id) === String(selectedPeriodId),
    );
  }, [selectedPeriodId, payrollPeriods]);

  const periodOptions = useMemo(() => {
    return payrollPeriods.map((p) => {
      return {
        value: p.id,
        label: p.name,
      };
    });
  }, [payrollPeriods]);

  const projectOptions = useMemo(() => {
    return (projects || []).map((p) => ({
      value: p.id,
      label: `${p.Project_definition || ""}${p.Name ? ` - ${p.Name}` : ""}`,
    }));
  }, [projects]);

  return (
    <Flex gap={16} vertical style={{ width: "100%" }}>
      {/* FILTER CARD */}
      <Card
        size="small"
        title={
          <Flex align="center" gap={8} style={{ padding: "8px 0" }}>
            <FilterOutlined style={{ fontSize: 18 }} />
            <Typography.Title level={5} style={{ margin: 0 }} strong>
              Bộ lọc tìm kiếm
            </Typography.Title>
          </Flex>
        }
        extra={
          <Flex align="center" gap={8} style={{ padding: "8px 0" }}>
            <Button icon={<ReloadOutlined />} onClick={handleReset}>
              Đặt lại
            </Button>
            <Button icon={<SyncOutlined />} onClick={handleRefresh}>
              Làm mới trang
            </Button>
          </Flex>
        }
        bordered
        style={{ width: "100%", borderRadius: 8 }}
      >
        <Form form={form} layout="vertical" onValuesChange={handleValuesChange}>
          <Flex gap={16} wrap align="center" style={{ width: "100%" }}>
            {/* KỲ LƯƠNG */}
            <Form.Item
              name="payrollPeriodId"
              label="Kỳ lương"
              style={{ flex: 1, maxWidth: 300, marginBottom: 0 }}
            >
              <Select
                placeholder="Chọn kỳ lương"
                style={{ width: "100%" }}
                loading={periodLoading}
                popupMatchSelectWidth={400}
                options={periodOptions}
              />
            </Form.Item>

            {/* DỰ ÁN */}
            <Form.Item
              name="projectId"
              label="Dự án"
              style={{ flex: 1, maxWidth: 300, marginBottom: 0 }}
            >
              <Select
                showSearch
                allowClear
                placeholder="Tất cả dự án"
                style={{ width: "100%" }}
                loading={projectLoading}
                filterOption={false}
                onSearch={handleProjectSearch}
                popupMatchSelectWidth={400}
                options={projectOptions}
                notFoundContent={projectLoading ? <Spin size="small" /> : null}
              />
            </Form.Item>
          </Flex>
        </Form>
      </Card>

      {/* TOP CARDS ROW */}
      <Flex gap={12} style={{ width: "100%" }}>
        {/* LEFT 1/4: TOP 3 WORKERS */}
        <div style={{ flex: "0 0 25%", maxWidth: "25%" }}>
          <Flex vertical gap={12}>
            <Top3WorkerCard records={top3Workers} loading={dataLoading} />
            <CardSummary
              title={
                <Flex align="start" gap={8}>
                  <div
                    style={{
                      width: 35,
                      height: 35,
                      flex: "none",
                      borderRadius: 10,
                      backgroundColor: "#dbffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: "1px 1px 2px rgba(91, 116, 122, 0.1)",
                    }}
                  >
                    <PieChartOutlined
                      style={{ fontSize: 20, color: "#13c2c2" }}
                    />
                  </div>
                  <Flex vertical>
                    <Typography.Title level={5} style={{ marginBottom: 0 }}>
                      Hiệu Suất Lắp Đặt
                    </Typography.Title>
                    <Typography.Text
                      type="secondary"
                      style={{ fontWeight: 400 }}
                    >
                      Tổng trị giá BOQ - Cost / Số lượng công nhân
                    </Typography.Text>
                  </Flex>
                </Flex>
              }
              value={formatCurrency(avgOutputPerWorker)}
              valueColor="#13c2c2"
              loading={dataLoading}
            />
          </Flex>
        </div>

        {/* RIGHT 3/4: 5 SUMMARY CARDS */}
        <div style={{ flex: 1 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, 1fr)",
              gap: "12px",
              height: "100%",
            }}
          >
            <CardSummary
              title="Tổng Trị giá BOQ - Cost"
              value={formatCurrency(totalBoqValue)}
              subtext="Tổng trị giá BOQ của công trình"
              valueColor="#1677ff"
              loading={dataLoading}
            />
            <CardSummary
              title="Tổng chi phí lương trong kỳ"
              value={formatCurrency(totalSalaryCost)}
              subtext="Thu nhập thực tế công nhân"
              valueColor="#52c41a"
              loading={dataLoading}
            />
            <CardSummary
              title="Tổng trị giá lắp đặt(BOQ)"
              value={formatCurrency(totalBoqInstallation)}
              subtext="Chi phí khoán BOQ"
              valueColor="#722ed1"
              loading={dataLoading}
            />
            <CardSummary
              title="Tổng trị giá lắp đặt(Non BOQ)"
              value={formatCurrency(totalNonBoqInstallation)}
              subtext="Chi phí phát sinh ngoài"
              valueColor="#fa8c16"
              loading={dataLoading}
            />
          </div>
        </div>
      </Flex>

      {/* CHARTS ROW (SIDE-BY-SIDE) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "16px",
          width: "100%",
        }}
      >
        <SalaryVsOutputYearChart
          yearData={yearChartData}
          loading={yearLoading}
        />

        <BoqVsNonBoqChart
          totalBoqInstallation={totalBoqInstallation}
          totalNonBoqInstallation={totalNonBoqInstallation}
          loading={dataLoading}
        />
      </div>

      {/* TABLE (TOP WORKERS BY TOTAL OUTPUT VALUE) */}
      <TopWorkersTable
        salaries={salaries}
        selectedPeriodName={selectedPeriodObj?.name}
        selectedPeriod={selectedPeriodObj}
        selectedProjectId={selectedProjectId}
        loading={dataLoading}
      />
    </Flex>
  );
};

// =========================================================
// CARD SUMMARY COMPONENT
// =========================================================

const CardSummary = ({
  title,
  value,
  subtext,
  valueColor = "#1f1f1f",
  loading,
}) => {
  return (
    <Card
      size="small"
      style={{
        borderRadius: 8,
        height: "100%",
        boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
      }}
    >
      <Spin spinning={loading}>
        <Flex
          vertical
          gap={4}
          justify="space-between"
          style={{ height: "100%", minHeight: 75 }}
        >
          <Typography.Title level={5} style={{ margin: 0 }}>
            {title}
          </Typography.Title>
          <Typography.Title
            level={3}
            style={{
              margin: 0,
              fontWeight: 800,
              color: valueColor,
              fontSize: 20,
            }}
          >
            {value}
          </Typography.Title>
          <Typography.Text
            type="secondary"
            style={{ fontSize: 11, color: "#8c8c8c" }}
          >
            {subtext}
          </Typography.Text>
        </Flex>
      </Spin>
    </Card>
  );
};

// =========================================================
// TOP 3 WORKERS CAROUSEL COMPONENT
// =========================================================

const Top3WorkerCard = ({ records = [], loading }) => {
  const carouselRef = useRef(null);

  useEffect(() => {
    carouselRef.current?.goTo(0, true);
  }, [records]);

  return (
    <Card
      size="small"
      style={{
        borderRadius: 8,
        height: "100%",
        background: "linear-gradient(135deg, #fffbe6 0%, #fff1b8 100%)",
        border: "1px solid #ffe58f",
        boxShadow: "0 2px 6px rgba(250, 173, 20, 0.15)",
      }}
    >
      <Spin spinning={loading}>
        <Carousel
          ref={carouselRef}
          autoplay={!loading && records.length > 1}
          autoplaySpeed={4000}
          infinite={records.length > 1}
          dots={records.length > 1}
          pauseOnHover
          pauseOnFocus
        >
          {(records.length ? records : [null]).map((record, index) => (
            <div key={record?.id ?? "empty"}>
              <Flex
                vertical
                gap={4}
                justify="space-between"
                style={{
                  height: "100%",
                  minHeight: 75,
                  paddingBottom: records.length > 1 ? 24 : 0,
                }}
              >
                <Flex align="center" gap={8}>
                  <div
                    style={{
                      color: "#ffffff",
                      backgroundColor: "#fa8c16",
                      borderRadius: "8px",
                      width: 32,
                      height: 32,
                      justifyContent: "center",
                      alignItems: "center",
                      display: "flex",
                      flexShrink: 0,
                    }}
                  >
                    <CrownOutlined style={{ fontSize: 18 }} />
                  </div>
                  <Typography.Text
                    style={{
                      color: "#d46b08",
                      fontSize: 11,
                      fontWeight: 800,
                      textTransform: "uppercase",
                      letterSpacing: "0.4px",
                    }}
                  >
                    {record ? `TOP ${index + 1}` : "TOP 3"} HIỆU SUẤT XUẤT SẮC
                    NHẤT
                  </Typography.Text>
                </Flex>

                <Typography.Title
                  level={2}
                  style={{
                    margin: "4px 0 0 0",
                    fontWeight: 800,
                    color: "#fa9f00ff",
                    overflowWrap: "anywhere",
                  }}
                >
                  {record
                    ? `${getEmployeeName(record)} (${getEmployeeCode(record)})`
                    : "Chưa có dữ liệu"}
                </Typography.Title>

                <Typography.Title
                  level={3}
                  style={{ fontWeight: 700, fontSize: 16 }}
                >
                  Trị giá lắp đặt:{" "}
                  <span style={{ color: "#389e0d", fontWeight: 800 }}>
                    {formatCurrency(record?.totalOutputValue || 0)}
                  </span>
                </Typography.Title>
              </Flex>
            </div>
          ))}
        </Carousel>
      </Spin>
    </Card>
  );
};

// =========================================================
// CHART 1: 12-MONTH YEARLY COMPARISON CHART COMPONENT
// =========================================================

function SalaryVsOutputYearChart({ yearData, loading }) {
  const chartRef = useRef(null);

  useEffect(() => {
    let chartInstance = null;
    let isMounted = true;

    async function initChart() {
      if (!chartRef.current) return;
      const echarts = await ctx.requireAsync("echarts@5/dist/echarts.min.js");
      if (!isMounted || !chartRef.current) return;

      chartInstance =
        echarts.getInstanceByDom(chartRef.current) ||
        echarts.init(chartRef.current);

      const months = Array.from({ length: 12 }, (_, i) => `Tháng ${i + 1}`);

      const outputData = yearData?.outputSeries || Array(12).fill(0);
      const salaryData = yearData?.salarySeries || Array(12).fill(0);

      const formatCompactNumber = (v) => {
        if (!v || v === 0) return "";
        if (v >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
        if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
        if (v >= 1e3) return `${(v / 1e3).toFixed(1)}k`;
        return `${v}`;
      };

      const option = {
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
          formatter: (params) => {
            if (!params || params.length === 0) return "";
            let res = `<strong>${params[0].name}</strong><br/>`;
            params.forEach((item) => {
              res += `${item.marker} ${item.seriesName}: <strong>${formatCurrency(item.value)}</strong><br/>`;
            });
            return res;
          },
        },
        legend: {
          top: 40,
          left: "center",
          icon: "rect",
          itemWidth: 12,
          itemHeight: 12,
          itemGap: 16,
          textStyle: { color: "#434343", fontSize: 12, fontWeight: 600 },
          data: ["Tổng Trị Giá BOQ - Cost", "Tổng Quỹ Lương Phải Trả"],
        },
        grid: {
          left: 50,
          right: 20,
          top: 80,
          bottom: 30,
          containLabel: true,
        },
        xAxis: {
          type: "category",
          data: months,
          axisLine: { lineStyle: { color: "#d9d9d9" } },
          axisTick: { alignWithLabel: true },
          axisLabel: {
            color: "#595959",
            fontSize: 11,
            rotate: 45,
            interval: 0, // luôn hiện tất cả nhãn
            hideOverlap: false, // không ẩn nhãn chồng nhau
          },
        },
        yAxis: {
          type: "value",
          axisLine: { show: false },
          splitLine: { lineStyle: { color: "#f0f0f0", type: "solid" } },
          axisLabel: {
            color: "#8c8c8c",
            fontSize: 11,
            formatter: (val) => `${(val / 1e6).toFixed(0)} tr`,
          },
        },
        series: [
          {
            name: "Tổng Trị Giá BOQ - Cost",
            type: "bar",
            barWidth: "28%",
            itemStyle: {
              color: "#1677ff",
              borderRadius: [2, 2, 0, 0],
            },
            label: {
              show: true,
              position: "top",
              color: "#1677ff",
              fontWeight: "bold",
              fontSize: 10,
              formatter: (params) => formatCompactNumber(params.value),
            },
            data: outputData,
          },
          {
            name: "Tổng Quỹ Lương Phải Trả",
            type: "bar",
            barWidth: "28%",
            itemStyle: {
              color: "#52c41a",
              borderRadius: [2, 2, 0, 0],
            },
            label: {
              show: true,
              position: "top",
              color: "#52c41a",
              fontWeight: "bold",
              fontSize: 10,
              formatter: (params) => formatCompactNumber(params.value),
            },
            data: salaryData,
          },
        ],
      };

      chartInstance.setOption(option, true);
    }

    initChart();

    const handleResize = () => {
      if (chartInstance) chartInstance.resize();
    };

    window.addEventListener("resize", handleResize);
  }, [yearData]);

  return (
    <Card
      size="small"
      title={
        <Flex
          justify="start"
          align="center"
          gap={10}
          style={{ padding: "12px 0" }}
        >
          <div
            style={{
              width: 35,
              height: 35,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 10,
              backgroundColor: "rgba(24, 144, 255, 0.1)",
            }}
          >
            <FundOutlined style={{ color: "#1890ff", fontSize: 20 }} />
          </div>
          <Flex vertical>
            <Typography.Title level={5} style={{ marginBottom: 0 }}>
              So sánh Tổng Chi Phí Lương Phải Trả vs Tổng Trị Giá BOQ - Cost
            </Typography.Title>
            <Typography.Text type="secondary" style={{ fontWeight: 400 }}>
              Trị giá BOQ - Cost theo tháng khai báo thi công đã xác nhận
            </Typography.Text>
          </Flex>
        </Flex>
      }
      styles={{
        body: {
          paddingTop: 0,
        },
      }}
    >
      <Spin spinning={loading}>
        <div ref={chartRef} style={{ width: "100%", height: 350 }} />
      </Spin>
    </Card>
  );
}

// =========================================================
// CHART 2: BOQ vs NON-BOQ DONUT CHART COMPONENT
// =========================================================

function BoqVsNonBoqChart({
  totalBoqInstallation,
  totalNonBoqInstallation,
  loading,
}) {
  const chartRef = useRef(null);

  useEffect(() => {
    let chartInstance = null;
    let isMounted = true;

    async function initChart() {
      if (!chartRef.current) return;
      const echarts = await ctx.requireAsync("echarts@5/dist/echarts.min.js");
      if (!isMounted || !chartRef.current) return;

      chartInstance =
        echarts.getInstanceByDom(chartRef.current) ||
        echarts.init(chartRef.current);

      const boqVal = totalBoqInstallation || 0;
      const nonBoqVal = totalNonBoqInstallation || 0;

      const formatValueText = (val) => {
        if (!val || val === 0) return "";
        if (val >= 1e9) return `${(val / 1e9).toFixed(1)}B`;
        if (val >= 1e6) return `${(val / 1e6).toFixed(1)}M`;
        return formatCurrency(val);
      };

      const option = {
        tooltip: {
          trigger: "item",
          formatter: (params) => {
            return (
              `<strong>${params.name}</strong><br/>` +
              `Giá trị: <strong>${formatCurrency(params.value)}</strong> (${params.percent}%)`
            );
          },
        },
        legend: {
          bottom: 10,
          left: "center",
          icon: "rect",
          itemWidth: 12,
          itemHeight: 12,
          itemGap: 24,
          textStyle: { color: "#434343", fontSize: 12, fontWeight: 600 },
          data: ["Trị Giá Lắp Đặt(BOQ)", "Trị Giá Lắp Đặt(Non BOQ)"],
        },
        series: [
          {
            name: "Cơ cấu Lương Khoán",
            type: "pie",
            radius: ["42%", "68%"],
            center: ["50%", "52%"],
            avoidLabelOverlap: true,
            itemStyle: {
              borderRadius: 4,
              borderColor: "#ffffff",
              borderWidth: 2,
            },
            label: {
              show: true,
              position: "inside",
              color: "#ffffff",
              fontWeight: "bold",
              fontSize: 11,
              formatter: (params) => {
                if (!params.value) return "";
                return `${formatValueText(params.value)}\n(${params.percent.toFixed(1)}%)`;
              },
            },
            labelLine: {
              show: false,
            },
            data: [
              {
                value: boqVal,
                name: "Trị Giá Lắp Đặt(BOQ)",
                itemStyle: { color: "#722ed1" },
              },
              {
                value: nonBoqVal,
                name: "Trị Giá Lắp Đặt(Non BOQ)",
                itemStyle: { color: "#fa8c16" },
              },
            ],
          },
        ],
      };

      chartInstance.setOption(option, true);
    }

    initChart();

    const handleResize = () => {
      if (chartInstance) chartInstance.resize();
    };

    window.addEventListener("resize", handleResize);
  }, [totalBoqInstallation, totalNonBoqInstallation]);

  return (
    <Card
      size="small"
      title={
        <Flex
          align="center"
          gap={4}
          justify="start"
          style={{ padding: "12px 0px" }}
        >
          <div
            style={{
              width: 35,
              height: 35,
              borderRadius: 10,
              backgroundColor: "#ffd4a6ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <PieChartOutlined style={{ fontSize: 20, color: "#e97900ff" }} />
          </div>
          <Flex vertical>
            <Typography.Title level={5} style={{ marginBottom: 0 }}>
              Cơ cấu Lương Khoán BOQ vs NON-BOQ
            </Typography.Title>
            <Typography.Text type="secondary" style={{ fontWeight: 400 }}>
              Phân bổ nguồn lương khoán thực hiện tại công trường
            </Typography.Text>
          </Flex>
        </Flex>
      }
      styles={{
        body: {
          padding: 0,
        },
      }}
    >
      <Spin spinning={loading}>
        <div ref={chartRef} style={{ width: "100%", height: 350 }} />
      </Spin>
    </Card>
  );
}

// =========================================================
// TOP WORKERS TABLE COMPONENT
// =========================================================

function TopWorkersTable({
  salaries,
  selectedPeriodName,
  selectedPeriod,
  selectedProjectId,
  loading,
}) {
  const [detailWorker, setDetailWorker] = useState(null);
  useEffect(() => {
    setDetailWorker(null);
  }, [salaries, selectedPeriod, selectedProjectId, loading]);
  const [exportLoading, setExportLoading] = useState(false);
  const sortedSalaries = useMemo(() => {
    const sorted = [...(salaries || [])].sort(
      (a, b) =>
        Number(b.totalOutputValue || 0) - Number(a.totalOutputValue || 0),
    );
    return sorted.map((worker, index) => ({ ...worker, rank: index + 1 }));
  }, [salaries]);

  const handleExportExcel = async () => {
    if (loading || exportLoading || !sortedSalaries.length) return;

    try {
      setExportLoading(true);
      const XLSX = await ctx.importAsync("xlsx@0.18.5");
      if (!XLSX) throw new Error("Không thể tải thư viện xuất Excel.");

      const excelRows = [
        ["BẢNG THỐNG KÊ CHI TIẾT LƯƠNG KHOÁN VÀ THU NHẬP CÔNG NHÂN"],
        [`Kỳ lương: ${selectedPeriodName || "-"}`],
        [],
        [
          "XẾP HẠNG",
          "TÊN NHÂN VIÊN",
          "MÃ NHÂN VIÊN",
          "CHỨC VỤ",
          "TAY NGHỀ",
          "NGÀY CÔNG",
          "TRỊ GIÁ LẮP ĐẶT(BOQ)",
          "TRỊ GIÁ LẮP ĐẶT(NON-BOQ)",
          "TRỊ GIÁ LẮP ĐẶT",
          "TRỊ GIÁ LĐ CHỜ DUYỆT",
          "LƯƠNG CHUẨN",
          "GT VƯỢT NS",
          "THU NHẬP SAU THƯỞNG",
        ],
        ...sortedSalaries.map((record, index) => [
          index + 1,
          getEmployeeName(record),
          String(record.employeeCode || "-"),
          record.position || "CÔNG NHÂN",
          record.skillLevel || "THỢ",
          Number(record.workingDays || 0),
          Number(record.boqSalary || 0),
          Number(record.nonBoqSalary || 0),
          Number(record.totalOutputValue || 0),
          Number(record.pendingOutputValue || 0),
          Number(record.standardSalary || 0),
          Number(record.productivityBonus || 0),
          Number(record.totalIncome || 0),
        ]),
      ];

      const worksheet = XLSX.utils.aoa_to_sheet(excelRows);
      worksheet["!cols"] = [10, 28, 18, 20, 18, 14, 24, 28, 24, 24, 24, 24, 28].map(
        (wch) => ({ wch }),
      );
      worksheet["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 12 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 12 } },
      ];
      worksheet["!autofilter"] = { ref: `A4:M${excelRows.length}` };
      for (let row = 4; row < excelRows.length; row++) {
        for (let col = 5; col < 13; col++) {
          const cell = worksheet[XLSX.utils.encode_cell({ r: row, c: col })];
          cell.z = col === 5 ? "0.00" : '#,##0.00"đ"';
        }
      }

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "LUONG_CONG_NHAN");
      XLSX.writeFile(
        workbook,
        `LUONG_CONG_NHAN_${dayjs().format("YYYY-MM-DD_HH-mm-ss")}.xlsx`,
      );
      message.success("Xuất file Excel thành công!");
    } catch (error) {
      console.error("Export worker salaries error:", error);
      message.error("Không thể xuất file Excel. Vui lòng thử lại.");
    } finally {
      setExportLoading(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        title: "XẾP HẠNG",
        key: "rank",
        align: "center",
        width: 80,
        render: (_, record) => {
          const ranks = [
            { emoji: "🥇", bg: "#fffbe6", border: "#ffe58f", text: "#d46b08" }, // Top 1: Vàng
            { emoji: "🥈", bg: "#f5f5f5", border: "#d9d9d9", text: "#595959" }, // Top 2: Bạc
            { emoji: "🥉", bg: "#fff7e6", border: "#ffd591", text: "#d46b08" }, // Top 3: Đồng
          ];

          const currentRank = ranks[record.rank - 1] || null;

          return (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                padding: "2px 8px",
                minWidth: 42,
                height: 26,
                borderRadius: 13,
                background: currentRank?.bg || "#d9d9d9",
                border: `1px solid ${currentRank?.border || "#b5b5b5ff"}`,
                color: currentRank?.text || "rgba(61, 61, 61, 1)",
                fontWeight: 800,
                fontSize: 12,
                lineHeight: 1,
              }}
            >
              {currentRank ? (
                <span style={{ fontSize: 13 }}>{currentRank.emoji}</span>
              ) : null}
              <span>{record.rank}</span>
            </div>
          );
        },
      },
      {
        title: "TÊN NHÂN VIÊN",
        key: "employeeName",
        minWidth: 150,
        fixed: "left",
        render: (_, record) => (
          <Flex vertical>
            <Typography.Text strong style={{ fontSize: 13, color: "#1f1f1f" }}>
              {getEmployeeName(record)}
            </Typography.Text>
            <Typography.Text type="secondary">
              {record.employeeCode}
            </Typography.Text>
          </Flex>
        ),
      },
      {
        title: "CHỨC VỤ/TAY NGHỀ",
        key: "position",
        align: "center",
        width: 160,
        render: (_, record) => (
          <Flex vertical align="start" justify="start" gap={8}>
            <span>
              Chức vụ: <Tag color="blue">{record.position || "CÔNG NHÂN"}</Tag>
            </span>
            <span>
              Tay nghề:{" "}
              <Tag color={record.skillLevel === "THỢ" ? "blue" : "default"}>
                {record.skillLevel || "THỢ"}
              </Tag>
            </span>
          </Flex>
        ),
      },
      {
        title: "NGÀY CÔNG",
        key: "workingDays",
        align: "right",
        width: 80,
        render: (_, record) => (
          <Typography.Text strong style={{ fontSize: 13, color: "#1f1f1f" }}>
            {Number(record.workingDays || 0).toFixed(2)}
          </Typography.Text>
        ),
      },
      {
        title: "TRỊ GIÁ LẮP ĐẶT(BOQ)",
        key: "boqSalary",
        align: "right",
        width: 100,
        render: (_, record) => (
          <span style={{ fontSize: 13, color: "#434343" }}>
            {formatCurrency(record.boqSalary)}
          </span>
        ),
      },
      {
        title: "TRỊ GIÁ LẮP ĐẶT(NON-BOQ)",
        key: "nonBoqSalary",
        align: "right",
        width: 100,
        render: (_, record) => (
          <span style={{ fontSize: 13, color: "#434343" }}>
            {formatCurrency(record.nonBoqSalary)}
          </span>
        ),
      },
      {
        title: "TRỊ GIÁ LẮP ĐẶT",
        key: "totalOutputValue",
        align: "right",
        width: 100,
        render: (_, record) => (
          <Typography.Text strong style={{ color: "#722ed1", fontSize: 13 }}>
            {formatCurrency(record.totalOutputValue)}
          </Typography.Text>
        ),
      },
      {
        title: "TRỊ GIÁ LĐ CHỜ DUYỆT",
        key: "pendingOutputValue",
        align: "right",
        width: 140,
        render: (_, record) => (
          <Typography.Text strong style={{ color: "#fa8c16", fontSize: 13 }}>
            {formatCurrency(record.pendingOutputValue)}
          </Typography.Text>
        ),
      },
      {
        title: "LƯƠNG CHUẨN",
        key: "standardSalary",
        align: "right",
        width: 120,
        render: (_, record) => (
          <span style={{ fontSize: 13, color: "#595959" }}>
            {formatCurrency(record.standardSalary)}
          </span>
        ),
      },
      {
        title: "GT VƯỢT NS",
        key: "productivityBonus",
        align: "right",
        width: 100,
        render: (_, record) => (
          <Typography.Text strong style={{ color: "#52c41a", fontSize: 13 }}>
            {record.productivityBonus > 0
              ? `+${formatCurrency(record.productivityBonus).replace("đ", "").trim()}đ`
              : "0đ"}
          </Typography.Text>
        ),
      },
      {
        title: "THU NHẬP SAU THƯỞNG",
        key: "totalIncome",
        align: "right",
        width: 100,
        fixed: "right",
        render: (_, record) => (
          <Typography.Text strong style={{ color: "#52c41a", fontSize: 13 }}>
            {formatCurrency(record.totalIncome)}
          </Typography.Text>
        ),
      },
      {
        title: "",
        key: "details",
        width: 50,
        fixed: "right",
        align: "center",
        render: (_, record) => (
          <Tooltip title="Xem chi tiết">
            <Button
              type="link"
              icon={<EyeOutlined />}
              aria-label={`Xem chi tiết ${record.employeeName}`}
              onClick={() => setDetailWorker(record)}
            />
          </Tooltip>
        ),
      },
    ],
    [],
  );

  return (
    <Card
      title={
        <Flex align="center" gap={4} style={{ padding: "12px 0" }}>
          <div
            style={{
              width: 35,
              height: 35,
              borderRadius: 10,
              backgroundColor: "#fdb100ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginRight: 12,
            }}
          >
            <DollarOutlined style={{ fontSize: 24, color: "#fff" }} />
          </div>
          <Flex vertical>
            <Typography.Title level={5} style={{ margin: 0 }}>
              Bảng thống kê chi tiết lương khoán và thu nhập công nhân
            </Typography.Title>
            <Typography.Text type="secondary">
              {selectedPeriodName ? `${selectedPeriodName.toUpperCase()}` : ""}
            </Typography.Text>
          </Flex>
        </Flex>
      }
      extra={
        <Flex align="center" gap={12}>
          <Button
            icon={<CloudDownloadOutlined />}
            onClick={handleExportExcel}
            loading={exportLoading}
            disabled={loading || !sortedSalaries.length}
            style={{
              backgroundColor: "#029b16ff",
              color: "white",
              borderColor: "#029b16ff",
            }}
          >
            Xuất Excel
          </Button>
        </Flex>
      }
    >
      <Table
        dataSource={sortedSalaries}
        columns={columns}
        loading={loading}
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          showTotal: (total) => `Total ${total} items`,
        }}
        size="small"
        bordered
        rowKey="id"
        scroll={{ x: "max-content" }}
      />
      <WorkerDetailModal
        worker={detailWorker}
        period={selectedPeriod}
        projectId={selectedProjectId}
        onClose={() => setDetailWorker(null)}
      />
    </Card>
  );
}

function WorkerDetailModal({ worker, period, projectId, onClose }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!worker) return;
    let cancelled = false;
    setRows([]);
    setError(null);
    setLoading(true);

    const loadAll = async (collection, fields, filter) => {
      const result = [];
      let page = 1;
      while (!cancelled) {
        const response = await ctx.request({
          url: `${collection}:list`,
          method: "get",
          params: {
            page,
            pageSize: PAGE_SIZE,
            sort: ["id"],
            fields,
            filter: JSON.stringify(filter),
          },
        });
        if (cancelled) return [];
        const data = getResponseData(response);
        if (!Array.isArray(data))
          throw new Error("Dữ liệu trả về không hợp lệ.");
        result.push(...data);
        const total =
          response?.data?.meta?.count ?? response?.data?.meta?.total;
        const meta = response?.data?.meta;
        if (typeof meta?.hasNext === "boolean" || meta?.totalPage != null) {
          if (!hasNextPage(meta, page)) break;
          page += 1;
          continue;
        }
        if (
          !data.length ||
          (total != null
            ? result.length >= Number(total)
            : data.length < PAGE_SIZE)
        )
          break;
        page += 1;
      }
      return result;
    };

    const load = async () => {
      try {
        if (
          !period?.startDate ||
          !period?.endDate ||
          !dayjs(period.startDate).isValid() ||
          !dayjs(period.endDate).isValid() ||
          dayjs(period.startDate).isAfter(dayjs(period.endDate))
        ) {
          throw new Error("Kỳ lương chưa có khoảng ngày hợp lệ.");
        }
        const dailyWorks = await loadAll(
          "PUN_Employee_Daily_Work",
          ["id", "workDate", "idEmployee"],
          {
            idEmployee: { $eq: worker.id },
            workDate: {
              $dateBetween: [
                dayjs(period.startDate).format("YYYY-MM-DD"),
                dayjs(period.endDate).format("YYYY-MM-DD"),
              ],
            },
          },
        );
        const dates = new Map(
          dailyWorks.map((row) => [String(row.id), row.workDate]),
        );
        const ids = [...dates.keys()];
        const details = [];
        // Gộp ID theo lô, tránh một request cho mỗi ngày công.
        for (
          let offset = 0;
          offset < ids.length && !cancelled;
          offset += PAGE_SIZE
        ) {
          details.push(
            ...(await loadAll(
              "PUN_Employee_Daily_Work_Detail_Data",
              [
                "id",
                "idDailyWork",
                "itemName",
                "projectName",
                "projectId",
                "projectCode",
                "areaName",
                "actualTotalAmount",
              ],
              {
                idDailyWork: { $in: ids.slice(offset, offset + PAGE_SIZE) },
                ...(normalizeId(projectId) !== null
                  ? { projectId: { $eq: projectId } }
                  : {}),
              },
            )),
          );
        }
        if (!cancelled)
          setRows(
            details.map((row) => ({
              ...row,
              workDate: dates.get(String(row.idDailyWork)),
            })),
          );
      } catch (error) {
        if (!cancelled)
          setError(error.message || "Không thể tải chi tiết hạng mục.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [worker, period, projectId]);

  const amounts = [
    ["Trị giá lắp đặt BOQ", "boqSalary", "#000000"],
    ["Trị giá lắp đặt Non-BOQ", "nonBoqSalary", "#000000"],
    ["Tổng trị giá lắp đặt", "totalOutputValue", "#722ed1"],
    ["Lương chuẩn", "standardSalary", "#000000"],
    ["Giá trị vượt năng suất", "productivityBonus", "#52c41a"],
    ["Thu nhập sau thưởng", "totalIncome", "#52c41a"],
  ];
  const columns = [
    {
      title: "Dự án / Hạng mục",
      dataIndex: "itemName",
      render: (value, record) =>
        record.isParent ? (
          <Typography.Text strong style={{ color: "#1677ff" }}>
            {value} ({record.children.length} hạng mục)
          </Typography.Text>
        ) : (
          value
        ),
    },
    {
      title: "Ngày công",
      dataIndex: "workDate",
      width: 120,
      render: (value, record) =>
        record.isParent
          ? null
          : value
            ? dayjs(value).format("DD/MM/YYYY")
            : "-",
    },
    { title: "Khu vực", dataIndex: "areaName" },
    {
      title: "Trị giá lắp đặt",
      dataIndex: "actualTotalAmount",
      align: "right",
      width: 150,
      render: (value, record) => (
        <Typography.Text
          strong={record.isParent}
          style={{
            color: record.isParent ? "#722ed1" : "#52c41a",
          }}
        >
          {formatCurrency(value)}
        </Typography.Text>
      ),
    },
  ];
  const total = rows.reduce(
    (sum, row) => sum + (Number(row.actualTotalAmount) || 0),
    0,
  );
  const projectGroups = useMemo(() => {
    const groups = new Map();
    rows.forEach((row) => {
      const key =
        normalizeId(row.projectId) ?? String(row.projectName || "").trim();
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          name: row.projectName || row.projectCode || "Chưa có dự án",
          rows: [],
          total: 0,
        });
      }
      const group = groups.get(key);
      group.rows.push(row);
      group.total += Number(row.actualTotalAmount) || 0;
    });
    return [...groups.values()].map((group) => ({
      key: `project:${group.key}`,
      isParent: true,
      itemName: group.name,
      actualTotalAmount: group.total,
      children: group.rows.map((row) => ({
        ...row,
        key: `detail:${row.id}`,
        isParent: false,
      })),
    }));
  }, [rows]);

  return (
    <Modal
      open={!!worker}
      onCancel={onClose}
      footer={null}
      width={1000}
      title={`Chi tiết thu nhập — ${worker?.employeeName || ""}`}
    >
      <Flex vertical gap={12}>
        <Typography.Paragraph>{period?.name}</Typography.Paragraph>
        <Descriptions layout="vertical" size="small" column={{ xs: 1, sm: 2 }}>
          {amounts.map(([label, key, color]) => (
            <Descriptions.Item key={key} label={label}>
              <Typography.Text strong style={{ color }}>
                {formatCurrency(worker?.[key])}
              </Typography.Text>
            </Descriptions.Item>
          ))}
        </Descriptions>
        <Card title="Chi tiết ngày công theo dự án/hạng mục ">
          {error ? (
            <Alert type="error" showIcon message={error} />
          ) : (
            <Table
              key={`${worker?.id}-${period?.id}-${loading}`}
              rowKey="key"
              columns={columns}
              dataSource={projectGroups}
              loading={loading}
              size="small"
              bordered
              scroll={{ x: 750 }}
              pagination={{ defaultPageSize: 10, showSizeChanger: true }}
              expandable={{ defaultExpandAllRows: false }}
              onRow={(record) => ({
                style: {
                  backgroundColor: record.isParent ? "#ffffff" : "#fafafa",
                },
              })}
              locale={{
                emptyText: "Không có dự án/hạng mục trong kỳ lương này.",
              }}
              footer={() =>
                loading ? (
                  "Đang tải..."
                ) : (
                  <Typography.Text strong style={{ color: "#722ed1" }}>
                    Tổng trị giá lắp đặt: {formatCurrency(total)}
                  </Typography.Text>
                )
              }
            />
          )}
        </Card>
      </Flex>
    </Modal>
  );
}

// =========================================================
// RENDER
// =========================================================

ctx.render(<App />);
