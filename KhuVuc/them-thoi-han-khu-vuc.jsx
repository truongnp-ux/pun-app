const { React, antd, antdIcons, dayjs: ctxDayjs } = ctx.libs;

const {
  Table,
  Button,
  Typography,
  Form,
  DatePicker,
  Select,
  Input,
  message,
  Flex,
  Modal,
  Card,
} = antd;

const { SaveOutlined, CloseOutlined } = antdIcons;

const { useState, useEffect, useRef } = React;

const dayjs = ctxDayjs || window.dayjs;
// =========================================================
// CONFIG
// =========================================================

const WORKFLOW_TRIGGER = "workflows";

const AREA_COLLECTION = "PUN_Areas";

const AREA_PERIOD_COLLECTION = "PUN_Area_Periods";

const PROJECT_COLLECTION = "MD_Project";

// =========================================================
// FRONTEND PAGE SIZE
// =========================================================

const PAGE_SIZE = 20;

// =========================================================
// LOAD AREA PAGE SIZE
// =========================================================
// Load toàn bộ khu vực của project về frontend
// Sau đó Table tự phân trang frontend

const AREA_LOAD_PAGE_SIZE = 10000;

// =========================================================
// PROJECT SEARCH
// =========================================================

const SEARCH_DEBOUNCE = 800;

// =========================================================
// CUSTOM WORKFLOW
// =========================================================

// TODO: Thay bằng key workflow thực tế
const WORKFLOW_KEY = "0msonodvnu8";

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

  const [currentPage, setCurrentPage] = useState(1);

  // Tổng số khu vực đang load
  const [total, setTotal] = useState(0);

  // Toàn bộ khu vực của project
  const [records, setRecords] = useState([]);

  // Lưu ID đã chọn ở tất cả các page
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);

  // Loading khu vực
  const [loading, setLoading] = useState(false);

  // Project options
  const [projectOptions, setProjectOptions] = useState([]);

  // Project loading
  const [projectLoading, setProjectLoading] = useState(false);

  // Keyword tìm project
  const [projectKeyword, setProjectKeyword] = useState("");

  // Project đang được chọn
  const [activeProjectId, setActiveProjectId] = useState(null);

  const [areaKeyword, setAreaKeyword] = useState("");
  const areaRequestRef = useRef(0);

  // Debounce timer
  const searchTimerRef = useRef(null);

  // =======================================================
  // LOAD PROJECT
  // =======================================================

  const loadProjects = async (keyword = "") => {
    try {
      setProjectLoading(true);

      const params = {
        page: 1,

        pageSize: 100,

        sort: ["-id"],

        fields: ["id", "Project_definition", "Name"],
      };

      // -------------------------------------------------
      // SEARCH PROJECT
      // -------------------------------------------------

      const search = String(keyword || "").trim();

      if (search) {
        params.filter = JSON.stringify({
          $or: [
            {
              Project_definition: {
                $includes: search,
              },
            },

            {
              Name: {
                $includes: search,
              },
            },
          ],
        });
      }

      // -------------------------------------------------
      // REQUEST
      // -------------------------------------------------

      const response = await ctx.request({
        url: `${PROJECT_COLLECTION}:list`,

        method: "get",

        params,
      });

      const data = response?.data?.data || [];

      // -------------------------------------------------
      // OPTIONS
      // -------------------------------------------------

      const options = data
        .filter((item) => item && item.id)
        .map((Project) => ({
          value: Project.id,

          label:
            `${Project.Project_definition || ""}` +
            `${Project.Name ? ` - ${Project.Name}` : ""}`,
        }));

      setProjectOptions(options);
    } catch (error) {
      console.error("Load Project error:", error);

      message.error("Không thể tải danh sách dự án.");
    } finally {
      setProjectLoading(false);
    }
  };

  // =======================================================
  // PROJECT SEARCH - DEBOUNCE
  // =======================================================

  const handleProjectSearch = (value) => {
    setProjectKeyword(value);

    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }

    searchTimerRef.current = setTimeout(() => {
      loadProjects(value);
    }, SEARCH_DEBOUNCE);
  };

  // =======================================================
  // PROJECT CHANGE
  // =======================================================

  const handleProjectChange = (value) => {
    const projectId = value || null;

    // ---------------------------------------------------
    // SET PROJECT
    // ---------------------------------------------------

    setActiveProjectId(projectId);
    areaRequestRef.current += 1;

    // ---------------------------------------------------
    // RESET PAGINATION
    // ---------------------------------------------------

    setCurrentPage(1);

    // ---------------------------------------------------
    // CLEAR SELECTION
    // ---------------------------------------------------

    setSelectedRowKeys([]);

    // ---------------------------------------------------
    // CHƯA CHỌN PROJECT
    // ---------------------------------------------------

    if (!projectId) {
      setRecords([]);

      setTotal(0);

      return;
    }

    // ---------------------------------------------------
    // LOAD AREAS
    // ---------------------------------------------------

    // Danh sách được tải trong effect khi dự án hoặc từ khóa thay đổi.
  };

  // =======================================================
  // BUILD AREA FILTER
  // =======================================================

  const buildFilter = (projectId, keyword = "") => {
    if (projectId === undefined || projectId === null || projectId === "") {
      return {};
    }

    const filter = {
      f_IDProject: {
        $eq: projectId,
      },
    };

    const search = keyword.trim();

    if (search) {
      filter.$or = [
        "dangCan",
        "areaLevel2",
        "areaLevel3",
        "areaLevel4",
        "fullName",
      ].map((field) => ({ [field]: { $includes: search } }));
    }

    return filter;
  };

  // =======================================================
  // LOAD AREAS
  // =======================================================
  //
  // QUAN TRỌNG:
  //
  // - Chỉ gọi khi đã chọn project
  // - pageSize = 10000
  // - Không phân trang backend
  // - Toàn bộ records được giữ ở state
  //
  // =======================================================

  const loadAreas = async (projectId, keyword = "") => {
    const requestId = ++areaRequestRef.current;
    if (projectId === undefined || projectId === null || projectId === "") {
      setRecords([]);

      setTotal(0);

      return;
    }

    try {
      setLoading(true);

      // -------------------------------------------------
      // FILTER
      // -------------------------------------------------

      const filter = buildFilter(projectId, keyword);

      // -------------------------------------------------
      // REQUEST PARAMS
      // -------------------------------------------------

      const params = {
        page: 1,

        pageSize: AREA_LOAD_PAGE_SIZE,

        sort: ["id"],

        fields: [
          "id",

          "f_IDProject",

          "wbsElement",

          "dangCan",

          "areaLevel2",

          "areaLevel3",

          "areaLevel4",

          "fullName",
        ],

        appends: ["Project"],
      };

      // -------------------------------------------------
      // FILTER
      // -------------------------------------------------

      params.filter = JSON.stringify(filter);

      console.log("Load PUN_Areas:", params);

      // -------------------------------------------------
      // REQUEST
      // -------------------------------------------------

      const response = await ctx.request({
        url: `${AREA_COLLECTION}:list`,

        method: "get",

        params,
      });

      // -------------------------------------------------
      // DATA
      // -------------------------------------------------

      const data = response?.data?.data || [];

      if (requestId !== areaRequestRef.current) return;

      // Tải theo nhóm ID để tránh URL quá dài khi có nhiều khu vực.
      const periodsByArea = new Map();
      const periodPageSize = 1000;

      for (let offset = 0; offset < data.length; offset += 200) {
        const areaIds = data.slice(offset, offset + 200).map((area) => area.id);

        for (let page = 1; ; page += 1) {
          const periodResponse = await ctx.request({
            url: `${AREA_PERIOD_COLLECTION}:list`,
            method: "get",
            params: {
              page,
              pageSize: periodPageSize,
              fields: ["id", "idArea", "startDate", "endDate"],
              filter: JSON.stringify({ idArea: { $in: areaIds } }),
              sort: ["-id"],
            },
          });

          if (requestId !== areaRequestRef.current) return;

          const periods = periodResponse?.data?.data || [];
          for (const period of periods) {
            const areaKey = String(period.idArea);
            // Kết quả sắp theo ID giảm dần: giữ bản ghi có ID lớn nhất.
            if (!periodsByArea.has(areaKey)) {
              periodsByArea.set(areaKey, period);
            }
          }

          const totalPages = periodResponse?.data?.meta?.totalPage;
          if (
            periods.length === 0 ||
            (totalPages != null
              ? page >= Number(totalPages)
              : periods.length < periodPageSize)
          ) {
            break;
          }
        }
      }

      const areasWithPeriods = data.map((area) => {
        const period = periodsByArea.get(String(area.id));
        return {
          ...area,
          startDate: period?.startDate ?? null,
          endDate: period?.endDate ?? null,
        };
      });

      console.log(`Loaded ${data.length} areas`);

      // -------------------------------------------------
      // SET FRONTEND DATA
      // -------------------------------------------------

      setRecords(areasWithPeriods);

      setTotal(data.length);

      setCurrentPage(1);
    } catch (error) {
      if (requestId !== areaRequestRef.current) return;

      console.error("Load PUN_Areas error:", error);

      setRecords([]);

      setTotal(0);

      message.error("Không thể tải danh sách khu vực và thời hạn thực hiện.");
    } finally {
      if (requestId === areaRequestRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (!activeProjectId) {
      setLoading(false);
      return;
    }

    const timer = setTimeout(() => {
      loadAreas(activeProjectId, areaKeyword);
    }, SEARCH_DEBOUNCE);

    return () => {
      clearTimeout(timer);
      areaRequestRef.current += 1;
    };
  }, [activeProjectId, areaKeyword]);

  // =======================================================
  // INITIAL LOAD
  // =======================================================
  //
  // Chỉ load PROJECT
  //
  // KHÔNG load AREA
  //
  // =======================================================

  useEffect(() => {
    loadProjects();

    return () => {
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
    };
  }, []);

  // =======================================================
  // ROW SELECTION
  // =======================================================

  const rowSelection = {
    selectedRowKeys,

    preserveSelectedRowKeys: true,

    onChange: (newSelectedRowKeys) => {
      setSelectedRowKeys(newSelectedRowKeys);
    },
  };

  // =======================================================
  // DATE VALIDATION
  // =======================================================

  const disabledStartDate = (current) => {
    return current > dayjs().endOf("day");
  };

  // =======================================================
  // DISABLE END DATE
  // =======================================================

  const disabledEndDate = (current) => {
    const startDate = form.getFieldValue("startDate");

    if (!startDate || !current) {
      return false;
    }

    return current.isBefore(startDate, "day") && current > dayjs().endOf("day");
  };

  // =======================================================
  // VALIDATE DATES
  // =======================================================

  const validateDates = async () => {
    try {
      const values = await form.validateFields();

      const startDate = values.startDate;

      const endDate = values.endDate;

      // -------------------------------------------------
      // REQUIRED
      // -------------------------------------------------

      if (!startDate || !endDate) {
        message.warning("Vui lòng nhập đầy đủ ngày bắt đầu và ngày kết thúc.");

        return null;
      }

      // -------------------------------------------------
      // END >= START
      // -------------------------------------------------

      if (endDate.isBefore(startDate, "day")) {
        message.error("Ngày kết thúc không được nhỏ hơn ngày bắt đầu.");

        return null;
      }

      return {
        startDate: startDate.format("YYYY-MM-DD"),

        endDate: endDate.format("YYYY-MM-DD"),
      };
    } catch (error) {
      return null;
    }
  };

  // =======================================================
  // SUBMIT UPDATE
  // =======================================================

  const submitUpdate = async () => {
    const selectedCount = selectedRowKeys.length;

    if (selectedCount === 0) {
      message.warning("Vui lòng chọn ít nhất một khu vực.");

      return;
    }

    const dates = await validateDates();

    if (!dates) {
      return;
    }

    // =====================================================
    // CUSTOM CONTEXT
    // =====================================================

    const workflowData = {
      startDate: dates.startDate,

      endDate: dates.endDate,

      areaIds: selectedRowKeys.map((id) => Number(id)),
    };

    console.log("Custom workflow context:", workflowData);

    // =====================================================
    // TRIGGER WORKFLOW
    // =====================================================

    const url =
      `${WORKFLOW_TRIGGER}:trigger?` +
      `triggerWorkflows=` +
      `${encodeURIComponent(WORKFLOW_KEY)}`;

    try {
      setLoading(true);

      await ctx.request({
        url,

        method: "post",

        data: workflowData,
      });

      message.success(`Đã cập nhật thời gian cho ${selectedCount} khu vực.`);

      // Đóng popup sau khi workflow hoàn thành
      ctx.view.close();
    } catch (error) {
      console.error("Trigger workflow error:", error);

      const errorMessage =
        error?.response?.data?.errors?.[0]?.message ||
        error?.response?.data?.message ||
        "Cập nhật thời gian thất bại. Vui lòng thử lại.";

      message.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // =======================================================
  // CONFIRM UPDATE
  // =======================================================

  const handleUpdate = async () => {
    const selectedCount = selectedRowKeys.length;

    // ---------------------------------------------------
    // CHECK SELECTION
    // ---------------------------------------------------

    if (selectedCount === 0) {
      message.warning("Vui lòng chọn ít nhất một khu vực.");

      return;
    }

    // ---------------------------------------------------
    // VALIDATE
    // ---------------------------------------------------

    const dates = await validateDates();

    if (!dates) {
      return;
    }

    // ---------------------------------------------------
    // CONFIRM
    // ---------------------------------------------------

    Modal.confirm({
      title: "Xác nhận cập nhật",

      content:
        `Bạn đang cập nhật thời gian thực hiện cho ${selectedCount} khu vực ` +
        `từ ${dayjs(dates.startDate).format("DD/MM/YYYY")} đến ${dayjs(dates.endDate).format("DD/MM/YYYY")}.`,

      okText: "Cập nhật",

      cancelText: "Hủy",

      centered: true,

      onOk: submitUpdate,
    });
  };

  // =======================================================
  // TABLE COLUMNS
  // =======================================================

  const renderPeriodDate = (value) => {
    if (!value) return "—";
    const date = dayjs(value);
    return date.isValid() ? date.format("DD/MM/YYYY") : "—";
  };

  const columns = [
    {
      title: "Dự án",

      key: "Project",

      width: 150,
      fixed: "left",

      render: (_, record) => {
        return (
          <Flex vertical>
            <Typography.Text>{record?.Project?.Name || ""}</Typography.Text>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {record?.Project?.Project_definition || ""}
            </Typography.Text>
          </Flex>
        );
      },
    },

    {
      title: "KV cấp 1",

      dataIndex: "dangCan",

      key: "dangCan",

      width: 100,
    },

    {
      title: "KV cấp 2",

      dataIndex: "areaLevel2",

      key: "areaLevel2",

      width: 100,
    },

    {
      title: "KV cấp 3",

      dataIndex: "areaLevel3",

      key: "areaLevel3",

      width: 100,
    },

    {
      title: "KV cấp 4",

      dataIndex: "areaLevel4",

      key: "areaLevel4",

      width: 100,
    },

    {
      title: "Tên đầy đủ",
      dataIndex: "fullName",
      key: "fullName",
      width: 200,
    },
    {
      title: "Ngày bắt đầu",
      dataIndex: "startDate",
      key: "startDate",
      width: 110,
      fixed: "right",
      render: renderPeriodDate,
    },
    {
      title: "Ngày kết thúc",
      dataIndex: "endDate",
      key: "endDate",
      width: 110,
      fixed: "right",
      render: renderPeriodDate,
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
      {/* =================================================
                HEADER
            ================================================= */}

      {/* <Flex
                justify="space-between"
                align="center"
                gap={12}
                wrap="wrap"
                style={{
                    marginBottom:
                        16,
                }}
            >

                <Typography.Title
                    level={4}
                    style={{
                        margin:
                            0,
                    }}
                >
                    Thời gian thực hiện
                </Typography.Title>


                <Typography.Text
                    type="secondary"
                >
                    Đã chọn: {
                        selectedRowKeys.length
                    }
                </Typography.Text>

            </Flex> */}

      {/* =================================================
                FORM
            ================================================= */}

      <Form form={form} layout="vertical">
        <div
          style={{
            display: "grid",

            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",

            gap: "0 16px",
          }}
        >
          {/* =====================================
                            START DATE
                        ====================================== */}

          <Form.Item
            label="Ngày bắt đầu"
            name="startDate"
            rules={[
              {
                required: true,

                message: "Vui lòng chọn ngày bắt đầu.",
              },
            ]}
          >
            <DatePicker
              style={{
                width: "100%",
              }}
              format="DD/MM/YYYY"
              placeholder="Chọn ngày bắt đầu"
              disabledDate={disabledStartDate}
              onChange={() => {
                form.validateFields(["endDate"]).catch(() => {});
              }}
            />
          </Form.Item>

          {/* =====================================
                            END DATE
                        ====================================== */}

          <Form.Item
            label="Ngày kết thúc"
            name="endDate"
            dependencies={["startDate"]}
            rules={[
              {
                required: true,

                message: "Vui lòng chọn ngày kết thúc.",
              },

              ({ getFieldValue }) => ({
                validator(_, value) {
                  const startDate = getFieldValue("startDate");

                  if (!value || !startDate) {
                    return Promise.resolve();
                  }

                  if (value.isBefore(startDate, "day")) {
                    return Promise.reject(
                      new Error(
                        "Ngày kết thúc không được nhỏ hơn ngày bắt đầu.",
                      ),
                    );
                  }

                  return Promise.resolve();
                },
              }),
            ]}
          >
            <DatePicker
              style={{
                width: "100%",
              }}
              format="DD/MM/YYYY"
              placeholder="Chọn ngày kết thúc"
              disabledDate={disabledEndDate}
            />
          </Form.Item>
        </div>
      </Form>

      {/* =================================================
                SELECTION INFO
            ================================================= */}

      <Card title={"Danh sách khu vực theo dự án"}>
        <Flex
          justify="space-between"
          align="center"
          gap={12}
          wrap="wrap"
          style={{
            marginBottom: 12,
          }}
        >
          {/* =================================================
                PROJECT FILTER
            ================================================= */}

          <Flex
            gap={8}
            align="center"
            style={{
              marginBottom: 16,
            }}
          >
            <div>
              <div
                style={{
                  marginBottom: 6,

                  fontWeight: 500,
                }}
              >
                Dự án
              </div>

              <Select
                showSearch
                allowClear
                style={{
                  width: 300,
                }}
                placeholder="Tìm và chọn dự án"
                popupMatchSelectWidth={400}
                filterOption={false}
                value={activeProjectId}
                loading={projectLoading}
                options={projectOptions}
                searchValue={projectKeyword}
                onSearch={handleProjectSearch}
                onChange={handleProjectChange}
                onClear={() => {
                  setProjectKeyword("");

                  setActiveProjectId(null);

                  setRecords([]);

                  setTotal(0);

                  setCurrentPage(1);

                  setSelectedRowKeys([]);

                  loadProjects("");
                }}
                onOpenChange={(open) => {
                  if (open) {
                    loadProjects(projectKeyword);
                  }
                }}
              />
            </div>
            <div>
              <div style={{ marginBottom: 6, fontWeight: 500 }}>Khu vực</div>
              <Input
                allowClear
                aria-label="Tìm khu vực cấp 1 đến cấp 4 hoặc tên đầy đủ"
                placeholder="Tìm khu vực cấp 1–4 hoặc tên đầy đủ"
                style={{ width: 300, maxWidth: "100%" }}
                disabled={!activeProjectId}
                value={areaKeyword}
                onChange={(event) => {
                  areaRequestRef.current += 1;
                  setAreaKeyword(event.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>
          </Flex>
          <Flex justify="flex-end" align="center" gap={6} wrap="wrap">
            <Typography.Text>
              Đã chọn: {selectedRowKeys.length} khu vực
            </Typography.Text>

            <Button
              danger
              disabled={selectedRowKeys.length === 0}
              icon={<CloseOutlined />}
              onClick={() => {
                setSelectedRowKeys([]);
              }}
            >
              Bỏ chọn tất cả
            </Button>
          </Flex>
        </Flex>

        {/* =================================================
                TABLE
            ================================================= */}

        <Table
          rowKey="id"
          rowSelection={rowSelection}
          columns={columns}
          dataSource={records}
          loading={loading}
          bordered
          size="middle"
          scroll={{
            x: 900,
            y: 500,
          }}
          locale={{
            emptyText: activeProjectId
              ? "Không có khu vực"
              : "Vui lòng chọn dự án để tải danh sách khu vực",
          }}
          pagination={{
            // -------------------------------------------------
            // FRONTEND PAGINATION
            // -------------------------------------------------

            current: currentPage,

            pageSize: PAGE_SIZE,

            total: total,

            showSizeChanger: false,

            showTotal: (total, range) => `${range[0]}-${range[1]} / ${total}`,

            onChange: (page) => {
              // Chỉ đổi page frontend
              setCurrentPage(page);
            },
          }}
        />
      </Card>

      {/* =================================================
                BOTTOM ACTION
            ================================================= */}

      <Flex
        justify="space-between"
        align="center"
        gap={12}
        wrap="wrap"
        style={{
          marginTop: 16,

          paddingBottom: 8,
        }}
      >
        <Typography.Text type="secondary"></Typography.Text>

        <Button
          type="primary"
          disabled={selectedRowKeys.length === 0}
          loading={loading}
          onClick={handleUpdate}
          icon={<SaveOutlined />}
        >
          Lưu
        </Button>
      </Flex>
    </div>
  );
};

// =========================================================
// RENDER
// =========================================================

ctx.render(<App />);
