const { React, antd, antdIcons } = ctx.libs;
const { useState, useEffect, useMemo, useRef } = React;
const {
  Card,
  Select,
  Button,
  Typography,
  Table,
  Progress,
  Spin,
  Alert,
  Empty,
  Flex,
  Tag,
  Tooltip,
} = antd;
const {
  ReloadOutlined,
  DollarOutlined,
  RiseOutlined,
  CaretRightFilled,
  ProjectOutlined,
  AppstoreOutlined,
  UnorderedListOutlined,
  InfoCircleOutlined,
} = antdIcons;
function CardTitle({
  title,
  extra,
  icon: Icon = ProjectOutlined,
  color = "#1677ff",
  background = "#e6f7ff",
  tooltipTitle = null,
}) {
  return (
    <Flex align="center" gap={10} style={{ padding: "12px 0" }}>
      <div
        style={{
          width: 35,
          height: 35,
          flexShrink: 0,
          backgroundColor: background,
          borderRadius: 8,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon style={{ fontSize: 18, color }} />
      </div>
      <Flex vertical gap={4}>
        <Typography.Title
          level={5}
          style={{ whiteSpace: "normal", marginBottom: 0 }}
        >
          {title}
          {tooltipTitle && (
            <Tooltip title={tooltipTitle}>
              <InfoCircleOutlined
                style={{ fontSize: 12, color: "#1677ff", marginLeft: 8 }}
              />
            </Tooltip>
          )}
        </Typography.Title>
        {extra && (
          <Typography.Text
            type="secondary"
            style={{ whiteSpace: "normal", fontWeight: 500 }}
          >
            {extra}
          </Typography.Text>
        )}
      </Flex>
    </Flex>
  );
}

const money = (value) => {
  if (value === null || value === undefined || value === "") {
    return "0đ";
  }

  const number = Number(value) || 0;

  return `${number.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}đ`;
};
const number = (value) => Number(value) || 0;
const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
      char
      ],
  );
const workerMoney = (item) => {
  const workers = item.employeeWorkers || [];
  return workers.length
    ? workers.reduce(
      (sum, worker) =>
        sum +
        number(
          worker.actualTotalAmount || worker.totalAmount || worker.amount,
        ),
      0,
    )
    : number(item.actualTotalAmount || item.totalAmount);
};

const PAGE_SIZE = 200;
const SEARCH_DEBOUNCE = 500;

const hasNextPage = (meta, page) => {
  if (typeof meta?.hasNext === "boolean") return meta.hasNext;
  return Number(meta?.page ?? page) < Number(meta?.totalPage);
};

async function loadFirstPage(collection, params, isCancelled = () => false) {
  if (isCancelled()) return [];
  const response = await ctx.request({
    url: `${collection}:list`,
    method: "get",
    params: { ...params, page: 1, pageSize: PAGE_SIZE },
  });
  if (isCancelled()) return [];
  const rows = response?.data?.data;
  if (!Array.isArray(rows))
    throw new Error(`Không thể đọc dữ liệu ${collection}.`);
  return rows;
}

async function loadAll(
  collection,
  params,
  isCancelled = () => false,
  sort = ["id"],
) {
  const result = [];
  for (let page = 1; !isCancelled(); page += 1) {
    const response = await ctx.request({
      url: `${collection}:list`,
      method: "get",
      params: { ...params, sort, page, pageSize: PAGE_SIZE },
    });
    if (isCancelled()) return [];
    const rows = response?.data?.data;
    if (!Array.isArray(rows))
      throw new Error(`Không thể đọc dữ liệu ${collection}.`);
    result.push(...rows);
    const meta = response?.data?.meta;
    if (typeof meta?.hasNext === "boolean" || meta?.totalPage != null) {
      if (!hasNextPage(meta, page)) break;
      continue;
    }
    const total = response?.data?.meta?.count ?? response?.data?.meta?.total;
    if (
      !rows.length ||
      (total != null ? result.length >= Number(total) : rows.length < PAGE_SIZE)
    )
      break;
  }
  return result;
}

// Tải theo dự án và theo lô ID; tooltip chỉ đọc Map, không gọi API khi hover.
async function loadHandoverStatuses(projectId, isCancelled) {
  const areas = await loadAll(
    "PUN_Areas",
    {
      fields: ["id", "fullName"],
      filter: JSON.stringify({ f_IDProject: { $eq: projectId } }),
    },
    isCancelled,
  );
  const statusById = new Map();
  for (
    let offset = 0;
    offset < areas.length && !isCancelled();
    offset += PAGE_SIZE
  ) {
    const ids = areas.slice(offset, offset + PAGE_SIZE).map((area) => area.id);
    const confirmations = await loadAll(
      "PUN_Area_Handover_Confirmation",
      {
        fields: ["id", "idArea", "status"],
        filter: JSON.stringify({ idArea: { $in: ids } }),
      },
      isCancelled,
      ["-id"],
    );
    // Nếu dữ liệu có nhiều xác nhận, dùng bản ghi có id lớn nhất.
    for (const confirmation of confirmations) {
      const key = String(confirmation.idArea);
      if (!statusById.has(key))
        statusById.set(key, confirmation.status || "PENDING");
    }
  }
  const byName = new Map();
  for (const area of areas) {
    const name = String(area.fullName || "").trim();
    const handedOver = statusById.get(String(area.id)) === "HANDED_OVER";
    // Nhóm trùng tên chỉ hiển thị đã bàn giao nếu tất cả ID đã bàn giao.
    byName.set(name, (byName.get(name) ?? true) && handedOver);
  }
  return byName;
}

// View chưa khai báo chỉ cung cấp areaName: chuẩn hóa tên để ghép hai nguồn.
function buildAreaData(boq, nonBoq, remaining) {
  const groups = new Map();
  const getArea = (name) => {
    const label = String(name || "").trim() || "Khu vực chưa xác định";
    if (!groups.has(label))
      groups.set(label, {
        key: label,
        name: label,
        boqValue: 0,
        declared: 0,
        remaining: 0,
        boqCost: 0,
        nonBoqCost: 0,
        allocatedIds: new Set(),
        declaredIds: new Set(),
        items: [],
      });
    return groups.get(label);
  };
  const boqGroups = new Map();
  boq.forEach((item) => {
    const area = getArea(
      item.boqAreaMapping?.area?.fullName || item.area?.fullName,
    );
    // Đếm theo phân bổ, không đếm lặp các công đoạn của cùng hạng mục.
    const mappingId = item.idBoqAreaMapping ?? item.boqAreaMapping?.id;
    if (mappingId != null) {
      area.allocatedIds.add(String(mappingId));
      if (item.parentId == null) area.declaredIds.add(String(mappingId));
    }
    const value = workerMoney(item);
    area.boqValue += item.parentId !== null ? number(item.productionAmountCompleted) : 0;
    area.declared += value;
    area.boqCost += value;
    const parent =
      item.boqAreaMapping?.masterDataApp || item.masterDataApp?.parent;
    const groupKey = JSON.stringify([
      area.key,
      item.boqAreaMapping?.id ?? item.id,
      parent?.id ?? null,
    ]);
    if (!boqGroups.has(groupKey)) {
      const group = {
        key: `boq-group:${groupKey}`,
        name:
          parent?.itemName || item.masterDataApp?.itemName || "Hạng mục BOQ",
        kind: "BOQ",
        isParent: true,
        value: 0,
        cost: 0,
        children: [],
      };
      boqGroups.set(groupKey, group);
      area.items.push(group);
    }
    const group = boqGroups.get(groupKey);
    group.value += item.parentId !== null ? number(item.productionAmountCompleted) : 0;
    group.cost += value;
    if (item.employeeWorkers?.length > 0) {
      group.children.push({
        key: `boq:${item.id}`,
        name: (item.masterDataApp?.itemName || group.name).toUpperCase(),
        kind: "BOQ",
        isParent: false,
        value: null,
        cost: value,
      });
    }
  });
  remaining.forEach((item) => {
    const area = getArea(item.areaName);
    if (item.idBoqAreaMapping != null)
      area.allocatedIds.add(String(item.idBoqAreaMapping));
    const value =
      item.boqValue != null
        ? number(item.boqValue)
        : number(item.quantity) * number(item.costPrice);
    area.remaining += value;
    area.items.push({
      key: `remaining:${item.idBoqAreaMapping}`,
      name: item.itemName,
      kind: "BOQ",
      isParent: true,
      undeclared: true,
      value,
      cost: null,
    });
  });
  nonBoq.forEach((item) => {
    const area = getArea(item.area?.fullName);
    const cost = workerMoney(item);
    area.nonBoqCost += cost;
    area.declared += cost;
    area.items.push({
      key: `nonboq:${item.id}`,
      name: item.itemName || "Hạng mục Non-BOQ",
      kind: "Non BOQ",
      isParent: true,
      value: null,
      cost,
    });
  });
  return [...groups.values()]
    .map((area) => {
      const total = area.declared + area.remaining;
      const { allocatedIds, declaredIds, ...values } = area;
      const allocatedCount = allocatedIds.size;
      const declaredCount = declaredIds.size;
      return {
        ...values,
        allocatedCount,
        declaredCount,
        items: area.items.flatMap((item) => {
          if (!item.children) return [item];
          const { children, ...parent } = item;
          return [parent, ...children];
        }),
        total,
        percent:
          allocatedCount > 0 ? (declaredCount / allocatedCount) * 100 : null,
      };
    })
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "vi"));
}

function AreaChart({ rows }) {
  const ref = useRef(null);
  const [hoveredArea, setHoveredArea] = useState(null);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
  const [error, setError] = useState(null);
  // Trọng số diện tích tối thiểu; không thay đổi tỷ lệ hoàn thành thực tế.
  const minTileWeight = 5;
  const plotted = useMemo(
    () => rows.filter((area) => area.name !== "Khu vực chưa xác định"),
    [rows],
  );
  useEffect(() => {
    if (!plotted.length) return;
    let disposed = false;
    let chart;
    let observer;
    setError(null);
    setHoveredArea(null);
    const resize = () => chart?.resize();
    (async () => {
      try {
        const echarts = await ctx.requireAsync("echarts@5/dist/echarts.min.js");
        if (disposed || !ref.current) return;
        chart = echarts.init(ref.current);
        chart.setOption({
          tooltip: { show: false },
          series: [
            {
              type: "treemap",
              roam: false,
              sort: "desc",
              visibleMin: 0,
              nodeClick: false,
              breadcrumb: { show: false },
              left: 4,
              right: 4,
              top: 4,
              bottom: 4,
              label: {
                show: true,
                formatter: (params) =>
                  `${params.name}\n${params.data.area.percent == null ? "Chưa có hạng mục phân bổ" : `${params.data.area.percent.toFixed(1)}%`}`,
                color: "#fff",
                fontWeight: "bold",
                fontSize: 14,
              },
              itemStyle: { borderColor: "#fff", borderWidth: 3, gapWidth: 3 },
              data: plotted.map((area) => ({
                name: area.name,
                value: Math.max(
                  minTileWeight,
                  Math.min(100, number(area.percent)),
                ),
                area,
                itemStyle: {
                  color:
                    area.percent >= 100
                      ? "#389e0d"
                      : area.percent >= 75
                        ? "#08979c"
                        : area.percent >= 50
                          ? "#1677ff"
                          : area.percent > 0
                            ? "#eab801ff"
                            : "#d01515ff",
                },
              })),
            },
          ],
        });
        const updateTooltip = (params) => {
          const area = params.data?.area;
          if (!area) {
            setHoveredArea(null);
            return;
          }
          setHoveredArea(area);
          setTooltipPosition({
            x: params.event?.offsetX ?? 0,
            y: params.event?.offsetY ?? 0,
          });
        };
        chart.on("mouseover", updateTooltip);
        chart.on("mousemove", updateTooltip);
        chart.on("mouseout", () => setHoveredArea(null));
        chart.getZr().on("globalout", () => setHoveredArea(null));
        window.addEventListener("resize", resize);
        if (typeof ResizeObserver !== "undefined") {
          observer = new ResizeObserver(resize);
          observer.observe(ref.current);
        }
      } catch (err) {
        if (!disposed)
          setError("Không thể tải biểu đồ. Vui lòng tải lại trang.");
      }
    })();
    return () => {
      disposed = true;
      observer?.disconnect();
      chart?.dispose();
    };
  }, [plotted]);
  if (!plotted.length)
    return <Empty description="Chưa có khu vực để biểu diễn." />;
  return (
    <>
      {error && <Alert type="error" message={error} />}
      <div style={{ position: "relative" }}>
        <div ref={ref} style={{ width: "100%", height: 430 }} />
        {hoveredArea && (
          <Card
            size="small"
            role="tooltip"
            style={{
              position: "absolute",
              left: Math.max(
                0,
                Math.min(
                  tooltipPosition.x + 12,
                  (ref.current?.clientWidth || 320) - 320,
                ),
              ),
              top: Math.max(0, Math.min(tooltipPosition.y + 12, 310)),
              width: 320,
              maxWidth: "100%",
              zIndex: 10,
              pointerEvents: "none",
              boxShadow: "0 4px 16px rgba(0, 0, 0, 0.15)",
            }}
          >
            <Flex vertical gap={4}>
              <Typography.Text strong>{hoveredArea.name}</Typography.Text>
              <Typography.Text>
                % hoàn thành:{" "}
                {hoveredArea.percent == null
                  ? "N/A"
                  : `${hoveredArea.percent.toFixed(1)}%`}
              </Typography.Text>
              <Flex align="center" gap={6}>
                <Typography.Text>Trạng thái:</Typography.Text>
                <Tag color={hoveredArea.handedOver ? "success" : "warning"}>
                  {hoveredArea.handedOver ? "Đã bàn giao" : "Chưa bàn giao"}
                </Tag>
              </Flex>
            </Flex>
          </Card>
        )}
      </div>
    </>
  );
}

function App() {
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState(null);
  const [projectSearch, setProjectSearch] = useState("");
  const selectedProjectRef = useRef(null);
  const [projectLoading, setProjectLoading] = useState(true);
  const [projectError, setProjectError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState({ areas: [], unallocated: [] });
  useEffect(() => {
    let cancelled = false;
    setProjectLoading(true);
    setProjectError(null);
    const timer = setTimeout(
      () =>
        loadFirstPage(
          "PUN_Projects",
          {
            fields: ["id", "Project_definition", "Name"],
            sort: ["-id"],
            filter: JSON.stringify(
              projectSearch.trim()
                ? {
                  $or: [
                    {
                      Project_definition: { $includes: projectSearch.trim() },
                    },
                    { Name: { $includes: projectSearch.trim() } },
                  ],
                }
                : {},
            ),
          },
          () => cancelled,
        )
          .then((list) => {
            if (cancelled) return;
            const selected = selectedProjectRef.current;
            setProjects(
              selected &&
                !list.some((item) => String(item.id) === String(selected.id))
                ? [selected, ...list]
                : list,
            );
            if (!selected && !projectSearch && list.length) {
              selectedProjectRef.current = list[0];
              setProjectId(list[0].id);
            }
          })
          .catch(() => {
            if (!cancelled) setProjectError("Không thể tải danh sách dự án.");
          })
          .finally(() => {
            if (!cancelled) setProjectLoading(false);
          }),
      projectSearch ? SEARCH_DEBOUNCE : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [revision, projectSearch]);

  useEffect(() => {
    let cancelled = false;
    setData({ areas: [], unallocated: [] });
    setError(null);
    if (projectId == null) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const filter = JSON.stringify({ idProject: { $eq: projectId } });
    Promise.all([
      loadHandoverStatuses(projectId, () => cancelled),
      loadAll(
        "PUN_Construction_Declaration",
        {
          fields: ["id", "parentId", "productionAmount", "productionAmountCompleted", "idBoqAreaMapping", "parentId"],
          appends: [
            "employeeWorkers",
            "masterDataApp",
            "masterDataApp.parent",
            "boqAreaMapping",
            "boqAreaMapping.area",
            "boqAreaMapping.masterDataApp",
            "area",
          ],
          filter: JSON.stringify({
            "masterDataApp.idProject": { $eq: projectId },
          }),
        },
        () => cancelled,
      ),
      loadAll(
        "PUN_Construction_Declaration_Non_BOQ",
        {
          fields: ["id", "itemName"],
          appends: ["employeeWorkers", "area"],
          filter,
        },
        () => cancelled,
      ),
      loadAll(
        "PUN_BOQ_Area_Mapping_Not_Construction_Declaration",
        {
          fields: [
            "idBoqAreaMapping",
            "itemName",
            "areaName",
            "quantity",
            "costPrice",
            "boqValue",
          ],
          filter,
        },
        () => cancelled,
        ["idBoqAreaMapping"],
      ),
      loadAll(
        "PUN_PUN_Master_Data_App_Not_BOQ_Area_Mapping",
        {
          fields: [
            "id",
            "itemName",
            "itemCode",
            "unit",
            "remainingQuantity",
            "costPrice",
            "boqValue",
          ],
          filter,
        },
        () => cancelled,
      ),
    ])
      .then(([handoverStatuses, boq, nonBoq, remaining, unallocated]) => {
        if (!cancelled)
          setData({
            areas: buildAreaData(boq, nonBoq, remaining).map((area) => ({
              ...area,
              handedOver: handoverStatuses.get(area.name) === true,
            })),
            unallocated,
          });
      })
      .catch(() => {
        if (!cancelled)
          setError("Không thể tải đầy đủ dữ liệu tiến độ. Vui lòng thử lại.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, revision]);

  const totals = useMemo(() => {
    const sum = data.areas.reduce(
      (result, area) => ({
        allocatedCount: result.allocatedCount + area.allocatedCount,
        declaredCount: result.declaredCount + area.declaredCount,
        boqValue: result.boqValue + area.boqValue,
        declared: result.declared + area.declared,
        remaining: result.remaining + area.remaining,
        boqCost: result.boqCost + area.boqCost,
        nonBoqCost: result.nonBoqCost + area.nonBoqCost,
      }),
      {
        allocatedCount: 0,
        declaredCount: 0,
        boqValue: 0,
        declared: 0,
        remaining: 0,
        boqCost: 0,
        nonBoqCost: 0,
      },
    );
    sum.unallocated = data.unallocated.reduce(
      (value, row) =>
        value +
        (row.boqValue != null
          ? number(row.boqValue)
          : number(row.remainingQuantity) * number(row.costPrice)),
      0,
    );
    sum.percent =
      sum.allocatedCount > 0
        ? (sum.declaredCount / sum.allocatedCount) * 100
        : null;
    return sum;
  }, [data]);
  const columns = [
    {
      title: "Khu vực",
      dataIndex: "name",
      width: 230,
      render: (value, row) => {
        const isUndefined = !value || value === "Khu vực chưa xác định";
        return (
          <Flex align="start" gap={4}>
            <Typography.Text>{value}</Typography.Text>
            {!isUndefined && (
              <Tag color={row.handedOver ? "success" : "warning"}>
                {row.handedOver ? "Đã bàn giao" : "Chưa bàn giao"}
              </Tag>
            )}
          </Flex>
        );
      },
    },
    {
      title: "Tổng TG theo KV",
      dataIndex: "total",
      align: "right",
      render: money,
    },
    {
      title: "TG đã khai báo SL",
      dataIndex: "declared",
      align: "right",
      render: money,
    },
    {
      title: "TG chưa khai báo SL",
      dataIndex: "remaining",
      align: "right",
      render: money,
    },
    {
      title: "HM đã khai báo / đã phân bổ",
      key: "itemCounts",
      align: "center",
      render: (_, row) => `${row.declaredCount} / ${row.allocatedCount}`,
    },
    {
      title: "% hoàn thành",
      dataIndex: "percent",
      width: 170,
      render: (value) =>
        value == null ? (
          <Tag>Chưa có hạng mục phân bổ</Tag>
        ) : (
          <Progress percent={Number(value.toFixed(1))} size="small" />
        ),
    },
    {
      title: "Trị giá lắp đặt BOQ",
      dataIndex: "boqCost",
      align: "right",
      width: 150,
      fixed: "right",
      render: money,
    },
    {
      title: "Trị giá lắp đặt Non-BOQ",
      dataIndex: "nonBoqCost",
      width: 150,
      fixed: "right",
      align: "right",
      render: money,
    },
  ];
  const details = [
    {
      title: "Hạng Mục/Công Đoạn",
      dataIndex: "name",
      render: (value, record) =>
        record.isParent ? (
          <Flex align="center" gap={6} wrap>
            <Typography.Text strong style={{ color: "#1f1f1f", fontSize: 13 }}>
              {value}
            </Typography.Text>
            {record.undeclared && (
              <Tag color="warning" style={{ fontSize: 12, fontWeight: 600 }}>
                Chưa khai báo
              </Tag>
            )}
          </Flex>
        ) : (
          <Flex align="center" gap={6} style={{ paddingLeft: 8 }}>
            <CaretRightFilled
              style={{ fontSize: 12, color: "#232323ff", marginTop: 4 }}
            />
            <span style={{ color: "#262626", fontSize: 12, fontWeight: 500 }}>
              {value}
            </span>
          </Flex>
        ),
    },
    {
      title: "Loại",
      dataIndex: "kind",
      width: 110,
      align: "center",
      render: (value) => (
        <Tag
          color={value === "Non BOQ" ? "warning" : "processing"}
          style={{
            borderRadius: 10,
            padding: "0 8px",
            fontWeight: 600,
            fontSize: 11,
            margin: 0,
          }}
        >
          {value}
        </Tag>
      ),
    },
    {
      title: "Trị giá BOQ - Cost",
      dataIndex: "value",
      align: "right",
      render: (value) => (value == null ? "" : money(value)),
    },
    {
      title: "Trị giá lắp đặt",
      dataIndex: "cost",
      align: "right",
      render: (value) => (value == null ? "" : money(value)),
    },
  ];
  return (
    <Flex vertical gap={16} style={{ width: "100%" }}>
      <Card
        size="small"
        title={<CardTitle title="Tiến Độ Theo Khu Vực" />}
        extra={
          <Button
            icon={<ReloadOutlined />}
            onClick={() => setRevision((value) => value + 1)}
            loading={loading || projectLoading}
          >
            Làm mới trang
          </Button>
        }
      >
        <Flex gap={12} align="center" wrap>
          <Typography.Text strong>Dự án</Typography.Text>
          <Select
            aria-label="Dự án"
            showSearch
            filterOption={false}
            onSearch={setProjectSearch}
            value={projectId}
            onChange={(value) => {
              selectedProjectRef.current =
                projects.find((item) => String(item.id) === String(value)) ||
                null;
              setProjectId(value);
            }}
            loading={projectLoading}
            style={{ width: 440, maxWidth: "100%" }}
            placeholder="Chọn dự án"
            options={projects.map((project) => ({
              value: project.id,
              label: `${project.Project_definition || ""} — ${project.Name || ""}`,
            }))}
          />
        </Flex>
      </Card>
      {projectError || error ? (
        <Alert showIcon type="error" message={projectError || error} />
      ) : projectId == null ? (
        <Spin spinning={projectLoading}>
          <Empty description="Chưa có dự án." />
        </Spin>
      ) : (
        <Spin spinning={loading}>
          <Flex vertical gap={16}>
            <div className="dashboard-grid-layout">
              <style>{`
                    .dashboard-grid-layout {
                        display: grid;
                        grid-template-columns: repeat(4, 1fr);
                        gap: 12px;
                    }
                    @media (max-width: 768px) {
                        .dashboard-grid-layout {
                            grid-template-columns: repeat(1, 1fr);
                        }
                    }
                `}</style>
              {[
                [
                  "Trị giá BOQ - Cost",
                  money(totals.boqValue),
                  "#1677ff",
                  "#e6f4ff",
                  false,
                ],
                [
                  "Tổng trị giá lắp đặt",
                  money(totals.declared),
                  "#52c41a",
                  "#f6ffed",
                  true,
                ],
                [
                  "Trị giá lắp đặt(BOQ)",
                  money(totals.boqCost),
                  "#8310c1ff",
                  "#efd9ffff",
                  false,
                ],
                [
                  "Trị giá lắp đặt(Non BOQ)",
                  money(totals.nonBoqCost),
                  "#fa8c16",
                  "#fff7e6",
                  false,
                ],
                [
                  "Tổng trị giá BOQ còn lại",
                  money(totals.remaining + totals.unallocated),
                  "#1677ff",
                  "#e6f4ff",
                  false,
                ],
                [
                  "Trị giá BOQ - Chưa khai báo sản lượng",
                  money(totals.remaining),
                  "#f3ba00ff",
                  "#fff3e3ff",
                  false,
                ],
                [
                  "Trị giá BOQ - Chưa phân bổ khu vực",
                  money(totals.unallocated),
                  "#ed0000ff",
                  "#ffe9e6ff",
                  false,
                ],
                [
                  "% hoàn thành",
                  totals.percent == null
                    ? "N/A"
                    : `${Math.min(100, Math.max(0, totals.percent)).toFixed(1)}%`,
                  "#389e0d",
                  "#f6ffed",
                  true,
                ],
              ].map(([title, value, color, background, isProgress]) => (
                <Card
                  size="small"
                  key={title}
                  style={{
                    height: "100%",
                    borderRadius: 8,
                    background: `linear-gradient(-90deg, ${background} 0%, #ffffff 100%)`,
                  }}
                >
                  <CardTitle
                    title={title}
                    icon={isProgress ? RiseOutlined : DollarOutlined}
                    color={color}
                    background={background}
                  />
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 700,
                      color,
                      marginTop: 8,
                    }}
                  >
                    {value}
                  </div>
                </Card>
              ))}
            </div>
            <Card
              title={
                <CardTitle
                  title="Bản đồ tỷ lệ hoàn thành theo khu vực"
                  extra="Chỉ tính với các hạng mục đã được phân bổ khu vực có khai báo sản lượng. Không bao gồm Non-BOQ."
                  icon={AppstoreOutlined}
                  color="#08979c"
                  background="#e6fffb"
                  tooltipTitle={`
                    Tỷ lệ = Số hạng mục đã phân bổ có khai báo sản lượng /
                    Tổng số hạng mục đã phân bổ khu vực × 100%.
                 `}
                />
              }
            >
              <Flex gap={8} wrap style={{ marginBottom: 12 }}>
                <Tag color="#d01515ff">0%</Tag>
                <Tag color="#eab801ff">Trên 0–dưới 50%</Tag>
                <Tag color="#1677ff">50–dưới 75%</Tag>
                <Tag color="#08979c">75–dưới 100%</Tag>
                <Tag color="#389e0d">100%</Tag>
              </Flex>
              <AreaChart rows={data.areas} />
            </Card>
            <Card
              title={
                <CardTitle
                  title="Chi tiết tiến độ theo khu vực"
                  icon={UnorderedListOutlined}
                  color="#722ed1"
                  background="#f9f0ff"
                />
              }
            >
              <Table
                rowKey="key"
                dataSource={data.areas}
                columns={columns}
                size="small"
                bordered
                scroll={{ x: 1150 }}
                pagination={{ defaultPageSize: 10, showSizeChanger: true }}
                expandable={{
                  expandedRowRender: (row) => (
                    <Table
                      rowKey="key"
                      dataSource={row.items}
                      columns={details}
                      size="small"
                      pagination={{ defaultPageSize: 10 }}
                      scroll={{ x: 650 }}
                    />
                  ),
                  rowExpandable: (row) => row.items.length > 0,
                }}
              />
            </Card>
            <Card
              title={
                <CardTitle
                  title={`Trị giá BOQ - Chưa phân bổ khu vực (${data.unallocated.length} hạng mục)`}
                  icon={DollarOutlined}
                  color="#fa8c16"
                  background="#fff7e6"
                />
              }
            >
              <Table
                rowKey="id"
                dataSource={data.unallocated}
                size="small"
                scroll={{ x: 650 }}
                pagination={{
                  defaultPageSize: 5,
                  showSizeChanger: true,
                  showTotal: (total) => `${total} hạng mục`,
                }}
                locale={{
                  emptyText: "Không có hạng mục còn khối lượng chưa phân bổ.",
                }}
                footer={() => (
                  <Typography.Text strong>
                    Tổng trị giá BOQ - Chưa phân bổ khu vực:{" "}
                    {money(totals.unallocated)}
                  </Typography.Text>
                )}
                columns={[
                  {
                    title: "Hạng mục",
                    dataIndex: "itemName",
                    render: (_, row) => (
                      <Flex vertical gap={2}>
                        <Typography.Text strong>{row.itemName}</Typography.Text>
                        <Typography.Text>{row.itemCode || "—"}</Typography.Text>
                      </Flex>
                    ),
                  },
                  {
                    title: "Khối lượng chưa phân bổ",
                    dataIndex: "remainingQuantity",
                    align: "right",
                    render: (value, row) => (
                      <span>
                        {value == null
                          ? "—"
                          : number(value).toLocaleString("vi-VN", {
                            maximumFractionDigits: 6,
                          })}
                        {row.unit ? ` ${row.unit}` : ""}
                      </span>
                    ),
                  },
                  {
                    title: "Trị giá BOQ chưa phân bổ",
                    key: "value",
                    align: "right",
                    render: (_, row) =>
                      money(
                        row.boqValue ??
                        number(row.remainingQuantity) * number(row.costPrice),
                      ),
                  },
                ]}
              />
            </Card>
          </Flex>
        </Spin>
      )}
    </Flex>
  );
}
ctx.render(<App />);
