const { React, antd, antdIcons } = ctx.libs;

const {
  Table,
  Button,
  Typography,
  Input,
  Form,
  message,
  Flex,
  Modal,
  Select,
  Card,
  DatePicker,
  Tag,
  Space,
} = antd;

const {
  SearchOutlined,
  ReloadOutlined,
  EyeOutlined,
  CheckSquareOutlined,
  CheckOutlined,
  CloseSquareOutlined,
  CloseOutlined,
} = antdIcons;

const { useState, useEffect, useRef } = React;

// =========================================================
// CONFIG
// =========================================================

const COLLECTION_TRIGGER = "PUN_Construction_Declaration_Non_BOQ";

const DECLARATION_WORKER_COLLECTION =
  "PUN_Construction_Declaration_Non_BOQ_Workers";

// Workflow xác nhận khai báo Non-BOQ
const WORKFLOW_KEY = "qivek37anf6";

// Workflow từ chối xác nhận khai báo Non-BOQ
const REJECT_WORKFLOW_KEY = "cq3qpx1ox9y";

const PAGE_SIZE = 20;
const SM_PROJECT_COLLECTION = "PUN_SM_MDProjects";
const SM_CONFIRM_VIEW = "PUN_Construction_Declaration_Non_BOQ_Confirms";
const NON_SM_CONFIRM_VIEW = "PUN_Construction_Declaration_Non_BOQ_Confirms_Not_SM";
const getCurrentUser = () => ctx.auth?.user || {};
const getCurrentUserRoles = async () => {
  const value = await ctx.getVar("ctx.user.roles.name");
  return (Array.isArray(value) ? value : [value])
    .filter((role) => {
      const name = typeof role === "string" ? role : role?.name;
      return typeof name === "string" && name.startsWith("pun");
    })
    .map((role) => (typeof role === "string" ? role : role?.name))
    .filter(Boolean);
};
const hasCurrentUserRole = (roles, roleName) => roles.includes(roleName);

// =========================================================
// STATUS
// =========================================================

const STATUS_OPTIONS = [
  {
    value: "PENDING",
    label: "Chưa xác nhận",
  },
  {
    value: "CONFIRMED",
    label: "Đã xác nhận",
  },
  {
    value: "LOCKED",
    label: "Hệ thống xác nhận",
  },
  {
    value: "NEEDS_REVIEW",
    label: "Từ chối xác nhận",
  },
];

const STATUS_MAP = {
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

  REPORTED: {
    text: "Đã báo cáo",
    color: "purple",
  },

  NEEDS_REVIEW: {
    text: "Từ chối xác nhận",
    color: "red",
  },
};

// =========================================================
// HELPERS
// =========================================================

const getValue = (record, fields, defaultValue = "") => {
  if (!record) {
    return defaultValue;
  }

  for (const field of fields) {
    const value = record?.[field];

    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }

  return defaultValue;
};

// =========================================================
// DATE FORMAT
// =========================================================

const formatDate = (value) => {
  if (value === undefined || value === null || value === "") {
    return "";
  }

  try {
    const d = new Date(value);

    if (Number.isNaN(d.getTime())) {
      return value;
    }

    const day = String(d.getDate()).padStart(2, "0");

    const month = String(d.getMonth() + 1).padStart(2, "0");

    const year = d.getFullYear();

    return `${day}/${month}/${year}`;
  } catch (error) {
    return value;
  }
};

// =========================================================
// DATE + TIME FORMAT
// =========================================================

const formatDateTime = (value) => {
  if (value === undefined || value === null || value === "") {
    return "";
  }

  try {
    const d = new Date(value);

    if (Number.isNaN(d.getTime())) {
      return value;
    }

    const day = String(d.getDate()).padStart(2, "0");

    const month = String(d.getMonth() + 1).padStart(2, "0");

    const year = d.getFullYear();

    let hours = d.getHours();

    const minutes = String(d.getMinutes()).padStart(2, "0");

    const ampm = hours >= 12 ? "PM" : "AM";

    hours = hours % 12 || 12;

    return `${day}/${month}/${year} ` + `${hours}:${minutes} ${ampm}`;
  } catch (error) {
    return value;
  }
};

// =========================================================
// APP
// =========================================================

const App = () => {
  const containerRef = useRef(null);
  const [tableScrollY, setTableScrollY] = useState(620);

  useEffect(() => {
    const target = containerRef.current?.closest('[id^="model-"]');
    if (!target) return;

    const updateTableHeight = () => {
      const height = target.getBoundingClientRect().height;
      if (height > 0) setTableScrollY(Math.max(1, Math.floor(height - 342)));
    };
    updateTableHeight();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateTableHeight);
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  const currentUser = getCurrentUser();
  const [isPunSM, setIsPunSM] = useState(false);
  const [rolesLoaded, setRolesLoaded] = useState(false);
  const [projectCodes, setProjectCodes] = useState([]);
  const [projectCodesLoaded, setProjectCodesLoaded] = useState(false);

  // =======================================================
  // FORM
  // =======================================================

  const [form] = Form.useForm();

  // =======================================================
  // DATA
  // =======================================================

  const [records, setRecords] = useState([]);

  const [loading, setLoading] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);

  const [declarationWorkers, setDeclarationWorkers] = useState([]);

  const [total, setTotal] = useState(0);

  const [activeFilter, setActiveFilter] = useState({});

  // =======================================================
  // SELECTED ROWS
  // =======================================================

  const [selectedRowKeys, setSelectedRowKeys] = useState([]);

  // =======================================================
  // CONFIRM & REJECT LOADING / MODAL STATE
  // =======================================================

  const [confirmLoading, setConfirmLoading] = useState(false);
  const [rejectLoading, setRejectLoading] = useState(false);
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [rejectTargetIds, setRejectTargetIds] = useState([]);
  const [rejectTargetRecords, setRejectTargetRecords] = useState([]);
  const [rejectForm] = Form.useForm();

  // =======================================================
  // USER MAP
  //
  // {
  //     "25": "Nguyễn Phi Trường",
  //     "31": "SM 2 PUN"
  // }
  //
  // Key = confirmedById
  // Value = nickname / username
  // =======================================================

  const [usersMap, setUsersMap] = useState({});

  // =======================================================
  // USER CACHE
  //
  // Dùng ref để cache ngay lập tức.
  // Tránh gọi users:list nhiều lần.
  // =======================================================

  const usersCacheRef = useRef({});

  // =======================================================
  // BUILD FILTER
  // =======================================================

  const buildFilter = (values = {}) => {
    const conditions = [];

    // ---------------------------------------------------
    // NGÀY KHAI BÁO
    // ---------------------------------------------------

    if (values.declarationDate) {
      const selectedDate = values.declarationDate;

      let dateValue = selectedDate;

      try {
        if (selectedDate?.format) {
          dateValue = selectedDate.format("YYYY-MM-DD");
        }
      } catch (error) {
        console.warn("Date format error:", error);
      }

      if (typeof dateValue === "string" && dateValue.length === 10) {
        const startDate = `${dateValue}T00:00:00`;

        const endDate = `${dateValue}T23:59:59.999`;

        conditions.push({
          declarationDate: {
            $gte: startDate,

            $lte: endDate,
          },
        });
      }
    }

    // ---------------------------------------------------
    // KHU VỰC
    // ---------------------------------------------------

    if (values.area && String(values.area).trim() !== "") {
      conditions.push({
        areaFullName: {
          $ilike: `%${String(values.area).trim()}%`,
        },
      });
    }

    // ---------------------------------------------------
    // TÊN DỰ ÁN
    // ---------------------------------------------------

    if (values.projectName && String(values.projectName).trim() !== "") {
      conditions.push({
        projectName: {
          $ilike: `%${String(values.projectName).trim()}%`,
        },
      });
    }

    // ---------------------------------------------------
    // TRẠNG THÁI
    // ---------------------------------------------------

    if (values.status) {
      conditions.push({
        status: {
          $eq: values.status,
        },
      });
    }

    // ---------------------------------------------------
    // RETURN FILTER
    // ---------------------------------------------------

    if (conditions.length === 0) {
      return {};
    }

    if (conditions.length === 1) {
      return conditions[0];
    }

    return {
      $and: conditions,
    };
  };

  const loadDeclarationWorkers = async (data = []) => {
    if (!Array.isArray(data) || data.length === 0) {
      return;
    }

    try {
      // =================================================
      // LẤY ID DECLARATION
      // =================================================

      const declarationIds = [
        ...new Set(
          data

            .map((record) => Number(record?.id))

            .filter((id) => !Number.isNaN(id) && id > 0),
        ),
      ];

      if (declarationIds.length === 0) {
        return;
      }

      // =================================================
      // LOAD WORKERS
      // =================================================

      const workerResponse = await ctx.request({
        url: `${DECLARATION_WORKER_COLLECTION}:list`,

        method: "get",

        params: {
          page: 1,

          pageSize: 1000,

          fields: ["id", "idConstructionDeclarationNonBOQ", "idEmployee"],
          appends: ["employee"],

          filter: JSON.stringify({
            idConstructionDeclarationNonBOQ: {
              $in: declarationIds,
            },
          }),
        },
      });

      const declarationWorkers = workerResponse?.data?.data || [];

      setDeclarationWorkers(declarationWorkers);
    } catch (error) {
      console.error("Load Non BOQ declaration worker names error:", error);
    }
  };

  // =======================================================
  // LOAD USER BY ID
  //
  // Logic theo code bạn cung cấp:
  //
  // users:list
  // filter.id.$eq = userId
  // =======================================================

  const loadUserById = async (userId) => {
    if (userId === null || userId === undefined || userId === "") {
      return "";
    }

    const cacheKey = String(userId);

    // ---------------------------------------------------
    // CACHE
    // ---------------------------------------------------

    if (Object.prototype.hasOwnProperty.call(usersCacheRef.current, cacheKey)) {
      return usersCacheRef.current[cacheKey];
    }

    try {
      const res = await ctx.request({
        url: "users:list",

        method: "get",

        params: {
          filter: {
            id: {
              $eq: userId,
            },
          },

          page: 1,

          pageSize: 1,
        },
      });

      const data = res?.data?.data || [];

      const user = data[0] || null;

      const userName = user?.nickname || user?.username || "";

      // ------------------------------------------------
      // CACHE
      // ------------------------------------------------

      usersCacheRef.current[cacheKey] = userName;

      return userName;
    } catch (error) {
      console.error(`Load User ${userId} error:`, error);

      usersCacheRef.current[cacheKey] = "";

      return "";
    }
  };

  // =======================================================
  // LOAD CONFIRMED USERS
  //
  // Lấy confirmedById từ records
  // rồi gọi users:list.
  // =======================================================

  const loadConfirmedUsers = async (data = []) => {
    if (!Array.isArray(data) || data.length === 0) {
      return;
    }

    // ---------------------------------------------------
    // LẤY confirmedById
    // ---------------------------------------------------

    const userIds = [
      ...new Set(
        data

          .map((record) => record?.confirmedById)

          .filter(
            (userId) =>
              userId !== null && userId !== undefined && userId !== "",
          )

          .map((userId) => String(userId)),
      ),
    ];

    if (userIds.length === 0) {
      return;
    }

    // ---------------------------------------------------
    // CHỈ LOAD USER CHƯA CÓ CACHE
    // ---------------------------------------------------

    const idsToLoad = userIds.filter(
      (userId) =>
        !Object.prototype.hasOwnProperty.call(usersCacheRef.current, userId),
    );

    if (idsToLoad.length === 0) {
      // Cập nhật state từ cache
      setUsersMap({
        ...usersCacheRef.current,
      });

      return;
    }

    // ---------------------------------------------------
    // LOAD USERS
    // ---------------------------------------------------

    const results = await Promise.all(
      idsToLoad.map(async (userId) => {
        const name = await loadUserById(userId);

        return {
          userId,
          name,
        };
      }),
    );

    // ---------------------------------------------------
    // UPDATE CACHE
    // ---------------------------------------------------

    const newMap = {
      ...usersCacheRef.current,
    };

    results.forEach((item) => {
      newMap[String(item.userId)] = item.name || "";
    });

    usersCacheRef.current = newMap;

    setUsersMap(newMap);
  };

  // =======================================================
  // GET CONFIRMED USER NAME
  // =======================================================

  const getConfirmedUserName = (record) => {
    const userId = record?.confirmedById;

    if (userId === null || userId === undefined || userId === "") {
      return "-";
    }

    const name = usersMap[String(userId)];

    if (name) {
      return name;
    }

    return "-";
  };

  // =======================================================
  // LOAD DATA
  // =======================================================

  useEffect(() => {
    let cancelled = false;
    const loadRoleAndProjects = async () => {
      let punSM = false;
      try {
        const roles = await getCurrentUserRoles();
        punSM = hasCurrentUserRole(roles, "punSM");
        if (cancelled) return;
        setIsPunSM(punSM);
        if (!punSM) {
          setRolesLoaded(true);
          setProjectCodesLoaded(true);
          return;
        }
        if (!currentUser.phone) {
          setProjectCodes([]);
          setRolesLoaded(true);
          setProjectCodesLoaded(true);
          return;
        }

        const codes = new Set();
        for (let projectPage = 1; !cancelled; projectPage += 1) {
          const response = await ctx.request({
            url: `${SM_PROJECT_COLLECTION}:list`,
            method: "get",
            params: {
              page: projectPage,
              pageSize: 200,
              sort: ["-id"],
              fields: ["id"],
              appends: ["project", "employee"],
              filter: JSON.stringify({ "employee.phoneNumber": { $eq: currentUser.phone } }),
            },
          });
          const projects = response?.data?.data || [];
          projects.forEach((row) => {
            const code = row?.project?.Project_definition;
            if (code != null && String(code).trim()) codes.add(String(code));
          });
          const totalCount = Number(response?.data?.meta?.count ?? response?.data?.meta?.total);
          if (projects.length < 200 || (Number.isFinite(totalCount) && projectPage * 200 >= totalCount)) break;
        }
        if (!cancelled) setProjectCodes([...codes]);
      } catch (error) {
        console.error("Không thể tải role hoặc dự án được phân công:", error);
        if (punSM && !cancelled) setProjectCodes([]);
      } finally {
        if (!cancelled) {
          setRolesLoaded(true);
          setProjectCodesLoaded(true);
        }
      }
    };
    loadRoleAndProjects();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadData = async (page = 1, filter = activeFilter) => {
    if (!rolesLoaded || (isPunSM && !projectCodesLoaded)) return;
    try {
      setLoading(true);

      if (isPunSM && (!currentUser.phone || projectCodes.length === 0)) {
        setRecords([]);
        setTotal(0);
        setCurrentPage(1);
        setDeclarationWorkers([]);
        return;
      }

      const params = {
        page,

        pageSize: PAGE_SIZE,

        sort: ["-declarationDate", "-id"],
      };

      // -------------------------------------------------
      // FILTER
      // -------------------------------------------------

      const projectFilter = isPunSM ? { projectCode: { $in: projectCodes } } : null;
      const effectiveFilter = projectFilter
        ? Object.keys(filter || {}).length
          ? { $and: [filter, projectFilter] }
          : projectFilter
        : filter;
      if (effectiveFilter && Object.keys(effectiveFilter).length > 0) {
        params.filter = JSON.stringify(effectiveFilter);
      }

      console.log("Non-BOQ Confirm Filter:", filter);

      // -------------------------------------------------
      // REQUEST
      // -------------------------------------------------

      const response = await ctx.request({
        url: `${isPunSM ? SM_CONFIRM_VIEW : NON_SM_CONFIRM_VIEW}:list`,

        method: "get",

        params,
      });

      console.log("Non-BOQ Confirm response:", response);

      // -------------------------------------------------
      // DATA
      // -------------------------------------------------

      const data = response?.data?.data || [];

      const count =
        response?.data?.meta?.count || response?.data?.meta?.total || 0;

      setRecords(data);

      setTotal(count);

      setCurrentPage(page);

      // -------------------------------------------------
      // LOAD NGƯỜI XÁC NHẬN
      // -------------------------------------------------

      await loadConfirmedUsers(data);

      await loadDeclarationWorkers(data);
    } catch (error) {
      console.error("Load Non-BOQ Confirm error:", error);

      console.error("Response:", error?.response?.data);

      message.error("Không thể tải danh sách khai báo.");
    } finally {
      setLoading(false);
    }
  };

  // =======================================================
  // INITIAL LOAD
  // =======================================================

  useEffect(() => {
    if (!rolesLoaded || (isPunSM && !projectCodesLoaded)) return;
    setSelectedRowKeys([]);
    loadData(1, activeFilter);
  }, [rolesLoaded, isPunSM, projectCodesLoaded]);

  // =======================================================
  // SEARCH
  // =======================================================

  const handleSearch = (values) => {
    const filter = buildFilter(values);

    console.log("Search values:", values);

    console.log("Search filter:", filter);

    setActiveFilter(filter);

    // Khi thay đổi filter
    // bỏ các dòng đã chọn

    setSelectedRowKeys([]);

    loadData(1, filter);
  };

  // =======================================================
  // RESET
  // =======================================================

  const handleReset = () => {
    form.resetFields();

    setActiveFilter({});

    setSelectedRowKeys([]);

    loadData(1, {});
  };

  // =======================================================
  // ROW SELECTION
  // =======================================================

  const rowSelection = {
    selectedRowKeys,

    preserveSelectedRowKeys: true,

    onChange: (newSelectedRowKeys) => {
      setSelectedRowKeys(newSelectedRowKeys);
    },
    getCheckboxProps: (record) => {
      const status = getValue(record, ["status"]);
      const isConfirmedOrLocked =
        status === "CONFIRMED" || status === "LOCKED";

      return {
        disabled: isConfirmedOrLocked,
      };
    },
  };

  // =======================================================
  // CAN CONFIRM
  // =======================================================

  const getConfirmableIds = (ids) => {
    if (!Array.isArray(ids)) {
      return [];
    }

    return ids.filter((id) => {
      const record = records.find((item) => String(item.id) === String(id));

      // Nếu không tìm thấy record
      // vẫn cho phép trigger

      if (!record) {
        return true;
      }

      const status = getValue(record, ["status"]);

      return status === "PENDING" || status === "";
    });
  };

  // =======================================================
  // BUILD TRIGGER URL
  // =======================================================

  const buildTriggerUrl = (ids) => {
    const filterParams = ids

      .map((id) => `filterByTk[]=${encodeURIComponent(String(id))}`)

      .join("&");

    return (
      `${COLLECTION_TRIGGER}:trigger?` +
      `${filterParams}` +
      `&triggerWorkflows=` +
      `${encodeURIComponent(WORKFLOW_KEY)}`
    );
  };

  // =======================================================
  // TRIGGER WORKFLOW
  // =======================================================

  const triggerConfirmWorkflow = async (ids) => {
    if (!Array.isArray(ids) || ids.length === 0) {
      message.warning("Không có khai báo nào được chọn.");

      return;
    }

    // ---------------------------------------------------
    // REMOVE DUPLICATE
    // ---------------------------------------------------

    const uniqueIds = [...new Set(ids.map((id) => String(id)))];

    const url = buildTriggerUrl(uniqueIds);

    console.log("Confirm IDs:", uniqueIds);

    console.log("Confirm Workflow URL:", url);

    try {
      setConfirmLoading(true);

      await ctx.request({
        url,

        method: "post",
      });

      message.success(
        uniqueIds.length === 1
          ? "Xác nhận khai báo thành công."
          : `Đã gửi xác nhận ${uniqueIds.length} khai báo.`,
      );

      // -------------------------------------------------
      // CLEAR SELECTION
      // -------------------------------------------------

      setSelectedRowKeys([]);

      // -------------------------------------------------
      // RELOAD
      // -------------------------------------------------

      await loadData(currentPage, activeFilter);
    } catch (error) {
      console.error("Confirm workflow error:", error);

      console.error("Confirm workflow response:", error?.response?.data);

      const errorMessage =
        error?.response?.data?.errors?.[0]?.message ||
        error?.response?.data?.message ||
        error?.message ||
        "Xác nhận khai báo thất bại.";

      message.error(errorMessage);
    } finally {
      setConfirmLoading(false);
    }
  };

  // =======================================================
  // CONFIRM MULTIPLE
  // =======================================================

  const handleConfirmSelected = () => {
    const ids = getConfirmableIds(selectedRowKeys);

    if (ids.length === 0) {
      message.warning("Vui lòng chọn ít nhất một khai báo đang chờ xác nhận.");

      return;
    }

    const skippedCount = selectedRowKeys.length - ids.length;

    let content = `Bạn đang chọn ${ids.length} khai báo để xác nhận.`;

    if (skippedCount > 0) {
      content += ` ${skippedCount} khai báo đã được xác nhận hoặc không còn ở trạng thái Chờ xác nhận sẽ được bỏ qua.`;
    }

    Modal.confirm({
      title: "Xác nhận khai báo",

      content,

      okText: "Xác nhận",

      cancelText: "Hủy",

      centered: true,

      okButtonProps: {
        type: "primary",
      },

      onOk: async () => {
        await triggerConfirmWorkflow(ids);
      },
    });
  };

  // =======================================================
  // CONFIRM SINGLE
  // =======================================================

  const handleConfirmSingle = (record) => {
    const id = record?.id;

    if (id === undefined || id === null || id === "") {
      message.error("Không xác định được ID khai báo.");

      return;
    }

    const status = getValue(record, ["status"]);

    if (status && status !== "PENDING") {
      message.warning("Khai báo này không còn ở trạng thái Chờ xác nhận.");

      return;
    }

    const itemName = getValue(record, ["itemName"], "Khai báo");

    const processType = getValue(record, ["processTypeName", "processType"]);

    Modal.confirm({
      title: "Xác nhận khai báo",

      content: (
        <div>
          <div
            style={{
              marginBottom: 8,
            }}
          >
            Bạn có chắc chắn muốn xác nhận khai báo này?
          </div>

          <div>
            <Typography.Text strong>Hạng mục:</Typography.Text> {itemName}
          </div>

          {processType ? (
            <div>
              <Typography.Text strong>Công đoạn:</Typography.Text> {processType}
            </div>
          ) : null}
        </div>
      ),

      okText: "Xác nhận",

      cancelText: "Hủy",

      centered: true,

      okButtonProps: {
        type: "primary",
      },

      onOk: async () => {
        await triggerConfirmWorkflow([id]);
      },
    });
  };

  // =======================================================
  // BUILD REJECT TRIGGER URL
  // =======================================================

  const buildRejectTriggerUrl = (ids) => {
    const filterParams = ids
      .map((id) => `filterByTk[]=${encodeURIComponent(String(id))}`)
      .join("&");

    return (
      `${COLLECTION_TRIGGER}:trigger?` +
      `${filterParams}` +
      `&triggerWorkflows=` +
      `${encodeURIComponent(REJECT_WORKFLOW_KEY)}`
    );
  };

  // =======================================================
  // TRIGGER REJECT WORKFLOW
  // =======================================================

  const triggerRejectWorkflow = async (ids, reason = "") => {
    if (!REJECT_WORKFLOW_KEY) {
      message.warning(
        "Chưa cấu hình REJECT_WORKFLOW_KEY. Vui lòng cấu hình key workflow từ chối.",
      );
      return;
    }

    if (!Array.isArray(ids) || ids.length === 0) {
      message.warning("Không có khai báo nào được chọn.");
      return;
    }

    const uniqueIds = [...new Set(ids.map((id) => String(id)))];
    const url = buildRejectTriggerUrl(uniqueIds);

    console.log("Reject IDs:", uniqueIds);
    console.log("Reject Workflow URL:", url);

    try {
      setRejectLoading(true);

      await ctx.request({
        url,
        method: "post",
        data: {
          rejectNote: reason,
          reason,
          rejectReason: reason,
          ids: uniqueIds,
        },
      });

      message.success(
        uniqueIds.length === 1
          ? "Từ chối xác nhận khai báo thành công."
          : `Đã gửi từ chối xác nhận ${uniqueIds.length} khai báo.`,
      );

      setSelectedRowKeys([]);
      await loadData(currentPage, activeFilter);
    } catch (error) {
      console.error("Reject workflow error:", error);
      console.error("Reject workflow response:", error?.response?.data);

      const errorMessage =
        error?.response?.data?.errors?.[0]?.message ||
        error?.response?.data?.message ||
        error?.message ||
        "Từ chối xác nhận khai báo thất bại.";

      message.error(errorMessage);
    } finally {
      setRejectLoading(false);
    }
  };

  // =======================================================
  // REJECT MULTIPLE
  // =======================================================

  const handleRejectSelected = () => {
    const ids = getConfirmableIds(selectedRowKeys);

    if (ids.length === 0) {
      message.warning("Vui lòng chọn ít nhất một khai báo đang chờ xác nhận.");
      return;
    }

    const selectedRecords = records.filter(
      (item) =>
        ids.includes(String(item.id)) || ids.includes(Number(item.id)),
    );

    setRejectTargetIds(ids);
    setRejectTargetRecords(selectedRecords);
    rejectForm.resetFields();
    setRejectModalVisible(true);
  };

  // =======================================================
  // REJECT SINGLE
  // =======================================================

  const handleRejectSingle = (record) => {
    const id = record?.id;

    if (id === undefined || id === null || id === "") {
      message.error("Không xác định được ID khai báo.");
      return;
    }

    const status = getValue(record, ["status"]);

    if (status && status !== "PENDING") {
      message.warning("Khai báo này không còn ở trạng thái Chờ xác nhận.");
      return;
    }

    setRejectTargetIds([id]);
    setRejectTargetRecords([record]);
    rejectForm.resetFields();
    setRejectModalVisible(true);
  };

  // =======================================================
  // REJECT SUBMIT (FROM MODAL)
  // =======================================================

  const handleRejectSubmit = async (values) => {
    const reason = values?.reason?.trim() || "";
    await triggerRejectWorkflow(rejectTargetIds, reason);
    setRejectModalVisible(false);
    rejectForm.resetFields();
  };

  // =======================================================
  // VIEW RECORD
  // =======================================================

  const handleView = (record) => {
    const status = getValue(record, ["status"]);

    const statusInfo = STATUS_MAP[status] || {
      text: status || "-",

      color: "default",
    };

    const itemName = getValue(record, ["itemName"], "-");

    const declarationDate = getValue(record, ["declarationDate"]);

    const workingHours = getValue(
      record,
      ["workingHours", "totalWorkingHours"],
      "0",
    );

    const employeeName = getValue(record, ["employeeName"], "-");

    const processType = getValue(
      record,
      ["processTypeName", "processType"],
      "-",
    );

    const areaName = getValue(record, ["areaFullName"], "-");

    const projectName = getValue(record, ["projectName"], "-");

    const confirmedAt = getValue(record, ["confirmedAt"]);

    // ---------------------------------------------------
    // NGƯỜI XÁC NHẬN
    //
    // Lấy từ confirmedById -> usersMap
    // ---------------------------------------------------

    const confirmedBy = getConfirmedUserName(record);

    Modal.info({
      title: "Chi tiết khai báo",

      width: 650,

      centered: true,

      okText: "Đóng",

      content: (
        <div
          style={{
            marginTop: 16,
          }}
        >
          <div
            style={{
              display: "grid",

              gridTemplateColumns: "180px 1fr",

              rowGap: 12,

              columnGap: 12,
            }}
          >
            {/* TÊN HẠNG MỤC */}

            <Typography.Text type="secondary">Tên hạng mục</Typography.Text>

            <Typography.Text strong>{itemName}</Typography.Text>

            {/* NGÀY KHAI BÁO */}

            <Typography.Text type="secondary">Ngày khai báo</Typography.Text>

            <Typography.Text>{formatDate(declarationDate)}</Typography.Text>

            {/* GIỜ CÔNG */}

            <Typography.Text type="secondary">Giờ công</Typography.Text>

            <Typography.Text>{workingHours}</Typography.Text>

            {/* NHÂN VIÊN */}

            <Typography.Text type="secondary">
              Nhân viên thi công
            </Typography.Text>

            <Typography.Text>{employeeName}</Typography.Text>

            {/* TRẠNG THÁI */}

            <Typography.Text type="secondary">Trạng thái</Typography.Text>

            <div>
              <Tag color={statusInfo.color}>{statusInfo.text}</Tag>
            </div>

            {/* NGÀY XÁC NHẬN */}

            <Typography.Text type="secondary">Ngày xác nhận</Typography.Text>

            <Typography.Text>
              {confirmedAt ? formatDateTime(confirmedAt) : "-"}
            </Typography.Text>

            {/* NGƯỜI XÁC NHẬN */}

            <Typography.Text type="secondary">Người xác nhận</Typography.Text>

            <Typography.Text>{confirmedBy}</Typography.Text>

            {/* CÔNG ĐOẠN */}

            <Typography.Text type="secondary">Công đoạn</Typography.Text>

            <Typography.Text>{processType}</Typography.Text>

            {/* KHU VỰC */}

            <Typography.Text type="secondary">Khu vực</Typography.Text>

            <Typography.Text>{areaName}</Typography.Text>

            {/* DỰ ÁN */}

            <Typography.Text type="secondary">Dự án</Typography.Text>

            <Typography.Text>{projectName}</Typography.Text>
          </div>
        </div>
      ),
    });
  };

  // =======================================================
  // TABLE COLUMNS
  // =======================================================

  const columns = [
    // ---------------------------------------------------
    // TÊN HẠNG MỤC
    // ---------------------------------------------------

    {
      title: "Tên hạng mục",

      dataIndex: "itemName",

      key: "itemName",

      width: 220,

      fixed: "left",

      render: (value) => (
        <Typography.Text
          style={{
            whiteSpace: "normal",

            wordBreak: "break-word",
          }}
        >
          {value || "-"}
        </Typography.Text>
      ),
    },

    // ---------------------------------------------------
    // NGÀY KHAI BÁO
    // ---------------------------------------------------

    {
      title: "Ngày khai báo",

      dataIndex: "declarationDate",

      key: "declarationDate",

      width: 130,

      render: (value) => formatDate(value),
    },

    {
      title: "Ghi chú",

      dataIndex: "note",

      key: "note",

      width: 220,

      render: (value, record) => {
        const note = value || "";
        const rejectNote = record?.rejectNote;

        return (
          <div>
            {note ? (
              <Typography.Text
                style={{
                  whiteSpace: "normal",
                  wordBreak: "break-word",
                }}
              >
                {note}
              </Typography.Text>
            ) : null}
            {rejectNote ? (
              <div style={{ marginTop: note ? 4 : 0 }}>
                <Typography.Text
                  type="danger"
                  style={{
                    fontSize: 12,
                    whiteSpace: "normal",
                    wordBreak: "break-word",
                  }}
                >
                  [Từ chối]: {rejectNote}
                </Typography.Text>
              </div>
            ) : null}
            {!note && !rejectNote ? "-" : null}
          </div>
        );
      },
    },

    // ---------------------------------------------------
    // GIỜ CÔNG
    // ---------------------------------------------------

    {
      title: "Giờ công",

      dataIndex: "workingHours",

      key: "workingHours",

      width: 90,

      align: "right",

      render: (value, record) => {
        const hours = getValue(
          record,
          ["workingHours", "totalWorkingHours"],
          0,
        );

        const numberValue = Number(hours);

        if (Number.isNaN(numberValue)) {
          return hours;
        }

        return numberValue.toFixed(2);
      },
    },

    // ---------------------------------------------------
    // NHÂN VIÊN THI CÔNG
    // ---------------------------------------------------

    {
      title: "Nhân viên thi công",

      dataIndex: "employeeName",

      key: "employeeName",

      width: 210,

      render: (value, record) => {
        const workers = declarationWorkers.filter(
          (worker) => worker.idConstructionDeclarationNonBOQ === record.id,
        );

        return (
          <div
            style={{
              display: "flex",

              flexWrap: "wrap",

              gap: 4,
            }}
          >
            {workers?.map((item, index) => (
              <Tag key={index} color="blue">
                {item?.employee.name}
              </Tag>
            ))}
          </div>
        );
      },
    },

    // ---------------------------------------------------
    // TRẠNG THÁI
    // ---------------------------------------------------

    {
      title: "Trạng thái",

      dataIndex: "status",

      key: "status",

      width: 125,

      render: (value) => {
        const status = STATUS_MAP[value] || {
          text: value || "-",

          color: "default",
        };

        return <Tag color={status.color}>{status.text}</Tag>;
      },
    },

    // ---------------------------------------------------
    // NGÀY XÁC NHẬN
    // ---------------------------------------------------

    {
      title: "Ngày xác nhận",

      dataIndex: "confirmedAt",

      key: "confirmedAt",

      width: 155,

      render: (value) => (value ? formatDateTime(value) : "-"),
    },

    // ---------------------------------------------------
    // NGƯỜI XÁC NHẬN
    // ---------------------------------------------------

    {
      title: "Người xác nhận",

      key: "confirmedById",

      width: 160,

      render: (_, record) => {
        return getConfirmedUserName(record);
      },
    },

    // ---------------------------------------------------
    // CÔNG ĐOẠN
    // ---------------------------------------------------

    {
      title: "Công đoạn",

      key: "processTypeName",

      width: 130,

      render: (_, record) => {
        return getValue(record, ["processTypeName", "processType"], "-");
      },
    },

    // ---------------------------------------------------
    // KHU VỰC
    // ---------------------------------------------------

    {
      title: "Khu vực",

      dataIndex: "areaFullName",

      key: "areaFullName",

      width: 200,

      render: (value) => value || "-",
    },

    // ---------------------------------------------------
    // DỰ ÁN
    // ---------------------------------------------------

    {
      title: "Dự án",

      dataIndex: "projectName",

      key: "projectName",

      width: 220,

      render: (value, record) => {
        const project = value || "-";

        const projectCode = getValue(record, ["projectCode"]);

        return (
          <div>
            <Typography.Text>{project}</Typography.Text>

            {projectCode ? (
              <div>
                <Typography.Text
                  type="secondary"
                  style={{
                    fontSize: 12,
                  }}
                >
                  {projectCode}
                </Typography.Text>
              </div>
            ) : null}
          </div>
        );
      },
    },

    // ---------------------------------------------------
    // ACTION
    // ---------------------------------------------------

    {
      title: "",

      key: "action",

      width: 80,

      fixed: "right",

      align: "center",

      render: (_, record) => {
        const status = getValue(record, ["status"]);

        const canAction = !status || status === "PENDING";

        return (
          <Flex vertical align="center" justify="center" gap={4}>
            {/* =========================
                CONFIRM
            ========================= */}
            <Button
              type="text"
              icon={<CheckSquareOutlined style={{ fontSize: 20 }} />}
              title={canAction ? "Xác nhận" : "Đã xác nhận"}
              disabled={!canAction}
              style={{
                color: canAction ? "#52c41a" : undefined,
              }}
              onClick={() => handleConfirmSingle(record)}
            />

            {/* =========================
                REJECT
            ========================= */}
            <Button
              type="text"
              danger
              icon={<CloseSquareOutlined style={{ fontSize: 20 }} />}
              title={canAction ? "Từ chối xác nhận" : "Đã xử lý"}
              disabled={!canAction}
              onClick={() => handleRejectSingle(record)}
            />
          </Flex>
        );
      },
    },
  ];

  // =======================================================
  // RENDER
  // =======================================================

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
      }}
    >
      {/* =================================================
                FILTER CARD
            ================================================= */}

      <Card
        style={{
          marginBottom: 16,
        }}
        bodyStyle={{
          padding: 16,
        }}
      >
        <Form form={form} layout="vertical" onFinish={handleSearch}>
          <div
            style={{
              display: "grid",

              gridTemplateColumns:
                "minmax(260px, 1fr) " +
                "minmax(220px, 1fr) " +
                "minmax(220px, 1fr) " +
                "minmax(220px, 1fr)",

              gap: "0 16px",

              width: "100%",
            }}
          >
            {/* =====================================
                            NGÀY KHAI BÁO
                        ===================================== */}

            <Form.Item
              label="Ngày khai báo"
              name="declarationDate"
              style={{
                marginBottom: 12,
              }}
            >
              <DatePicker
                style={{
                  width: "100%",
                }}
                placeholder="Chọn ngày"
                format="DD/MM/YYYY"
                allowClear
                onChange={() => form.submit()}
              />
            </Form.Item>

            {/* =====================================
                            KHU VỰC
                        ===================================== */}

            <Form.Item
              label="Khu vực"
              name="area"
              style={{
                marginBottom: 12,
              }}
            >
              <Input
                allowClear
                placeholder="Nhập khu vực"
                prefix={<SearchOutlined />}
                onPressEnter={() => form.submit()}
              />
            </Form.Item>

            {/* =====================================
                            TÊN DỰ ÁN
                        ===================================== */}

            <Form.Item
              label="Tên dự án"
              name="projectName"
              style={{
                marginBottom: 12,
              }}
            >
              <Input
                allowClear
                placeholder="Nhập tên dự án"
                prefix={<SearchOutlined />}
                onPressEnter={() => form.submit()}
              />
            </Form.Item>

            {/* =====================================
                            TRẠNG THÁI
                        ===================================== */}

            <Form.Item
              label="Trạng thái"
              name="status"
              style={{
                marginBottom: 12,
              }}
            >
              <Select
                allowClear
                placeholder="Chọn trạng thái"
                options={STATUS_OPTIONS}
                onChange={() => form.submit()}
              />
            </Form.Item>
          </div>

          {/* =========================================
                        BUTTONS
                    ========================================= */}

          <Flex justify="end" align="center" gap={8}>
            <Button onClick={handleReset}>Đặt lại</Button>

            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={() => form.submit()}
            >
              Tìm kiếm
            </Button>
          </Flex>
        </Form>
      </Card>

      {/* =================================================
                TABLE CARD
            ================================================= */}

      <Card
        bodyStyle={{
          padding: 16,
        }}
        title="Danh sách khai báo"
        extra={
          <Flex justify="end" align="center" gap={8} wrap="wrap">
            <Typography.Text type="secondary">
              Đã chọn:{" "}
              <Typography.Text strong>{selectedRowKeys.length}</Typography.Text>
            </Typography.Text>

            <Button
              type="primary"
              icon={<CheckSquareOutlined />}
              disabled={selectedRowKeys.length === 0}
              loading={confirmLoading}
              onClick={handleConfirmSelected}
            >
              Xác nhận khai báo
            </Button>

            <Button
              danger
              icon={<CloseSquareOutlined />}
              disabled={selectedRowKeys.length === 0}
              loading={rejectLoading}
              onClick={handleRejectSelected}
            >
              Từ chối xác nhận
            </Button>
          </Flex>
        }
      >
        {/* =============================================
                    TABLE TOOLBAR
                ============================================= */}

        <Flex
          justify="end"
          align="center"
          gap={12}
          wrap="wrap"
          style={{
            marginBottom: 16,
          }}
        >
          <Button
            icon={<ReloadOutlined />}
            onClick={() => loadData(currentPage, activeFilter)}
          >
            Làm mới trang
          </Button>
        </Flex>

        {/* =============================================
                    TABLE
                ============================================= */}

        <Table
          rowKey="id"
          rowSelection={rowSelection}
          columns={columns}
          dataSource={records}
          loading={loading}
          bordered
          size="middle"
          scroll={{
            x: "max-content",
            y: tableScrollY,
          }}
          pagination={{
            current: currentPage,

            pageSize: PAGE_SIZE,

            total: total,

            showSizeChanger: false,

            showTotal: (total) => `Total ${total} items`,

            onChange: (page) => {
              loadData(page, activeFilter);
            },
          }}
        />
      </Card>

      {/* =================================================
                REJECT MODAL
            ================================================= */}

      <Modal
        title="Từ chối xác nhận khai báo"
        open={rejectModalVisible}
        onCancel={() => {
          if (!rejectLoading) {
            setRejectModalVisible(false);
            rejectForm.resetFields();
          }
        }}
        onOk={() => rejectForm.submit()}
        confirmLoading={rejectLoading}
        okText="Từ chối"
        cancelText="Hủy"
        okButtonProps={{
          danger: true,
        }}
        centered
        destroyOnClose
      >
        <Form
          form={rejectForm}
          layout="vertical"
          onFinish={handleRejectSubmit}
          style={{
            marginTop: 16,
          }}
        >
          {rejectTargetIds.length === 1 ? (
            <div
              style={{
                marginBottom: 16,
              }}
            >
              <div>
                <Typography.Text strong>Hạng mục:</Typography.Text>{" "}
                {getValue(rejectTargetRecords[0], ["itemName"], "Khai báo")}
              </div>
              {getValue(
                rejectTargetRecords[0],
                ["processTypeName", "processType"],
              ) ? (
                <div>
                  <Typography.Text strong>Công đoạn:</Typography.Text>{" "}
                  {getValue(
                    rejectTargetRecords[0],
                    ["processTypeName", "processType"],
                  )}
                </div>
              ) : null}
            </div>
          ) : (
            <div
              style={{
                marginBottom: 16,
              }}
            >
              <Typography.Text>
                Bạn đang chọn{" "}
                <Typography.Text strong>
                  {rejectTargetIds.length}
                </Typography.Text>{" "}
                khai báo để từ chối xác nhận.
              </Typography.Text>
              {selectedRowKeys.length > rejectTargetIds.length ? (
                <div
                  style={{
                    marginTop: 4,
                  }}
                >
                  <Typography.Text
                    type="secondary"
                    style={{
                      fontSize: 13,
                    }}
                  >
                    (Có {selectedRowKeys.length - rejectTargetIds.length} khai báo
                    đã được xử lý hoặc không ở trạng thái Chờ xác nhận sẽ được bỏ
                    qua)
                  </Typography.Text>
                </div>
              ) : null}
            </div>
          )}

          <Form.Item
            label="Lý do từ chối"
            name="reason"
            rules={[
              {
                required: true,
                message: "Vui lòng nhập lý do từ chối xác nhận!",
              },
            ]}
          >
            <Input.TextArea
              rows={4}
              placeholder="Nhập lý do từ chối..."
              maxLength={500}
              showCount
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

// =========================================================
// RENDER
// =========================================================

ctx.render(<App />);
