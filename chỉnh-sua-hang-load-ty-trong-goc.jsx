const { React, antd, antdIcons } = ctx.libs;

const {
  Table,
  Input,
  Select,
  InputNumber,
  Button,
  Space,
  Card,
  Typography,
  Tag,
  Spin,
  Empty,
  Divider,
  Alert,
  Modal,
  message,
  Flex,
  Tooltip,
} = antd;

const {
  SearchOutlined,
  ReloadOutlined,
  SaveOutlined,
  CheckOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  CloseOutlined,
  EditOutlined,
} = antdIcons;

const { useState, useEffect, useMemo, useRef } = React;

/* =========================================================
 * CONFIG
 * ========================================================= */

const MASTER_DATA_COLLECTION = "PUN_Master_Data_App";
const PROCESS_TYPE_COLLECTION = "PUN_Process_Types";
const PROJECT_COLLECTION = "PUN_Projects";
const PROJECT_SEARCH_DELAY = 1000;
const PAGE_SIZE = 20;
/**
 * Workflow Key thực tế
 */
const WORKFLOW_KEY = "mu5cm17k2q3";

/* =========================================================
 * HELPERS
 * ========================================================= */

/**
 * Convert value to number safely.
 */
const toNumber = (value) => {
  if (value === null || value === undefined || value === "") {
    return 0;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : 0;
};

/**
 * Format number theo locale Việt Nam.
 */
const formatNumber = (value) => {
  const number = toNumber(value);

  return number.toLocaleString("vi-VN", {
    maximumFractionDigits: 2,
  });
};

/**
 * Lấy ID từ relation hoặc primitive value.
 */
const getRelationId = (value) => {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "object" && value !== null) {
    return value.id ?? null;
  }

  return value;
};

/* =========================================================
 * MAIN COMPONENT
 * ========================================================= */

const BulkWeightRatioApp = () => {
  /* -----------------------------------------------------
   * Loading
   * ----------------------------------------------------- */

  const [loadingMasterData, setLoadingMasterData] = useState(false);

  const [loadingProcessTypes, setLoadingProcessTypes] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  /* -----------------------------------------------------
   * Master Data
   * ----------------------------------------------------- */

  const [masterData, setMasterData] = useState([]);

  const [page, setPage] = useState(1);

  const [pageSize, setPageSize] = useState(PAGE_SIZE);

  const [totalMasterData, setTotalMasterData] = useState(0);

  /* -----------------------------------------------------
   * Search
   *
   * searchInputFilters:
   * Giá trị đang nhập trên UI.
   *
   * appliedSearchFilters:
   * Giá trị thực tế đang áp dụng cho Backend.
   *
   * Tự áp dụng bộ lọc văn bản sau 1 giây ngừng nhập.
   * Dự án được áp dụng ngay khi chọn.
   * ----------------------------------------------------- */

  const [searchInputFilters, setSearchInputFilters] = useState({
    idProject: "",
    keyword: "",
  });

  const [appliedSearchFilters, setAppliedSearchFilters] = useState({});

  const [selectAllLoading, setSelectAllLoading] = useState(false);
  const selectAllInProgressRef = useRef(false);
  const selectionBusy = selectAllLoading || submitting;
  const masterDataRequestRef = useRef(0);

  const [projects, setProjects] = useState([]);
  const [projectSearch, setProjectSearch] = useState("");
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [selectedProjectOption, setSelectedProjectOption] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const keyword = projectSearch.trim();
    setLoadingProjects(true);

    const timer = setTimeout(
      async () => {
        try {
          const response = await ctx.request({
            url: `${PROJECT_COLLECTION}:list`,
            method: "get",
            params: {
              page: 1,
              pageSize: 200,
              fields: ["id", "Project_definition", "Name"],
              sort: ["Project_definition"],
              filter: keyword
                ? JSON.stringify({
                    $or: [
                      {
                        Project_definition: {
                          $includes: keyword.trim(),
                        },
                      },

                      {
                        Name: {
                          $includes: keyword.trim(),
                        },
                      },
                    ],
                  })
                : {},
            },
          });
          const rows = response?.data?.data || response?.data || [];
          if (!cancelled) setProjects(Array.isArray(rows) ? rows : []);
        } catch (error) {
          if (!cancelled) {
            setProjects([]);
            console.error("loadProjects error:", error);
            message.error("Không thể tải danh sách dự án.");
          }
        } finally {
          if (!cancelled) setLoadingProjects(false);
        }
      },
      keyword ? PROJECT_SEARCH_DELAY : 0,
    );

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [projectSearch]);

  const projectOptions = useMemo(() => {
    const options = projects.map((project) => ({
      value: project.id,
      label: [project.Project_definition, project.Name]
        .filter(Boolean)
        .join(" - "),
    }));
    if (
      selectedProjectOption &&
      !options.some((option) => option.value === selectedProjectOption.value)
    ) {
      options.unshift(selectedProjectOption);
    }
    return options;
  }, [projects, selectedProjectOption]);

  /* -----------------------------------------------------
   * Process Types
   * ----------------------------------------------------- */

  const [processTypes, setProcessTypes] = useState([]);

  /* -----------------------------------------------------
   * Selected Rows
   * ----------------------------------------------------- */

  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const allMasterRowsSelected =
    totalMasterData > 0 && selectedRowKeys.length === totalMasterData;

  /* -----------------------------------------------------
   * Weight Ratios
   * ----------------------------------------------------- */

  const [weightRatios, setWeightRatios] = useState({});

  /* =====================================================
   * SEARCH HELPERS
   * ===================================================== */

  // Dự án AND (mã hạng mục OR tên hạng mục OR mã BOQ).
  const buildSearchFilter = (searchFilters) => {
    const filter = {};
    const projectId = searchFilters?.idProject;
    if (projectId != null && String(projectId).trim() !== "") {
      filter.idProject = { $eq: projectId };
    }

    const keyword = String(searchFilters?.keyword ?? "").trim();
    if (keyword) {
      filter.$or = ["itemCode", "itemName", "boqCode"].map((field) => ({
        [field]: { $includes: keyword },
      }));
    }

    return filter;
  };

  /**
   * Cập nhật một field search.
   */
  const resetMasterSelection = () => {
    setSelectedRowKeys([]);
    setMasterData([]);
    setTotalMasterData(0);
    setPage(1);
    ++masterDataRequestRef.current;
    setLoadingMasterData(true);
  };

  const updateSearchField = (field, value) => {
    if (selectionBusy || selectAllInProgressRef.current) return;
    resetMasterSelection();
    setSearchInputFilters((previous) => ({
      ...previous,

      [field]: value ?? "",
    }));
  };

  /* =====================================================
   * LOAD MASTER DATA
   * ===================================================== */

  const loadMasterData = async (
    targetPage = page,
    targetPageSize = pageSize,
    targetSearchFilters = appliedSearchFilters,
  ) => {
    const requestId = ++masterDataRequestRef.current;
    setLoadingMasterData(true);

    try {
      /**
       * Filter search Backend.
       */
      const searchFilter = buildSearchFilter(targetSearchFilters);

      /**
       * Filter chính.
       *
       * parentId empty:
       * chỉ lấy Hạng mục cha.
       */

      const response = await ctx.request({
        url: `${MASTER_DATA_COLLECTION}:list`,

        method: "get",

        params: {
          page: targetPage,

          pageSize: targetPageSize,

          filter: JSON.stringify({
            $and: [
              {
                parentId: {
                  $empty: true,
                },

                ...searchFilter,
              },
            ],
          }),
          appends: ["project"],

          sort: ["id"],

          fields: [
            "id",

            "idProcessType",
            "idSalaryRate",
            "idProject",

            "parentId",

            "sourceType",

            "plantCode",

            "boqCode",
            "boqLine",
            "boqCategory",

            "type",

            "itemCode",
            "itemName",

            "unit",

            "quantity",
            "unitPrice",

            "consumptionRatePerUnit",

            "createdAt",
            "updatedAt",
          ],
        },
      });

      /**
       * Normalize response.
       */
      const rows =
        response?.data?.data ||
        (Array.isArray(response?.data) ? response.data : []);

      /**
       * Tổng số record.
       */
      const total =
        response?.data?.meta?.count ??
        response?.data?.meta?.totalCount ??
        response?.data?.meta?.total ??
        response?.data?.total ??
        response?.data?.count ??
        (Array.isArray(rows) ? rows.length : 0);

      if (requestId !== masterDataRequestRef.current) return;

      setMasterData(Array.isArray(rows) ? rows : []);

      setTotalMasterData(Number(total) || 0);

      setPage(targetPage);

      setPageSize(targetPageSize);
    } catch (error) {
      if (requestId !== masterDataRequestRef.current) return;

      console.error("loadMasterData error:", error);

      message.error("Không thể tải danh sách Hạng mục.");

      setMasterData([]);

      setTotalMasterData(0);
    } finally {
      if (requestId === masterDataRequestRef.current)
        setLoadingMasterData(false);
    }
  };

  /* =====================================================
   * AUTOMATIC SEARCH
   * ===================================================== */

  useEffect(() => {
    const nextSearchFilters = {
      idProject: searchInputFilters.idProject,
      keyword: searchInputFilters.keyword.trim(),
    };
    const keywordChanged =
      nextSearchFilters.keyword !== (appliedSearchFilters.keyword || "");
    const timer = setTimeout(
      () => {
        setAppliedSearchFilters(nextSearchFilters);
        loadMasterData(1, pageSize, nextSearchFilters);
      },
      keywordChanged && nextSearchFilters.keyword ? PROJECT_SEARCH_DELAY : 0,
    );
    return () => {
      clearTimeout(timer);
      ++masterDataRequestRef.current;
    };
  }, [searchInputFilters]);

  const handleClearSearch = () => {
    if (selectionBusy || selectAllInProgressRef.current) return;
    resetMasterSelection();
    setSearchInputFilters({ idProject: "", keyword: "" });
    setSelectedProjectOption(null);
    setProjectSearch("");
  };

  /* =====================================================
   * LOAD PROCESS TYPES
   * ===================================================== */

  const loadProcessTypes = async () => {
    setLoadingProcessTypes(true);

    try {
      const response = await ctx.request({
        url: `${PROCESS_TYPE_COLLECTION}:list`,

        method: "get",

        params: {
          pageSize: 500,

          paginate: false,

          sort: ["id"],

          fields: ["id", "code", "name", "type", "weightRatio"],

          filter: {
            type: {
              $eq: "main",
            },
          },
        },
      });

      const rows = response?.data?.data || response?.data || [];

      const processRows = Array.isArray(rows) ? rows : [];

      setProcessTypes(
        processRows.map((item) => ({
          ...item,

          weightRatio: item.weightRatio * 100,
        })),
      );

      /**
       * Khởi tạo tỷ trọng mặc định.
       */
      const initialRatios = {};

      processRows.forEach((item) => {
        initialRatios[item.id] = toNumber(item.weightRatio * 100);
      });

      setWeightRatios(initialRatios);
    } catch (error) {
      console.error("loadProcessTypes error:", error);

      message.error("Không thể tải danh sách Công đoạn thi công.");

      setProcessTypes([]);
    } finally {
      setLoadingProcessTypes(false);
    }
  };

  /* =====================================================
   * INITIAL LOAD
   * ===================================================== */

  useEffect(() => {
    loadProcessTypes();
  }, []);

  /* =====================================================
   * SELECTED MASTER DATA
   * ===================================================== */

  // Workflow chỉ cần ID; giữ đủ lựa chọn ở mọi trang.
  const selectedMasterData = useMemo(
    () => selectedRowKeys.map((id) => ({ id })),
    [selectedRowKeys],
  );

  /* =====================================================
   * TOTAL WEIGHT RATIO
   * ===================================================== */

  const totalWeightRatio = useMemo(() => {
    return processTypes.reduce((total, item) => {
      return total + toNumber(weightRatios[item.id]);
    }, 0);
  }, [processTypes, weightRatios]);

  /* =====================================================
   * VALIDATE WEIGHT RATIO
   * ===================================================== */

  const isWeightRatioValid = useMemo(() => {
    return Math.abs(totalWeightRatio - 100) < 0.000001;
  }, [totalWeightRatio]);

  /* =====================================================
   * UPDATE WEIGHT RATIO
   * ===================================================== */

  const updateWeightRatio = (processTypeId, value) => {
    let nextValue =
      value === null || value === undefined || value === "" ? 0 : Number(value);

    if (!Number.isFinite(nextValue)) {
      nextValue = 0;
    }

    /**
     * Không cho âm.
     */
    if (nextValue < 0) {
      nextValue = 0;
    }

    /**
     * Không cho > 100%.
     */
    if (nextValue > 100) {
      nextValue = 100;
    }

    setWeightRatios((previous) => ({
      ...previous,

      [processTypeId]: nextValue,
    }));
  };

  /* =====================================================
   * MASTER DATA COLUMNS
   * ===================================================== */

  const masterDataColumns = useMemo(() => {
    return [
      {
        title: "Dự án",
        key: "project",
        width: 200,
        render: (_, record) => (
          <Flex
            vertical
            style={{ whiteSpace: "normal", overflowWrap: "anywhere" }}
          >
            <Typography.Text>{record.project?.Name || "-"}</Typography.Text>
            <Typography.Text type="secondary">
              CODE: {record.project?.Project_definition || "-"}
            </Typography.Text>
          </Flex>
        ),
      },
      {
        title: "Hạng mục",
        key: "item",
        width: 200,
        fixed: "left",
        render: (_, record) => (
          <Flex
            vertical
            style={{ whiteSpace: "normal", overflowWrap: "anywhere" }}
          >
            <Typography.Text>{record.itemName || "-"}</Typography.Text>
            <Typography.Text type="secondary">
              CODE: {record.itemCode || "-"}
            </Typography.Text>
          </Flex>
        ),
      },

      {
        title: "Mã BOQ",

        dataIndex: "boqCode",

        key: "boqCode",

        width: 140,

        render: (value) => value || "-",
      },

      {
        title: "Số lượng",

        dataIndex: "quantity",

        key: "quantity",

        fixed: "right",

        width: 100,

        render: (value, record) =>
          formatNumber(value) + " " + record.unit || "-",
      },

      // {
      //     title:
      //         'Phân loại',

      //     dataIndex:
      //         'type',

      //     key:
      //         'type',

      //     width:
      //         100,

      //     render:
      //         (value) =>
      //             value || '-',

      // },

      // {
      //     title:
      //         'Mã nhà máy',

      //     dataIndex:
      //         'plantCode',

      //     key:
      //         'plantCode',

      //     width:
      //         140,

      //     render:
      //         (value) =>
      //             value || '-',

      // },
    ];
  }, []);

  /* =====================================================
   * ROW SELECTION
   * ===================================================== */

  const rowSelection = {
    selectedRowKeys,

    onChange: (keys) => {
      if (loadingMasterData || selectionBusy) return;
      setSelectedRowKeys(keys);
    },
    preserveSelectedRowKeys: true,
    getCheckboxProps: () => ({ disabled: loadingMasterData || selectionBusy }),
  };

  const getAllFilteredMasterData = async () => {
    const filter = JSON.stringify({
      parentId: { $empty: true },
      ...buildSearchFilter(appliedSearchFilters),
    });
    const records = [];
    const seenIds = new Set();
    let expectedTotal = null;

    for (let page = 1; ; page += 1) {
      const response = await ctx.request({
        url: `${MASTER_DATA_COLLECTION}:list`,
        method: "get",
        params: {
          page,
          pageSize: 200,
          filter,
          sort: ["id"],
          fields: ["id"],
        },
      });
      const rows = response?.data?.data;
      if (!Array.isArray(rows)) {
        throw new Error("Dữ liệu trả về không hợp lệ. Vui lòng thử lại.");
      }
      const total =
        response?.data?.meta?.count ??
        response?.data?.meta?.totalCount ??
        response?.data?.meta?.total ??
        response?.data?.count ??
        response?.data?.total;
      if (total != null && Number.isFinite(Number(total))) {
        if (expectedTotal !== null && expectedTotal !== Number(total)) {
          throw new Error(
            "Danh sách đã thay đổi trong lúc tải. Vui lòng chọn lại.",
          );
        }
        expectedTotal = Number(total);
      }
      if (!rows.length) {
        if (expectedTotal !== null && records.length !== expectedTotal) {
          throw new Error("Chưa tải đủ hạng mục. Vui lòng chọn lại.");
        }
        break;
      }
      for (const record of rows) {
        const id = String(record.id);
        if (record.id == null || seenIds.has(id)) {
          throw new Error(
            "Danh sách phân trang không nhất quán. Vui lòng chọn lại.",
          );
        }
        seenIds.add(id);
        records.push(record);
      }
      if (expectedTotal !== null && records.length >= expectedTotal) {
        if (records.length !== expectedTotal) {
          throw new Error(
            "Danh sách đã thay đổi trong lúc tải. Vui lòng chọn lại.",
          );
        }
        break;
      }
    }
    return records;
  };

  const handleSelectAll = async () => {
    if (loadingMasterData || submitting || selectAllInProgressRef.current)
      return;
    if (allMasterRowsSelected) {
      setSelectedRowKeys([]);
      return;
    }
    selectAllInProgressRef.current = true;
    setSelectAllLoading(true);
    try {
      const records = await getAllFilteredMasterData();
      setSelectedRowKeys(records.map((record) => record.id));
      setTotalMasterData(records.length);
      if (!records.length) {
        message.warning("Không có hạng mục phù hợp với bộ lọc hiện tại.");
      }
    } catch (error) {
      console.error("Select all master data error:", error);
      message.error(error?.message || "Không thể chọn tất cả hạng mục");
    } finally {
      selectAllInProgressRef.current = false;
      setSelectAllLoading(false);
    }
  };

  /* =====================================================
   * VALIDATE
   * ===================================================== */

  const validateBeforeSubmit = () => {
    if (loadingMasterData || selectionBusy || selectAllInProgressRef.current)
      return false;
    if (selectedRowKeys.length === 0) {
      message.warning("Vui lòng chọn ít nhất một Hạng mục.");

      return false;
    }

    if (processTypes.length === 0) {
      message.error("Không có Công đoạn thi công để cập nhật.");

      return false;
    }

    const invalidProcess = processTypes.find((item) => {
      const value = toNumber(weightRatios[item.id]);

      return value < 0 || value > 100;
    });

    if (invalidProcess) {
      message.error(
        `Tỷ trọng công đoạn "${invalidProcess.name}" phải nằm trong khoảng 0% - 100%.`,
      );

      return false;
    }

    if (!isWeightRatioValid) {
      message.error(
        `Tổng tỷ trọng hiện tại là ${formatNumber(totalWeightRatio)}%. Tổng tỷ trọng phải bằng 100%.`,
      );

      return false;
    }

    if (!WORKFLOW_KEY || WORKFLOW_KEY === "YOUR_WORKFLOW_KEY") {
      message.error("Chưa cấu hình Workflow Key.");

      return false;
    }

    return true;
  };

  /* =====================================================
   * BUILD WORKFLOW PAYLOAD
   * ===================================================== */

  const buildWeightRatioPayload = () => {
    return processTypes.map((processType) => ({
      idProcessType: processType.id,

      code: processType.code || null,

      name: processType.name || null,

      type: processType.type || null,

      weightRatio: toNumber(weightRatios[processType.id]),
    }));
  };

  /* =====================================================
   * TRIGGER WORKFLOW
   * ===================================================== */

  const triggerWorkflowForMasterData = async (masterDataRecord, ratios) => {
    const id = masterDataRecord.id;

    const response = await ctx.request({
      url: `${MASTER_DATA_COLLECTION}:trigger/${id}`,

      method: "post",

      params: {
        triggerWorkflows: WORKFLOW_KEY,
      },

      data: {
        id,

        actionType: "BULK_UPDATE_WEIGHT_RATIO",

        masterDataId: id,

        totalWeightRatio: 100,

        weightRatios: ratios,
      },

      skipNotify: true,
    });

    return response;
  };

  /* =====================================================
   * SUBMIT
   * ===================================================== */

  const handleSubmit = async () => {
    if (!validateBeforeSubmit()) {
      return;
    }

    const ratios = buildWeightRatioPayload();

    Modal.confirm({
      title: "Xác nhận chỉnh sửa tỷ trọng",

      width: 650,

      content: (
        <div>
          <Typography.Paragraph>
            Bạn đang áp dụng tỷ trọng cho:
          </Typography.Paragraph>

          <Typography.Text strong>
            {selectedMasterData.length} Hạng mục
          </Typography.Text>

          <Divider
            style={{
              margin: "12px 0",
            }}
          />

          <Space wrap>
            {ratios.map((item) => (
              <Tag key={item.idProcessType}>
                {item.name}: {formatNumber(item.weightRatio)}%
              </Tag>
            ))}
          </Space>

          <Divider
            style={{
              margin: "12px 0",
            }}
          />

          <Typography.Text type="warning">
            Tổng tỷ trọng: {formatNumber(totalWeightRatio)}%
          </Typography.Text>
        </div>
      ),

      okText: "Xác nhận cập nhật",

      cancelText: "Hủy",

      onOk: async () => {
        setSubmitting(true);

        try {
          let successCount = 0;

          const failedItems = [];

          /**
           * Trigger tuần tự.
           */
          for (const masterDataRecord of selectedMasterData) {
            try {
              await triggerWorkflowForMasterData(masterDataRecord, ratios);

              successCount++;
            } catch (error) {
              console.error("Trigger workflow error:", masterDataRecord, error);

              failedItems.push(masterDataRecord);
            }
          }

          if (failedItems.length === 0) {
            message.success(
              `Đã cập nhật tỷ trọng thành công cho ${successCount} Hạng mục.`,
            );

            setSelectedRowKeys([]);

            ctx.view.close();

            return;
          }

          if (successCount > 0) {
            message.warning(
              `Đã cập nhật thành công tỷ trọng cho ${successCount} Hạng mục, ${failedItems.length} Hạng mục lỗi.`,
            );
          } else {
            message.error(
              "Không có Hạng mục nào cập nhật tỷ trọng thành công.",
            );
          }
        } finally {
          setSubmitting(false);
        }
      },
    });
  };

  /* =====================================================
   * RENDER
   * ===================================================== */

  return (
    <Flex vertical gap={16}>
      <section aria-label="Chọn hạng mục">
        <Flex
          justify="space-between"
          align="center"
          wrap="wrap"
          gap={8}
          style={{ marginBottom: 12 }}
        >
          <Typography.Text strong>1. Chọn hạng mục</Typography.Text>
        </Flex>

        <Flex wrap="wrap" gap={8} style={{ marginBottom: 12 }}>
          <Flex flex={1} align="center" gap={8}>
            <Select
              disabled={selectionBusy}
              aria-label="Lọc theo dự án"
              style={{ flex: "1 1 220px", minWidth: 0, maxWidth: 300 }}
              placeholder="Tất cả dự án"
              allowClear
              showSearch
              popupMatchSelectWidth={400}
              filterOption={false}
              loading={loadingProjects}
              value={searchInputFilters.idProject || undefined}
              options={projectOptions}
              onSearch={setProjectSearch}
              onChange={(value, option) => {
                updateSearchField("idProject", value);
                setSelectedProjectOption(option || null);
                setProjectSearch("");
              }}
              notFoundContent={
                loadingProjects ? <Spin size="small" /> : "Không có dự án"
              }
            />
            <Input
              disabled={selectionBusy}
              aria-label="Tìm theo mã hạng mục, tên hạng mục hoặc mã BOQ"
              style={{ flex: "2 1 280px", minWidth: 0, maxWidth: 300 }}
              prefix={<SearchOutlined />}
              allowClear
              placeholder="Tìm mã, tên hạng mục hoặc mã BOQ"
              value={searchInputFilters.keyword}
              onChange={(event) =>
                updateSearchField("keyword", event.target.value)
              }
            />
          </Flex>

          <Flex align="center" gap={8}>
            <Tag color="blue">Đã chọn {selectedRowKeys.length}</Tag>
            <Button
              icon={
                allMasterRowsSelected ? (
                  <CloseCircleOutlined />
                ) : (
                  <CheckCircleOutlined />
                )
              }
              variant="outlined"
              color={allMasterRowsSelected ? "red" : "blue"}
              loading={selectAllLoading}
              disabled={loadingMasterData || selectionBusy}
              title={
                allMasterRowsSelected
                  ? "Bỏ chọn tất cả hạng mục trên mọi trang"
                  : "Chọn tất cả hạng mục khớp bộ lọc trên mọi trang"
              }
              onClick={handleSelectAll}
            >
              {allMasterRowsSelected ? "Bỏ chọn tất cả" : "Chọn tất cả"}
            </Button>
            <Button
              icon={<ReloadOutlined />}
              onClick={handleClearSearch}
              disabled={selectionBusy}
            >
              Đặt lại
            </Button>
          </Flex>
        </Flex>

        <Table
          rowKey="id"
          bordered
          rowSelection={rowSelection}
          columns={masterDataColumns}
          dataSource={masterData}
          loading={loadingMasterData}
          scroll={{ x: 900, y: 300 }}
          size="small"
          pagination={{
            current: page,
            pageSize,
            total: totalMasterData,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50, 100],
            size: "small",
            showTotal: (total) => `${total} hạng mục`,
            onChange: (newPage, newPageSize) => {
              if (loadingMasterData || selectionBusy) return;
              loadMasterData(newPage, newPageSize, appliedSearchFilters);
            },
          }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  Boolean(
                    appliedSearchFilters.idProject ||
                    appliedSearchFilters.keyword,
                  )
                    ? "Không tìm thấy hạng mục phù hợp"
                    : "Chưa có hạng mục"
                }
              />
            ),
          }}
        />
      </section>

      <section aria-label="Điều chỉnh tỷ trọng">
        <Flex
          justify="space-between"
          align="center"
          wrap="wrap"
          gap={8}
          style={{ marginBottom: 12 }}
        >
          <Typography.Text strong>2. Điều chỉnh tỷ trọng</Typography.Text>
          <Typography.Text type="secondary">Tổng cần bằng 100%</Typography.Text>
        </Flex>
        <Spin spinning={loadingProcessTypes}>
          {processTypes.length > 0 ? (
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(100%, 200px), 1fr))",
                gap: 12,
              }}
            >
              {processTypes.map((processType) => (
                <Flex
                  key={processType.id}
                  vertical
                  gap={6}
                  style={{
                    minWidth: 0,
                    padding: 12,
                    border: "1px solid var(--colorBorderSecondary, #f0f0f0)",
                    borderRadius: 8,
                  }}
                >
                  <Typography.Text strong style={{ overflowWrap: "anywhere" }}>
                    {processType.name || "-"}
                  </Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    Mặc định: {formatNumber(processType.weightRatio)}%
                  </Typography.Text>
                  <InputNumber
                    aria-label={`Tỷ trọng ${processType.name || "công đoạn"} (%)`}
                    min={0}
                    max={100}
                    value={weightRatios[processType.id] ?? 0}
                    addonAfter="%"
                    style={{ width: "100%", marginTop: "auto" }}
                    onChange={(value) =>
                      updateWeightRatio(processType.id, value)
                    }
                  />
                </Flex>
              ))}
            </div>
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Chưa có công đoạn"
            />
          )}
        </Spin>
      </section>

      <Flex
        justify="space-between"
        align="center"
        wrap="wrap"
        gap={12}
        style={{
          position: "sticky",
          bottom: 0,
          zIndex: 2,
          background: "var(--colorBgContainer, #fff)",
          borderTop: "1px solid var(--colorBorderSecondary, #f0f0f0)",
          padding: "12px 0",
        }}
      >
        <div aria-live="polite">
          <Typography.Text
            strong
            type={isWeightRatioValid ? "success" : "danger"}
          >
            Tổng: {formatNumber(totalWeightRatio)}% / 100%
          </Typography.Text>
          <Typography.Text
            type="secondary"
            style={{ display: "block", fontSize: 12 }}
          >
            {!isWeightRatioValid
              ? "Điều chỉnh tổng tỷ trọng về 100% để cập nhật."
              : selectedRowKeys.length === 0
                ? "Chọn hạng mục để tiếp tục."
                : `Áp dụng cho ${selectedRowKeys.length} hạng mục đã chọn.`}
          </Typography.Text>
        </div>
        <Button
          type="primary"
          icon={<SaveOutlined />}
          loading={submitting}
          disabled={
            loadingMasterData ||
            selectionBusy ||
            selectedRowKeys.length === 0 ||
            !isWeightRatioValid ||
            processTypes.length === 0
          }
          onClick={handleSubmit}
        >
          Cập nhật tỷ trọng
        </Button>
      </Flex>
    </Flex>
  );
};

/* =========================================================
 * RENDER
 * ========================================================= */

ctx.render(<BulkWeightRatioApp />);
