const { React, antd, antdIcons, dayjs: ctxDayjs } = ctx.libs;

const {
  Form,
  DatePicker,
  Table,
  Tag,
  Button,
  Typography,
  message,
  Modal,
  Spin,
  Flex,
  Input,
  Select,
  InputNumber,
  Checkbox,
  Tooltip,
  TimePicker,
} = antd;

const {
  SaveOutlined,
  UserOutlined,
  PlusOutlined,
  DeleteOutlined,
  ReloadOutlined,
  SyncOutlined,
} = antdIcons;

const { useState, useEffect, useMemo } = React;

// =========================================================
// DAYJS
// =========================================================

const dayjs = ctxDayjs || window.dayjs;

// =========================================================
// CONFIG
// =========================================================

const EMPLOYEE_COLLECTION = "PUN_Employees";

const WORKING_HOURS_COLLECTION = "PUN_Working_Hours";

const SYSTEM_CONFIG_COLLECTION = "PUN_System_Configurations";

// =========================================================
// CONSTANT
// =========================================================

const DEFAULT_WORKING_HOURS = 8;

const DEFAULT_CHECK_IN_TIME = "07:30";

const LUNCH_BREAK_HOURS = 1;

const MIN_WORKING_HOURS = 0.1;

const MAX_WORKING_HOURS = 24;

const MAX_DISPLAY_EMPLOYEES = 5;

// =========================================================
// DAY TYPE
// =========================================================

const DAY_TYPE = {
  NORMAL: "NORMAL",

  WEEKEND: "WEEKEND",

  HOLIDAY: "HOLIDAY",
};

// =========================================================
// HELPER
// =========================================================

const getRelationId = (value) => {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "object") {
    return value.id;
  }

  return value;
};

const toNumber = (value, defaultValue = 0) => {
  const number = Number(value);

  return Number.isNaN(number) ? defaultValue : number;
};

const calculateCheckOutTime = (checkInTime, workingHours) => {
  if (!checkInTime) return null;
  const inTime =
    typeof checkInTime.format === "function"
      ? checkInTime
      : dayjs(`2000-01-01 ${checkInTime}`);
  if (!inTime || (typeof inTime.isValid === "function" && !inTime.isValid())) {
    return null;
  }

  const hours = Number(workingHours) || 0;
  if (hours <= 0) return null;

  const breakHours = hours >= 5 ? LUNCH_BREAK_HOURS : 0;
  return inTime.add(hours + breakHours, "hour");
};

const calculateCheckOutTimeStr = (checkInTime, workingHours) => {
  const dt = calculateCheckOutTime(checkInTime, workingHours);
  return dt ? dt.format("HH:mm") : null;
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
  // STATE
  // =======================================================

  const [loading, setLoading] = useState(false);

  const [employeeLoading, setEmployeeLoading] = useState(false);

  const [employees, setEmployees] = useState([]);

  // =======================================================
  // EMPLOYEE SEARCH
  // =======================================================

  const [employeeSearchKeyword, setEmployeeSearchKeyword] = useState("");

  const [employeePositionFilter, setEmployeePositionFilter] =
    useState(undefined);

  const [employeeSkillFilter, setEmployeeSkillFilter] = useState(undefined);

  // =======================================================
  // WORKING HOUR ROWS
  // =======================================================

  const [workingRows, setWorkingRows] = useState([]);

  // =======================================================
  // EMPLOYEE MODAL
  // =======================================================

  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);

  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);

  // =======================================================
  // SYNC WORKING HOURS MODAL
  // =======================================================

  const [syncWorkingHoursModalOpen, setSyncWorkingHoursModalOpen] =
    useState(false);

  const [syncWorkingHours, setSyncWorkingHours] = useState(
    DEFAULT_WORKING_HOURS,
  );

  // =======================================================
  // SYNC CHECK-IN MODAL
  // =======================================================

  const [syncCheckInModalOpen, setSyncCheckInModalOpen] = useState(false);

  const [syncCheckInTime, setSyncCheckInTime] = useState(() =>
    dayjs("2000-01-01 07:30"),
  );

  // =======================================================
  // SYSTEM CONFIGURATION
  // =======================================================

  const [systemConfigurations, setSystemConfigurations] = useState({
    HOLIDAY: null,

    WEEKEND: null,
  });

  const [configurationLoading, setConfigurationLoading] = useState(true);

  // =======================================================
  // GET CONFIG VALUE
  // =======================================================

  const getConfigurationValue = (code) => {
    const config = systemConfigurations?.[code];

    if (!config) {
      return null;
    }

    const value = Number(config.value);

    if (Number.isNaN(value)) {
      return null;
    }

    return value;
  };

  // =======================================================
  // LOAD SYSTEM CONFIGURATIONS
  // =======================================================

  const loadSystemConfigurations = async () => {
    try {
      setConfigurationLoading(true);

      const response = await ctx.request({
        url: `${SYSTEM_CONFIG_COLLECTION}:list`,

        method: "get",

        params: {
          page: 1,

          pageSize: 100,

          fields: ["id", "code", "title", "value"],

          filter: JSON.stringify({
            code: {
              $in: ["HOLIDAY", "WEEKEND"],
            },
          }),
        },
      });

      const data = response?.data?.data || [];

      const configurationMap = {
        HOLIDAY: null,

        WEEKEND: null,
      };

      data.forEach((item) => {
        const code = String(item?.code || "")
          .trim()
          .toUpperCase();

        if (code === "HOLIDAY") {
          configurationMap.HOLIDAY = item;
        }

        if (code === "WEEKEND") {
          configurationMap.WEEKEND = item;
        }
      });

      setSystemConfigurations(configurationMap);

      // =================================================
      // VALIDATE CONFIGURATION
      // =================================================

      const holidayValue = Number(configurationMap.HOLIDAY?.value);

      const weekendValue = Number(configurationMap.WEEKEND?.value);

      if (!configurationMap.HOLIDAY) {
        console.warn(
          "Không tìm thấy cấu hình HOLIDAY trong PUN_System_Configurations.",
        );
      } else if (Number.isNaN(holidayValue)) {
        console.warn("Cấu hình HOLIDAY có value không hợp lệ.");
      }

      if (!configurationMap.WEEKEND) {
        console.warn(
          "Không tìm thấy cấu hình WEEKEND trong PUN_System_Configurations.",
        );
      } else if (Number.isNaN(weekendValue)) {
        console.warn("Cấu hình WEEKEND có value không hợp lệ.");
      }
    } catch (error) {
      console.error("Load system configurations error:", error);

      message.error("Không thể tải cấu hình hệ số lương.");
    } finally {
      setConfigurationLoading(false);
    }
  };

  // =======================================================
  // GET SALARY COEFFICIENT
  // =======================================================

  const getSalaryCoefficient = (dayType) => {
    if (dayType === DAY_TYPE.HOLIDAY) {
      return getConfigurationValue("HOLIDAY");
    }

    if (dayType === DAY_TYPE.WEEKEND) {
      return getConfigurationValue("WEEKEND");
    }

    return 1;
  };

  // =======================================================
  // DAY TYPE STATE
  // =======================================================

  const [dayType, setDayType] = useState(DAY_TYPE.NORMAL);

  // =======================================================
  // CURRENT SALARY COEFFICIENT
  // =======================================================

  const salaryCoefficient = useMemo(() => {
    return getSalaryCoefficient(dayType);
  }, [dayType, systemConfigurations]);

  // =======================================================
  // HANDLE HOLIDAY CHECKBOX
  // =======================================================

  const handleHolidayChange = (checked) => {
    if (checked) {
      setDayType(DAY_TYPE.HOLIDAY);
    } else if (dayType === DAY_TYPE.HOLIDAY) {
      setDayType(DAY_TYPE.NORMAL);
    }
  };

  // =======================================================
  // HANDLE WEEKEND CHECKBOX
  // =======================================================

  const handleWeekendChange = (checked) => {
    if (checked) {
      setDayType(DAY_TYPE.WEEKEND);
    } else if (dayType === DAY_TYPE.WEEKEND) {
      setDayType(DAY_TYPE.NORMAL);
    }
  };

  // =======================================================
  // HANDLE WORKING DATE CHANGE (AUTO WEEKEND CHECK)
  // =======================================================

  const handleWorkingDateChange = (date) => {
    if (!date) {
      setDayType(DAY_TYPE.NORMAL);

      return;
    }

    let dayOfWeek;

    if (typeof date.day === "function") {
      dayOfWeek = date.day();
    } else if (typeof date.getDay === "function") {
      dayOfWeek = date.getDay();
    } else if (dayjs && typeof dayjs === "function") {
      dayOfWeek = dayjs(date).day();
    } else {
      dayOfWeek = new Date(date).getDay();
    }

    if (dayOfWeek === 0) {
      setDayType(DAY_TYPE.WEEKEND);
    } else {
      setDayType(DAY_TYPE.NORMAL);
    }
  };

  // =======================================================
  // DEFAULT DATE
  // =======================================================

  useEffect(() => {
    if (dayjs && typeof dayjs === "function") {
      const initialDate = dayjs();

      form.setFieldsValue({
        workingDate: initialDate,
      });

      handleWorkingDateChange(initialDate);
    }
  }, []);

  // =======================================================
  // INITIAL CONFIG LOAD
  // =======================================================

  useEffect(() => {
    loadSystemConfigurations();
  }, []);

  // =======================================================
  // LOAD EMPLOYEES
  // =======================================================

  const loadEmployees = async (keyword = "") => {
    try {
      setEmployeeLoading(true);

      const baseConditions = [
        {
          deletedAt: {
            $empty: true,
          },
        },

        {
          status: {
            $eq: "ACTIVE",
          },
        },

        {
          idPosition: {
            $notIn: [1, 2, 7, 8, 9, 12],
          },
        },
      ];

      // ===================================================
      // SEARCH CODE / NAME
      // ===================================================

      if (keyword && keyword.trim() !== "") {
        baseConditions.push({
          $or: [
            {
              code: {
                $includes: keyword.trim(),
              },
            },

            {
              name: {
                $includes: keyword.trim(),
              },
            },
          ],
        });
      }

      const filter = {
        $and: [
          {
            $and: baseConditions,
          },
        ],
      };

      const response = await ctx.request({
        url: `${EMPLOYEE_COLLECTION}:list`,

        method: "get",

        params: {
          page: 1,

          pageSize: 100000,

          sort: ["code", "name"],

          fields: ["id", "code", "name", "idPosition", "status", "deletedAt"],

          appends: ["Position", "skillLevel"],

          filter: JSON.stringify(filter),
        },
      });

      const data = response?.data?.data || [];

      setEmployees(data);
    } catch (error) {
      console.error("Load employees error:", error);

      message.error("Không thể tải danh sách nhân viên.");
    } finally {
      setEmployeeLoading(false);
    }
  };

  // =======================================================
  // INITIAL EMPLOYEE LOAD
  // =======================================================

  useEffect(() => {
    loadEmployees();
  }, []);

  // =======================================================
  // FILTER EMPLOYEES
  // =======================================================

  const filteredEmployees = useMemo(() => {
    // Split input by commas, trim, lowercase, ignore empty parts
    const keywords = String(employeeSearchKeyword || "")
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter((k) => k);

    const selectedIds = new Set(
      workingRows.map((row) => Number(row.idEmployee)),
    );

    const availableEmployees = employees.filter(
      (employee) => !selectedIds.has(Number(employee.id)),
    );

    return availableEmployees.filter((employee) => {
      const code = String(employee?.code || "").toLowerCase();
      const name = String(employee?.name || "").toLowerCase();

      const positionId = Number(
        getRelationId(employee?.idPosition) ??
          getRelationId(employee?.Position),
      );

      const skillId = Number(getRelationId(employee?.skillLevel));

      const matchesKeyword =
        keywords.length === 0 ||
        keywords.some((k) => code.includes(k) || name.includes(k));

      const matchesPosition =
        employeePositionFilter === undefined ||
        positionId === Number(employeePositionFilter);

      const matchesSkill =
        employeeSkillFilter === undefined ||
        skillId === Number(employeeSkillFilter);

      return matchesKeyword && matchesPosition && matchesSkill;
    });
  }, [
    employees,
    employeeSearchKeyword,
    workingRows,
    employeePositionFilter,
    employeeSkillFilter,
  ]);

  const employeePositionOptions = useMemo(() => {
    const options = new Map();

    employees.forEach((employee) => {
      const position = employee?.Position || employee?.position;
      const id = getRelationId(employee?.idPosition) ?? getRelationId(position);
      const label = position?.name;

      if (id !== null && id !== undefined && label) {
        options.set(Number(id), label);
      }
    });

    return [...options.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "vi"));
  }, [employees]);

  const employeeSkillOptions = useMemo(() => {
    const options = new Map();

    employees.forEach((employee) => {
      const skill = employee?.skillLevel;
      const id = getRelationId(skill);
      const label = skill?.name || skill?.title;

      if (id !== null && id !== undefined && label) {
        options.set(Number(id), label);
      }
    });

    return [...options.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "vi"));
  }, [employees]);

  // =======================================================
  // GET EMPLOYEE
  // =======================================================

  const getEmployeeById = (employeeId) => {
    return employees.find(
      (employee) => Number(employee.id) === Number(employeeId),
    );
  };

  // =======================================================
  // SELECTED EMPLOYEE IDS
  // =======================================================

  const workingRowEmployeeIds = useMemo(
    () => workingRows.map((row) => Number(row.idEmployee)),

    [workingRows],
  );

  // =======================================================
  // OPEN EMPLOYEE MODAL
  // =======================================================

  const openEmployeeModal = () => {
    setSelectedEmployeeIds([]);

    setEmployeeSearchKeyword("");

    setEmployeePositionFilter(undefined);

    setEmployeeSkillFilter(undefined);

    setEmployeeModalOpen(true);
  };

  // =======================================================
  // SAVE EMPLOYEE SELECTION
  // =======================================================

  const saveEmployeeSelection = () => {
    const normalizedIds = selectedEmployeeIds
      .map((id) => Number(id))
      .filter((id) => !workingRowEmployeeIds.includes(id));

    const newRows = [
      ...workingRows,
      ...normalizedIds.map((employeeId) => ({
        key: employeeId,

        idEmployee: employeeId,

        workingHours: DEFAULT_WORKING_HOURS,

        checkInTime: DEFAULT_CHECK_IN_TIME,

        checkOutTime: calculateCheckOutTimeStr(
          DEFAULT_CHECK_IN_TIME,
          DEFAULT_WORKING_HOURS,
        ),
      })),
    ];

    setWorkingRows(newRows);

    setEmployeeSearchKeyword("");

    setEmployeeModalOpen(false);
  };

  // =======================================================
  // UPDATE WORKING ROW
  // =======================================================

  const updateWorkingRow = (employeeId, field, value) => {
    setWorkingRows((previous) =>
      previous.map((row) => {
        if (Number(row.idEmployee) !== Number(employeeId)) {
          return row;
        }

        const updated = {
          ...row,

          [field]: value,
        };

        if (field === "workingHours" || field === "checkInTime") {
          updated.checkOutTime = calculateCheckOutTimeStr(
            updated.checkInTime,
            updated.workingHours,
          );
        }

        return updated;
      }),
    );
  };

  // =======================================================
  // REMOVE EMPLOYEE
  // =======================================================

  const removeEmployee = (employeeId) => {
    setWorkingRows((previous) =>
      previous.filter((row) => Number(row.idEmployee) !== Number(employeeId)),
    );
  };

  // =======================================================
  // RESET SELECTED EMPLOYEES
  // =======================================================

  const resetSelectedEmployees = () => {
    setWorkingRows([]);
    setSelectedEmployeeIds([]);
  };

  // =======================================================
  // SYNC WORKING HOURS
  // =======================================================

  const openSyncWorkingHoursModal = () => {
    if (workingRows.length === 0) {
      message.warning("Chưa có nhân viên để đồng bộ giờ công.");
      return;
    }

    setSyncWorkingHours(DEFAULT_WORKING_HOURS);
    setSyncWorkingHoursModalOpen(true);
  };

  const handleApplySyncWorkingHours = () => {
    const hours = toNumber(syncWorkingHours, null);
    if (hours === null || hours <= 0) {
      message.warning("Vui lòng nhập số giờ công hợp lệ.");
      return;
    }

    if (hours < MIN_WORKING_HOURS || hours > MAX_WORKING_HOURS) {
      message.warning(
        `Số giờ công phải từ ${MIN_WORKING_HOURS} đến ${MAX_WORKING_HOURS} giờ.`,
      );
      return;
    }

    setWorkingRows((previous) =>
      previous.map((row) => {
        const inTime = row.checkInTime || DEFAULT_CHECK_IN_TIME;
        return {
          ...row,

          workingHours: hours,

          checkOutTime: calculateCheckOutTimeStr(inTime, hours),
        };
      }),
    );

    message.success(
      `Đã đồng bộ giờ công ${hours} giờ cho tất cả ${workingRows.length} nhân viên.`,
    );
    setSyncWorkingHoursModalOpen(false);
  };

  // =======================================================
  // SYNC CHECK-IN TIME
  // =======================================================

  const openSyncCheckInModal = () => {
    if (workingRows.length === 0) {
      message.warning("Chưa có nhân viên để đồng bộ giờ vào.");
      return;
    }

    setSyncCheckInTime(dayjs("2000-01-01 07:30"));
    setSyncCheckInModalOpen(true);
  };

  const handleApplySyncCheckIn = () => {
    if (!syncCheckInTime) {
      message.warning("Vui lòng chọn giờ vào.");
      return;
    }

    const timeStr =
      typeof syncCheckInTime.format === "function"
        ? syncCheckInTime.format("HH:mm")
        : String(syncCheckInTime);

    setWorkingRows((previous) =>
      previous.map((row) => ({
        ...row,
        checkInTime: timeStr,
        checkOutTime: calculateCheckOutTimeStr(timeStr, row.workingHours),
      })),
    );

    message.success(
      `Đã đồng bộ giờ vào ${timeStr} cho tất cả ${workingRows.length} nhân viên.`,
    );
    setSyncCheckInModalOpen(false);
  };

  // =======================================================
  // CREATE WORKING HOURS
  // =======================================================

  const createWorkingHours = async (data) => {
    const response = await ctx.request({
      url: `${WORKING_HOURS_COLLECTION}:create`,

      method: "post",

      data,
    });

    return response?.data?.data || response?.data;
  };

  // =======================================================
  // CHECK EXISTING WORKING HOURS
  // =======================================================

  const checkExistingWorkingHours = async (employeeIds, workingDate) => {
    if (
      !Array.isArray(employeeIds) ||
      employeeIds.length === 0 ||
      !workingDate
    ) {
      return [];
    }

    const normalizedEmployeeIds = employeeIds.map((id) => Number(id));

    try {
      const response = await ctx.request({
        url: `${WORKING_HOURS_COLLECTION}:list`,

        method: "get",

        params: {
          page: 1,

          pageSize: 10000,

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
                  $in: normalizedEmployeeIds,
                },
              },

              {
                workingDate: {
                  $eq: workingDate,
                },
              },
            ],
          }),
        },
      });

      return response?.data?.data || [];
    } catch (error) {
      console.error("Check existing working hours error:", error);

      throw new Error("Không thể kiểm tra dữ liệu điểm danh hiện có.");
    }
  };

  // =======================================================
  // CREATE WORKING HOURS FOR ROWS
  // =======================================================

  const createWorkingHoursForRows = async (rows, workingDate) => {
    const records = rows.map((row) => {
      let formattedCheckIn = null;
      const inTime = row.checkInTime || DEFAULT_CHECK_IN_TIME;
      if (inTime) {
        if (typeof inTime.format === "function") {
          formattedCheckIn = `${workingDate} ${inTime.format("HH:mm:ss")}`;
        } else {
          const timeStr = String(inTime).trim();
          formattedCheckIn = `${workingDate} ${timeStr.length === 5 ? `${timeStr}:00` : timeStr}`;
        }
      }

      let formattedCheckOut = null;
      const outTime =
        row.checkOutTime ||
        calculateCheckOutTimeStr(inTime, row.workingHours);
      if (outTime) {
        if (typeof outTime.format === "function") {
          formattedCheckOut = `${workingDate} ${outTime.format("HH:mm:ss")}`;
        } else {
          const timeStr = String(outTime).trim();
          formattedCheckOut = `${workingDate} ${timeStr.length === 5 ? `${timeStr}:00` : timeStr}`;
        }
      }

      return {
        idEmployee: Number(row.idEmployee),

        workingDate,

        workingHours: Number(row.workingHours),

        checkInTime: formattedCheckIn,

        checkOutTime: formattedCheckOut,

        dayType: dayType,

        salaryCoefficient: Number(salaryCoefficient),
      };
    });

    await createWorkingHours(records);
  };

  // =======================================================
  // RESET FORM DATA
  // =======================================================

  const resetFormData = () => {
    setWorkingRows([]);

    setSelectedEmployeeIds([]);

    setEmployeeSearchKeyword("");

    if (dayjs && typeof dayjs === "function") {
      const initialDate = dayjs();

      form.setFieldsValue({
        workingDate: initialDate,
      });

      handleWorkingDateChange(initialDate);
    } else {
      setDayType(DAY_TYPE.NORMAL);
    }
  };

  // =======================================================
  // VALIDATE DAY TYPE / CONFIG
  // =======================================================

  const validateDayTypeConfiguration = () => {
    if (dayType === DAY_TYPE.NORMAL) {
      return true;
    }

    const requiredCode = dayType === DAY_TYPE.HOLIDAY ? "HOLIDAY" : "WEEKEND";

    const config = systemConfigurations?.[requiredCode];

    if (!config) {
      message.error(`Chưa cấu hình hệ số ${requiredCode}.`);

      return false;
    }

    const coefficient = Number(config.value);

    if (Number.isNaN(coefficient) || coefficient <= 0) {
      message.error(`Giá trị cấu hình ${requiredCode} không hợp lệ.`);

      return false;
    }

    return true;
  };

  // =======================================================
  // SUBMIT WORKING HOURS
  // =======================================================

  const submitWorkingHours = async (rows, workingDate, displayDate) => {
    if (!Array.isArray(rows) || rows.length === 0) {
      message.warning("Không có nhân viên cần tạo điểm danh.");

      return;
    }

    try {
      setLoading(true);

      await createWorkingHoursForRows(
        rows,

        workingDate,
      );

      const dayTypeLabel =
        dayType === DAY_TYPE.HOLIDAY
          ? "Ngày lễ"
          : dayType === DAY_TYPE.WEEKEND
            ? "Ngày cuối tuần"
            : "Ngày thường";

      message.success(
        `Đã tạo điểm danh cho ${rows.length} nhân viên ngày ${displayDate} - ${dayTypeLabel} - hệ số ×${salaryCoefficient}.`,
      );

      resetFormData();

      setTimeout(() => {
        ctx.view.close();
      }, 500);
    } catch (error) {
      console.error("Create working hours error:", error);

      message.error(error?.message || "Tạo điểm danh thất bại.");
    } finally {
      setLoading(false);
    }
  };

  // =======================================================
  // VALIDATE WORKING ROWS
  // =======================================================

  const validateWorkingRows = () => {
    if (!Array.isArray(workingRows) || workingRows.length === 0) {
      message.warning("Vui lòng chọn ít nhất một nhân viên.");

      return false;
    }

    const employeeIds = workingRows.map((row) => Number(row.idEmployee));

    const uniqueEmployeeIds = [...new Set(employeeIds)];

    if (employeeIds.length !== uniqueEmployeeIds.length) {
      message.error("Danh sách nhân viên có dữ liệu trùng.");

      return false;
    }

    for (const row of workingRows) {
      const employeeId = getRelationId(row.idEmployee);

      const workingHours = toNumber(row.workingHours, null);

      if (!employeeId) {
        message.error("Có nhân viên không hợp lệ trong danh sách.");

        return false;
      }

      if (
        workingHours === null ||
        workingHours === undefined ||
        Number.isNaN(Number(workingHours))
      ) {
        message.error("Vui lòng nhập số giờ công cho tất cả nhân viên.");

        return false;
      }

      if (workingHours < MIN_WORKING_HOURS) {
        message.error(
          `Số giờ công phải lớn hơn hoặc bằng ${MIN_WORKING_HOURS}.`,
        );

        return false;
      }

      if (workingHours > MAX_WORKING_HOURS) {
        message.error(
          `Số giờ công không được lớn hơn ${MAX_WORKING_HOURS} giờ/ngày.`,
        );

        return false;
      }
    }

    return true;
  };

  // =======================================================
  // SUBMIT
  // =======================================================

  const handleSubmit = async (values) => {
    // ===================================================
    // VALIDATE DATE
    // ===================================================

    if (!values.workingDate) {
      message.warning("Vui lòng chọn ngày công.");

      return;
    }

    // ===================================================
    // VALIDATE CONFIGURATION
    // ===================================================

    if (configurationLoading) {
      message.warning(
        "Hệ thống đang tải cấu hình hệ số lương. Vui lòng thử lại.",
      );

      return;
    }

    const isDayTypeValid = validateDayTypeConfiguration();

    if (!isDayTypeValid) {
      return;
    }

    // ===================================================
    // VALIDATE EMPLOYEES
    // ===================================================

    const isValid = validateWorkingRows();

    if (!isValid) {
      return;
    }

    // ===================================================
    // FORMAT DATE
    // ===================================================

    const workingDate =
      values.workingDate && typeof values.workingDate.format === "function"
        ? values.workingDate.format("YYYY-MM-DD")
        : null;

    if (!workingDate) {
      message.error("Ngày công không hợp lệ.");

      return;
    }

    const displayDate = values.workingDate.format("DD/MM/YYYY");

    try {
      setLoading(true);

      // ===================================================
      // GET ALL EMPLOYEE IDS
      // ===================================================

      const employeeIds = workingRows.map((row) => Number(row.idEmployee));

      // ===================================================
      // CHECK EXISTING WORKING HOURS
      // ===================================================

      const existingRecords = await checkExistingWorkingHours(
        employeeIds,

        workingDate,
      );

      // ===================================================
      // GET EXISTING EMPLOYEE IDS
      // ===================================================

      const existingEmployeeIds = [
        ...new Set(
          existingRecords

            .map((record) => Number(getRelationId(record.idEmployee)))

            .filter((id) => !Number.isNaN(id)),
        ),
      ];

      // ===================================================
      // GET ROWS TO CREATE
      // ===================================================

      const rowsToCreate = workingRows.filter(
        (row) => !existingEmployeeIds.includes(Number(row.idEmployee)),
      );

      // ===================================================
      // GET DUPLICATE EMPLOYEES
      // ===================================================

      const duplicateEmployees = workingRows

        .filter((row) => existingEmployeeIds.includes(Number(row.idEmployee)))

        .map((row) => getEmployeeById(row.idEmployee))

        .filter(Boolean);

      // ===================================================
      // ALL EMPLOYEES ALREADY HAVE WORKING HOURS
      // ===================================================

      if (rowsToCreate.length === 0) {
        message.warning(
          `Các nhân viên được chọn đã điểm danh ngày ${displayDate}.`,
        );

        return;
      }

      // ===================================================
      // FOUND DUPLICATE EMPLOYEES
      // ===================================================

      if (duplicateEmployees.length > 0) {
        var employeeNames = duplicateEmployees

          .slice(0, MAX_DISPLAY_EMPLOYEES)

          .map(
            (employee) => employee.name || employee.code || `ID ${employee.id}`,
          )

          .join(", ");

        if (duplicateEmployees.length > MAX_DISPLAY_EMPLOYEES) {
          employeeNames += ` và ${duplicateEmployees.length - MAX_DISPLAY_EMPLOYEES} nhân viên khác`;
        }

        Modal.confirm({
          title: "Nhân viên đã điểm danh",

          content: (
            <div>
              <Typography.Paragraph>
                Nhân viên{" "}
                <Typography.Text strong>{employeeNames}</Typography.Text> đã
                điểm danh ngày{" "}
                <Typography.Text strong>{displayDate}</Typography.Text>.
              </Typography.Paragraph>

              <Typography.Paragraph
                type="secondary"
                style={{
                  marginBottom: 0,
                }}
              >
                Hệ thống sẽ bỏ qua các nhân viên này. Bạn có muốn tiếp tục?
              </Typography.Paragraph>
            </div>
          ),

          okText: "Tiếp tục",

          cancelText: "Hủy",

          centered: true,

          onOk: async () => {
            await submitWorkingHours(
              rowsToCreate,

              workingDate,

              displayDate,
            );
          },
        });

        return;
      }

      // ===================================================
      // NO DUPLICATE
      // ===================================================

      Modal.confirm({
        title: "Xác nhận lưu điểm danh",

        content: (
          <div>
            <Typography.Paragraph>
              Bạn đang tạo điểm danh cho{" "}
              <Typography.Text strong>{rowsToCreate.length}</Typography.Text>{" "}
              nhân viên ngày{" "}
              <Typography.Text strong>{displayDate}</Typography.Text>.
            </Typography.Paragraph>

            <Typography.Paragraph
              style={{
                marginBottom: 0,
              }}
            >
              Loại ngày:{" "}
              <Typography.Text strong>
                {dayType === DAY_TYPE.HOLIDAY
                  ? "Ngày lễ"
                  : dayType === DAY_TYPE.WEEKEND
                    ? "Ngày cuối tuần"
                    : "Ngày thường"}
              </Typography.Text>
            </Typography.Paragraph>
          </div>
        ),

        okText: "Lưu",

        cancelText: "Hủy",

        centered: true,

        onOk: async () => {
          await submitWorkingHours(
            rowsToCreate,

            workingDate,

            displayDate,
          );
        },
      });
    } catch (error) {
      console.error("Submit working hours error:", error);

      message.error(error?.message || "Không thể kiểm tra dữ liệu điểm danh.");
    } finally {
      setLoading(false);
    }
  };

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

      dataIndex: "name",

      key: "name",

      width: 220,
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

      width: 180,

      render: (_, record) =>
        record?.skillLevel?.name || record?.skillLevel?.title || "-",
    },
  ];

  // =======================================================
  // EMPLOYEE ROW SELECTION
  // =======================================================

  const employeeRowSelection = {
    selectedRowKeys: selectedEmployeeIds,

    onChange: (keys) => {
      const normalizedKeys = keys.map((key) => Number(key));

      setSelectedEmployeeIds(normalizedKeys);
    },
  };

  // =======================================================
  // SELECT ALL EMPLOYEES
  // =======================================================

  const isAllEmployeesSelected = useMemo(() => {
    if (!filteredEmployees || filteredEmployees.length === 0) return false;
    const selectedSet = new Set(selectedEmployeeIds.map(Number));
    return filteredEmployees.every((emp) => selectedSet.has(Number(emp.id)));
  }, [filteredEmployees, selectedEmployeeIds]);

  const isSomeEmployeesSelected = useMemo(() => {
    if (!filteredEmployees || filteredEmployees.length === 0) return false;
    const selectedSet = new Set(selectedEmployeeIds.map(Number));
    return filteredEmployees.some((emp) => selectedSet.has(Number(emp.id)));
  }, [filteredEmployees, selectedEmployeeIds]);

  const handleToggleSelectAllEmployees = (e) => {
    const checked = e.target.checked;
    if (checked) {
      const allFilteredIds = filteredEmployees.map((emp) => Number(emp.id));
      setSelectedEmployeeIds((prev) => {
        const set = new Set([...prev, ...allFilteredIds]);
        return Array.from(set);
      });
    } else {
      const filteredIdSet = new Set(
        filteredEmployees.map((emp) => Number(emp.id)),
      );
      setSelectedEmployeeIds((prev) =>
        prev.filter((id) => !filteredIdSet.has(Number(id))),
      );
    }
  };

  // =======================================================
  // WORKING HOURS COLUMNS
  // =======================================================

  const workingColumns = [
    {
      title: "STT",

      key: "index",

      width: 50,

      align: "center",

      render: (_, __, index) => index + 1,
    },

    {
      title: "Mã nhân viên",

      key: "code",

      width: 120,

      render: (_, record) => {
        const employee = getEmployeeById(record.idEmployee);

        return <Typography.Text>{employee?.code || "-"}</Typography.Text>;
      },
    },

    {
      title: "Nhân viên",

      width: 180,

      key: "employee",

      render: (_, record) => {
        const employee = getEmployeeById(record.idEmployee);

        return (
          <Typography.Text strong>{employee?.name || "-"}</Typography.Text>
        );
      },
    },

    {
      title: "Giờ công",

      key: "workingHours",

      width: 100,

      render: (_, record) => (
        <InputNumber
          min={MIN_WORKING_HOURS}
          max={MAX_WORKING_HOURS}
          step={0.5}
          precision={2}
          style={{
            width: "100%",
          }}
          value={record.workingHours}
          placeholder="Nhập số giờ"
          addonAfter="giờ"
          onChange={(value) =>
            updateWorkingRow(
              record.idEmployee,

              "workingHours",

              value,
            )
          }
        />
      ),
    },

    {
      title: "Giờ vào",

      key: "checkInTime",

      width: 120,

      render: (_, record) => (
        <TimePicker
          format="HH:mm"
          placeholder="07:30"
          allowClear={false}
          style={{
            width: "100%",
          }}
          value={
            record.checkInTime
              ? typeof record.checkInTime.format === "function"
                ? record.checkInTime
                : dayjs(`2000-01-01 ${record.checkInTime}`)
              : dayjs(`2000-01-01 ${DEFAULT_CHECK_IN_TIME}`)
          }
          onChange={(time) =>
            updateWorkingRow(
              record.idEmployee,
              "checkInTime",
              time ? time.format("HH:mm") : DEFAULT_CHECK_IN_TIME,
            )
          }
        />
      ),
    },

    {
      title: "Giờ ra",

      key: "checkOutTime",

      width: 120,

      render: (_, record) => {
        const outTimeVal = record.checkOutTime
          ? typeof record.checkOutTime.format === "function"
            ? record.checkOutTime
            : dayjs(`2000-01-01 ${record.checkOutTime}`)
          : null;

        return (
          <TimePicker
            format="HH:mm"
            placeholder="Giờ ra"
            allowClear
            style={{
              width: "100%",
            }}
            value={outTimeVal}
            onChange={(time) =>
              updateWorkingRow(
                record.idEmployee,
                "checkOutTime",
                time ? time.format("HH:mm") : null,
              )
            }
          />
        );
      },
    },

    {
      title: "",

      key: "action",

      fixed: "right",

      width: 50,

      align: "center",

      render: (_, record) => (
        <Tooltip title="Xóa nhân viên">
          <Button
            danger
            type="text"
            icon={<DeleteOutlined />}
            onClick={() => removeEmployee(record.idEmployee)}
          />
        </Tooltip>
      ),
    },
  ];

  // =======================================================
  // RENDER
  // =======================================================

  return (
    <div
      style={{
        width: "100%",
      }}
    >
      <Spin spinning={loading || configurationLoading}>
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          {/* ============================================= */}
          {/* WORKING DATE */}
          {/* ============================================= */}

          <Flex gap={12} align="end" justify="start" wrap="wrap">
            <Form.Item
              label="Ngày công"
              name="workingDate"
              rules={[
                {
                  required: true,

                  message: "Vui lòng chọn ngày công.",
                },
              ]}
            >
              <DatePicker
                style={{
                  width: 300,

                  maxWidth: 400,
                }}
                format="DD/MM/YYYY"
                placeholder="Chọn ngày công"
                allowClear={false}
                onChange={(date) => {
                  handleWorkingDateChange(date);
                }}
                disabledDate={(current) => {
                  if (!current || !dayjs) {
                    return false;
                  }

                  return current.isAfter(dayjs(), "day");
                }}
              />
            </Form.Item>
            <Flex
              gap={24}
              wrap="wrap"
              align="center"
              style={{
                marginBottom: 20,
              }}
            >
              <Checkbox
                checked={dayType === DAY_TYPE.HOLIDAY}
                onChange={(event) => handleHolidayChange(event.target.checked)}
              >
                Ngày lễ
              </Checkbox>

              <Checkbox
                checked={dayType === DAY_TYPE.WEEKEND}
                onChange={(event) => handleWeekendChange(event.target.checked)}
              >
                Ngày cuối tuần
              </Checkbox>
            </Flex>
          </Flex>

          {/* ============================================= */}
          {/* EMPLOYEE HEADER */}
          {/* ============================================= */}

          <Flex
            justify="space-between"
            align="center"
            wrap="wrap"
            gap={12}
            style={{
              marginTop: 8,

              marginBottom: 12,
            }}
          >
            <Flex vertical gap={2}>
              <Typography.Title
                level={5}
                style={{
                  margin: 0,
                }}
              >
                Danh sách nhân viên
              </Typography.Title>

              <Typography.Text type="secondary">
                Mặc định số giờ công của nhân viên mới là{" "}
                {DEFAULT_WORKING_HOURS} giờ.
              </Typography.Text>
            </Flex>

            <Flex gap={8} wrap="wrap">
              <Button
                disabled={workingRows.length === 0}
                onClick={resetSelectedEmployees}
              >
                Đặt lại
              </Button>

              <Button
                icon={<SyncOutlined />}
                disabled={workingRows.length === 0}
                onClick={openSyncWorkingHoursModal}
              >
                Đồng bộ giờ công
              </Button>

              <Button
                icon={<SyncOutlined />}
                disabled={workingRows.length === 0}
                onClick={openSyncCheckInModal}
              >
                Đồng bộ giờ vào
              </Button>

              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={openEmployeeModal}
              >
                Thêm nhân viên
              </Button>
            </Flex>
          </Flex>

          {/* ============================================= */}
          {/* WORKING HOURS TABLE */}
          {/* ============================================= */}

          <Table
            rowKey="key"
            bordered
            size="middle"
            columns={workingColumns}
            dataSource={workingRows}
            pagination={{
              defaultPageSize: 10,
              showSizeChanger: true,
              pageSizeOptions: ["10", "20", "50", "100"],
              showTotal: (total) => `Tổng ${total} nhân viên`,
            }}
            scroll={{
              x: 720,
            }}
            locale={{
              emptyText: (
                <Flex
                  vertical
                  align="center"
                  gap={12}
                  style={{
                    padding: 24,
                  }}
                >
                  <Typography.Text type="secondary">
                    Chưa có nhân viên nào được chọn.
                  </Typography.Text>

                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={openEmployeeModal}
                  >
                    Thêm nhân viên
                  </Button>
                </Flex>
              ),
            }}
          />

          {/* ============================================= */}
          {/* SAVE */}
          {/* ============================================= */}

          <Flex
            justify="end"
            style={{
              marginTop: 24,
            }}
          >
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={loading}
              disabled={workingRows.length === 0 || configurationLoading}
            >
              Lưu điểm danh
            </Button>
          </Flex>
        </Form>

        {/* ============================================= */}
        {/* EMPLOYEE MODAL */}
        {/* ============================================= */}

        <Modal
          open={employeeModalOpen}
          title="Chọn nhân viên"
          width={850}
          centered
          okText="Xác nhận"
          cancelText="Hủy"
          onCancel={() => {
            setSelectedEmployeeIds([]);

            setEmployeeSearchKeyword("");

            setEmployeePositionFilter(undefined);

            setEmployeeSkillFilter(undefined);

            setEmployeeModalOpen(false);
          }}
          onOk={saveEmployeeSelection}
        >
          {/* ============================================= */}
          {/* SEARCH EMPLOYEE */}
          {/* ============================================= */}
          <Typography.Text strong>Tìm kiếm</Typography.Text>
          <Flex
            justify="space-between"
            align="center"
            wrap="wrap"
            gap={16}
            style={{ marginBottom: 16 }}
          >
            <Flex
              gap={8}
              justify="space-between"
              align="center"
              wrap="wrap"
              style={{ flex: 1 }}
            >
              <Input
                allowClear
                prefix={<UserOutlined />}
                placeholder="Phân tách bằng dấu phẩy để tìm kiếm nhiều nhân viên"
                value={employeeSearchKeyword}
                onChange={(event) =>
                  setEmployeeSearchKeyword(event.target.value)
                }
                style={{ flex: "1 1 240px" }}
              />
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Chức vụ"
                value={employeePositionFilter}
                options={employeePositionOptions}
                onChange={setEmployeePositionFilter}
                style={{ flex: "1 1 180px" }}
              />
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Tay nghề"
                value={employeeSkillFilter}
                options={employeeSkillOptions}
                onChange={setEmployeeSkillFilter}
                style={{ flex: "1 1 180px" }}
              />
            </Flex>
            <Tag color="blue" style={{ padding: 4 }}>
              Đang chọn: {selectedEmployeeIds.length} nhân viên
            </Tag>
          </Flex>

          <Flex
            justify="space-between"
            align="center"
            wrap="wrap"
            gap={12}
            style={{ marginBottom: 12 }}
          >
            <Checkbox
              indeterminate={isSomeEmployeesSelected && !isAllEmployeesSelected}
              checked={isAllEmployeesSelected}
              onChange={handleToggleSelectAllEmployees}
              disabled={filteredEmployees.length === 0}
            >
              <Typography.Text strong>Chọn/bỏ chọn tất cả</Typography.Text>
              {filteredEmployees.length > 0 && (
                <Typography.Text type="secondary" style={{ marginLeft: 6 }}>
                  ({filteredEmployees.length} nhân viên)
                </Typography.Text>
              )}
            </Checkbox>
          </Flex>

          {/* ============================================= */}
          {/* EMPLOYEE TABLE */}
          {/* ============================================= */}

          <Table
            rowKey="id"
            bordered
            size="middle"
            loading={employeeLoading}
            rowSelection={employeeRowSelection}
            columns={employeeModalColumns}
            dataSource={filteredEmployees}
            scroll={{
              x: 750,
            }}
            pagination={{
              pageSize: 10,

              showSizeChanger: false,

              showTotal: (total) => `Tổng ${total} nhân viên`,
            }}
            locale={{
              emptyText:
                employeeSearchKeyword && employeeSearchKeyword.trim() !== ""
                  ? "Không tìm thấy nhân viên phù hợp."
                  : "Không có nhân viên.",
            }}
          />
        </Modal>

        {/* ============================================= */}
        {/* SYNC WORKING HOURS MODAL */}
        {/* ============================================= */}

        <Modal
          open={syncWorkingHoursModalOpen}
          title="Đồng bộ giờ công"
          centered
          width={400}
          okText="Áp dụng"
          cancelText="Hủy"
          onCancel={() => setSyncWorkingHoursModalOpen(false)}
          onOk={handleApplySyncWorkingHours}
        >
          <Flex vertical gap={12} style={{ padding: "12px 0" }}>
            <Typography.Text>
              Chọn hoặc nhập số giờ công để áp dụng cho tất cả{" "}
              <strong>{workingRows.length}</strong> nhân viên:
            </Typography.Text>

            <Flex align="center" gap={12}>
              <Typography.Text strong style={{ width: 80 }}>
                Giờ công:
              </Typography.Text>
              <InputNumber
                min={MIN_WORKING_HOURS}
                max={MAX_WORKING_HOURS}
                step={0.5}
                precision={2}
                placeholder="Nhập số giờ"
                addonAfter="giờ"
                value={syncWorkingHours}
                onChange={setSyncWorkingHours}
                style={{ flex: 1 }}
              />
            </Flex>

            <Flex align="center" gap={8} wrap="wrap">
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Gợi ý:
              </Typography.Text>
              {[4, 6, 8, 10, 12].map((h) => (
                <Tag
                  key={h}
                  color={Number(syncWorkingHours) === h ? "blue" : "default"}
                  style={{ cursor: "pointer" }}
                  onClick={() => setSyncWorkingHours(h)}
                >
                  {h} giờ
                </Tag>
              ))}
            </Flex>
          </Flex>
        </Modal>

        {/* ============================================= */}
        {/* SYNC CHECK-IN MODAL */}
        {/* ============================================= */}

        <Modal
          open={syncCheckInModalOpen}
          title="Đồng bộ giờ vào"
          centered
          width={400}
          okText="Áp dụng"
          cancelText="Hủy"
          onCancel={() => setSyncCheckInModalOpen(false)}
          onOk={handleApplySyncCheckIn}
        >
          <Flex vertical gap={12} style={{ padding: "12px 0" }}>
            <Typography.Text>
              Chọn giờ vào để áp dụng cho tất cả{" "}
              <strong>{workingRows.length}</strong> nhân viên:
            </Typography.Text>

            <Flex align="center" gap={12}>
              <Typography.Text strong style={{ width: 80 }}>
                Giờ vào:
              </Typography.Text>
              <TimePicker
                format="HH:mm"
                placeholder="Chọn giờ vào"
                value={syncCheckInTime}
                onChange={setSyncCheckInTime}
                style={{ flex: 1 }}
              />
            </Flex>

            <Flex align="center" gap={8} wrap="wrap">
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Gợi ý:
              </Typography.Text>
              {["07:00", "07:30", "08:00"].map((t) => (
                <Tag
                  key={t}
                  color={
                    syncCheckInTime &&
                    typeof syncCheckInTime.format === "function" &&
                    syncCheckInTime.format("HH:mm") === t
                      ? "blue"
                      : "default"
                  }
                  style={{ cursor: "pointer" }}
                  onClick={() => setSyncCheckInTime(dayjs(`2000-01-01 ${t}`))}
                >
                  {t}
                </Tag>
              ))}
            </Flex>
          </Flex>
        </Modal>
      </Spin>
    </div>
  );
};

// =========================================================
// RENDER
// =========================================================

ctx.render(<App />);
