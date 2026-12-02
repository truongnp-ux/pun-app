const { React, antd, antdIcons, dayjs } = ctx.libs;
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
  Tooltip,
  Tag,
  Pagination,
} = antd;
const { SearchOutlined, ReloadOutlined, CheckSquareOutlined, WarningOutlined } =
  antdIcons;
const { useState, useEffect, useRef } = React;

const HANDOVER_COLLECTION = "PUN_Area_Handover_Confirmation";
const INCOMPLETE_COLLECTION = "PUN_Area_Allocated_Not_Construction_Declaration";
const SM_PROJECT_COLLECTION = "PUN_SM_MDProjects";
const SM_HANDOVER_VIEW = "PUN_Allocated_Areas_With_Project";
const NON_SM_HANDOVER_VIEW = "PUN_Allocated_Areas_With_Project_Not_SM";
const PAGE_SIZE = 20;
const STATUS_OPTIONS = [
  { value: "PENDING", label: "Chưa bàn giao" },
  { value: "HANDED_OVER", label: "Đã bàn giao" },
];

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

const toNumber = (value) => {
  if (value === null || value === undefined || value === "") {
    return 0;
  }

  const number = Number(value);

  return Number.isNaN(number) ? 0 : number;
};

const formatCurrency = (value) => {
  if (value === null || value === undefined || value === "") {
    return "";
  }

  const number = toNumber(value);

  const result = number.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

  return `${result} VNĐ`;
};

const isPending = (record) => !record.status || record.status === "PENDING";
// Khóa hiển thị tách biệt với id khu vực dùng khi xác nhận bàn giao.
// Số thứ tự trong trang bảo vệ cả khi SQL collection chưa cập nhật primaryId.
const prepareTableRows = (data, page) =>
  data.map((record, index) => ({
    ...record,
    _tableRowKey: JSON.stringify([page, record.primaryId ?? record.id, index]),
  }));
const formatDateTime = (value) => {
  if (value) return dayjs(value).format("DD/MM/YYYY HH:mm");
  return null;
};
const buildFilter = (values) => {
  const conditions = [];
  if (values.area?.trim())
    conditions.push({ fullName: { $includes: values.area.trim() } });
  if (values.project?.trim()) {
    conditions.push({
      $or: [
        { projectName: { $includes: values.project.trim() } },
        { projectCode: { $includes: values.project.trim() } },
      ],
    });
  }
  if (values.status) conditions.push({ status: { $eq: values.status } });
  return conditions.length ? { $and: conditions } : {};
};

const App = () => {
  const containerRef = useRef(null);
  const [tableScrollY, setTableScrollY] = useState(620);

  useEffect(() => {
    const target =
      containerRef.current?.ownerDocument?.getElementById("model-a1341837118");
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
  const [form] = Form.useForm();
  const [confirmModal, setConfirmModal] = useState(null);
  const [decisionModal, setDecisionModal] = useState(null);
  const [noticeModal, setNoticeModal] = useState(null);
  const [incompleteModal, setIncompleteModal] = useState(null);
  const [modalPage, setModalPage] = useState(1);
  const [modalTotal, setModalTotal] = useState(0);
  const [modalItems, setModalItems] = useState([]);
  const [modalLoading, setModalLoading] = useState(false);
  const modalRequestRef = useRef(0);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [activeFilter, setActiveFilter] = useState({});
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const requestRef = useRef(0);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);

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
        for (let page = 1; !cancelled; page += 1) {
          const response = await ctx.request({
            url: `${SM_PROJECT_COLLECTION}:list`,
            method: "get",
            params: {
              page,
              pageSize: 200,
              sort: ["-id"],
              fields: ["id"],
              appends: ["project", "employee"],
              filter: JSON.stringify({ "employee.phoneNumber": { $eq: currentUser.phone } }),
            },
          });
          const rows = response?.data?.data || [];
          rows.forEach((row) => {
            const code = row?.project?.Project_definition;
            if (code != null && String(code).trim()) codes.add(String(code));
          });
          const totalCount = Number(response?.data?.meta?.count ?? response?.data?.meta?.total);
          if (rows.length < 200 || (Number.isFinite(totalCount) && page * 200 >= totalCount)) break;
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
    const requestId = ++requestRef.current;
    if (!rolesLoaded || (isPunSM && !projectCodesLoaded)) return;
    setLoading(true);
    setSelectedRowKeys([]);
    try {
      if (isPunSM && (!currentUser.phone || projectCodes.length === 0)) {
        setRecords([]);
        setTotal(0);
        setCurrentPage(1);
        return;
      }
      const projectFilter = isPunSM ? { projectCode: { $in: projectCodes } } : null;
      const effectiveFilter = projectFilter
        ? Object.keys(filter || {}).length
          ? { $and: [filter, projectFilter] }
          : projectFilter
        : filter;
      const collection = isPunSM ? SM_HANDOVER_VIEW : NON_SM_HANDOVER_VIEW;
      const response = await ctx.request({
        url: `${collection}:list`,
        method: "get",
        params: {
          page,
          pageSize: PAGE_SIZE,
          sort: ["projectName", "fullName", "primaryId"],
          filter: JSON.stringify(effectiveFilter),
        },
      });
      const data = response?.data?.data;
      if (!Array.isArray(data))
        throw new Error("Dữ liệu danh sách không hợp lệ.");
      if (!mountedRef.current || requestId !== requestRef.current) return;
      const count = Number(
        response?.data?.meta?.count ??
          response?.data?.meta?.total ??
          data.length,
      );
      if (!data.length && page > 1) {
        await loadData(
          Math.max(1, Math.min(page - 1, Math.ceil(count / PAGE_SIZE))),
          filter,
        );
        return;
      }
      setRecords(prepareTableRows(data, page));
      setTotal(count);
      setCurrentPage(page);
    } catch (error) {
      if (mountedRef.current && requestId === requestRef.current) {
        setRecords([]);
        setTotal(0);
        message.error(
          "Không thể tải danh sách khu vực bàn giao. Vui lòng thử lại.",
        );
        console.error("Load area handover error:", error);
      }
    } finally {
      if (mountedRef.current && requestId === requestRef.current)
        setLoading(false);
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    loadData(1, activeFilter);
    return () => {
      mountedRef.current = false;
      requestRef.current += 1;
    };
  }, [rolesLoaded, isPunSM, projectCodesLoaded]);

  // Đọc lại trước khi ghi: ID của SQL collection là ID khu vực, không phải ID xác nhận.
  // createdAt / updatedAt / createdById do server quản lý.
  const confirmArea = async (area) => {
    const response = await ctx.request({
      url: `${HANDOVER_COLLECTION}:list`,
      method: "get",
      params: {
        page: 1,
        pageSize: 2,
        sort: ["-id"],
        filter: JSON.stringify({ idArea: { $eq: area.id } }),
      },
    });
    const existing = response?.data?.data;
    if (!Array.isArray(existing))
      throw new Error("Không thể kiểm tra bản ghi bàn giao.");
    if (existing.length > 1)
      throw new Error(
        "Khu vực có nhiều bản ghi bàn giao; cần kiểm tra dữ liệu trước khi xác nhận.",
      );
    const handover = existing[0];
    if (handover?.status === "HANDED_OVER") return false;
    if (handover?.status && handover.status !== "PENDING")
      throw new Error("Trạng thái bàn giao không hợp lệ.");
    if (handover && handover.id == null)
      throw new Error("Bản ghi bàn giao thiếu ID.");
    await ctx.request({
      url: `${HANDOVER_COLLECTION}:${handover ? "update" : "create"}`,
      method: "post",
      ...(handover ? { params: { filterByTk: handover.id } } : {}),
      data: handover
        ? { status: "HANDED_OVER" }
        : { idArea: area.id, status: "HANDED_OVER" },
    });
    return true;
  };

  // Dùng cùng response cho kiểm tra điều kiện và trang đầu của Modal.
  const loadIncompleteItems = async (areas) => {
    const response = await ctx.request({
      url: `${INCOMPLETE_COLLECTION}:list`,
      method: "get",
      params: {
        page: 1,
        pageSize: 10,
        sort: ["idArea", "idBoqAreaMapping", "idMasterDataApp"],
        filter: JSON.stringify({
          idArea: { $in: areas.map((area) => area.id) },
        }),
      },
    });
    const rows = response?.data?.data;
    if (!Array.isArray(rows))
      throw new Error("Không thể kiểm tra tiến độ khu vực.");
    const count = response?.data?.meta?.count ?? response?.data?.meta?.total;
    if (rows.length && (count == null || !Number.isFinite(Number(count))))
      throw new Error("Thiếu tổng số hạng mục để phân trang.");
    return { rows, total: Number(count ?? 0) };
  };

  const modalAreas = incompleteModal
    ? [incompleteModal.area]
    : decisionModal?.areas || noticeModal?.areas || null;
  const modalAreaKey = modalAreas
    ? JSON.stringify(modalAreas.map((area) => area.id))
    : "";

  const loadModalPage = async (page, areaIds) => {
    const requestId = ++modalRequestRef.current;
    setModalLoading(true);
    setModalItems([]);
    try {
      const response = await ctx.request({
        url: `${INCOMPLETE_COLLECTION}:list`,
        method: "get",
        params: {
          page,
          pageSize: 10,
          sort: ["idArea", "idBoqAreaMapping", "idMasterDataApp"],
          filter: JSON.stringify({ idArea: { $in: areaIds } }),
        },
      });
      if (!mountedRef.current || requestId !== modalRequestRef.current) return;
      const rows = response?.data?.data;
      const count = response?.data?.meta?.count ?? response?.data?.meta?.total;
      if (
        !Array.isArray(rows) ||
        count == null ||
        !Number.isFinite(Number(count))
      ) {
        throw new Error("Thiếu dữ liệu hoặc tổng số hạng mục.");
      }
      setModalItems(
        rows.map((item, index) => ({ ...item, _itemKey: `${page}:${index}` })),
      );
      setModalTotal(Number(count));
      setModalPage(page);
    } catch (error) {
      if (mountedRef.current && requestId === modalRequestRef.current) {
        setModalTotal(0);
        message.error("Không thể tải hạng mục. Vui lòng thử lại.");
      }
    } finally {
      if (mountedRef.current && requestId === modalRequestRef.current)
        setModalLoading(false);
    }
  };

  useEffect(() => {
    return () => {
      modalRequestRef.current += 1;
    };
  }, [modalAreaKey]);

  const modalPagination = {
    current: modalPage,
    pageSize: 10,
    total: modalTotal,
    showSizeChanger: false,
    disabled: modalLoading,
    showTotal: (count) => `Tổng ${count} hạng mục`,
    onChange: (page) => loadModalPage(page, JSON.parse(modalAreaKey)),
  };

  const incompleteColumns = [
    {
      title: "Hạng mục",
      dataIndex: "itemName",
      width: 280,
      render: (value, record) => {
        return (
          <Flex vertical gap={5}>
            <Typography.Text>{value}</Typography.Text>
            <Typography.Text type="secondary">
              {record.itemCode ? `CODE: ${record.itemCode}` : ""}
            </Typography.Text>
          </Flex>
        );
      },
    },
    {
      title: "Dự án",
      dataIndex: "projectName",
      width: 280,
      render: (value, record) => {
        return (
          <Flex vertical gap={5}>
            <Typography.Text>{value}</Typography.Text>
            <Typography.Text type="secondary">
              {record.projectCode ? `CODE: ${record.projectCode}` : ""}
            </Typography.Text>
          </Flex>
        );
      },
    },
    {
      title: "Số lượng phân bổ",
      dataIndex: "quantity",
      width: 150,
      render: (value, record) => {
        return (
          <Flex vertical gap={5}>
            <Typography.Text>{`${record.quantity} ${record.unit}`}</Typography.Text>
          </Flex>
        );
      },
    },
    {
      title: "Giá Cost",
      dataIndex: "costPrice",
      width: 150,
      render: (value) => {
        return (
          <Flex vertical gap={5}>
            <Typography.Text>
              {value ? formatCurrency(value) : ""}
            </Typography.Text>
          </Flex>
        );
      },
    },
    {
      title: "Trị giá BOQ - Cost",
      dataIndex: "boqValue",
      width: 150,
      render: (value) => {
        return (
          <Flex vertical gap={5}>
            <Typography.Text>
              {value ? formatCurrency(value) : ""}
            </Typography.Text>
          </Flex>
        );
      },
    },
  ];

  const buildIncompleteTree = (groups) =>
    groups.map(({ area, items }) => ({
      ...area,
      _isArea: true,
      _itemKey: `area:${area.id}`,
      children: items.map((item, index) => ({
        ...item,
        _itemKey: `area:${area.id}:item:${index}`,
      })),
    }));

  const bulkIncompleteColumns = incompleteColumns.map((column, index) => ({
    ...column,
    title: index === 0 ? "Khu vực / Hạng mục" : column.title,
    render: (value, record) => {
      if (!record._isArea)
        return column.render ? column.render(value, record) : value;
      if (index === 0)
        return (
          <Typography.Text strong>
            {record.fullName || record.name || record.id}
          </Typography.Text>
        );
      if (column.dataIndex === "projectName")
        return column.render(value, record);
      return null;
    },
  }));

  const renderIncompleteAreaTable = (rows) => (
    <Card size="small" styles={{ body: { padding: 0, paddingBottom: 8 } }}>
      <Table
        size="small"
        rowKey="_itemKey"
        dataSource={buildIncompleteTree(
          (modalAreas || [])
            .map((area) => ({
              area,
              items: modalItems.filter(
                (item) => String(item.idArea) === String(area.id),
              ),
            }))
            .filter((group) => group.items.length),
        )}
        loading={modalLoading}
        columns={bulkIncompleteColumns}
        expandable={{
          expandedRowKeys: (modalAreas || []).map((area) => `area:${area.id}`),
        }}
        scroll={{ x: 900, y: 600 }}
        pagination={false}
      />
      <Flex justify="end" style={{ padding: 12 }}>
        <Pagination {...modalPagination} />
      </Flex>
    </Card>
  );

  const showIncompleteItems = (area, items) => {
    setIncompleteModal({
      area,
      items: items.map((item, index) => ({ ...item, _itemKey: index })),
    });
  };

  const handleConfirm = (areas, bulk = false) => {
    if (busyRef.current || loading) return;
    const pending = [
      ...new Map(
        areas.filter(isPending).map((area) => [String(area.id), area]),
      ).values(),
    ];
    if (!pending.length) return;
    setConfirmModal({
      title: "Xác nhận bàn giao",
      content:
        pending.length === 1
          ? `Xác nhận bàn giao khu vực “${pending[0].fullName || pending[0].name || pending[0].id}”?`
          : `Xác nhận bàn giao ${pending.length} khu vực đã chọn?`,
      okText: "Xác nhận bàn giao",
      cancelText: "Hủy",
      onOk: async () => {
        if (busyRef.current || !mountedRef.current) return;
        busyRef.current = true;
        setConfirmLoading(true);
        let completed = 0;
        let skipped = 0;
        const failures = [];
        try {
          const result = await loadIncompleteItems(pending);
          if (!mountedRef.current) return;
          if (result.rows.length > 0) {
            modalRequestRef.current += 1;
            setModalPage(1);
            setModalTotal(result.total);
            setModalItems(
              result.rows.map((item, index) => ({
                ...item,
                _itemKey: `1:${index}`,
              })),
            );
            setModalLoading(false);
            if (!bulk) {
              showIncompleteItems(pending[0], result.rows);
            } else {
              setNoticeModal({
                title: "Khu vực chưa hoàn thành khai báo",
                iconType: "warning",
                rows: [],
                areas: pending,
                content:
                  "Các hạng mục bên dưới chưa hoàn thành khai báo. Vui lòng hoàn thành khai báo cho các hạng mục này trước khi bàn giao.",
              });
            }
            return;
          }
          const eligible = pending;
          for (const area of eligible) {
            try {
              if (await confirmArea(area)) completed += 1;
              else skipped += 1;
            } catch (error) {
              failures.push(area.fullName || area.name || String(area.id));
              console.error("Confirm area handover error:", area.id, error);
            }
          }
          if (!mountedRef.current) return;
          if (completed) message.success(`Đã bàn giao ${completed} khu vực.`);
          if (skipped)
            message.info(`${skipped} khu vực đã được bàn giao trước đó.`);
          if (failures.length) {
            setNoticeModal({
              title: `Không thể bàn giao ${failures.length} khu vực`,
              content: `Vui lòng kiểm tra dữ liệu, quyền thao tác và thử lại: ${failures.join(", ")}.`,
            });
          }
          await loadData(currentPage, activeFilter);
        } catch (error) {
          console.error("Check area completion error:", error);
          if (mountedRef.current)
            message.error(
              "Không thể kiểm tra điều kiện bàn giao. Chưa cập nhật khu vực nào; vui lòng thử lại.",
            );
        } finally {
          busyRef.current = false;
          if (mountedRef.current) setConfirmLoading(false);
        }
      },
    });
  };

  const handleSearch = (values) => {
    if (busyRef.current) return;
    const filter = buildFilter(values);
    setActiveFilter(filter);
    loadData(1, filter);
  };
  const handleReset = () => {
    form.resetFields();
    setActiveFilter({});
    loadData(1, {});
  };
  const columns = [
    {
      title: "STT",
      key: "index",
      width: 65,
      render: (_, record, index) => (currentPage - 1) * PAGE_SIZE + index + 1,
    },
    {
      title: "Khu vực",
      dataIndex: "fullName",
      width: 260,
      render: (value, record) => value || record.name || "-",
    },
    {
      title: "Dự án",
      dataIndex: "projectName",
      width: 260,
      render: (value, record) => (
        <div>
          <Typography.Text>{value || "-"}</Typography.Text>
          {record.projectCode && (
            <div>
              <Typography.Text
                type="secondary"
                style={{ fontSize: 12 }}
              >{`CODE: ${record.projectCode}`}</Typography.Text>
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      width: 150,
      render: (value) => (
        <Tag
          color={
            value === "HANDED_OVER"
              ? "green"
              : !value || value === "PENDING"
                ? "gold"
                : "default"
          }
        >
          {STATUS_OPTIONS.find(
            (option) => option.value === (value || "PENDING"),
          )?.label || value}
        </Tag>
      ),
    },
    {
      title: "Ngày xác nhận",
      dataIndex: "handoverCreatedAt",
      width: 180,
      render: (value, record) => {
        if (record.status == "PENDING") return null;
        return formatDateTime(value);
      },
    },
    {
      title: "Người xác nhận",
      dataIndex: "creatorNickname",
      width: 180,
      render: (value, record) => {
        if (record.status == "PENDING") return null;
        return value || null;
      },
    },
    {
      title: "",
      key: "action",
      width: 50,
      fixed: "right",
      align: "center",
      render: (_, record) => (
        <Tooltip
          title={isPending(record) ? "Xác nhận bàn giao" : "Đã bàn giao"}
        >
          <Button
            type="text"
            icon={<CheckSquareOutlined />}
            aria-label={`Xác nhận bàn giao ${record.fullName || record.id}`}
            disabled={!isPending(record) || loading || confirmLoading}
            style={{
              color:
                isPending(record) && !confirmLoading ? "#52c41a" : undefined,
            }}
            onClick={() => handleConfirm([record])}
          />
        </Tooltip>
      ),
    },
  ];

  return (
    <div ref={containerRef} style={{ width: "100%" }}>
      <Modal
        open={!!confirmModal}
        title={confirmModal?.title}
        okText="Xác nhận bàn giao"
        cancelText="Hủy"
        confirmLoading={confirmLoading}
        closable={!confirmLoading}
        maskClosable={!confirmLoading}
        keyboard={!confirmLoading}
        cancelButtonProps={{ disabled: confirmLoading }}
        onCancel={() => {
          if (!busyRef.current) setConfirmModal(null);
        }}
        onOk={async () => {
          if (busyRef.current) return;
          await confirmModal?.onOk();
          if (mountedRef.current) setConfirmModal(null);
        }}
      >
        {confirmModal?.content}
      </Modal>
      <Modal
        open={!!decisionModal}
        title={decisionModal?.title}
        width={1200}
        okText="Tiếp tục"
        cancelText="Hủy"
        onOk={() => {
          decisionModal?.onOk();
          setDecisionModal(null);
        }}
        onCancel={() => {
          decisionModal?.onCancel();
          setDecisionModal(null);
        }}
      >
        <Typography.Paragraph>{decisionModal?.content}</Typography.Paragraph>
        {decisionModal?.rows && renderIncompleteAreaTable(decisionModal.rows)}
      </Modal>
      <Modal
        open={!!noticeModal}
        title={
          <Flex align="center" gap={8}>
            <WarningOutlined style={{ color: "#ffc107", fontSize: 24 }} />
            <Typography.Title level={4} style={{ marginBottom: 0 }}>
              Cảnh báo
            </Typography.Title>
          </Flex>
        }
        width={noticeModal?.rows ? 1200 : 620}
        onCancel={() => setNoticeModal(null)}
        footer={
          <Button type="primary" onClick={() => setNoticeModal(null)}>
            Đóng
          </Button>
        }
      >
        <Typography.Paragraph type="warning" style={{ marginBottom: 16 }}>
          {noticeModal?.content}
        </Typography.Paragraph>
        {noticeModal?.rows && renderIncompleteAreaTable(noticeModal.rows)}
      </Modal>
      <Modal
        open={!!incompleteModal}
        title={
          <Flex align="center" gap={8}>
            <WarningOutlined style={{ color: "#ffc107", fontSize: 24 }} />
            <Typography.Title level={4} style={{ marginBottom: 0 }}>
              Cảnh báo
            </Typography.Title>
          </Flex>
        }
        width={1200}
        onCancel={() => setIncompleteModal(null)}
        footer={
          <Button type="primary" onClick={() => setIncompleteModal(null)}>
            Đóng
          </Button>
        }
      >
        <Typography.Paragraph type="warning" style={{ marginBottom: 16 }}>
          {`Khu vực "${incompleteModal?.area.fullName}" chưa hoàn thành khai báo hạng mục`}
        </Typography.Paragraph>
        <Card
          size="small"
          styles={{
            body: {
              padding: 0,
              paddingBottom: 8,
            },
          }}
        >
          <Table
            key={incompleteModal?.area.id ?? "empty"}
            size="small"
            dataSource={modalItems}
            loading={modalLoading}
            rowKey="_itemKey"
            scroll={{ x: 600, y: 620 }}
            pagination={modalPagination}
            columns={incompleteColumns}
          />
        </Card>
      </Modal>
      <Card style={{ marginBottom: 16 }} bodyStyle={{ padding: 16 }}>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSearch}
          disabled={confirmLoading}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
              gap: "0 16px",
            }}
          >
            <Form.Item label="Khu vực" name="area" style={{ marginBottom: 12 }}>
              <Input
                allowClear
                placeholder="Nhập khu vực"
                prefix={<SearchOutlined />}
              />
            </Form.Item>
            <Form.Item
              label="Dự án"
              name="project"
              style={{ marginBottom: 12 }}
            >
              <Input
                allowClear
                placeholder="Nhập tên hoặc mã dự án"
                prefix={<SearchOutlined />}
              />
            </Form.Item>
            <Form.Item
              label="Trạng thái"
              name="status"
              style={{ marginBottom: 12 }}
            >
              <Select
                allowClear
                placeholder="Chọn trạng thái"
                options={STATUS_OPTIONS}
                onChange={() => form.submit()}
              />
            </Form.Item>
          </div>
          <Flex justify="end" align="center" gap={8}>
            <Button onClick={handleReset}>Đặt lại</Button>
            <Button type="primary" icon={<SearchOutlined />} htmlType="submit">
              Tìm kiếm
            </Button>
          </Flex>
        </Form>
      </Card>
      <Card
        title="Danh sách khu vực bàn giao"
        bodyStyle={{ padding: 16 }}
        extra={
          <Flex
            justify="end"
            align="center"
            gap={8}
            wrap="wrap"
            style={{ padding: "12px 0" }}
          >
            <Typography.Text type="secondary">
              Đã chọn:{" "}
              <Typography.Text strong>{selectedRowKeys.length}</Typography.Text>
            </Typography.Text>
            <Button
              type="primary"
              icon={<CheckSquareOutlined />}
              disabled={!selectedRowKeys.length || loading}
              loading={confirmLoading}
              onClick={() =>
                handleConfirm(
                  records.filter((record) =>
                    selectedRowKeys.includes(record._tableRowKey),
                  ),
                  true,
                )
              }
            >
              Xác nhận bàn giao
            </Button>
          </Flex>
        }
      >
        <Flex justify="end" style={{ marginBottom: 16 }}>
          <Button
            icon={<ReloadOutlined />}
            disabled={loading || confirmLoading}
            onClick={() => loadData(currentPage, activeFilter)}
          >
            Làm mới trang
          </Button>
        </Flex>
        <Table
          rowKey="_tableRowKey"
          columns={columns}
          dataSource={records}
          loading={loading || confirmLoading}
          bordered
          size="middle"
          scroll={{ x: "max-content", y: tableScrollY }}
          locale={{ emptyText: "Không có khu vực phù hợp" }}
          rowSelection={{
            selectedRowKeys,
            preserveSelectedRowKeys: false,
            onChange: (keys) => setSelectedRowKeys(keys),
            getCheckboxProps: (record) => ({
              disabled: !isPending(record) || loading || confirmLoading,
            }),
          }}
          pagination={{
            current: currentPage,
            pageSize: PAGE_SIZE,
            total,
            showSizeChanger: false,
            disabled: confirmLoading,
            showTotal: (count) => `Tổng ${count} bản ghi`,
            onChange: (page) => loadData(page, activeFilter),
          }}
        />
      </Card>
    </div>
  );
};

ctx.render(<App />);
