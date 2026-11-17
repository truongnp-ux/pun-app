const { React, antd, antdIcons, dayjs: ctxDayjs } = ctx.libs;

const {
  Form,
  Select,
  DatePicker,
  Table,
  Button,
  Typography,
  message,
  Modal,
  Spin,
  Flex,
  Tag,
  Card,
  Space,
  Tooltip,
  Input,
  Popconfirm,
} = antd;

const {
  SaveOutlined,
  UserOutlined,
  PlusOutlined,
  DeleteOutlined,
  CloseOutlined,
  CopyOutlined,
  SnippetsOutlined,
  SearchOutlined,
  CheckOutlined,
  ReloadOutlined,
} = antdIcons;

const { useState, useEffect, useMemo, useRef } = React;

// =========================================================
// DAYJS
// =========================================================

const dayjs = ctxDayjs || window.dayjs;

// =========================================================
// CONFIG
// =========================================================

const DECLARATION_COLLECTION = "PUN_Construction_Declaration";

const MASTER_DATA_COLLECTION = "PUN_Master_Data_App";

const BOQ_AREA_MAPPING_COLLECTION = "PUN_BOQ_Area_Mapping";

const PROJECT_COLLECTION = "MD_Project";

const DECLARATION_WORKER_COLLECTION = "PUN_Construction_Declaration_Workers";

const EMPLOYEE_COLLECTION = "PUN_Employees";

const PROJECT_EMPLOYEE_COLLECTION = "PUN_Employee_MDProjects";

const DECLARATION_STRUCTURE_COLLECTION = "PUN_Declaration_Structure";

const PAYROLL_PERIOD_COLLECTION = "PUN_Payroll_Periods";

const WORKING_HOURS_COLLECTION = "PUN_Working_Hours";

// =========================================================
// CONSTANT
// =========================================================

const DECLARATION_TYPE = "BOQ";

const WORKER_SKILL_LEVEL_ID = 1;

const HELPER_SKILL_LEVEL_ID = 2;

const PERCENT_EPSILON = 0.000000001;

const PAGE_SIZE = 200;

// =========================================================
// STATUS MAP
// =========================================================

const PROCESS_STATUS_MAP = {
  PENDING: {
    text: "Chờ xác nhận",
    color: "gold",
  },
  CONFIRMED: {
    text: "Đã xác nhận",
    color: "green",
  },
  LOCKED: {
    text: "Hệ thống xác nhận",
    color: "green",
  },
  NEEDS_REVIEW: {
    text: "Cần kiểm tra lại",
    color: "red",
  },
  REPORTED: {
    text: "Đã báo cáo",
    color: "purple",
  },
};

// =========================================================
// HELPER
// =========================================================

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

const formatNumber = (value) => {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  const number = Number(value);

  if (Number.isNaN(number)) {
    return "-";
  }

  return number.toLocaleString("vi-VN");
};

const toNumber = (value) => {
  const number = Number(value);

  return Number.isNaN(number) ? 0 : number;
};

// =========================================================
// GET RECORD ID FROM URL
// =========================================================

const getRecordIdFromUrl = () => {
  try {
    const pathname = window.location.pathname;

    const filterMatch = pathname.match(/\/filterbytk\/(\d+)/);

    if (filterMatch && filterMatch[1]) {
      return Number(filterMatch[1]);
    }

    const parts = pathname.split("/").filter(Boolean);

    const lastPart = parts[parts.length - 1];

    if (lastPart && !Number.isNaN(Number(lastPart))) {
      return Number(lastPart);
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
  // =======================================================
  // FORM
  // =======================================================

  const [form] = Form.useForm();

  // =======================================================
  // RECORD ID
  // =======================================================

  const recordId = useMemo(() => getRecordIdFromUrl(), []);

  // =======================================================
  // STATE
  // =======================================================

  const [loading, setLoading] = useState(true);

  const [projects, setProjects] = useState([]);

  const [projectLoading, setProjectLoading] = useState(false);

  const [parentItems, setParentItems] = useState([]);

  const [parentItemLoading, setParentItemLoading] = useState(false);

  const [selectedProject, setSelectedProject] = useState(null);

  const [selectedParentItem, setSelectedParentItem] = useState(null);

  const [selectedArea, setSelectedArea] = useState(null);

  const [parentDeclaration, setParentDeclaration] = useState(null);

  const [parentDeclarationId, setParentDeclarationId] = useState(null);

  const [selectedParentRecord, setSelectedParentRecord] = useState(null);

  const [editRecord, setEditRecord] = useState(null);

  const [childItems, setChildItems] = useState([]);

  const [areaOptions, setAreaOptions] = useState([]);

  const [employees, setEmployees] = useState([]);
  const [eligibleEmployeeIds, setEligibleEmployeeIds] = useState([]);
  const [employeePageRows, setEmployeePageRows] = useState([]);
  const [employeePage, setEmployeePage] = useState(1);
  const [employeeTotal, setEmployeeTotal] = useState(0);
  const [employeeLoading, setEmployeeLoading] = useState(false);
  const employeeEligibilityRequestRef = useRef(0);
  const employeePageRequestRef = useRef(0);
  const EMPLOYEE_PAGE_SIZE = 10;
  const [employeeSelectAllLoading, setEmployeeSelectAllLoading] =
    useState(false);
  const employeeSelectAllBusyRef = useRef(false);

  const [declarationStructures, setDeclarationStructures] = useState([]);

  const [processRows, setProcessRows] = useState([]);

  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);

  const [editingProcessId, setEditingProcessId] = useState(null);

  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);

  const [searchEmployeeText, setSearchEmployeeText] = useState("");

  const [deletedDeclarations, setDeletedDeclarations] = useState([]);

  // =======================================================
  // BULK EMPLOYEE MODAL
  // =======================================================

  const [bulkEmployeeModalOpen, setBulkEmployeeModalOpen] = useState(false);

  const [bulkSelectedEmployeeIds, setBulkSelectedEmployeeIds] = useState([]);

  // =======================================================
  // COPY EMPLOYEE
  // =======================================================

  const [copiedEmployeeIds, setCopiedEmployeeIds] = useState([]);

  const [copiedFromProcessId, setCopiedFromProcessId] = useState(null);

  // =======================================================
  // EDIT CHILD DECLARATION MODE
  // =======================================================

  const [editingChildMasterDataId, setEditingChildMasterDataId] =
    useState(null);

  // =======================================================
  // LOAD PROJECTS
  // =======================================================

  const loadProjects = async (projectId, masterDataApp) => {
    if (!projectId) {
      setProjects([]);
      return;
    }
    try {
      setProjectLoading(true);

      const params = {
        sort: ["-id"],

        fields: ["id", "Project_definition", "Name"],
      };

      params.filter = JSON.stringify({ id: { $eq: Number(projectId) } });

      const data = await fetchAllPages({
        url: `${PROJECT_COLLECTION}:list`,

        method: "get",

        params,
      });

      setProjects(data);

      return data;
    } catch (error) {
      console.error("Load project error:", error);

      return [];
    } finally {
      setProjectLoading(false);
    }
  };

  // =======================================================
  // LOAD PARENT MASTER DATA
  // =======================================================

  const loadParentItems = async (projectId, masterDataApp) => {
    if (!projectId) {
      setParentItems([]);

      return [];
    }

    if (
      masterDataApp &&
      Number(getRelationId(masterDataApp.idProject)) === Number(projectId)
    ) {
      const data = [masterDataApp];
      setParentItems(data);
      return data;
    }

    try {
      setParentItemLoading(true);

      const data = await fetchAllPages({
        url: `${MASTER_DATA_COLLECTION}:list`,

        method: "get",

        params: {
          sort: ["-id"],

          fields: [
            "id",

            "parentId",

            "sourceType",

            "boqCode",

            "boqLine",

            "boqCategory",

            "itemName",

            "unit",

            "quantity",

            "unitPrice",

            "idSalaryRate",

            "idProject",

            "consumptionRatePerUnit",
          ],

          filter: JSON.stringify({
            $and: [
              {
                parentId: {
                  $eq: null,
                },
              },

              {
                idProject: {
                  $eq: Number(projectId),
                },
              },
            ],
          }),
        },
      });

      setParentItems(data);

      return data;
    } catch (error) {
      console.error("Load parent item error:", error);

      return [];
    } finally {
      setParentItemLoading(false);
    }
  };

  // =======================================================
  // LOAD CHILD MASTER DATA
  // =======================================================

  const loadChildItems = async (parentId) => {
    if (!parentId) {
      setChildItems([]);

      return [];
    }

    try {
      const data = await fetchAllPages({
        url: `${MASTER_DATA_COLLECTION}:list`,

        method: "get",

        params: {
          fields: [
            "id",

            "parentId",

            "boqCode",

            "itemName",

            "unit",

            "quantity",

            "unitPrice",

            "consumptionRate",

            "consumptionRatePerUnit",

            "weightRatio",

            "idProcessType",
          ],

          appends: ["processType"],

          filter: JSON.stringify({
            parentId: {
              $eq: Number(parentId),
            },
          }),
        },
      });

      setChildItems(data);

      return data;
    } catch (error) {
      console.error("Load child item error:", error);

      return [];
    }
  };

  // =======================================================
  // LOAD AREA
  // =======================================================

  const loadAreas = async (masterDataId) => {
    if (!masterDataId) {
      setAreaOptions([]);

      return [];
    }

    try {
      const data = await fetchAllPages({
        url: `${BOQ_AREA_MAPPING_COLLECTION}:list`,

        method: "get",

        params: {
          sort: ["-id"],

          fields: ["id", "idMasterDataApp", "idArea", "quantity"],

          appends: ["area", "masterDataApp"],

          filter: JSON.stringify({
            idMasterDataApp: {
              $eq: Number(masterDataId),
            },
          }),
        },
      });

      setAreaOptions(data);

      return data;
    } catch (error) {
      console.error("Load area error:", error);

      return [];
    }
  };

  // =======================================================
  // LOAD PROJECT EMPLOYEES BY ATTENDANCE DATE
  // =======================================================

  const loadProjectEmployees = async (projectId, declarationDate) => {
    const requestId = ++employeeEligibilityRequestRef.current;
    const isCurrent = () => requestId === employeeEligibilityRequestRef.current;
    setEligibleEmployeeIds([]);
    setEmployees([]);
    if (!projectId || !declarationDate) {
      setEmployees([]);

      return [];
    }

    try {
      const normalizedProjectId = Number(projectId);

      // ===================================================
      // 1. LOAD NHÂN VIÊN THUỘC DỰ ÁN
      // ===================================================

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
                    $eq: normalizedProjectId,
                  },
                },

                {
                  isTeamLeader: {
                    $eq: false,
                  },
                },
              ],
            }),
          },
        },
        isCurrent,
      );

      if (!isCurrent()) return [];

      if (projectEmployeeData.length === 0) {
        setEmployees([]);

        return [];
      }

      // ===================================================
      // 2. LẤY ID NHÂN VIÊN THUỘC DỰ ÁN
      // ===================================================

      const projectEmployeeIds = projectEmployeeData

        .map((item) => Number(getRelationId(item.idEmployee)))

        .filter((id) => Number.isFinite(id));

      if (projectEmployeeIds.length === 0) {
        setEmployees([]);

        return [];
      }

      // ===================================================
      // 3. LOAD CHẤM CÔNG THEO NGÀY KHAI BÁO
      // ===================================================

      const attendanceData = await fetchAllPages(
        {
          url: `${WORKING_HOURS_COLLECTION}:list`,

          method: "get",

          params: {
            fields: [
              "id",

              "idEmployee",

              "workingDate",

              "workingHours",

              "dayType",

              "salaryCoefficient",
            ],

            filter: JSON.stringify({
              $and: [
                {
                  idEmployee: {
                    $in: projectEmployeeIds,
                  },
                },

                {
                  workingDate: {
                    $eq: declarationDate,
                  },
                },
              ],
            }),
          },
        },
        isCurrent,
      );

      // ===================================================
      // 4. LẤY ID NHÂN VIÊN ĐÃ CHẤM CÔNG
      // ===================================================

      const attendedEmployeeIds = new Set(
        attendanceData

          .map((attendance) => Number(getRelationId(attendance.idEmployee)))

          .filter((id) => Number.isFinite(id)),
      );

      if (!isCurrent()) return [];
      const eligibleIds = [...new Set(projectEmployeeIds)].filter((id) =>
        attendedEmployeeIds.has(id),
      );
      setEligibleEmployeeIds(eligibleIds);
      return eligibleIds;
    } catch (error) {
      if (!isCurrent()) return [];
      console.error("Load project employees by attendance error:", error);

      setEmployees([]);

      message.error("Không thể tải danh sách nhân viên đã chấm công.");

      return [];
    }
  };

  // =======================================================
  // LOAD DECLARATION STRUCTURES
  // =======================================================

  const loadDeclarationStructures = async () => {
    try {
      const data = await fetchAllPages({
        url: `${DECLARATION_STRUCTURE_COLLECTION}:list`,

        method: "get",

        params: {
          fields: [
            "id",

            "name",

            "workerCount",

            "helperCount",

            "workerPercent",

            "helperPercent",
          ],
        },
      });

      setDeclarationStructures(data);

      return data;
    } catch (error) {
      console.error("Load declaration structures error:", error);

      setDeclarationStructures([]);

      return [];
    }
  };

  // =======================================================
  // LOAD DECLARATION DETAIL
  // =======================================================

  const loadDeclarationDetail = async (declarationId) => {
    const response = await ctx.request({
      url: `${DECLARATION_COLLECTION}:get`,

      method: "get",

      params: {
        filterByTk: declarationId,

        appends: [
          "masterDataApp",

          "masterDataApp.parent",

          "boqAreaMapping",

          "employeeWorkers.employee",
        ],
      },
    });

    return response?.data?.data || response?.data || null;
  };

  // =======================================================
  // LOAD CHILD DECLARATIONS
  // =======================================================

  const loadChildDeclarations = async (declarationId) => {
    if (!declarationId) {
      return [];
    }

    try {
      const data = await fetchAllPages({
        url: `${DECLARATION_COLLECTION}:list`,

        method: "get",

        params: {
          fields: [
            "id",

            "idMasterDataApp",

            "parentId",

            "idBoqAreaMapping",

            "actualConsumptionRate",

            "workingHours",

            "totalAmount",

            "declarationDate",
            "note",
            "status",
          ],

          appends: ["masterDataApp", "employeeWorkers.employee"],

          filter: JSON.stringify({
            parentId: {
              $eq: Number(declarationId),
            },
          }),
        },
      });

      return data;
    } catch (error) {
      console.error("Load child declarations error:", error);

      return [];
    }
  };

  // =======================================================
  // LOAD ALL WORKERS OF DECLARATION
  // =======================================================

  const loadDeclarationWorkers = async (declarationId) => {
    try {
      const data = await fetchAllPages({
        url: `${DECLARATION_WORKER_COLLECTION}:list`,

        method: "get",

        params: {
          fields: [
            "id",

            "idConstructionDeclaration",

            "idEmployee",

            "actualTotalAmount",

            "actualWorkHours",
          ],

          filter: JSON.stringify({
            idConstructionDeclaration: {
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

  // =======================================================
  // INITIAL LOAD FOR EDIT
  // =======================================================

  const loadEditData = async () => {
    if (!recordId) {
      message.error("Không tìm thấy ID record khai báo trên URL.");

      setLoading(false);

      return;
    }

    try {
      setLoading(true);

      let declaration = await loadDeclarationDetail(recordId);

      if (!declaration) {
        throw new Error("Không tìm thấy dữ liệu khai báo.");
      }

      setEditRecord(declaration);

      const originalDeclaration = declaration;
      const originalDeclarationDate = originalDeclaration?.declarationDate;

      const originalParentId = getRelationId(originalDeclaration.parentId);

      let childMasterDataId = null;

      if (originalParentId) {
        childMasterDataId =
          getRelationId(originalDeclaration.idMasterDataApp) ||
          originalDeclaration.masterDataApp?.id ||
          null;

        if (childMasterDataId) {
          setEditingChildMasterDataId(Number(childMasterDataId));
        }

        declaration = await loadDeclarationDetail(originalParentId);
      } else {
        setEditingChildMasterDataId(null);
      }

      if (!declaration) {
        throw new Error("Không tìm thấy khai báo hạng mục cha.");
      }

      setParentDeclaration(declaration);

      setParentDeclarationId(declaration.id);

      const masterDataId =
        getRelationId(declaration.idMasterDataApp) ||
        declaration.masterDataApp?.id;

      const areaMappingId =
        getRelationId(declaration.idBoqAreaMapping) ||
        declaration.boqAreaMapping?.id;

      let parentMasterData = declaration.masterDataApp;

      if (!parentMasterData && masterDataId) {
        const masterResponse = await ctx.request({
          url: `${MASTER_DATA_COLLECTION}:get`,

          method: "get",

          params: {
            filterByTk: Number(masterDataId),
          },
        });

        parentMasterData = masterResponse?.data?.data || masterResponse?.data;
      }

      if (!parentMasterData) {
        throw new Error("Không tìm thấy dữ liệu hạng mục.");
      }

      const projectId = getRelationId(parentMasterData.idProject);

      if (!projectId) {
        throw new Error("Không xác định được dự án của hạng mục.");
      }

      // Lấy ra định dạng ngày YYYY-MM-DD từ record đang edit
      const formattedDeclarationDate = originalDeclarationDate
        ? typeof originalDeclarationDate.format === "function"
          ? originalDeclarationDate.format("YYYY-MM-DD")
          : originalDeclarationDate
        : null;

      const [
        loadedProjects,
        loadedParentItems,
        loadedChildren,
        loadedAreas,
        loadedEmployees,
        loadedStructures,
        existingChildren,
      ] = await Promise.all([
        loadProjects(projectId, parentMasterData),
        loadParentItems(projectId, parentMasterData),
        loadChildItems(masterDataId),
        loadAreas(masterDataId),

        // Cập nhật dòng này: Truyền thêm formattedDeclarationDate
        loadProjectEmployees(projectId, formattedDeclarationDate),

        loadDeclarationStructures(),
        loadChildDeclarations(declaration.id),
      ]);

      setSelectedProject(Number(projectId));

      setSelectedParentItem(Number(masterDataId));

      const foundParent =
        (loadedParentItems || []).find(
          (item) => Number(item.id) === Number(masterDataId),
        ) || parentMasterData;

      setSelectedParentRecord(foundParent);

      const foundArea = (loadedAreas || []).find(
        (item) => Number(item.id) === Number(areaMappingId),
      );

      setSelectedArea(foundArea || declaration.boqAreaMapping || null);

      const declarationMap = new Map();

      existingChildren.forEach((item) => {
        const currentChildMasterDataId = Number(
          getRelationId(item.idMasterDataApp),
        );

        declarationMap.set(currentChildMasterDataId, item);
      });

      const childrenWithWorkers = await Promise.all(
        existingChildren.map(async (item) => {
          const workers = await loadDeclarationWorkers(item.id);

          return {
            ...item,

            declarationWorkers: workers,
          };
        }),
      );

      const workerMap = new Map();

      childrenWithWorkers.forEach((item) => {
        const currentChildMasterDataId = Number(
          getRelationId(item.idMasterDataApp),
        );

        workerMap.set(
          currentChildMasterDataId,

          item.declarationWorkers || [],
        );
      });

      let processItems = loadedChildren || [];

      if (childMasterDataId) {
        processItems = processItems.filter(
          (item) => Number(item.id) === Number(childMasterDataId),
        );
      }

      const rows = processItems.map((item) => {
        const existingDeclaration = declarationMap.get(Number(item.id));

        const declarationWorkers = workerMap.get(Number(item.id)) || [];

        const employeeIds = declarationWorkers
          .map((worker) => Number(getRelationId(worker.idEmployee)))
          .filter((id) => !Number.isNaN(id));

        const declarationStatus = existingDeclaration?.status;

        const isConfirmedOrLocked =
          declarationStatus === "CONFIRMED" || declarationStatus === "LOCKED";

        const isWeightZero = Number(item.weightRatio) === 0;

        const disabled = isWeightZero || isConfirmedOrLocked;

        return {
          key: item.id,

          id: item.id,

          name: item.itemName || item.title || "-",

          weight: item.weightRatio * 100,

          disabled,

          isWeightZero,

          isConfirmedOrLocked,

          status: declarationStatus || null,

          masterData: item,

          processType: item.processType,

          declarationId: existingDeclaration?.id || null,

          existingDeclaration: existingDeclaration || null,

          declarationWorkers,

          employeeIds,
          note: existingDeclaration?.note || "",
        };
      });

      const savedEmployeeIds = [
        ...new Set(rows.flatMap((row) => row.employeeIds)),
      ];
      if (savedEmployeeIds.length) {
        const savedEmployees = await fetchAllPages({
          url: `${EMPLOYEE_COLLECTION}:list`,
          method: "get",
          params: {
            sort: ["id"],
            appends: ["Position", "skillLevel"],
            filter: JSON.stringify({ id: { $in: savedEmployeeIds } }),
          },
        });
        setEmployees(savedEmployees);
      }

      setProcessRows(rows);

      const declarationDateValue =
        originalDeclarationDate && dayjs
          ? dayjs(originalDeclarationDate)
          : null;

      form.setFieldsValue({
        idProject: Number(projectId),

        idMasterDataApp: Number(masterDataId),

        idBoqAreaMapping: Number(areaMappingId),

        declarationDate: declarationDateValue,
      });
    } catch (error) {
      console.error("Load edit data error:", error);

      message.error(error?.message || "Không thể tải dữ liệu khai báo.");
    } finally {
      setLoading(false);
    }
  };

  // =======================================================
  // INITIAL LOAD
  // =======================================================

  useEffect(() => {
    loadEditData();
  }, []);

  // =======================================================
  // GET EMPLOYEE
  // =======================================================

  const getEmployeeById = (employeeId) =>
    employees.find((employee) => Number(employee.id) === Number(employeeId));

  // =======================================================
  // GET EMPLOYEE SKILL LEVEL ID
  // =======================================================

  const getEmployeeSkillLevelId = (employee) => {
    return Number(
      getRelationId(employee?.idSkillLevel) ||
      employee?.skillLevel?.id ||
      employee?.skill_level?.id ||
      0,
    );
  };

  // =======================================================
  // GET EMPLOYEE TYPE
  // =======================================================

  const getEmployeeType = (employee) => {
    const skillLevelId = getEmployeeSkillLevelId(employee);

    if (skillLevelId === WORKER_SKILL_LEVEL_ID) {
      return "WORKER";
    }

    if (skillLevelId === HELPER_SKILL_LEVEL_ID) {
      return "HELPER";
    }

    return null;
  };

  // =======================================================
  // UPDATE PROCESS ROW
  // =======================================================

  const updateProcessRow = (processId, field, value) => {
    setProcessRows((previous) =>
      previous.map((row) => {
        if (row.disabled || Number(row.id) !== Number(processId)) {
          return row;
        }

        return {
          ...row,

          [field]: value,
        };
      }),
    );
  };

  // =======================================================
  // REMOVE EMPLOYEE FROM PROCESS
  // =======================================================

  const removeEmployeeFromProcess = (processId, employeeId) => {
    setProcessRows((previous) =>
      previous.map((row) => {
        if (row.disabled || Number(row.id) !== Number(processId)) {
          return row;
        }

        const updatedEmployeeIds = (row.employeeIds || []).filter(
          (id) => Number(id) !== Number(employeeId),
        );

        return {
          ...row,

          employeeIds: updatedEmployeeIds,
        };
      }),
    );
  };

  // =======================================================
  // OPEN EMPLOYEE MODAL
  // =======================================================

  const openEmployeeModal = (record) => {
    if (record.disabled) return;

    setEditingProcessId(record.id);

    setSelectedEmployeeIds([]);

    setSearchEmployeeText("");
    setEmployeePage(1);
    setEmployeePageRows([]);

    setEmployeeModalOpen(true);
  };

  // =======================================================
  // SAVE EMPLOYEE SELECTION
  // =======================================================

  const saveEmployeeSelection = () => {
    if (!editingProcessId) {
      return;
    }

    updateProcessRow(
      editingProcessId,

      "employeeIds",

      selectedEmployeeIds,
    );

    setEmployeeModalOpen(false);

    setEditingProcessId(null);
  };

  // =======================================================
  // OPEN BULK EMPLOYEE MODAL
  // =======================================================

  const openBulkEmployeeModal = () => {
    if (processRows.every((row) => row.disabled)) return;

    setBulkSelectedEmployeeIds([]);

    setSearchEmployeeText("");
    setEmployeePage(1);
    setEmployeePageRows([]);

    setBulkEmployeeModalOpen(true);
  };

  // =======================================================
  // APPLY EMPLOYEE TO ALL ENABLED PROCESS
  // =======================================================

  const applyEmployeesToAll = () => {
    if (
      !Array.isArray(bulkSelectedEmployeeIds) ||
      bulkSelectedEmployeeIds.length === 0
    ) {
      message.warning("Vui lòng chọn ít nhất một nhân viên.");

      return;
    }

    setProcessRows((previous) =>
      previous.map((row) => {
        if (row.disabled) return row;

        return {
          ...row,

          employeeIds: [...bulkSelectedEmployeeIds],
        };
      }),
    );

    setBulkEmployeeModalOpen(false);

    message.success(
      "Đã áp dụng nhân viên cho tất cả công đoạn đang thực hiện.",
    );
  };

  // =======================================================
  // COPY EMPLOYEE
  // =======================================================

  const copyEmployees = (record) => {
    if (record.disabled) return;

    const employeeIds = Array.isArray(record.employeeIds)
      ? record.employeeIds.map((id) => Number(id))
      : [];

    if (employeeIds.length === 0) {
      message.warning("Công đoạn này chưa có nhân viên để copy.");

      return;
    }

    setCopiedEmployeeIds(employeeIds);

    setCopiedFromProcessId(record.id);

    message.success("Đã copy danh sách nhân viên.");
  };

  // =======================================================
  // PASTE EMPLOYEE
  // =======================================================

  const pasteEmployees = (record) => {
    if (!Array.isArray(copiedEmployeeIds) || copiedEmployeeIds.length === 0) {
      message.warning("Chưa có danh sách nhân viên để paste.");

      return;
    }

    if (record.disabled) {
      if (record.isConfirmedOrLocked) {
        message.warning(
          "Công đoạn đã được xác nhận hoặc khóa, không thể chỉnh sửa.",
        );
      } else {
        message.warning("Không thể cập nhật công đoạn có tỷ trọng bằng 0.");
      }

      return;
    }

    updateProcessRow(
      record.id,

      "employeeIds",

      [...copiedEmployeeIds],
    );

    message.success("Đã cập nhật danh sách nhân viên.");
  };

  // =======================================================
  // UPDATE DECLARATION
  // =======================================================

  const updateDeclaration = async (declarationId, data) => {
    const response = await ctx.request({
      url: `${DECLARATION_COLLECTION}:update?filterByTk=${declarationId}`,

      method: "post",

      data,
    });

    return response?.data?.data || response?.data;
  };

  // =======================================================
  // DELETE DECLARATION
  // =======================================================

  const deleteDeclaration = async (declarationId) => {
    await ctx.request({
      url: `${DECLARATION_COLLECTION}:destroy?filterByTk=${declarationId}`,

      method: "post",
    });
  };

  // =======================================================
  // CREATE DECLARATION
  // =======================================================

  const createDeclaration = async (data) => {
    const response = await ctx.request({
      url: `${DECLARATION_COLLECTION}:create`,

      method: "post",

      data,
    });

    return response?.data?.data || response?.data;
  };

  // =======================================================
  // CREATE DECLARATION WORKER
  // ALWAYS SAVE actualTotalAmount + actualWorkHours
  // =======================================================

  const createDeclarationWorker = async (
    declarationId,
    employeeId,
    actualTotalAmount = 0,
    actualWorkHours = 0,
  ) => {
    await ctx.request({
      url: `${DECLARATION_WORKER_COLLECTION}:create`,

      method: "post",

      data: {
        idConstructionDeclaration: Number(declarationId),

        idEmployee: Number(employeeId),

        actualTotalAmount: toNumber(actualTotalAmount),

        actualWorkHours: toNumber(actualWorkHours),
      },
    });
  };

  // =======================================================
  // UPDATE DECLARATION WORKER
  // =======================================================

  const updateDeclarationWorker = async (workerId, data) => {
    await ctx.request({
      url: `${DECLARATION_WORKER_COLLECTION}:update?filterByTk=${workerId}`,

      method: "post",

      data,
    });
  };

  // =======================================================
  // DELETE DECLARATION WORKER
  // =======================================================

  const deleteDeclarationWorker = async (workerId) => {
    await ctx.request({
      url: `${DECLARATION_WORKER_COLLECTION}:destroy?filterByTk=${workerId}`,

      method: "post",
    });
  };

  // =======================================================
  // SYNC DECLARATION WORKERS
  //
  // ALWAYS:
  //
  // 1. DELETE removed employees
  // 2. UPDATE existing employees:
  //    - actualTotalAmount
  //    - actualWorkHours
  // 3. CREATE new employees:
  //    - actualTotalAmount
  //    - actualWorkHours
  // =======================================================

  const syncDeclarationWorkers = async (
    declarationId,
    existingWorkers,
    employeeAmounts,
    actualWorkHours = 0,
  ) => {
    const normalizedEmployeeAmounts = (employeeAmounts || [])
      .map((item) => ({
        employeeId: Number(item.employeeId),

        actualTotalAmount: toNumber(item.actualTotalAmount),
      }))
      .filter((item) => !Number.isNaN(item.employeeId));

    const selectedEmployeeIds = normalizedEmployeeAmounts.map(
      (item) => item.employeeId,
    );

    const employeeAmountMap = new Map();

    normalizedEmployeeAmounts.forEach((item) => {
      employeeAmountMap.set(
        Number(item.employeeId),

        item.actualTotalAmount,
      );
    });

    const currentEmployeeIds = (existingWorkers || []).map((worker) =>
      Number(getRelationId(worker.idEmployee)),
    );

    // ===================================================
    // DELETE REMOVED EMPLOYEES
    // ===================================================

    const workersToDelete = (existingWorkers || []).filter((worker) => {
      const employeeId = Number(getRelationId(worker.idEmployee));

      return !selectedEmployeeIds.includes(employeeId);
    });

    for (const worker of workersToDelete) {
      await deleteDeclarationWorker(worker.id);
    }

    // ===================================================
    // UPDATE EXISTING EMPLOYEES
    //
    // IMPORTANT:
    // Always update actualWorkHours.
    // This ensures when employee count changes,
    // all remaining employees receive new work hours.
    // ===================================================

    const existingWorkersToUpdate = (existingWorkers || []).filter((worker) => {
      const employeeId = Number(getRelationId(worker.idEmployee));

      return selectedEmployeeIds.includes(employeeId);
    });

    for (const worker of existingWorkersToUpdate) {
      const employeeId = Number(getRelationId(worker.idEmployee));

      const actualTotalAmount = employeeAmountMap.get(employeeId) ?? 0;

      await updateDeclarationWorker(
        worker.id,

        {
          actualTotalAmount: toNumber(actualTotalAmount),

          actualWorkHours: toNumber(actualWorkHours),
        },
      );
    }

    // ===================================================
    // CREATE NEW EMPLOYEES
    // ===================================================

    const employeesToCreate = normalizedEmployeeAmounts.filter(
      (item) => !currentEmployeeIds.includes(item.employeeId),
    );

    for (const item of employeesToCreate) {
      await createDeclarationWorker(
        declarationId,

        item.employeeId,

        item.actualTotalAmount,

        actualWorkHours,
      );
    }
  };

  const checkPayrollPeriodLocked = async (declarationDate) => {
    if (!declarationDate) {
      return null;
    }

    try {
      const response = await ctx.request({
        url: `${PAYROLL_PERIOD_COLLECTION}:list`,

        method: "get",

        params: {
          page: 1,

          pageSize: 100,

          fields: ["id", "name", "startDate", "endDate", "status"],

          filter: JSON.stringify({
            $and: [
              {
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
              },
            ],
          }),
        },
      });

      const periods = response?.data?.data || [];

      return periods.find((period) => period.status === "CLOSED") || null;
    } catch (error) {
      console.error("Check payroll period error:", error);

      throw new Error("Không thể kiểm tra trạng thái kỳ lương.");
    }
  };

  // =======================================================
  // SUBMIT EDIT
  // =======================================================

  const handleSubmit = async (values) => {
    if (!parentDeclarationId) {
      message.error("Không tìm thấy record khai báo cần chỉnh sửa.");

      return;
    }

    if (!selectedParentRecord) {
      message.error("Không tìm thấy thông tin hạng mục.");

      return;
    }

    if (!selectedArea) {
      message.error("Không tìm thấy thông tin khu vực.");

      return;
    }

    const hasEditableRow = processRows.some((row) => !row.disabled);
    if (!hasEditableRow) {
      message.warning(
        "Tất cả công đoạn đều đã ở trạng thái Đã xác nhận/Hệ thống xác nhận hoặc có tỷ trọng 0, không thể chỉnh sửa.",
      );

      return;
    }

    Modal.confirm({
      title: "Xác nhận cập nhật",

      content:
        "Hệ thống sẽ cập nhật khai báo và đồng bộ lại danh sách nhân viên, thành tiền và giờ công của từng công đoạn.",

      okText: "Xác nhận",

      cancelText: "Hủy",

      centered: true,

      onOk: async () => {
        try {
          setLoading(true);

          const declarationDate =
            values.declarationDate &&
              typeof values.declarationDate.format === "function"
              ? values.declarationDate.format("YYYY-MM-DD")
              : null;

          // ==========================================
          // CHECK PAYROLL PERIOD
          // ==========================================

          console.log("editRecord", editRecord);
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

          // ==========================================
          // CALCULATE PARENT
          // ==========================================

          const areaQuantity = toNumber(selectedArea?.quantity);

          const parentConsumptionRatePerUnit = toNumber(
            selectedParentRecord?.consumptionRatePerUnit,
          );

          const parentActualConsumptionRate =
            areaQuantity * parentConsumptionRatePerUnit;

          const parentUnitPrice = toNumber(selectedParentRecord?.unitPrice);

          const parentTotalAmount =
            parentUnitPrice * parentActualConsumptionRate;

          // ==========================================
          // UPDATE PARENT DECLARATION
          // ==========================================

          await updateDeclaration(
            parentDeclarationId,

            {
              idMasterDataApp: Number(selectedParentItem),

              idBoqAreaMapping: Number(selectedArea.id),

              declarationType: DECLARATION_TYPE,

              actualConsumptionRate: parentActualConsumptionRate,

              totalAmount: parentTotalAmount,

              // declarationDate,
            },
          );

          // ==========================================
          // PROCESS CHILD DECLARATIONS
          // ==========================================

          for (const row of processRows) {
            if (row.disabled) continue;

            const employeeIds = (row.employeeIds || [])
              .map((id) => Number(id))
              .filter((id) => !Number.isNaN(id));

            const employeeCount = employeeIds.length;

            // ======================================
            // NO EMPLOYEE
            // ======================================

            if (employeeCount === 0) {
              if (row.declarationId) {
                await syncDeclarationWorkers(
                  row.declarationId,

                  row.declarationWorkers || [],

                  [],

                  0,
                );
              }

              continue;
            }

            // ======================================
            // GET SELECTED EMPLOYEES
            // ======================================

            const selectedEmployees = employeeIds
              .map((employeeId) => getEmployeeById(employeeId))
              .filter(Boolean);

            if (selectedEmployees.length !== employeeIds.length) {
              throw new Error(
                `Không tìm thấy đầy đủ thông tin nhân viên của công đoạn "${row.name}".`,
              );
            }

            // ======================================
            // CLASSIFY WORKER / HELPER
            // ======================================

            const workerEmployees = selectedEmployees.filter(
              (employee) => getEmployeeType(employee) === "WORKER",
            );

            const helperEmployees = selectedEmployees.filter(
              (employee) => getEmployeeType(employee) === "HELPER",
            );

            const workerCount = workerEmployees.length;

            const helperCount = helperEmployees.length;

            // ======================================
            // CHILD CALCULATION
            // ======================================

            const weightRatio = toNumber(row.masterData?.weightRatio);

            const childActualConsumptionRate =
              parentActualConsumptionRate * weightRatio;

            const childTotalAmount = parentTotalAmount * weightRatio;

            // ======================================
            // CALCULATE WORKING HOURS
            //
            // Total work hours of process
            // divided equally to selected employees.
            // ======================================

            const workingHours =
              employeeCount > 0
                ? childActualConsumptionRate / employeeCount
                : 0;

            // ======================================
            // EACH EMPLOYEE WORK HOURS
            // ======================================

            const actualWorkHours = workingHours;

            // ======================================
            // FIND DECLARATION STRUCTURE
            // ======================================

            const declarationStructure = (declarationStructures || []).find(
              (item) => {
                const structureWorkerCount = toNumber(item.workerCount);

                const structureHelperCount = toNumber(item.helperCount);

                return (
                  structureWorkerCount === workerCount &&
                  structureHelperCount === helperCount
                );
              },
            );

            // ======================================
            // EMPLOYEE AMOUNT RESULT
            // ======================================

            const employeeAmounts = [];

            // ======================================
            // CASE 1:
            // STRUCTURE EXISTS
            // ======================================

            if (declarationStructure) {
              const workerPercent = toNumber(
                declarationStructure.workerPercent,
              );

              const helperPercent = toNumber(
                declarationStructure.helperPercent,
              );

              // ==================================
              // CALCULATE WORKERS
              // ==================================

              workerEmployees.forEach((employee) => {
                const actualTotalAmount = childTotalAmount * workerPercent;

                employeeAmounts.push({
                  employeeId: Number(employee.id),

                  actualTotalAmount,
                });
              });

              // ==================================
              // CALCULATE HELPERS
              // ==================================

              helperEmployees.forEach((employee) => {
                const actualTotalAmount = childTotalAmount * helperPercent;

                employeeAmounts.push({
                  employeeId: Number(employee.id),

                  actualTotalAmount,
                });
              });

              // ==================================
              // OTHER EMPLOYEE TYPE
              // ==================================

              selectedEmployees.forEach((employee) => {
                const employeeId = Number(employee.id);

                const exists = employeeAmounts.some(
                  (item) => Number(item.employeeId) === employeeId,
                );

                if (!exists) {
                  employeeAmounts.push({
                    employeeId,

                    actualTotalAmount: 0,
                  });
                }
              });
            } else {
              // ==================================
              // CASE 2:
              // NO DECLARATION STRUCTURE
              //
              // DIVIDE EQUALLY
              // ==================================

              const defaultActualTotalAmount =
                employeeCount > 0 ? childTotalAmount / employeeCount : 0;

              selectedEmployees.forEach((employee) => {
                employeeAmounts.push({
                  employeeId: Number(employee.id),

                  actualTotalAmount: defaultActualTotalAmount,
                });
              });
            }

            let childDeclarationId = row.declarationId;

            // ======================================
            // UPDATE EXISTING CHILD
            // ======================================

            if (childDeclarationId) {
              await updateDeclaration(
                childDeclarationId,

                {
                  idMasterDataApp: Number(row.id),

                  parentId: Number(parentDeclarationId),

                  idBoqAreaMapping: Number(selectedArea.id),

                  declarationType: DECLARATION_TYPE,

                  actualConsumptionRate: childActualConsumptionRate,

                  workingHours: workingHours,

                  totalAmount: childTotalAmount,

                  declarationDate,
                  note: row.note || "",
                  status: "PENDING",
                },
              );
            } else {
              // ==================================
              // CREATE CHILD
              // ==================================

              const childDeclaration = await createDeclaration({
                idMasterDataApp: Number(row.id),

                parentId: Number(parentDeclarationId),

                idBoqAreaMapping: Number(selectedArea.id),

                declarationType: DECLARATION_TYPE,

                actualConsumptionRate: childActualConsumptionRate,

                workingHours: workingHours,

                totalAmount: childTotalAmount,

                declarationDate,
                note: row.note || "",
                status: "PENDING",
              });

              childDeclarationId = childDeclaration?.id;

              if (!childDeclarationId) {
                throw new Error(`Không thể tạo công đoạn "${row.name}".`);
              }
            }

            // ======================================
            // SYNC EMPLOYEES
            //
            // ALWAYS:
            //
            // - DELETE REMOVED EMPLOYEE
            // - UPDATE actualTotalAmount
            // - UPDATE actualWorkHours
            // - CREATE NEW EMPLOYEE
            // ======================================

            await syncDeclarationWorkers(
              childDeclarationId,

              row.declarationWorkers || [],

              employeeAmounts,

              actualWorkHours,
            );
          }

          // ==========================================
          // DELETE REMOVED PROCESS DECLARATIONS
          // ==========================================

          if (deletedDeclarations && deletedDeclarations.length > 0) {
            for (const item of deletedDeclarations) {
              if (item.declarationId) {
                const workers =
                  item.declarationWorkers && item.declarationWorkers.length > 0
                    ? item.declarationWorkers
                    : await loadDeclarationWorkers(item.declarationId);

                for (const worker of workers) {
                  await deleteDeclarationWorker(worker.id);
                }

                await deleteDeclaration(item.declarationId);
              }
            }
          }

          message.success("Cập nhật khai báo thi công thành công.");

          setTimeout(() => {
            ctx.view.close();
          }, 500);
        } catch (error) {
          console.error("Update declaration error:", error);

          message.error(error?.message || "Cập nhật khai báo thất bại.");
        } finally {
          setLoading(false);
        }
      },
    });
  };

  // =======================================================
  // OPTIONS
  // =======================================================

  const projectOptions = projects.map((project) => ({
    value: project.id,

    label:
      `${project.Project_definition || ""}` +
      (project.Name ? ` - ${project.Name}` : ""),
  }));

  const parentItemOptions = parentItems.map((item) => ({
    value: item.id,

    label: `${item.itemName || "-"}${item.boqCode ? ` (BOQ: ${item.boqCode})` : ""
      }`,
  }));

  const areaSelectOptions = areaOptions.map((item) => {
    const areaName =
      item.area?.fullName || item.area?.name || item.idArea || "-";

    return {
      value: item.id,

      label: areaName,
    };
  });

  // =======================================================
  // SALARY VALUE
  // =======================================================

  const salaryValue = selectedParentRecord?.unitPrice ?? null;

  // =======================================================
  // DELETE PROCESS ROW
  // =======================================================

  const deleteProcessRow = (processId) => {
    const targetRow = processRows.find(
      (row) => Number(row.id) === Number(processId),
    );

    if (!targetRow || targetRow.disabled) return;

    if (targetRow.declarationId) {
      setDeletedDeclarations((previous) => [
        ...previous,
        {
          declarationId: targetRow.declarationId,
          declarationWorkers: targetRow.declarationWorkers || [],
        },
      ]);
    }

    setProcessRows((previous) =>
      previous.filter((row) => Number(row.id) !== Number(processId)),
    );

    message.success("Đã xóa công đoạn khỏi danh sách.");
  };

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

  const handleSelectAllEmployees = async (bulk = false) => {
    if (employeeLoading || employeeSelectAllBusyRef.current) return;
    const selectedIds = bulk ? bulkSelectedEmployeeIds : selectedEmployeeIds;
    const setSelection = bulk
      ? setBulkSelectedEmployeeIds
      : setSelectedEmployeeIds;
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
            appends: ["Position", "skillLevel"],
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
          records.push({ ...employee, id });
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
    if (
      (!employeeModalOpen && !bulkEmployeeModalOpen) ||
      !eligibleEmployeeIds.length
    ) {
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
            appends: ["Position", "skillLevel"],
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
    bulkEmployeeModalOpen,
    eligibleEmployeeIds,
    employeePage,
    searchEmployeeText,
  ]);

  const handleEmployeeSearch = (event) => {
    if (employeeSelectAllBusyRef.current) return;
    setSelectedEmployeeIds([]);
    setBulkSelectedEmployeeIds([]);
    setSearchEmployeeText(event.target.value);
    setEmployeePage(1);
  };

  // =======================================================
  // PROCESS COLUMNS
  // =======================================================

  const processColumns = [
    {
      title: "Tên công đoạn",

      dataIndex: "name",

      key: "name",

      width: 150,

      fixed: "left",

      render: (value, record) => (
        <Typography.Text strong disabled={record.disabled}>
          {record.processType?.name || value || "-"}
        </Typography.Text>
      ),
    },

    {
      title: "Tỷ trọng",
      dataIndex: "weight",
      key: "weight",
      width: 100,
      render: (value) => (
        <Typography.Text>{formatNumber(value) + "%"}</Typography.Text>
      ),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 140,
      align: "center",
      render: (value, record) => {
        if (!record.declarationId) {
          return <Tag color="default">Chưa khai báo</Tag>;
        }

        const statusInfo = PROCESS_STATUS_MAP[value] || {
          text: value || "Chờ xác nhận",
          color: "gold",
        };

        return <Tag color={statusInfo.color}>{statusInfo.text}</Tag>;
      },
    },

    {
      title: "Nhân viên thực hiện",

      dataIndex: "employeeIds",

      key: "employeeIds",

      render: (employeeIds, record) => {
        const selectedEmployees = (employeeIds || [])
          .map((employeeId) => getEmployeeById(employeeId))
          .filter(Boolean);

        if (selectedEmployees.length === 0) {
          return (
            <Typography.Text type="secondary">
              Chưa có nhân viên
            </Typography.Text>
          );
        }

        return (
          <Flex wrap="wrap" gap={8} align="center">
            {selectedEmployees.map((employee) => (
              <Tag
                color="blue"
                key={employee.id}
                closable={!record.disabled}
                closeIcon={
                  <CloseOutlined
                    style={{
                      color: "#dc2626",
                    }}
                  />
                }
                onClose={(event) => {
                  event.preventDefault();

                  event.stopPropagation();

                  removeEmployeeFromProcess(
                    record.id,

                    employee.id,
                  );
                }}
              >
                {employee.name || employee.fullName || employee.code || "-"}
              </Tag>
            ))}
          </Flex>
        );
      },
    },
    {
      title: "Ghi chú",
      dataIndex: "note",
      key: "note",
      width: 200,
      render: (value, record) => record.disabled ? (
        <Typography.Text type="secondary">{value || "-"}</Typography.Text>
      ) : (
        <Input
          placeholder="Nhập ghi chú..."
          value={value || ""}
          onChange={(e) => updateProcessRow(record.id, "note", e.target.value)}
          allowClear
        />
      ),
    },

    {
      title: "Thao tác",

      key: "action",

      width: 180,
      align: "center",

      fixed: "right",

      render: (_, record) => {
        if (record.disabled) return "";

        const isCopied = Number(copiedFromProcessId) === Number(record.id);

        return (
          <Flex gap={8} align="center" justify="center">
            <Tooltip title="Thêm nhân viên thực hiện">
              <Button
                icon={<UserOutlined />}
                onClick={() => openEmployeeModal(record)}
              />
            </Tooltip>

            <Tooltip title="Copy nhân viên thực hiện">
              <Button
                icon={<CopyOutlined />}
                disabled={
                  !record.employeeIds || record.employeeIds.length === 0
                }
                type={isCopied ? "primary" : "default"}
                onClick={() => {
                  if (!isCopied) {
                    copyEmployees(record);
                  } else {
                    setCopiedFromProcessId(null);
                    setCopiedEmployeeIds([]);
                  }
                }}
              />
            </Tooltip>

            {copiedEmployeeIds.length > 0 && !isCopied && (
              <Tooltip title="Paste nhân viên thực hiện">
                <Button
                  icon={<SnippetsOutlined />}
                  onClick={() => pasteEmployees(record)}
                />
              </Tooltip>
            )}

            <Popconfirm
              title="Xóa công đoạn?"
              description="Bạn có chắc chắn muốn xóa công đoạn này không?"
              onConfirm={() => deleteProcessRow(record.id)}
              okText="Xóa"
              cancelText="Hủy"
            >
              <Tooltip title="Xóa công đoạn">
                <Button danger icon={<DeleteOutlined />} />
              </Tooltip>
            </Popconfirm>
          </Flex>
        );
      },
    },
  ];

  // =======================================================
  // EMPLOYEE MODAL COLUMNS
  // =======================================================

  const employeeModalColumns = [
    {
      title: "Mã nhân viên",

      dataIndex: "code",

      key: "code",

      width: 140,
    },

    {
      title: "Tên nhân viên",

      key: "name",

      render: (_, record) => record.name || record.fullName || "-",
    },

    {
      title: "Chức vụ",

      key: "position",

      width: 160,

      render: (_, record) =>
        record?.Position?.name || record?.position?.name || "-",
    },

    {
      title: "Tay nghề",

      key: "skillLevel",

      width: 140,

      render: (_, record) =>
        record?.skillLevel?.name || record?.skillLevel?.title || "-",
    },
  ];

  // =======================================================
  // EMPLOYEE ROW SELECTION
  // =======================================================

  const employeeRowSelection = {
    selectedRowKeys: selectedEmployeeIds,
    preserveSelectedRowKeys: true,

    onChange: (keys) => {
      if (employeeSelectAllBusyRef.current) return;
      const normalizedKeys = keys.map((key) => Number(key));

      setSelectedEmployeeIds(normalizedKeys);
    },

    getCheckboxProps: () => ({
      disabled: employeeSelectAllLoading,
    }),
  };

  // =======================================================
  // BULK EMPLOYEE ROW SELECTION
  // =======================================================

  const bulkEmployeeRowSelection = {
    selectedRowKeys: bulkSelectedEmployeeIds,
    preserveSelectedRowKeys: true,

    onChange: (keys) => {
      if (employeeSelectAllBusyRef.current) return;
      const normalizedKeys = keys.map((key) => Number(key));

      setBulkSelectedEmployeeIds(normalizedKeys);
    },

    getCheckboxProps: () => ({
      disabled: employeeSelectAllLoading,
    }),
  };

  const handleCancel = () => {
    setEmployeeModalOpen(false);

    setEditingProcessId(null);

    setBulkEmployeeModalOpen(false);

    setBulkSelectedEmployeeIds([]);

    ctx?.view?.close?.();
  };

  // =======================================================
  // RENDER
  // =======================================================

  return (
    <div
      style={{
        width: "100%",

        paddingBottom: 16,
      }}
    >
      <Spin spinning={loading}>
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <div
            style={{
              display: "grid",

              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",

              gap: 16,

              marginBottom: 8,
            }}
          >
            <Form.Item label="Dự án" name="idProject">
              <Select disabled options={projectOptions} />
            </Form.Item>

            <Form.Item
              label="Ngày khai báo"
              name="declarationDate"
              extra="Là ngày ghi nhận khai báo chính thức"
              rules={[
                {
                  required: true,

                  message: "Vui lòng chọn ngày khai báo.",
                },
              ]}
            >
              <DatePicker
                style={{ width: "100%" }}
                format="DD/MM/YYYY"
                disabled
                disabledDate={(current) =>
                  current && current > dayjs().endOf("day")
                }
                onChange={async (date) => {
                  const formattedDate = date ? date.format("YYYY-MM-DD") : null;

                  // Reset lựa chọn nhân viên trên các công đoạn
                  setSelectedEmployeeIds([]);
                  setBulkSelectedEmployeeIds([]);

                  if (selectedProject && formattedDate) {
                    await loadProjectEmployees(selectedProject, formattedDate);
                  } else {
                    setEmployees([]);
                  }
                }}
              />
            </Form.Item>
          </div>

          <div
            style={{
              display: "grid",

              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",

              gap: 16,

              marginBottom: 8,
            }}
          >
            <Form.Item label="Hạng mục" name="idMasterDataApp">
              <Select disabled options={parentItemOptions} />
            </Form.Item>

            <Form.Item label="Khu vực" name="idBoqAreaMapping">
              <Select disabled options={areaSelectOptions} />
            </Form.Item>
          </div>

          <div
            style={{
              display: "grid",

              gridTemplateColumns: "repeat(5, minmax(0, 1fr))",

              gap: 16,

              padding: 16,

              marginBottom: 16,

              border: "1px solid #f0f0f0",

              borderRadius: 8,

              background: "#fafafa",
            }}
          >
            <div>
              <Typography.Text type="secondary">Mã BOQ</Typography.Text>

              <div>
                <Typography.Text strong>
                  {selectedParentRecord?.boqCode || "-"}
                </Typography.Text>
              </div>
            </div>

            <div>
              <Typography.Text type="secondary">Đơn vị</Typography.Text>

              <div>
                <Typography.Text strong>
                  {selectedParentRecord?.unit || "-"}
                </Typography.Text>
              </div>
            </div>

            <div>
              <Typography.Text type="secondary">Số lượng</Typography.Text>

              <div>
                <Typography.Text strong>
                  {formatNumber(selectedParentRecord?.quantity)}
                </Typography.Text>
              </div>
            </div>

            <div>
              <Typography.Text type="secondary">
                Số lượng hoàn thành
              </Typography.Text>

              <div>
                <Typography.Text strong>
                  {formatNumber(selectedArea?.quantity)}
                </Typography.Text>
              </div>
            </div>

            <div>
              <Typography.Text type="secondary">Đơn giá (VNĐ)</Typography.Text>

              <div>
                <Typography.Text strong>
                  {formatNumber(salaryValue)}
                </Typography.Text>
              </div>
            </div>
          </div>

          <Card
            size="small"
            style={{
              marginBottom: 16,
            }}
            title={
              <Flex align="start" vertical>
                <Typography.Text strong>Danh sách công đoạn</Typography.Text>

                <Typography.Text
                  type="secondary"
                  style={{
                    fontWeight: 400,
                  }}
                >
                  Điều chỉnh số lượng nhân viên theo từng công đoạn.
                </Typography.Text>
              </Flex>
            }
            extra={
              processRows.length > 0 && (
                <Button
                  type="primary"
                  icon={<UserOutlined />}
                  onClick={openBulkEmployeeModal}
                  disabled={processRows.every((row) => row.disabled)}
                  style={{
                    margin: "10px 0",
                  }}
                >
                  Chọn nhân viên thực hiện
                </Button>
              )
            }
          >
            <Table
              rowKey="id"
              bordered
              size="middle"
              columns={processColumns}
              dataSource={processRows}
              pagination={false}
              scroll={{
                x: 1000,
              }}
            />
          </Card>

          <Flex
            justify="end"
            style={{
              marginTop: 20,
            }}
            gap={8}
          >
            <Button onClick={handleCancel}>Huỷ</Button>

            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={loading}
              disabled={
                processRows.length > 0 &&
                processRows.every((row) => row.disabled)
              }
            >
              Lưu
            </Button>
          </Flex>
        </Form>

        <Modal
          open={employeeModalOpen}
          title="Chọn nhân viên thực hiện"
          width={850}
          centered
          okText="Xác nhận"
          cancelText="Hủy"
          onCancel={() => {
            setEmployeeModalOpen(false);

            setEditingProcessId(null);
          }}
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
            Chọn nhân viên cho mỗi công đoạn.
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
                Đã chọn: {selectedEmployeeIds.length} nhân viên
              </Typography.Text>
              <Button
                icon={
                  allEmployeesSelected(selectedEmployeeIds) ? (
                    <CloseOutlined />
                  ) : (
                    <CheckOutlined />
                  )
                }
                danger={allEmployeesSelected(selectedEmployeeIds)}
                loading={employeeSelectAllLoading}
                disabled={
                  employeeLoading ||
                  employeeSelectAllLoading ||
                  employeeTotal === 0
                }
                onClick={() => handleSelectAllEmployees(false)}
                title="Chọn hoặc bỏ chọn tất cả nhân viên khớp bộ lọc trên mọi trang"
              >
                {allEmployeesSelected(selectedEmployeeIds)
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
            rowSelection={employeeRowSelection}
            columns={employeeModalColumns}
            dataSource={employeePageRows}
            loading={employeeLoading}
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

        {/* =========================================
         * MODAL BULK EMPLOYEE
         * ========================================= */}

        <Modal
          open={bulkEmployeeModalOpen}
          title="Thêm nhân viên thực hiện"
          width={850}
          centered
          okText="Áp dụng tất cả"
          cancelText="Hủy"
          onCancel={() => {
            setBulkEmployeeModalOpen(false);
          }}
          okButtonProps={{ disabled: employeeSelectAllLoading }}
          onOk={applyEmployeesToAll}
        >
          <Typography.Text
            type="secondary"
            style={{
              display: "block",
              marginBottom: 12,
            }}
          >
            Danh sách nhân viên được chọn sẽ được áp dụng cho tất cả các công
            đoạn chưa khai báo.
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
                Đã chọn: {bulkSelectedEmployeeIds.length} nhân viên
              </Typography.Text>
              <Button
                icon={
                  allEmployeesSelected(bulkSelectedEmployeeIds) ? (
                    <CloseOutlined />
                  ) : (
                    <CheckOutlined />
                  )
                }
                danger={allEmployeesSelected(bulkSelectedEmployeeIds)}
                loading={employeeSelectAllLoading}
                disabled={
                  employeeLoading ||
                  employeeSelectAllLoading ||
                  employeeTotal === 0
                }
                onClick={() => handleSelectAllEmployees(true)}
                title="Chọn hoặc bỏ chọn tất cả nhân viên khớp bộ lọc trên mọi trang"
              >
                {allEmployeesSelected(bulkSelectedEmployeeIds)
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
            rowSelection={bulkEmployeeRowSelection}
            columns={employeeModalColumns}
            dataSource={employeePageRows}
            loading={employeeLoading}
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
