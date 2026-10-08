const { React, antd, antdIcons, dayjs: ctxDayjs } = ctx.libs;

const {
  Form,
  Select,
  DatePicker,
  Input,
  InputNumber,
  Button,
  Typography,
  message,
  Modal,
  Spin,
  Flex,
  Tag,
  Table,
  Tooltip,
} = antd;

const {
  SaveOutlined,
  PlusOutlined,
  CloseOutlined,
  SearchOutlined,
  CheckOutlined,
  ReloadOutlined,
} = antdIcons;

const { useState, useEffect, useMemo, useRef } = React;

const dayjs = ctxDayjs || window.dayjs;

// =========================================================
// CONFIG
// =========================================================

const DECLARATION_COLLECTION = "PUN_Construction_Declaration_Non_BOQ";

const PROJECT_COLLECTION = "MD_Project";

const AREA_COLLECTION = "PUN_Areas";

const EMPLOYEE_COLLECTION = "PUN_Employees";

const DECLARATION_WORKER_COLLECTION =
  "PUN_Construction_Declaration_Non_BOQ_Workers";

const PROJECT_EMPLOYEE_COLLECTION = "PUN_Employee_MDProjects";

const PROCESS_TYPE_COLLECTION = "PUN_Process_Types";

const PAYROLL_PERIOD_COLLECTION = "PUN_Payroll_Periods";

const CONSTRUCTION_CODE_COLLECTION = "PUN_Construction_Codes";

const WORKING_HOURS_COLLECTION = "PUN_Working_Hours";

const DECLARATION_TYPE = "NON_BOQ";

const PAGE_SIZE = 200;

// =========================================================
// HELPER
// =========================================================

const toNumber = (value) => {
  if (value === null || value === undefined || value === "") {
    return 0;
  }

  const number = Number(value);

  return Number.isNaN(number) ? 0 : number;
};

// ---------------------------------------------------------
// ROUND 2
// ---------------------------------------------------------

const roundTo2 = (value) => {
  const number = toNumber(value);

  return Math.round((number + Number.EPSILON) * 100) / 100;
};

// ---------------------------------------------------------
// FORMAT CURRENCY
// ---------------------------------------------------------

const formatCurrency = (value) => {
  if (value === null || value === undefined || value === "") {
    return "";
  }

  const number = toNumber(value);

  return number.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
};

// ---------------------------------------------------------
// GET RELATION ID
// ---------------------------------------------------------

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

const getRelationId = (value) => {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "object") {
    return value.id;
  }

  return value;
};

// =========================================================
// GET EMPLOYEE UNIT PRICE
// =========================================================

const getEmployeeUnitPrice = (employee) => {
  if (!employee) {
    return 0;
  }

  const value = employee.unitPrice;

  if (value && typeof value === "object") {
    return toNumber(
      value.unitPrice ?? value.value ?? value.amount ?? value.price ?? 0,
    );
  }

  return toNumber(value);
};

// =========================================================
// GET SALARY COEFFICIENT
// =========================================================

const getSalaryCoefficient = (employeeId, workingHoursList = []) => {
  const normalizedEmployeeId = Number(employeeId);

  if (!Number.isFinite(normalizedEmployeeId) || normalizedEmployeeId <= 0) {
    return 1;
  }

  const attendance = workingHoursList.find(
    (item) => Number(getRelationId(item.idEmployee)) === normalizedEmployeeId,
  );

  const coefficient = toNumber(attendance?.salaryCoefficient);

  return coefficient > 0 ? coefficient : 1;
};

// =========================================================
// GET ATTENDANCE INFO
// =========================================================

const getEmployeeAttendance = (employeeId, workingHoursList = []) => {
  const normalizedEmployeeId = Number(employeeId);

  if (!Number.isFinite(normalizedEmployeeId) || normalizedEmployeeId <= 0) {
    return null;
  }

  return (
    workingHoursList.find(
      (item) => Number(getRelationId(item.idEmployee)) === normalizedEmployeeId,
    ) || null
  );
};

// =========================================================
// GET RECORD ID FROM URL
// =========================================================

const getRecordIdFromUrl = () => {
  try {
    const pathname = window.location.pathname;

    // -------------------------------------------------
    // CASE 1: /filterbytk/123
    // -------------------------------------------------

    const filterMatch = pathname.match(/\/filterbytk\/([^/]+)/);

    if (filterMatch && filterMatch[1]) {
      const value = filterMatch[1];

      return Number.isNaN(Number(value)) ? value : Number(value);
    }

    // -------------------------------------------------
    // CASE 2: last URL segment
    // -------------------------------------------------

    const parts = pathname.split("/").filter(Boolean);

    const lastPart = parts[parts.length - 1];

    if (lastPart) {
      return Number.isNaN(Number(lastPart)) ? lastPart : Number(lastPart);
    }

    return null;
  } catch (error) {
    console.error("Get record id from URL error:", error);

    return null;
  }
};

// =========================================================
// APP
// =========================================================

const App = () => {
  // =====================================================
  // FORM
  // =====================================================

  const [form] = Form.useForm();
  const areasSearchRef = useRef({ timer: null, request: 0 });
  const areasCacheRef = useRef(new Map());
  const processTypesSearchRef = useRef({ timer: null, request: 0 });
  const processTypesCacheRef = useRef(new Map());
  const constructionCodesSearchRef = useRef({ timer: null, request: 0 });
  const constructionCodesCacheRef = useRef(new Map());

  // =====================================================
  // RECORD
  // =====================================================

  const recordId = useMemo(() => getRecordIdFromUrl(), []);

  // =====================================================
  // STATE
  // =====================================================

  const [loading, setLoading] = useState(true);

  const [editRecord, setEditRecord] = useState(null);

  const [projects, setProjects] = useState([]);

  const [projectLoading, setProjectLoading] = useState(false);

  const [areas, setAreas] = useState([]);

  const [areaLoading, setAreaLoading] = useState(false);

  const [processTypes, setProcessTypes] = useState([]);

  const [processTypeLoading, setProcessTypeLoading] = useState(false);

  const [constructionCodes, setConstructionCodes] = useState([]);

  const [constructionCodeLoading, setConstructionCodeLoading] = useState(false);

  const [employees, setEmployees] = useState([]);
  const [eligibleEmployeeIds, setEligibleEmployeeIds] = useState([]);
  const [employeePageRows, setEmployeePageRows] = useState([]);
  const [employeePage, setEmployeePage] = useState(1);
  const [employeeTotal, setEmployeeTotal] = useState(0);
  const employeeEligibilityRequestRef = useRef(0);
  const employeePageRequestRef = useRef(0);
  const EMPLOYEE_PAGE_SIZE = 10;
  const [employeeSelectAllLoading, setEmployeeSelectAllLoading] =
    useState(false);
  const employeeSelectAllBusyRef = useRef(false);

  const [draftEmployeeIds, setDraftEmployeeIds] = useState([]);
  const [searchEmployeeText, setSearchEmployeeText] = useState("");

  const [employeeLoading, setEmployeeLoading] = useState(false);

  const [declarationWorkers, setDeclarationWorkers] = useState([]);

  const [workingHours, setWorkingHours] = useState([]);

  const [selectedProject, setSelectedProject] = useState(null);

  const [selectedArea, setSelectedArea] = useState(null);

  // =====================================================
  // EMPLOYEE MODAL
  // =====================================================

  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);

  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);

  // =====================================================
  // GET EMPLOYEE
  // =====================================================

  const getEmployeeById = (employeeId) => {
    return employees.find(
      (employee) => Number(employee.id) === Number(employeeId),
    );
  };

  // =====================================================
  // CALCULATE EMPLOYEE AMOUNTS
  //
  // Công thức:
  //
  // Thành tiền NV =
  // Đơn giá × Số công/người × Hệ số chấm công
  //
  // =====================================================

  const calculateEmployeeAmounts = (
    totalWorkDays,
    employeeIds,
    workingHoursList = workingHours,
  ) => {
    const normalizedEmployeeIds = [
      ...new Set(
        (employeeIds || [])
          .map((id) => Number(id))
          .filter((id) => !Number.isNaN(id) && id > 0),
      ),
    ];

    const employeeCount = normalizedEmployeeIds.length;

    if (employeeCount === 0) {
      return {
        workDaysPerEmployee: 0,
        employees: [],
        totalAmount: 0,
      };
    }

    const normalizedTotalWorkDays = toNumber(totalWorkDays);

    const workDaysPerEmployee = normalizedTotalWorkDays / employeeCount;

    const employeeData = normalizedEmployeeIds.map((employeeId) => {
      const employee = getEmployeeById(employeeId);

      const unitPrice = getEmployeeUnitPrice(employee);

      const attendance = getEmployeeAttendance(employeeId, workingHoursList);

      const salaryCoefficient = getSalaryCoefficient(
        employeeId,
        workingHoursList,
      );

      // -------------------------------------
      // Thành tiền theo hệ số
      // -------------------------------------

      const rawAmount = unitPrice * workDaysPerEmployee * salaryCoefficient;

      return {
        employeeId,

        employee,

        unitPrice,

        workDays: workDaysPerEmployee,

        salaryCoefficient,

        dayType: attendance?.dayType || "NORMAL",

        workingHours: toNumber(attendance?.workingHours),

        rawAmount,
      };
    });

    // -------------------------------------------------
    // Tổng tiền
    // -------------------------------------------------

    const totalAmount = roundTo2(
      employeeData.reduce((total, item) => total + toNumber(item.rawAmount), 0),
    );

    // -------------------------------------------------
    // Phân bổ phần lẻ cho nhân viên cuối
    // -------------------------------------------------

    let allocatedAmount = 0;

    const employeesWithAmount = employeeData.map((item, index) => {
      let amount;

      if (index === employeeData.length - 1) {
        amount = roundTo2(totalAmount - allocatedAmount);
      } else {
        amount = roundTo2(item.rawAmount);
      }

      allocatedAmount = roundTo2(allocatedAmount + amount);

      return {
        ...item,
        amount,
      };
    });

    return {
      workDaysPerEmployee,

      employees: employeesWithAmount,

      totalAmount,
    };
  };

  // =====================================================
  // CALCULATE DECLARATION VALUES
  // =====================================================

  const calculateDeclarationValues = (values, employeeIds = []) => {
    const totalWorkDays = roundTo2(values?.workingHours);

    const calculation = calculateEmployeeAmounts(
      totalWorkDays,
      employeeIds,
      workingHours,
    );

    return {
      workingHours: totalWorkDays,

      workDaysPerEmployee: calculation.workDaysPerEmployee,

      employeeAmounts: calculation.employees,

      totalAmount: calculation.totalAmount,
    };
  };

  // =====================================================
  // RECALCULATE FORM
  // =====================================================

  const recalculateFormValues = (employeeIds = selectedEmployeeIds) => {
    const values = form.getFieldsValue();

    const calculated = calculateDeclarationValues(values, employeeIds);

    form.setFieldsValue({
      totalAmount: calculated.totalAmount,
    });
  };

  // =====================================================
  // FORM CHANGE
  // =====================================================

  const handleValuesChange = (changedValues, allValues) => {
    if (Object.prototype.hasOwnProperty.call(changedValues, "workingHours")) {
      const calculated = calculateDeclarationValues(
        allValues,
        selectedEmployeeIds,
      );

      form.setFieldsValue({
        totalAmount: calculated.totalAmount,
      });
    }
  };

  // =====================================================
  // LOAD CONSTRUCTION CODES
  // =====================================================

  const loadConstructionCodes = async (keyword = "") => {
    const requestId = ++constructionCodesSearchRef.current.request;
    const isCurrent = () =>
      requestId === constructionCodesSearchRef.current.request;
    try {
      setConstructionCodeLoading(true);

      const data = await fetchFirstPage(
        {
          url: `${CONSTRUCTION_CODE_COLLECTION}:list`,
          method: "get",
          params: {
            filter: keyword.trim()
              ? JSON.stringify({
                  $or: [{ code: { $includes: keyword.trim() } }],
                })
              : undefined,
            sort: ["code"],
            fields: ["id", "code"],
          },
        },
        isCurrent,
      );

      if (!isCurrent()) return [];
      data.forEach((item) =>
        constructionCodesCacheRef.current.set(String(item.id), item),
      );
      setConstructionCodes(data);

      return data;
    } catch (error) {
      if (!isCurrent()) return [];
      console.error("Load construction codes error:", error);

      setConstructionCodes([]);

      return [];
    } finally {
      if (isCurrent()) setConstructionCodeLoading(false);
    }
  };

  // Dự án bị khóa: dùng relation của bản ghi, chỉ tải theo ID nếu thiếu.
  const loadProject = async (projectId, project) => {
    if (!projectId) {
      setProjects([]);
      return;
    }
    if (project && Number(project.id) === Number(projectId)) {
      setProjects([{ ...project, id: Number(projectId) }]);
      return;
    }
    try {
      setProjectLoading(true);
      const response = await ctx.request({
        url: `${PROJECT_COLLECTION}:get`,
        method: "get",
        params: {
          filterByTk: projectId,
          fields: ["id", "Project_definition", "Name"],
        },
      });
      const data = response?.data?.data || response?.data;
      setProjects(data?.id ? [{ ...data, id: Number(projectId) }] : []);
    } catch (error) {
      console.error("Load project error:", error);
      setProjects([]);
    } finally {
      setProjectLoading(false);
    }
  };

  // =========================================================
  // LOAD AREAS BY PROJECT
  // =========================================================

  const loadAreas = async (projectId, keyword = "") => {
    const requestId = ++areasSearchRef.current.request;
    const isCurrent = () => requestId === areasSearchRef.current.request;
    if (!projectId) {
      setAreas([]);

      return [];
    }

    try {
      setAreaLoading(true);

      const data = await fetchFirstPage(
        {
          url: `${AREA_COLLECTION}:list`,

          method: "get",

          params: {
            sort: ["fullName"],

            fields: ["id", "fullName", "f_IDProject"],

            filter: JSON.stringify({
              fullName: { $includes: keyword.trim() },
              f_IDProject: {
                $eq: Number(projectId),
              },
            }),
          },
        },
        isCurrent,
      );

      if (!isCurrent()) return [];
      data.forEach((item) => areasCacheRef.current.set(String(item.id), item));
      setAreas(data);

      return data;
    } catch (error) {
      if (!isCurrent()) return [];
      console.error("Load areas by project error:", error);

      setAreas([]);

      return [];
    } finally {
      if (isCurrent()) setAreaLoading(false);
    }
  };

  // =====================================================
  // LOAD PROCESS TYPES
  // =====================================================

  const loadProcessTypes = async (keyword = "") => {
    const requestId = ++processTypesSearchRef.current.request;
    const isCurrent = () => requestId === processTypesSearchRef.current.request;
    try {
      setProcessTypeLoading(true);

      const data = await fetchFirstPage(
        {
          url: `${PROCESS_TYPE_COLLECTION}:list`,
          method: "get",
          params: {
            filter: keyword.trim()
              ? JSON.stringify({
                  $or: [
                    { code: { $includes: keyword.trim() } },
                    { name: { $includes: keyword.trim() } },
                  ],
                })
              : undefined,
            sort: ["name"],
            fields: ["id", "name"],
          },
        },
        isCurrent,
      );

      if (!isCurrent()) return [];
      data.forEach((item) =>
        processTypesCacheRef.current.set(String(item.id), item),
      );
      setProcessTypes(data);

      return data;
    } catch (error) {
      if (!isCurrent()) return [];
      console.error("Load process types error:", error);

      setProcessTypes([]);

      return [];
    } finally {
      if (isCurrent()) setProcessTypeLoading(false);
    }
  };

  // =====================================================
  // LOAD WORKING HOURS
  //
  // Lấy danh sách nhân viên có chấm công
  // theo ngày khai báo.
  //
  // =====================================================

  const loadWorkingHours = async (declarationDate, isCurrent = () => true) => {
    if (!declarationDate) {
      setWorkingHours([]);

      return [];
    }

    const normalizedDate =
      typeof declarationDate === "string"
        ? declarationDate
        : declarationDate && typeof declarationDate.format === "function"
          ? declarationDate.format("YYYY-MM-DD")
          : null;

    if (!normalizedDate) {
      setWorkingHours([]);

      return [];
    }

    try {
      const data = await fetchAllPages(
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
              "dayType",
              "salaryCoefficient",
            ],

            filter: JSON.stringify({
              workingDate: {
                $eq: normalizedDate,
              },
            }),
          },
        },
        isCurrent,
      );

      if (!isCurrent()) return [];
      setWorkingHours(data);

      return data;
    } catch (error) {
      if (!isCurrent()) return [];
      console.error("Load working hours error:", error);

      setWorkingHours([]);

      return [];
    }
  };

  // =====================================================
  // LOAD PROJECT EMPLOYEES
  //
  // Điều kiện:
  //
  // 1. Thuộc dự án.
  // 2. Không phải team leader.
  // 3. Có chấm công trong ngày khai báo.
  //
  // =====================================================

  const loadProjectEmployees = async (projectId, declarationDate) => {
    const requestId = ++employeeEligibilityRequestRef.current;
    const isCurrent = () => requestId === employeeEligibilityRequestRef.current;
    setEligibleEmployeeIds([]);
    if (!projectId) {
      setEmployees([]);
      setWorkingHours([]);

      return [];
    }

    try {
      setEmployeeLoading(true);

      // -----------------------------------------
      // LOAD ATTENDANCE
      // -----------------------------------------

      const workingHoursData = await loadWorkingHours(
        declarationDate,
        isCurrent,
      );

      // -----------------------------------------
      // EMPLOYEE CÓ CHẤM CÔNG
      // -----------------------------------------

      if (!isCurrent()) return [];

      const attendanceEmployeeIds = [
        ...new Set(
          workingHoursData
            .map((item) => Number(getRelationId(item.idEmployee)))
            .filter((id) => !Number.isNaN(id) && id > 0),
        ),
      ];

      if (attendanceEmployeeIds.length === 0) {
        setEmployees([]);

        return [];
      }

      // -----------------------------------------
      // EMPLOYEE THUỘC PROJECT
      // -----------------------------------------

      const projectEmployeeData = await fetchAllPages(
        {
          url: `${PROJECT_EMPLOYEE_COLLECTION}:list`,

          method: "get",

          params: {
            fields: [
              "id",
              "idEmployee",
              "idProject",
              "idTeamLeader",
              "isTeamLeader",
            ],

            sort: ["id"],

            filter: JSON.stringify({
              $and: [
                {
                  idProject: {
                    $eq: Number(projectId),
                  },
                },

                {
                  isTeamLeader: {
                    $eq: false,
                  },
                },

                {
                  idEmployee: {
                    $in: attendanceEmployeeIds,
                  },
                },
              ],
            }),
          },
        },
        isCurrent,
      );
      if (!isCurrent()) return [];

      // -----------------------------------------
      // GET EMPLOYEE IDS
      // -----------------------------------------

      const employeeIds = [
        ...new Set(
          projectEmployeeData
            .filter((item) => item.isTeamLeader !== true)
            .map((item) => Number(getRelationId(item.idEmployee)))
            .filter((id) => !Number.isNaN(id) && id > 0),
        ),
      ];

      if (employeeIds.length === 0) {
        setEmployees([]);

        return [];
      }

      setEligibleEmployeeIds(employeeIds);
      return [];
    } catch (error) {
      if (!isCurrent()) return [];
      console.error("Load project employees error:", error);

      setEmployees([]);

      setWorkingHours([]);

      return [];
    } finally {
      if (isCurrent()) setEmployeeLoading(false);
    }
  };

  // =====================================================
  // LOAD DECLARATION DETAIL
  // =====================================================

  const loadDeclarationDetail = async (declarationId) => {
    const response = await ctx.request({
      url: `${DECLARATION_COLLECTION}:get`,

      method: "get",

      params: {
        filterByTk: declarationId,

        appends: ["project", "area", "constructionCode", "processType"],
      },
    });

    return response?.data?.data || response?.data || null;
  };

  // =====================================================
  // LOAD DECLARATION WORKERS
  // =====================================================

  const loadDeclarationWorkers = async (declarationId) => {
    if (!declarationId) {
      return [];
    }

    try {
      const data = await fetchAllPages({
        url: `${DECLARATION_WORKER_COLLECTION}:list`,

        method: "get",

        params: {
          fields: [
            "id",
            "idConstructionDeclarationNonBOQ",
            "idEmployee",
            "actualTotalAmount",
            "actualWorkHours",
          ],

          appends: [
            "employee",
            "employee.Position",
            "employee.position",
            "employee.skillLevel",
            "employee.unitPrice",
          ],

          filter: JSON.stringify({
            idConstructionDeclarationNonBOQ: {
              $eq: Number(declarationId),
            },
          }),
        },
      });

      return data;
    } catch (error) {
      console.error("Load declaration workers error:", error);

      return [];
    }
  };

  // =====================================================
  // LOAD EDIT DATA
  // =====================================================

  const loadEditData = async () => {
    if (!recordId) {
      message.error("Không tìm thấy ID record khai báo trên URL.");

      setLoading(false);

      return;
    }

    try {
      setLoading(true);

      // -----------------------------------------
      // DECLARATION
      // -----------------------------------------

      const declarationData = await loadDeclarationDetail(recordId);

      if (!declarationData) {
        throw new Error("Không tìm thấy dữ liệu khai báo.");
      }

      setEditRecord(declarationData);
      for (const [cache, item] of [
        [areasCacheRef, declarationData.area],
        [processTypesCacheRef, declarationData.processType],
        [constructionCodesCacheRef, declarationData.constructionCode],
      ]) {
        if (item?.id) cache.current.set(String(item.id), item);
      }

      // -----------------------------------------
      // IDS
      // -----------------------------------------

      const projectId =
        getRelationId(declarationData.idProject) ||
        declarationData.project?.id ||
        null;

      const areaId =
        getRelationId(declarationData.idArea) ||
        declarationData.area?.id ||
        null;

      const processTypeId =
        getRelationId(declarationData.idProcessType) ||
        declarationData.processType?.id ||
        null;

      const constructionCodeId =
        getRelationId(declarationData.idConstructionCode) ||
        declarationData.constructionCode?.id ||
        null;

      const declarationDate = declarationData.declarationDate
        ? dayjs
          ? dayjs(declarationData.declarationDate)
          : null
        : null;

      // -----------------------------------------
      // LOAD DATA
      // -----------------------------------------

      const [
        ,
        loadedAreas,
        loadedProcessTypes,
        loadedConstructionCodes,
        loadedEmployees,
        loadedWorkers,
      ] = await Promise.all([
        loadProject(projectId, declarationData.project),

        projectId ? loadAreas(projectId) : Promise.resolve([]),

        loadProcessTypes(),

        loadConstructionCodes(),

        projectId
          ? loadProjectEmployees(projectId, declarationDate)
          : Promise.resolve([]),

        loadDeclarationWorkers(declarationData.id),
      ]);

      setSelectedProject(projectId ? Number(projectId) : null);

      // -----------------------------------------
      // AREA
      // -----------------------------------------

      const foundArea = (loadedAreas || []).find(
        (item) => Number(item.id) === Number(areaId),
      );

      setSelectedArea(foundArea || declarationData.area || null);

      // -----------------------------------------
      // MERGE EMPLOYEES
      //
      // Giữ worker cũ nếu worker không còn
      // nằm trong danh sách chấm công hiện tại.
      //
      // -----------------------------------------

      const workerEmployeeList = (loadedWorkers || [])
        .map((worker) => worker.employee)
        .filter(Boolean);

      const employeeMap = new Map();

      [...(loadedEmployees || []), ...workerEmployeeList].forEach(
        (employee) => {
          if (employee?.id) {
            employeeMap.set(Number(employee.id), {
              ...employee,

              Position: employee.Position || employee.position || null,
            });
          }
        },
      );

      const mergedEmployees = Array.from(employeeMap.values());

      setEmployees(mergedEmployees);

      setDeclarationWorkers(loadedWorkers || []);

      // -----------------------------------------
      // SELECTED EMPLOYEES
      // -----------------------------------------

      const workerEmployeeIds = (loadedWorkers || [])
        .map((worker) => {
          const employeeId =
            getRelationId(worker.idEmployee) || worker.employee?.id;

          return Number(employeeId);
        })
        .filter((id) => !Number.isNaN(id) && id > 0);

      const normalizedWorkerEmployeeIds = [...new Set(workerEmployeeIds)];

      setSelectedEmployeeIds(normalizedWorkerEmployeeIds);

      // -----------------------------------------
      // FORM
      // -----------------------------------------

      const totalWorkDays = roundTo2(declarationData.workingHours);

      form.setFieldsValue({
        idProject: projectId ? Number(projectId) : null,

        idArea: areaId ? Number(areaId) : null,

        itemName: declarationData.itemName || "",

        idProcessType: processTypeId ? Number(processTypeId) : null,

        idConstructionCode: constructionCodeId
          ? Number(constructionCodeId)
          : null,

        unit: "CÔNG",

        declarationDate,

        workingHours: totalWorkDays,
      });

      // -----------------------------------------
      // CALCULATE TOTAL
      // -----------------------------------------

      const calculation = calculateEmployeeAmounts(
        totalWorkDays,
        normalizedWorkerEmployeeIds,
        workingHours,
      );

      form.setFieldsValue({
        totalAmount: calculation.totalAmount,
      });
    } catch (error) {
      console.error("Load edit data error:", error);

      message.error(error?.message || "Không thể tải dữ liệu khai báo.");
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // EFFECT
  // =====================================================

  useEffect(() => {
    loadEditData();
  }, []);

  // =====================================================
  // PROJECT CHANGE
  // =====================================================

  // =========================================================
  // PROJECT CHANGE
  // =========================================================

  const handleProjectChange = async (projectId) => {
    employeeEligibilityRequestRef.current += 1;
    setEligibleEmployeeIds([]);
    setEmployeeLoading(false);
    setSelectedProject(projectId);

    // -------------------------------------------------
    // CLEAR AREA CŨ
    // -------------------------------------------------

    setSelectedArea(null);

    setAreas([]);

    form.setFieldsValue({
      idArea: null,

      totalAmount: 0,
    });

    // -------------------------------------------------
    // LOAD AREA THEO PROJECT
    // -------------------------------------------------

    if (projectId) {
      await loadAreas(projectId);
    }

    // -------------------------------------------------
    // RESET EMPLOYEE
    // -------------------------------------------------

    setEmployees([]);

    setWorkingHours([]);

    setSelectedEmployeeIds([]);

    setDeclarationWorkers([]);

    const declarationDate = form.getFieldValue("declarationDate");

    await loadProjectEmployees(projectId, declarationDate);

    recalculateFormValues([]);
  };

  // =====================================================
  // DATE CHANGE
  // =====================================================

  const handleDeclarationDateChange = async (date) => {
    employeeEligibilityRequestRef.current += 1;
    setEligibleEmployeeIds([]);
    setEmployeeLoading(false);
    // ---------------------------------------------
    // Xóa nhân viên đã chọn khi đổi ngày
    // ---------------------------------------------

    setSelectedEmployeeIds([]);

    setEmployees([]);

    setWorkingHours([]);

    form.setFieldsValue({
      totalAmount: 0,
    });

    if (!selectedProject || !date) {
      return;
    }

    await loadProjectEmployees(selectedProject, date);

    recalculateFormValues([]);
  };

  // =====================================================
  // AREA CHANGE
  // =====================================================

  const handleAreaChange = (areaId) => {
    const area = areas.find((item) => Number(item.id) === Number(areaId));

    setSelectedArea(area || null);
  };

  // =====================================================
  // OPEN EMPLOYEE MODAL
  // =====================================================

  const openEmployeeModal = () => {
    if (!selectedProject) {
      message.warning("Không tìm thấy dự án.");

      return;
    }

    if (workingHours.length === 0) {
      message.warning("Không có nhân viên chấm công trong ngày khai báo.");

      return;
    }

    setDraftEmployeeIds([]);
    setSearchEmployeeText("");
    setEmployeePage(1);
    setEmployeePageRows([]);
    setEmployeeModalOpen(true);
  };

  // =====================================================
  // SAVE EMPLOYEE SELECTION
  // =====================================================

  const saveEmployeeSelection = () => {
    setSelectedEmployeeIds(draftEmployeeIds);
    recalculateFormValues(draftEmployeeIds);

    setEmployeeModalOpen(false);
  };

  // =====================================================
  // REMOVE EMPLOYEE
  // =====================================================

  const removeEmployee = (employeeId) => {
    setSelectedEmployeeIds((previous) => {
      const updatedEmployeeIds = previous.filter(
        (id) => Number(id) !== Number(employeeId),
      );

      setTimeout(() => {
        recalculateFormValues(updatedEmployeeIds);
      }, 0);

      return updatedEmployeeIds;
    });
  };

  // =====================================================
  // UPDATE DECLARATION
  // =====================================================

  const updateDeclaration = async (declarationId, data) => {
    const response = await ctx.request({
      url: `${DECLARATION_COLLECTION}:update?filterByTk=${declarationId}`,

      method: "post",

      data,
    });

    return response?.data?.data || response?.data;
  };

  // =====================================================
  // CREATE WORKER
  // =====================================================

  const createDeclarationWorker = async (
    declarationId,
    employeeId,
    actualTotalAmount,
    actualWorkHours,
  ) => {
    await ctx.request({
      url: `${DECLARATION_WORKER_COLLECTION}:create`,

      method: "post",

      data: {
        idConstructionDeclarationNonBOQ: Number(declarationId),

        idEmployee: Number(employeeId),

        actualTotalAmount: roundTo2(actualTotalAmount),

        actualWorkHours: toNumber(actualWorkHours),
      },
    });
  };

  // =====================================================
  // UPDATE WORKER
  // =====================================================

  const updateDeclarationWorker = async (workerId, data) => {
    await ctx.request({
      url: `${DECLARATION_WORKER_COLLECTION}:update?filterByTk=${workerId}`,

      method: "post",

      data,
    });
  };

  // =====================================================
  // DELETE WORKER
  // =====================================================

  const deleteDeclarationWorker = async (workerId) => {
    await ctx.request({
      url: `${DECLARATION_WORKER_COLLECTION}:destroy?filterByTk=${workerId}`,

      method: "post",
    });
  };

  // =====================================================
  // SYNC DECLARATION WORKERS
  //
  // Thành tiền worker đã bao gồm hệ số.
  //
  // =====================================================

  const syncDeclarationWorkers = async (
    declarationId,
    selectedIds,
    totalWorkDays,
  ) => {
    const normalizedEmployeeIds = [
      ...new Set(
        (selectedIds || [])
          .map((id) => Number(id))
          .filter((id) => !Number.isNaN(id) && id > 0),
      ),
    ];

    const employeeCount = normalizedEmployeeIds.length;

    const existingWorkers = declarationWorkers || [];

    // ---------------------------------------------
    // Không còn nhân viên
    // ---------------------------------------------

    if (employeeCount === 0) {
      for (const worker of existingWorkers) {
        await deleteDeclarationWorker(worker.id);
      }

      setDeclarationWorkers([]);

      return;
    }

    // ---------------------------------------------
    // CALCULATE
    // ---------------------------------------------

    const calculation = calculateEmployeeAmounts(
      totalWorkDays,
      normalizedEmployeeIds,
      workingHours,
    );

    const employeeAmountMap = new Map();

    calculation.employees.forEach((item) => {
      employeeAmountMap.set(Number(item.employeeId), {
        amount: roundTo2(item.amount),

        workDays: item.workDays,

        salaryCoefficient: item.salaryCoefficient,
      });
    });

    // ---------------------------------------------
    // EXISTING EMPLOYEE IDS
    // ---------------------------------------------

    const existingEmployeeIds = existingWorkers
      .map((worker) => Number(getRelationId(worker.idEmployee)))
      .filter((id) => !Number.isNaN(id));

    // ---------------------------------------------
    // WORKERS TO DELETE
    // ---------------------------------------------

    const workersToDelete = existingWorkers.filter((worker) => {
      const employeeId = Number(getRelationId(worker.idEmployee));

      return !normalizedEmployeeIds.includes(employeeId);
    });

    for (const worker of workersToDelete) {
      await deleteDeclarationWorker(worker.id);
    }

    // ---------------------------------------------
    // WORKERS TO UPDATE
    // ---------------------------------------------

    const workersToUpdate = existingWorkers.filter((worker) => {
      const employeeId = Number(getRelationId(worker.idEmployee));

      return normalizedEmployeeIds.includes(employeeId);
    });

    for (const worker of workersToUpdate) {
      const employeeId = Number(getRelationId(worker.idEmployee));

      const calculationItem = employeeAmountMap.get(employeeId);

      if (!calculationItem) {
        continue;
      }

      await updateDeclarationWorker(worker.id, {
        actualTotalAmount: roundTo2(calculationItem.amount),

        actualWorkHours: calculationItem.workDays,
      });
    }

    // ---------------------------------------------
    // WORKERS TO CREATE
    // ---------------------------------------------

    const employeesToCreate = normalizedEmployeeIds.filter(
      (employeeId) => !existingEmployeeIds.includes(employeeId),
    );

    for (const employeeId of employeesToCreate) {
      const calculationItem = employeeAmountMap.get(employeeId);

      if (!calculationItem) {
        continue;
      }

      await createDeclarationWorker(
        declarationId,

        employeeId,

        calculationItem.amount,

        calculationItem.workDays,
      );
    }

    // ---------------------------------------------
    // REFRESH
    // ---------------------------------------------

    const refreshedWorkers = await loadDeclarationWorkers(declarationId);

    setDeclarationWorkers(refreshedWorkers);
  };

  // =====================================================
  // CHECK PAYROLL PERIOD LOCKED
  // =====================================================

  const checkPayrollPeriodLocked = async (declarationDate) => {
    if (!declarationDate) {
      return null;
    }

    try {
      const periods = await fetchFirstPage({
        url: `${PAYROLL_PERIOD_COLLECTION}:list`,

        method: "get",

        params: {
          fields: ["id", "name", "startDate", "endDate", "status"],

          filter: JSON.stringify({
            $and: [
              {
                endDate: {
                  $dateNotBefore: declarationDate,
                },
              },

              {
                status: {
                  $eq: "CLOSED",
                },
              },
            ],
          }),
        },
      });

      return periods.find((period) => period.status === "CLOSED") || null;
    } catch (error) {
      console.error("Check payroll period error:", error);

      throw new Error("Không thể kiểm tra trạng thái kỳ lương.");
    }
  };

  // =====================================================
  // SUBMIT
  // =====================================================

  const handleSubmit = async (values) => {
    if (!recordId) {
      message.error("Không tìm thấy record cần chỉnh sửa.");

      return;
    }

    // ---------------------------------------------
    // EMPLOYEE IDS
    // ---------------------------------------------

    const normalizedEmployeeIds = [
      ...new Set(
        (selectedEmployeeIds || [])
          .map((id) => Number(id))
          .filter((id) => !Number.isNaN(id) && id > 0),
      ),
    ];

    if (normalizedEmployeeIds.length === 0) {
      message.warning("Vui lòng chọn ít nhất một nhân viên thực hiện.");

      return;
    }

    // ---------------------------------------------
    // TOTAL WORK DAYS
    // ---------------------------------------------

    const totalWorkDays = toNumber(values.workingHours);

    if (totalWorkDays <= 0) {
      message.warning("Số công phải lớn hơn 0.");

      return;
    }

    // ---------------------------------------------
    // EMPLOYEES
    // ---------------------------------------------

    const selectedEmployeeList = normalizedEmployeeIds
      .map((employeeId) => getEmployeeById(employeeId))
      .filter(Boolean);

    if (selectedEmployeeList.length !== normalizedEmployeeIds.length) {
      message.error(
        "Không thể xác định đầy đủ thông tin nhân viên. Vui lòng tải lại dữ liệu.",
      );

      return;
    }

    // ---------------------------------------------
    // CHECK UNIT PRICE
    // ---------------------------------------------

    const employeesWithoutUnitPrice = selectedEmployeeList.filter(
      (employee) => {
        const rawUnitPrice = employee.unitPrice;

        return (
          rawUnitPrice === null ||
          rawUnitPrice === undefined ||
          rawUnitPrice === ""
        );
      },
    );

    if (employeesWithoutUnitPrice.length > 0) {
      const names = employeesWithoutUnitPrice
        .map(
          (employee) =>
            employee.name ||
            employee.fullName ||
            employee.code ||
            `ID ${employee.id}`,
        )
        .join(", ");

      message.error(`Nhân viên chưa có đơn giá: ${names}.`);

      return;
    }

    // ---------------------------------------------
    // CHECK ATTENDANCE
    //
    // Bắt buộc selected employee phải có
    // attendance trong ngày khai báo.
    // ---------------------------------------------

    const employeesWithoutAttendance = normalizedEmployeeIds.filter(
      (employeeId) => !getEmployeeAttendance(employeeId, workingHours),
    );

    if (employeesWithoutAttendance.length > 0) {
      const names = employeesWithoutAttendance
        .map((employeeId) => {
          const employee = getEmployeeById(employeeId);

          return (
            employee?.name ||
            employee?.fullName ||
            employee?.code ||
            `ID ${employeeId}`
          );
        })
        .join(", ");

      message.error(
        `Nhân viên chưa có chấm công trong ngày khai báo: ${names}.`,
      );

      return;
    }

    // ---------------------------------------------
    // CALCULATE
    // ---------------------------------------------

    const calculated = calculateDeclarationValues(
      values,
      normalizedEmployeeIds,
    );

    const calculatedTotalAmount = roundTo2(calculated.totalAmount);

    // ---------------------------------------------
    // CONFIRM
    // ---------------------------------------------

    Modal.confirm({
      title: "Xác nhận cập nhật",

      content:
        "Hệ thống sẽ cập nhật khai báo Non BOQ và đồng bộ lại danh sách nhân viên thực hiện. Thành tiền được tính theo đơn giá × số công × hệ số chấm công.",

      okText: "Xác nhận",

      cancelText: "Hủy",

      centered: true,

      onOk: async () => {
        try {
          setLoading(true);

          // ---------------------------------
          // DECLARATION DATE
          // ---------------------------------

          const declarationDate =
            values.declarationDate &&
            typeof values.declarationDate.format === "function"
              ? values.declarationDate.format("YYYY-MM-DD")
              : null;

          // ---------------------------------
          // CHECK PAYROLL
          // ---------------------------------

          const lockedPayrollPeriod = await checkPayrollPeriodLocked(
            editRecord?.declarationDate || declarationDate,
          );

          if (lockedPayrollPeriod) {
            Modal.warning({
              title: "Không thể cập nhật khai báo",

              content: `Kỳ lương ${lockedPayrollPeriod.name || ""} đã đóng. Bạn không thể cập nhật khai báo. Vui lòng liên hệ với cấp trên để mở lại kỳ lương và tiếp tục cập nhật khai báo.`,

              cancelText: "Hủy",

              centered: true,
            });

            return;
          }

          // ---------------------------------
          // UPDATE DECLARATION
          // ---------------------------------

          await updateDeclaration(recordId, {
            idProject: Number(values.idProject),

            idArea: values.idArea ? Number(values.idArea) : null,

            declarationType: DECLARATION_TYPE,

            itemName: values.itemName?.trim(),

            idProcessType: values.idProcessType
              ? Number(values.idProcessType)
              : null,

            idConstructionCode: values.idConstructionCode
              ? Number(values.idConstructionCode)
              : null,

            unit: "CÔNG",

            totalAmount: calculatedTotalAmount,

            workingHours: roundTo2(totalWorkDays),

            declarationDate,
          });

          // ---------------------------------
          // SYNC WORKERS
          // ---------------------------------

          await syncDeclarationWorkers(
            recordId,
            normalizedEmployeeIds,
            totalWorkDays,
          );

          message.success("Cập nhật khai báo Non BOQ thành công.");

          setTimeout(() => {
            ctx.view.close();
          }, 500);
        } catch (error) {
          console.error("Update Non BOQ error:", error);

          message.error(
            error?.message || "Cập nhật khai báo Non BOQ thất bại.",
          );
        } finally {
          setLoading(false);
        }
      },
    });
  };

  // =====================================================
  // CANCEL
  // =====================================================

  const handleCancel = () => {
    setEmployeeModalOpen(false);

    ctx?.view?.close?.();
  };

  // =====================================================
  // OPTIONS
  // =====================================================

  const projectOptions = projects.map((project) => ({
    value: project.id,

    label: `${project.Project_definition || ""}${project.Name ? ` - ${project.Name}` : ""}`,
  }));

  const areaOptions = [
    ...new Map(
      [
        areasCacheRef.current.get(String(form.getFieldValue("idArea"))),
        ...areas,
      ]
        .filter(Boolean)
        .map((item) => [String(item.id), item]),
    ).values(),
  ].map((area) => ({
    value: area.id,

    label: area.fullName,
  }));

  const processTypeOptions = [
    ...new Map(
      [
        processTypesCacheRef.current.get(
          String(form.getFieldValue("idProcessType")),
        ),
        ...processTypes,
      ]
        .filter(Boolean)
        .map((item) => [String(item.id), item]),
    ).values(),
  ].map((processType) => ({
    value: processType.id,

    label: processType.name,
  }));

  const constructionCodeOptions = [
    ...new Map(
      [
        constructionCodesCacheRef.current.get(
          String(form.getFieldValue("idConstructionCode")),
        ),
        ...constructionCodes,
      ]
        .filter(Boolean)
        .map((item) => [String(item.id), item]),
    ).values(),
  ].map((codeItem) => ({
    value: codeItem.id,

    label: codeItem.code,
  }));

  // =====================================================
  // SELECTED EMPLOYEES
  // =====================================================

  const selectedEmployees = selectedEmployeeIds
    .map((employeeId) => getEmployeeById(employeeId))
    .filter(Boolean);

  // =====================================================
  // CURRENT CALCULATION
  // =====================================================

  const currentWorkingHours = toNumber(form.getFieldValue("workingHours"));

  const currentEmployeeCount = selectedEmployeeIds.length;

  const currentWorkDaysPerEmployee =
    currentEmployeeCount > 0 ? currentWorkingHours / currentEmployeeCount : 0;

  const currentTotalAmount = roundTo2(
    selectedEmployees.reduce((total, employee) => {
      const unitPrice = getEmployeeUnitPrice(employee);

      const salaryCoefficient = getSalaryCoefficient(employee.id, workingHours);

      return total + unitPrice * currentWorkDaysPerEmployee * salaryCoefficient;
    }, 0),
  );

  // =====================================================
  // EMPLOYEE COLUMNS
  // =====================================================

  const employeeColumns = [
    {
      title: "Mã nhân viên",

      dataIndex: "code",

      key: "code",

      width: 140,

      render: (value) => value || "-",
    },

    {
      title: "Tên nhân viên",

      key: "name",

      render: (_, record) => record.name || record.fullName || "-",
    },

    {
      title: "Chức vụ",

      key: "position",

      width: 180,

      render: (_, record) =>
        record?.Position?.name || record?.position?.name || "-",
    },

    {
      title: "Tay nghề",

      key: "skillLevel",

      width: 160,

      render: (_, record) =>
        record?.skillLevel?.name || record?.skillLevel?.title || "-",
    },

    {
      title: "Đơn giá (VNĐ)",

      key: "unitPrice",

      width: 160,

      align: "right",

      render: (_, record) =>
        formatCurrency(getEmployeeUnitPrice(record)) || "0",
    },
  ];

  // =====================================================
  // ROW SELECTION
  // =====================================================

  const buildEmployeeFilter = () => {
    const conditions = [{ id: { $in: eligibleEmployeeIds } }];
    const keyword = searchEmployeeText.trim();
    if (keyword) {
      conditions.push({
        $or: [
          { code: { $includes: keyword } },
          { name: { $includes: keyword } },
        ],
      });
    }
    return { $and: conditions };
  };

  const allEmployeesSelected = (ids) =>
    employeeTotal > 0 && ids.length === employeeTotal;

  const handleSelectAllEmployees = async () => {
    if (employeeLoading || employeeSelectAllBusyRef.current) return;
    const selectedIds = draftEmployeeIds;
    const setSelection = setDraftEmployeeIds;
    if (allEmployeesSelected(selectedIds)) {
      setSelection([]);
      return;
    }
    if (!eligibleEmployeeIds.length) return;

    const requestId = employeePageRequestRef.current;
    const isCurrent = () => requestId === employeePageRequestRef.current;
    employeeSelectAllBusyRef.current = true;
    setEmployeeSelectAllLoading(true);
    try {
      const records = [];
      const seenIds = new Set();
      let expectedTotal = null;
      for (let page = 1; isCurrent(); page += 1) {
        const response = await ctx.request({
          url: `${EMPLOYEE_COLLECTION}:list`,
          method: "get",
          params: {
            page,
            pageSize: PAGE_SIZE,
            sort: ["name", "id"],
            appends: ["Position", "skillLevel", "unitPrice"],
            filter: JSON.stringify(buildEmployeeFilter()),
          },
        });
        if (!isCurrent()) return;
        const rows = getResponseData(response);
        const meta = response?.data?.meta;
        const total = meta?.count ?? meta?.total ?? meta?.totalCount;
        if (total != null && Number.isFinite(Number(total))) {
          if (expectedTotal !== null && expectedTotal !== Number(total)) {
            throw new Error("Danh sách đã thay đổi. Vui lòng chọn lại.");
          }
          expectedTotal = Number(total);
        }
        for (const employee of rows) {
          const id = Number(employee.id);
          if (employee.id == null || !Number.isFinite(id) || seenIds.has(id)) {
            throw new Error(
              "Danh sách phân trang không nhất quán. Vui lòng chọn lại.",
            );
          }
          seenIds.add(id);
          records.push({ ...employee, id: Number(employee.id) });
        }
        if (expectedTotal !== null && records.length >= expectedTotal) break;
        if (!rows.length) break;
        if (typeof meta?.hasNext === "boolean" || meta?.totalPage != null) {
          if (!hasNextPage(meta, page)) break;
        } else if (expectedTotal === null && rows.length < PAGE_SIZE) {
          break;
        }
      }
      if (!isCurrent()) return;
      if (expectedTotal !== null && records.length !== expectedTotal) {
        throw new Error("Chưa tải đủ nhân viên. Vui lòng chọn lại.");
      }
      setEmployees((previous) => [
        ...new Map(
          [...previous, ...records].map((employee) => [
            Number(employee.id),
            employee,
          ]),
        ).values(),
      ]);
      setEmployeeTotal(records.length);
      setSelection(records.map((employee) => employee.id));
    } catch (error) {
      if (isCurrent())
        message.error(error?.message || "Không thể chọn tất cả nhân viên.");
    } finally {
      employeeSelectAllBusyRef.current = false;
      setEmployeeSelectAllLoading(false);
    }
  };

  // Phân trang và tìm kiếm nhân viên trên backend cho cả hai modal.
  useEffect(() => {
    const requestId = ++employeePageRequestRef.current;
    const isCurrent = () => requestId === employeePageRequestRef.current;
    setEmployeePageRows([]);
    setEmployeeTotal(0);
    if (!employeeModalOpen || !eligibleEmployeeIds.length) {
      setEmployeeLoading(false);
      return;
    }

    setEmployeeLoading(true);
    const timer = setTimeout(async () => {
      try {
        const response = await ctx.request({
          url: `${EMPLOYEE_COLLECTION}:list`,
          method: "get",
          params: {
            page: employeePage,
            pageSize: EMPLOYEE_PAGE_SIZE,
            sort: ["name", "id"],
            appends: ["Position", "skillLevel", "unitPrice"],
            filter: JSON.stringify(buildEmployeeFilter()),
          },
        });
        if (!isCurrent()) return;
        const rows = getResponseData(response).map((employee) => ({
          ...employee,
          id: Number(employee.id),
        }));
        const meta = response?.data?.meta;
        const total = meta?.count ?? meta?.total ?? meta?.totalCount;
        setEmployeeTotal(
          total != null
            ? Number(total)
            : hasNextPage(meta, employeePage)
              ? employeePage * EMPLOYEE_PAGE_SIZE + 1
              : (employeePage - 1) * EMPLOYEE_PAGE_SIZE + rows.length,
        );
        setEmployeePageRows(rows);
        setEmployees((previous) => [
          ...new Map(
            [...previous, ...rows].map((employee) => [
              Number(employee.id),
              employee,
            ]),
          ).values(),
        ]);
      } catch (error) {
        if (isCurrent()) {
          console.error("Load employee page error:", error);
          message.error("Không thể tải danh sách nhân viên.");
        }
      } finally {
        if (isCurrent()) setEmployeeLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      employeePageRequestRef.current += 1;
    };
  }, [
    employeeModalOpen,
    eligibleEmployeeIds,
    employeePage,
    searchEmployeeText,
  ]);

  const handleEmployeeSearch = (event) => {
    if (employeeSelectAllBusyRef.current) return;
    setDraftEmployeeIds([]);
    setSearchEmployeeText(event.target.value);
    setEmployeePage(1);
  };

  const employeeRowSelection = {
    selectedRowKeys: draftEmployeeIds,
    preserveSelectedRowKeys: true,

    onChange: (keys) => {
      if (employeeSelectAllBusyRef.current) return;
      const normalizedKeys = keys.map((key) => Number(key));

      setDraftEmployeeIds(normalizedKeys);
    },

    getCheckboxProps: () => ({
      disabled: employeeSelectAllLoading,
    }),
  };

  const searchConstructionCodes = (keyword) => {
    constructionCodesSearchRef.current.request += 1;
    clearTimeout(constructionCodesSearchRef.current.timer);
    constructionCodesSearchRef.current.timer = setTimeout(
      () => loadConstructionCodes(keyword),
      500,
    );
  };
  useEffect(
    () => () => {
      clearTimeout(constructionCodesSearchRef.current.timer);
      constructionCodesSearchRef.current.request += 1;
    },
    [],
  );

  const searchProcessTypes = (keyword) => {
    processTypesSearchRef.current.request += 1;
    clearTimeout(processTypesSearchRef.current.timer);
    processTypesSearchRef.current.timer = setTimeout(
      () => loadProcessTypes(keyword),
      500,
    );
  };
  useEffect(
    () => () => {
      clearTimeout(processTypesSearchRef.current.timer);
      processTypesSearchRef.current.request += 1;
    },
    [],
  );

  const searchAreas = (keyword) => {
    areasSearchRef.current.request += 1;
    clearTimeout(areasSearchRef.current.timer);
    areasSearchRef.current.timer = setTimeout(
      () => loadAreas(selectedProject, keyword),
      500,
    );
  };
  useEffect(
    () => () => {
      clearTimeout(areasSearchRef.current.timer);
      areasSearchRef.current.request += 1;
    },
    [],
  );

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div
      style={{
        width: "100%",
      }}
    >
      <Spin spinning={loading}>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          onValuesChange={handleValuesChange}
        >
          {/* ================================================= */}
          {/* ROW 1 */}
          {/* ================================================= */}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: 16,
            }}
          >
            {/* DỰ ÁN */}

            <Form.Item
              label="Dự án"
              name="idProject"
              rules={[
                {
                  required: true,
                  message: "Vui lòng chọn dự án.",
                },
              ]}
            >
              <Select
                disabled
                loading={projectLoading}
                options={projectOptions}
              />
            </Form.Item>

            {/* KHU VỰC */}

            <Form.Item label="Khu vực" name="idArea">
              <Select
                allowClear
                showSearch
                loading={areaLoading}
                disabled={areaLoading}
                options={areaOptions}
                filterOption={false}
                onSearch={searchAreas}
                onDropdownVisibleChange={(open) => {
                  if (!open) searchAreas("");
                }}
                placeholder="Không bắt buộc chọn khu vực"
                onChange={handleAreaChange}
              />
            </Form.Item>

            {/* NGÀY KHAI BÁO */}

            <Form.Item
              label="Ngày khai báo"
              name="declarationDate"
              rules={[
                {
                  required: true,
                  message: "Vui lòng chọn ngày khai báo.",
                },
              ]}
            >
              <DatePicker
                style={{
                  width: "100%",
                }}
                disabled
                format="DD/MM/YYYY"
                disabledDate={(current) =>
                  current && current > dayjs().endOf("day")
                }
                onChange={handleDeclarationDateChange}
              />
            </Form.Item>
          </div>

          {/* ================================================= */}
          {/* ROW 2 */}
          {/* ================================================= */}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
              gap: 16,
            }}
          >
            {/* TÊN HẠNG MỤC */}

            <Form.Item
              label="Tên hạng mục"
              name="itemName"
              rules={[
                {
                  required: true,
                  whitespace: true,
                  message: "Vui lòng nhập tên hạng mục.",
                },
              ]}
            >
              <Input placeholder="Nhập tên hạng mục" />
            </Form.Item>

            {/* PHÂN LOẠI CÔNG VIỆC */}

            <Form.Item label="Phân loại công việc" name="idConstructionCode">
              <Select
                allowClear
                showSearch
                loading={constructionCodeLoading}
                options={constructionCodeOptions}
                filterOption={false}
                onSearch={searchConstructionCodes}
                onDropdownVisibleChange={(open) => {
                  if (open) searchConstructionCodes("");
                }}
                placeholder="Chọn phân loại"
              />
            </Form.Item>

            {/* CÔNG ĐOẠN */}

            <Form.Item label="Công đoạn khai báo" name="idProcessType">
              <Select
                allowClear
                showSearch
                loading={processTypeLoading}
                options={processTypeOptions}
                filterOption={false}
                onSearch={searchProcessTypes}
                onDropdownVisibleChange={(open) => {
                  if (open) searchProcessTypes("");
                }}
                placeholder="Không bắt buộc chọn công đoạn"
              />
            </Form.Item>

            {/* SỐ CÔNG */}

            <Form.Item
              label="Tổng số công"
              name="workingHours"
              rules={[
                {
                  required: true,
                  message: "Vui lòng nhập số công.",
                },

                {
                  validator: (_, value) => {
                    if (value === null || value === undefined || value === "") {
                      return Promise.resolve();
                    }

                    if (toNumber(value) <= 0) {
                      return Promise.reject(
                        new Error("Số công phải lớn hơn 0."),
                      );
                    }

                    return Promise.resolve();
                  },
                },
              ]}
            >
              <InputNumber
                style={{
                  width: "100%",
                }}
                min={0}
                precision={2}
                placeholder="Nhập tổng số công"
                suffix="CÔNG"
              />
            </Form.Item>
          </div>

          {/* ================================================= */}
          {/* CALCULATION INFO */}
          {/* ================================================= */}

          <div
            style={{
              marginBottom: 16,

              padding: "12px 14px",

              background: "#fafafa",

              border: "1px solid #f0f0f0",

              borderRadius: 6,
            }}
          >
            <Flex justify="space-between" wrap="wrap" gap={16}>
              <Typography.Text type="secondary">
                Tổng số công:{" "}
                <Typography.Text strong>
                  {formatCurrency(currentWorkingHours)}
                </Typography.Text>
              </Typography.Text>

              <Typography.Text type="secondary">
                Số nhân viên:{" "}
                <Typography.Text strong>{currentEmployeeCount}</Typography.Text>
              </Typography.Text>

              <Typography.Text type="secondary">
                Số công/người:{" "}
                <Typography.Text strong>
                  {currentEmployeeCount > 0
                    ? currentWorkDaysPerEmployee
                        .toFixed(2)
                        .replace(/0+$/, "")
                        .replace(/\.$/, "")
                    : "0"}
                </Typography.Text>
              </Typography.Text>

              <Typography.Text type="secondary">
                Thành tiền:{" "}
                <Typography.Text strong>
                  {formatCurrency(currentTotalAmount)} VNĐ
                </Typography.Text>
              </Typography.Text>
            </Flex>
          </div>

          {/* ================================================= */}
          {/* EMPLOYEES */}
          {/* ================================================= */}

          <Form.Item label="Nhân viên thực hiện">
            <Flex wrap="wrap" gap={8} align="center">
              {selectedEmployees.map((employee) => {
                const coefficient = getSalaryCoefficient(
                  employee.id,
                  workingHours,
                );

                return (
                  <Tag
                    color="blue"
                    closable
                    closeIcon={
                      <CloseOutlined
                        style={{
                          color: "red",
                        }}
                      />
                    }
                    onClose={(event) => {
                      event.preventDefault();

                      removeEmployee(employee.id);
                    }}
                  >
                    {employee.name || employee.fullName || employee.code || "-"}{" "}
                    <Typography.Text
                      type="secondary"
                      style={{
                        fontSize: 11,
                      }}
                    >
                      ×{coefficient}
                    </Typography.Text>
                  </Tag>
                );
              })}

              <Button
                type="dashed"
                icon={<PlusOutlined />}
                loading={employeeLoading}
                onClick={openEmployeeModal}
              >
                Thêm nhân viên
              </Button>
            </Flex>
          </Form.Item>

          {/* ================================================= */}
          {/* SAVE BUTTON */}
          {/* ================================================= */}

          <Flex
            justify="end"
            gap={8}
            style={{
              marginTop: 20,
            }}
          >
            <Button onClick={handleCancel}>Hủy</Button>

            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={loading}
            >
              Lưu
            </Button>
          </Flex>
        </Form>

        {/* ================================================= */}
        {/* EMPLOYEE MODAL */}
        {/* ================================================= */}

        <Modal
          open={employeeModalOpen}
          title="Chọn nhân viên thực hiện"
          width={1150}
          centered
          okText="Xác nhận"
          cancelText="Hủy"
          onCancel={() => setEmployeeModalOpen(false)}
          okButtonProps={{ disabled: employeeSelectAllLoading }}
          onOk={saveEmployeeSelection}
        >
          <Typography.Text
            type="secondary"
            style={{
              display: "block",
              marginBottom: 12,
            }}
          >
            Chỉ hiển thị nhân viên thuộc dự án, không phải team leader và có
            chấm công trong ngày khai báo.
          </Typography.Text>

          <Flex
            gap={12}
            style={{
              marginBottom: 16,
            }}
            align="center"
            justify="space-between"
            wrap="wrap"
          >
            <Input
              placeholder="Tìm theo mã hoặc tên nhân viên..."
              value={searchEmployeeText}
              onChange={handleEmployeeSearch}
              disabled={employeeSelectAllLoading}
              allowClear
              prefix={<SearchOutlined />}
              style={{
                width: 320,
              }}
            />
            <Flex align="center" gap={8} wrap="wrap">
              <Typography.Text strong>
                Đã chọn: {draftEmployeeIds.length} nhân viên
              </Typography.Text>
              <Button
                icon={
                  allEmployeesSelected(draftEmployeeIds) ? (
                    <CloseOutlined />
                  ) : (
                    <CheckOutlined />
                  )
                }
                danger={allEmployeesSelected(draftEmployeeIds)}
                loading={employeeSelectAllLoading}
                disabled={
                  employeeLoading ||
                  employeeSelectAllLoading ||
                  employeeTotal === 0
                }
                onClick={() => handleSelectAllEmployees()}
                title="Chọn hoặc bỏ chọn tất cả nhân viên khớp bộ lọc trên mọi trang"
              >
                {allEmployeesSelected(draftEmployeeIds)
                  ? "Bỏ chọn tất cả"
                  : "Chọn tất cả"}
              </Button>
              <Button
                icon={<ReloadOutlined />}
                disabled={employeeSelectAllLoading}
                onClick={() => handleEmployeeSearch({ target: { value: "" } })}
              >
                Đặt lại
              </Button>
            </Flex>
          </Flex>

          <Table
            rowKey="id"
            bordered
            size="middle"
            loading={employeeLoading}
            rowSelection={employeeRowSelection}
            columns={employeeColumns}
            dataSource={employeePageRows}
            locale={{
              emptyText:
                "Chưa có nhân viên thuộc dự án và có chấm công trong ngày này.",
            }}
            pagination={{
              disabled: employeeSelectAllLoading,
              current: employeePage,
              pageSize: EMPLOYEE_PAGE_SIZE,
              total: employeeTotal,
              onChange: (page) => setEmployeePage(page),
              showTotal: (total) => `Tổng ${total} nhân viên`,
              showSizeChanger: false,
            }}
          />
        </Modal>
      </Spin>
    </div>
  );
};

// =========================================================
// RENDER
// =========================================================

ctx.render(<App />);
