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
  TimePicker,
  Tooltip,
  Alert,
} = antd;

const { SaveOutlined, UserOutlined, ReloadOutlined, SyncOutlined, InfoCircleOutlined } = antdIcons;

const { useState, useEffect, useMemo } = React;

// =========================================================
// DAYJS
// =========================================================

const dayjs = ctxDayjs || window.dayjs;

// =========================================================
// CONFIG & CONSTANTS
// =========================================================

const EMPLOYEE_COLLECTION = "PUN_Employees";
const WORKING_HOURS_COLLECTION = "PUN_Working_Hours";
const PARADISE_CHECK_IN_COLLECTION = "checkINParadise";

// Biến cấu hình chung
const DEFAULT_CHECKIN_TIME = "07:30";
const LUNCH_BREAK_HOURS = 1; // Số giờ nghỉ trưa mặc định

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

const formatTime = (timeVal, fmt = "HH:mm") => {
  if (!timeVal) return "";
  const d = dayjs(timeVal);
  if (!d.isValid()) return "";
  return typeof d.tz === "function"
    ? d.tz("Asia/Ho_Chi_Minh").format(fmt)
    : d.format(fmt);
};

const parseParadiseTime = (val, dateStr) => {
  if (!val) return null;
  if (typeof val === "string" && /^\d{1,2}:\d{2}(:\d{2})?$/.test(val.trim())) {
    return dayjs(`${dateStr} ${val.trim()}`);
  }
  const d = dayjs(val);
  if (!d.isValid()) return null;
  const timeStr =
    typeof d.tz === "function"
      ? d.tz("Asia/Ho_Chi_Minh").format("HH:mm:ss")
      : d.format("HH:mm:ss");
  return dayjs(`${dateStr} ${timeStr}`);
};

// =========================================================
// APP
// =========================================================

const App = () => {
  const [form] = Form.useForm();

  const [loading, setLoading] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [workingRows, setWorkingRows] = useState([]);

  // Search & Filter
  const [employeeSearchKeyword, setEmployeeSearchKeyword] = useState("");
  const [employeePositionFilter, setEmployeePositionFilter] =
    useState(undefined);
  const [employeeSkillFilter, setEmployeeSkillFilter] = useState(undefined);

  // Sync Checkout Modal
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [syncTime, setSyncTime] = useState(null);
  const [syncingParadise, setSyncingParadise] = useState(false);

  // =======================================================
  // LOAD EMPLOYEES
  // =======================================================

  const loadEmployees = async () => {
    try {
      const response = await ctx.request({
        url: `${EMPLOYEE_COLLECTION}:list`,
        method: "get",
        params: {
          page: 1,
          pageSize: 100000,
          sort: ["code", "name"],
          fields: ["id", "code", "name", "idPosition", "status", "deletedAt"],
          appends: ["Position", "skillLevel"],
          filter: JSON.stringify({
            $and: [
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
            ],
          }),
        },
      });

      const data = response?.data?.data || [];
      setEmployees(data);
    } catch (error) {
      console.error("Load employees error:", error);
      message.error("Không thể tải danh sách nhân viên.");
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  // =======================================================
  // LOAD WORKING HOURS BY DATE
  // =======================================================

  const loadWorkingHoursByDate = async (targetDate) => {
    if (!targetDate) {
      setWorkingRows([]);
      return;
    }

    const dateStr =
      typeof targetDate.format === "function"
        ? targetDate.format("YYYY-MM-DD")
        : dayjs(targetDate).format("YYYY-MM-DD");

    try {
      setLoading(true);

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
            "checkInTime",
            "checkOutTime",
            "isSyncByParadise",
            "dayType",
            "salaryCoefficient",
            "createdAt",
          ],
          filter: JSON.stringify({
            workingDate: {
              $eq: dateStr,
            },
          }),
          sort: ["id"],
        },
      });

      const data = response?.data?.data || [];
      const rows = data.map((item) => {
        const defaultTime = dayjs(`${dateStr} ${DEFAULT_CHECKIN_TIME}:00`);
        const initialCheckIn = item.checkInTime ? dayjs(item.checkInTime) : defaultTime;
        const initialCheckOut = item.checkOutTime ? dayjs(item.checkOutTime) : null;
        const initialWorkingHours = item.workingHours;
        const isSync = Boolean(item.isSyncByParadise);

        return {
          id: item.id,
          key: item.id,
          idEmployee: Number(getRelationId(item.idEmployee)),
          workingDate: item.workingDate,
          workingHours: initialWorkingHours,
          checkInTime: initialCheckIn,
          checkOutTime: initialCheckOut,
          isSyncByParadise: isSync,
          // Original values to compare
          originalWorkingHours: initialWorkingHours,
          originalCheckInTime: initialCheckIn,
          originalCheckOutTime: initialCheckOut,
          originalIsSyncByParadise: isSync,
          dayType: item.dayType,
          salaryCoefficient: item.salaryCoefficient,
          createdAt: item.createdAt,
        };
      });

      setWorkingRows(rows);
    } catch (error) {
      console.error("Load working hours error:", error);
      message.error("Không thể tải dữ liệu điểm danh theo ngày.");
    } finally {
      setLoading(false);
    }
  };

  // Set default initial date & load
  useEffect(() => {
    if (dayjs && typeof dayjs === "function") {
      const initialDate = dayjs();
      form.setFieldsValue({
        workingDate: initialDate,
      });
      loadWorkingHoursByDate(initialDate);
    }
  }, []);

  // =======================================================
  // GET EMPLOYEE BY ID / CODE
  // =======================================================

  const getEmployeeById = (employeeId) => {
    return employees.find(
      (employee) => Number(employee.id) === Number(employeeId),
    );
  };

  const getEmployeeByCode = (code) => {
    if (!code) return null;
    return employees.find(
      (employee) =>
        String(employee.code).trim().toLowerCase() ===
        String(code).trim().toLowerCase(),
    );
  };

  // =======================================================
  // OPTIONS
  // =======================================================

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
  // FILTERED WORKING ROWS
  // =======================================================

  const filteredWorkingRows = useMemo(() => {
    const raw = employeeSearchKeyword ?? "";
    const keywords = raw
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);

    return workingRows.filter((row) => {
      const employee = getEmployeeById(row.idEmployee);
      const code = String(employee?.code ?? "").toLowerCase();
      const name = String(employee?.name ?? "").toLowerCase();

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
    workingRows,
    employees,
    employeeSearchKeyword,
    employeePositionFilter,
    employeeSkillFilter,
  ]);

  // =======================================================
  // CHANGED ROWS COUNT
  // =======================================================

  const changedRowsCount = useMemo(() => {
    return workingRows.filter((row) => {
      const hoursChanged =
        row.originalWorkingHours !== undefined &&
        row.originalWorkingHours !== null &&
        Number(row.workingHours) !== Number(row.originalWorkingHours);
      const inChanged =
        formatTime(row.checkInTime) !== formatTime(row.originalCheckInTime);
      const outChanged =
        formatTime(row.checkOutTime) !== formatTime(row.originalCheckOutTime);
      const syncChanged =
        Boolean(row.isSyncByParadise) !== Boolean(row.originalIsSyncByParadise);
      return hoursChanged || inChanged || outChanged || syncChanged;
    }).length;
  }, [workingRows]);

  // =======================================================
  // SYNC SUGGESTIONS (CALCULATED FROM 07:30)
  // =======================================================

  const syncSuggestions = useMemo(() => {
    const workingDateVal = form.getFieldValue("workingDate");
    const workingDateStr =
      workingDateVal && typeof workingDateVal.format === "function"
        ? workingDateVal.format("YYYY-MM-DD")
        : dayjs().format("YYYY-MM-DD");

    // Mốc bắt đầu mặc định: DEFAULT_CHECKIN_TIME
    const baseStart = dayjs(`${workingDateStr} ${DEFAULT_CHECKIN_TIME}:00`);
    if (!baseStart.isValid()) return [];

    // Tìm các mức workingHours xuất hiện trong danh sách lọc (nếu không có thì mặc định 8h)
    const distinctHours = [
      ...new Set(
        filteredWorkingRows
          .map((r) => Number(r.workingHours))
          .filter((h) => !Number.isNaN(h) && h > 0),
      ),
    ];
    if (distinctHours.length === 0) {
      distinctHours.push(8);
    }

    const list = [];
    const addedTimes = new Set();

    const addSug = (hourOffset, label, tooltip, color) => {
      const t = baseStart.add(hourOffset, "hour");
      const timeStr = t.format("HH:mm");
      if (!addedTimes.has(timeStr)) {
        addedTimes.add(timeStr);
        list.push({
          time: t,
          timeStr,
          label,
          tooltip,
          color,
        });
      }
    };

    distinctHours
      .sort((a, b) => a - b)
      .forEach((h) => {
        // Gợi ý làm đúng số giờ h (không nghỉ trưa)
        addSug(
          h,
          `${baseStart.add(h, "hour").format("HH:mm")} (${h}h)`,
          `${DEFAULT_CHECKIN_TIME} + ${h}h làm việc liên tục`,
          "blue",
        );

        // Gợi ý làm h + LUNCH_BREAK_HOURS nghỉ trưa (nếu làm từ 5h trở lên)
        if (h >= 5) {
          addSug(
            h + LUNCH_BREAK_HOURS,
            `${baseStart.add(h + LUNCH_BREAK_HOURS, "hour").format("HH:mm")} (${h}h + ${LUNCH_BREAK_HOURS}h trưa)`,
            `${DEFAULT_CHECKIN_TIME} + ${h}h làm việc + ${LUNCH_BREAK_HOURS}h nghỉ trưa`,
            "cyan",
          );
        }

        // Gợi ý ca dài / tăng ca nghỉ trưa thêm 30p
        if (h >= 7) {
          const extendedBreak = LUNCH_BREAK_HOURS + 0.5;
          addSug(
            h + extendedBreak,
            `${baseStart.add(h + extendedBreak, "hour").format("HH:mm")} (${h}h + ${extendedBreak}h trưa)`,
            `${DEFAULT_CHECKIN_TIME} + ${h}h làm việc + ${extendedBreak}h nghỉ trưa`,
            "purple",
          );
        }
      });

    // Mốc tăng ca phổ biến từ ca 8h
    const ot1 = 8 + LUNCH_BREAK_HOURS + 1;
    const ot2 = 8 + LUNCH_BREAK_HOURS + 1.5;
    addSug(
      ot1,
      `${baseStart.add(ot1, "hour").format("HH:mm")} (+1h tăng ca)`,
      `${DEFAULT_CHECKIN_TIME} + 8h làm việc + ${LUNCH_BREAK_HOURS}h nghỉ trưa + 1h tăng ca`,
      "orange",
    );
    addSug(
      ot2,
      `${baseStart.add(ot2, "hour").format("HH:mm")} (+1.5h tăng ca)`,
      `${DEFAULT_CHECKIN_TIME} + 8h làm việc + ${LUNCH_BREAK_HOURS}h nghỉ trưa + 1.5h tăng ca`,
      "volcano",
    );

    return list;
  }, [workingRows, form]);

  // =======================================================
  // UPDATE SINGLE ROW
  // =======================================================

  const updateWorkingRow = (rowId, field, value) => {
    setWorkingRows((previous) =>
      previous.map((row) => {
        if (row.id !== rowId) {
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
  // SYNC FROM PARADISE
  // =======================================================

  const handleSyncFromParadise = async () => {
    const workingDateVal = form.getFieldValue("workingDate");
    if (!workingDateVal) {
      message.warning("Vui lòng chọn ngày công.");
      return;
    }

    const workingDateStr =
      typeof workingDateVal.format === "function"
        ? workingDateVal.format("YYYY-MM-DD")
        : dayjs(workingDateVal).format("YYYY-MM-DD");

    try {
      setSyncingParadise(true);

      const response = await ctx.request({
        url: `${PARADISE_CHECK_IN_COLLECTION}:list`,
        method: "get",
        params: {
          page: 1,
          pageSize: 10000,
          fields: [
            "id",
            "AttDate",
            "AttStart",
            "AttEnd",
            "EmployeeID",
            "WorkingTime",
          ],
          filter: JSON.stringify({
            $and: [
              {
                AttDate: {
                  $dateOn: workingDateStr,
                },
              },
              {
                AttStart: {
                  $notEmpty: true,
                },
              },
            ],
          }),
        },
      });

      const paradiseData = response?.data?.data || [];
      if (paradiseData.length === 0) {
        message.info(
          `Không tìm thấy dữ liệu điểm danh trên Paradise trong ngày ${dayjs(workingDateVal).format("DD/MM/YYYY")}.`,
        );
        return;
      }

      // Map paradise data by EmployeeID (prefer item with AttEnd if multiple exist)
      const paradiseMap = new Map();
      paradiseData.forEach((item) => {
        if (item.EmployeeID) {
          const key = String(item.EmployeeID).trim().toLowerCase();
          const existing = paradiseMap.get(key);
          if (!existing || (!existing.AttEnd && item.AttEnd)) {
            paradiseMap.set(key, item);
          }
        }
      });

      let updatedCount = 0;
      setWorkingRows((previous) =>
        previous.map((row) => {
          const employee = getEmployeeById(row.idEmployee);
          const empCode = employee?.code
            ? String(employee.code).trim().toLowerCase()
            : null;
          if (!empCode || !paradiseMap.has(empCode)) {
            return row;
          }

          const pItem = paradiseMap.get(empCode);
          let newWorkingHours = row.workingHours;
          let newCheckInTime = row.checkInTime;
          let newCheckOutTime = row.checkOutTime;

          if (
            pItem.WorkingTime !== undefined &&
            pItem.WorkingTime !== null &&
            pItem.WorkingTime !== ""
          ) {
            const parsedHours = Number(pItem.WorkingTime);
            newWorkingHours = !Number.isNaN(parsedHours)
              ? parsedHours
              : pItem.WorkingTime;
          }

          if (pItem.AttStart) {
            const inTime = parseParadiseTime(pItem.AttStart, workingDateStr);
            if (inTime && inTime.isValid()) {
              newCheckInTime = inTime;
            }
          }

          if (pItem.AttEnd) {
            const outTime = parseParadiseTime(pItem.AttEnd, workingDateStr);
            if (outTime && outTime.isValid()) {
              newCheckOutTime = outTime;
            }
          }

          updatedCount++;

          return {
            ...row,
            workingHours: newWorkingHours,
            checkInTime: newCheckInTime,
            checkOutTime: newCheckOutTime,
            isSyncByParadise: true,
          };
        }),
      );

      if (updatedCount > 0) {
        message.success(
          `Đã đồng bộ dữ liệu từ Paradise cho ${updatedCount} nhân viên. Nhấn "Lưu thay đổi" để lưu.`,
        );
      } else {
        message.warning(
          "Không có nhân viên nào trong danh sách khớp với dữ liệu Paradise.",
        );
      }
    } catch (error) {
      console.error("Sync checkout from Paradise error:", error);
      message.error(error?.message || "Đồng bộ từ Paradise thất bại.");
    } finally {
      setSyncingParadise(false);
    }
  };

  // =======================================================
  // SYNC CHECKOUT BY CHECKIN (+ 1 HOUR LUNCH BREAK)
  // =======================================================

  const handleSyncCheckOutByCheckIn = () => {
    if (filteredWorkingRows.length === 0) {
      message.warning("Không có nhân viên nào trong danh sách lọc.");
      return;
    }

    const workingDateVal = form.getFieldValue("workingDate");
    const workingDateStr =
      workingDateVal && typeof workingDateVal.format === "function"
        ? workingDateVal.format("YYYY-MM-DD")
        : dayjs().format("YYYY-MM-DD");

    const filteredIds = new Set(filteredWorkingRows.map((r) => r.id));

    let updatedCount = 0;
    setWorkingRows((previous) =>
      previous.map((row) => {
        if (!filteredIds.has(row.id)) {
          return row;
        }

        // Chỉ áp dụng cho các dòng có isSyncByParadise khác true
        if (row.isSyncByParadise) {
          return row;
        }

        let inTime = null;
        if (row.checkInTime && typeof row.checkInTime.format === "function") {
          inTime = row.checkInTime;
        } else if (row.checkInTime) {
          inTime = dayjs(row.checkInTime);
        } else {
          inTime = dayjs(`${workingDateStr} ${DEFAULT_CHECKIN_TIME}:00`);
        }

        const hours = Number(row.workingHours) || 8;
        // Tính giờ ra: Giờ vào + Giờ công + thời gian nghỉ trưa (LUNCH_BREAK_HOURS)
        const outTime = inTime.add(hours + LUNCH_BREAK_HOURS, "hour");

        updatedCount++;

        return {
          ...row,
          checkInTime: inTime,
          checkOutTime: outTime,
        };
      }),
    );

    if (updatedCount > 0) {
      message.success(
        `Đã tính toán giờ ra theo giờ vào (+ ${LUNCH_BREAK_HOURS}h nghỉ trưa) cho ${updatedCount} nhân viên (bỏ qua các nhân viên đã đồng bộ từ Paradise).`,
      );
    } else {
      message.info(
        "Không có nhân viên nào được cập nhật (các nhân viên đều đã đồng bộ từ Paradise).",
      );
    }
  };

  // =======================================================
  // SUBMIT / SAVE
  // =======================================================

  const handleSubmit = async () => {
    const rowsToUpdate = filteredWorkingRows;

    if (rowsToUpdate.length === 0) {
      message.warning("Không có nhân viên nào trong danh sách lọc để lưu.");
      return;
    }

    const workingDateVal = form.getFieldValue("workingDate");
    const workingDateStr =
      workingDateVal && typeof workingDateVal.format === "function"
        ? workingDateVal.format("YYYY-MM-DD")
        : dayjs().format("YYYY-MM-DD");

    try {
      setLoading(true);

      await Promise.all(
        rowsToUpdate.map((row) => {
          let formattedCheckIn = null;
          if (row.checkInTime) {
            if (
              row.checkInTime &&
              typeof row.checkInTime.format === "function"
            ) {
              formattedCheckIn = `${workingDateStr} ${row.checkInTime.format("HH:mm:ss")}`;
            } else {
              formattedCheckIn = String(row.checkInTime);
            }
          }

          let formattedCheckOut = null;
          if (row.checkOutTime) {
            if (
              row.checkOutTime &&
              typeof row.checkOutTime.format === "function"
            ) {
              formattedCheckOut = `${workingDateStr} ${row.checkOutTime.format("HH:mm:ss")}`;
            } else {
              formattedCheckOut = String(row.checkOutTime);
            }
          }

          return ctx.request({
            url: `${WORKING_HOURS_COLLECTION}:update?filterByTk=${row.id}`,
            method: "post",
            data: {
              workingHours:
                row.workingHours !== undefined && row.workingHours !== null
                  ? Number(row.workingHours)
                  : undefined,
              checkInTime: formattedCheckIn,
              checkOutTime: formattedCheckOut,
              isSyncByParadise: Boolean(row.isSyncByParadise),
            },
          });
        }),
      );

      message.success(
        `Đã cập nhật dữ liệu cho ${rowsToUpdate.length} nhân viên (theo danh sách lọc).`,
      );

      // Reload fresh data
      await loadWorkingHoursByDate(workingDateVal);
    } catch (error) {
      console.error("Save checkout time error:", error);
      message.error(error?.message || "Cập nhật dữ liệu thất bại.");
    } finally {
      setLoading(false);
    }
  };

  // =======================================================
  // TABLE COLUMNS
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
      title: "Nhân viên",
      key: "employee",
      width: 200,
      render: (_, record) => {
        const employee = getEmployeeById(record.idEmployee);
        return (
          <Flex vertical gap={2} align="start">
            <Typography.Text strong>
              {employee?.name || "-"}{" "}
              {record.isSyncByParadise ? (
                <Tag color="blue" style={{ fontWeight: 400 }}>
                  Đồng bộ từ Paradise
                </Tag>
              ) : null}
            </Typography.Text>
            <Typography.Text type="secondary">
              CODE: {employee?.code || "-"}
            </Typography.Text>
          </Flex>
        );
      },
    },
    {
      title: "Chức vụ/tay nghề",
      key: "position",
      width: 150,
      render: (_, record) => {
        const employee = getEmployeeById(record.idEmployee);
        return (
          <Flex vertical>
            <Typography.Text>
              CHỨC VỤ: {employee?.Position?.name || "-"}
            </Typography.Text>
            <Typography.Text>
              TAY NGHỀ: {employee?.skillLevel?.name || "-"}
            </Typography.Text>
          </Flex>
        );
      },
    },
    {
      title: "Giờ công",
      key: "workingHours",
      width: 100,
      render: (_, record) => {
        const currentHours = record.workingHours;
        const origHours = record.originalWorkingHours;
        const isChanged =
          origHours !== undefined &&
          origHours !== null &&
          Number(currentHours) !== Number(origHours);

        if (isChanged) {
          return (
            <Flex vertical gap={2} align="start">
              <Tag color="green" style={{ margin: 0, fontWeight: 600 }}>
                {currentHours ? `${currentHours} giờ` : "-"}
              </Tag>
              <Typography.Text type="secondary" delete style={{ fontSize: 11 }}>
                Gốc: {origHours ? `${origHours} giờ` : "-"}
              </Typography.Text>
            </Flex>
          );
        }

        return (
          <Tag color="blue" style={{ margin: 0 }}>
            {currentHours ? `${currentHours} giờ` : "-"}
          </Tag>
        );
      },
    },
    {
      title: "Giờ vào",
      key: "checkInTime",
      width: 100,
      render: (_, record) => {
        const currentStr = formatTime(record.checkInTime);
        const origStr = formatTime(record.originalCheckInTime);
        const isChanged = Boolean(origStr) && currentStr !== origStr;

        if (isChanged) {
          return (
            <Flex vertical gap={2} align="start">
              <Typography.Text strong style={{ color: "#389e0d" }}>
                {currentStr || "-"}
              </Typography.Text>
              <Typography.Text type="secondary" delete style={{ fontSize: 11 }}>
                Gốc: {origStr}
              </Typography.Text>
            </Flex>
          );
        }

        return <Typography.Text strong>{currentStr || "-"}</Typography.Text>;
      },
    },
    {
      title: "Giờ ra",
      key: "checkOutTime",
      width: 140,
      render: (_, record) => {
        const currentStr = formatTime(record.checkOutTime);
        const origStr = formatTime(record.originalCheckOutTime);
        const isChanged = origStr !== currentStr;

        return (
          <Flex vertical gap={2} align="start">
            <TimePicker
              format="HH:mm"
              placeholder="Chọn giờ ra"
              allowClear
              value={
                record.checkOutTime
                  ? typeof record.checkOutTime.format === "function"
                    ? record.checkOutTime
                    : dayjs(record.checkOutTime)
                  : null
              }
              onChange={(time) => {
                updateWorkingRow(record.id, "checkOutTime", time);
              }}
              style={
                isChanged
                  ? { borderColor: "#52c41a" }
                  : undefined
              }
            />
            {isChanged && (
              <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                {origStr ? (
                  <>
                    Gốc: <span style={{ textDecoration: "line-through" }}>{origStr}</span>
                  </>
                ) : (
                  "Gốc: Chưa có"
                )}
              </Typography.Text>
            )}
          </Flex>
        );
      },
    },
  ];

  // =======================================================
  // RENDER
  // =======================================================

  return (
    <div style={{ width: "100%" }}>
      <Spin spinning={loading}>
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          {/* ============================================= */}
          {/* DATE PICKER & RELOAD */}
          {/* ============================================= */}
          <Flex
            gap={12}
            align="end"
            justify="start"
            wrap="wrap"
            style={{ marginBottom: 16 }}
          >
            <Form.Item
              label="Ngày công"
              name="workingDate"
              style={{ marginBottom: 0 }}
              rules={[
                {
                  required: true,
                  message: "Vui lòng chọn ngày công.",
                },
              ]}
            >
              <DatePicker
                style={{ width: 260 }}
                format="DD/MM/YYYY"
                placeholder="Chọn ngày công"
                allowClear={false}
                onChange={(date) => {
                  if (date) {
                    loadWorkingHoursByDate(date);
                  } else {
                    setWorkingRows([]);
                  }
                }}
                disabledDate={(current) => {
                  if (!current || !dayjs) {
                    return false;
                  }
                  return current.isAfter(dayjs(), "day");
                }}
              />
            </Form.Item>
            <Button
              icon={<ReloadOutlined />}
              onClick={() => {
                const currentDate =
                  form.getFieldValue("workingDate") || dayjs();
                loadWorkingHoursByDate(currentDate);
              }}
            >
              Tải lại
            </Button>
          </Flex>

          {/* ============================================= */}
          {/* SEARCH & FILTER CONTROLS + SYNC BUTTON */}
          {/* ============================================= */}
          <Flex
            justify="space-between"
            align="end"
            wrap="wrap"
            gap={12}
            style={{ marginBottom: 16 }}
          >
            <Flex gap={8} wrap="wrap" align="center" style={{ flex: 1 }}>
              <Input
                allowClear
                prefix={<UserOutlined />}
                placeholder="Tìm theo mã, tên nhân viên (phân tách bằng dấu phẩy)"
                value={employeeSearchKeyword}
                onChange={(e) => setEmployeeSearchKeyword(e.target.value)}
                style={{ minWidth: 260, maxWidth: 380, flex: 1 }}
              />
              {/* <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Chức vụ"
                value={employeePositionFilter}
                options={employeePositionOptions}
                onChange={setEmployeePositionFilter}
                style={{ width: 180 }}
              />
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Tay nghề"
                value={employeeSkillFilter}
                options={employeeSkillOptions}
                onChange={setEmployeeSkillFilter}
                style={{ width: 180 }}
              /> */}
            </Flex>

            <Flex gap={8} wrap="wrap" align="center">
              <Button
              variant="outlined"
                htmlType="button"
                color="primary"
                icon={<SyncOutlined />}
                loading={syncingParadise}
                onClick={handleSyncFromParadise}
                disabled={filteredWorkingRows.length === 0}
              >
                Đồng bộ giờ ra từ Paradise
              </Button>
              <Button
                variant="outlined"
                color="primary"
                htmlType="button"
                icon={<SyncOutlined />}
                onClick={handleSyncCheckOutByCheckIn}
                disabled={filteredWorkingRows.length === 0}
              >
                Đồng bộ giờ ra theo giờ vào
              </Button>
              {/* <Button
                htmlType="button"
                onClick={() => {
                  setSyncTime(null);
                  setCheckoutModalOpen(true);
                }}
                disabled={filteredWorkingRows.length === 0}
              >
                Đồng bộ cùng giờ ra
              </Button> */}
            </Flex>
          </Flex>

          {changedRowsCount > 0 && (
            <Alert
              message={`Có ${changedRowsCount} nhân viên có dữ liệu thay đổi chưa được lưu. Vui lòng kiểm tra và nhấn "Lưu thay đổi" bên dưới.`}
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
            />
          )}

          {/* ============================================= */}
          {/* WORKING HOURS TABLE */}
          {/* ============================================= */}
          <Table
            rowKey="id"
            bordered
            size="middle"
            columns={workingColumns}
            dataSource={filteredWorkingRows}
            pagination={{
              defaultPageSize: 10,
              showSizeChanger: true,
              pageSizeOptions: ["10", "20", "50", "100"],
              showTotal: (total) => `Tổng ${total} nhân viên`,
            }}
            scroll={{
              x: 800,
            }}
            locale={{
              emptyText: (
                <Flex vertical align="center" gap={8} style={{ padding: 24 }}>
                  <Typography.Text type="secondary">
                    {workingRows.length === 0
                      ? "Không có dữ liệu điểm danh trong ngày đã chọn."
                      : "Không tìm thấy nhân viên phù hợp với bộ lọc."}
                  </Typography.Text>
                </Flex>
              ),
            }}
          />

          {/* ============================================= */}
          {/* SAVE BUTTON */}
          {/* ============================================= */}
          <Flex justify="end" style={{ marginTop: 24 }}>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={loading}
              disabled={filteredWorkingRows.length === 0}
            >
              Lưu thay đổi {changedRowsCount > 0 ? `(${changedRowsCount})` : ""}
            </Button>
          </Flex>
        </Form>

        {/* ============================================= */}
        {/* POPUP ĐỒNG BỘ GIỜ RA */}
        {/* ============================================= */}
        <Modal
          open={checkoutModalOpen}
          title="Đồng bộ giờ ra"
          centered
          okText="Đồng bộ"
          cancelText="Hủy"
          onCancel={() => {
            setCheckoutModalOpen(false);
            setSyncTime(null);
          }}
          onOk={() => {
            if (!syncTime) {
              message.warning("Vui lòng chọn giờ ra.");
              return;
            }
            const filteredIds = new Set(filteredWorkingRows.map((r) => r.id));
            let updatedCount = 0;
            setWorkingRows((previous) =>
              previous.map((row) => {
                if (filteredIds.has(row.id)) {
                  // Chỉ áp dụng cho các dòng có isSyncByParadise khác true
                  if (row.isSyncByParadise) {
                    return row;
                  }
                  updatedCount++;
                  return {
                    ...row,
                    checkOutTime: syncTime,
                  };
                }
                return row;
              }),
            );
            if (updatedCount > 0) {
              message.success(
                `Đã đồng bộ giờ ra (${syncTime.format("HH:mm")}) cho ${updatedCount} nhân viên (theo bộ lọc, bỏ qua nhân viên đã đồng bộ từ Paradise).`,
              );
            } else {
              message.info(
                "Không có nhân viên nào được cập nhật (các nhân viên đều đã đồng bộ từ Paradise).",
              );
            }
            setCheckoutModalOpen(false);
            setSyncTime(null);
          }}
        >
          <Flex vertical gap={16} style={{ padding: "16px 0" }}>
            <Flex align="center" gap={12}>
              <Typography.Text strong style={{ width: 100 }}>
                Ngày công:
              </Typography.Text>
              <Typography.Text>
                {form.getFieldValue("workingDate")
                  ? form.getFieldValue("workingDate").format("DD/MM/YYYY")
                  : dayjs().format("DD/MM/YYYY")}
              </Typography.Text>
            </Flex>
            <Flex align="center" gap={12}>
              <Typography.Text strong style={{ width: 100 }}>
                Áp dụng cho:
              </Typography.Text>
              <Tag color="blue">
                {filteredWorkingRows.filter((r) => !r.isSyncByParadise).length} nhân viên (bỏ qua nhân viên đã đồng bộ từ Paradise)
              </Tag>
            </Flex>
            <Flex align="center" gap={12}>
              <Typography.Text strong style={{ width: 100 }}>
                Mốc bắt đầu:
              </Typography.Text>
              <Tag color="green" style={{ fontSize: 13, padding: "2px 8px" }}>
                {DEFAULT_CHECKIN_TIME} (Mặc định)
              </Tag>
            </Flex>
            <Flex align="center" gap={12}>
              <Typography.Text strong style={{ width: 100 }}>
                Giờ ra:
              </Typography.Text>
              <TimePicker
                format="HH:mm"
                placeholder="Chọn giờ ra"
                value={syncTime}
                onChange={setSyncTime}
                style={{ width: 200 }}
              />
            </Flex>
            {syncSuggestions.length > 0 && (
              <Flex vertical gap={8} style={{ marginTop: 4 }}>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  Gợi ý giờ ra (tính từ {DEFAULT_CHECKIN_TIME}, nghỉ trưa{" "}
                  {LUNCH_BREAK_HOURS}h):
                </Typography.Text>
                <Flex wrap="wrap" gap={8}>
                  {syncSuggestions.map((item, idx) => (
                    <Tooltip key={idx} title={item.tooltip}>
                      <Tag
                        color={item.color || "blue"}
                        style={{
                          cursor: "pointer",
                          margin: 0,
                          padding: "4px 10px",
                          fontSize: 12,
                        }}
                        onClick={() => setSyncTime(item.time)}
                      >
                        {item.label}
                      </Tag>
                    </Tooltip>
                  ))}
                </Flex>
              </Flex>
            )}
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
