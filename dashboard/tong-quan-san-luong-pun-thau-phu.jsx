const { React, antd, antdIcons, dayjs: ctxDayjs } = ctx.libs;
const {
  DatePicker, Select, Button, Flex, Card, Typography, Spin, Table, Modal,
  Tag, Empty, Row, Col, message,
} = antd;
const {
  FilterOutlined, ReloadOutlined, SyncOutlined, ProjectOutlined,
  DollarOutlined, AppstoreOutlined, BarChartOutlined, DownOutlined, UpOutlined,
  EyeOutlined, FileExcelOutlined, EnvironmentOutlined,
} = antdIcons;
const { useState, useEffect, useMemo, useRef, useCallback } = React;
const dayjs = ctxDayjs;

const PROJECT_COLLECTION = 'PUN_TP_Project_Groups';
const PUN_DECLARATION_COLLECTION = 'PUN_Construction_Declaration';
const TP_DECLARATION_COLLECTION = 'PUN_TP_Construction_Declaration';
const PAGE_SIZE = 200;
const PAGE_SIZE_PROJECT = 20;
const PROJECT_SEARCH_DEBOUNCE = 400;
const PUN_COLOR = '#1677ff';
const TP_COLOR = '#fa8c16';

const getDefaultDateRange = () => {
  const today = dayjs();
  return [today.startOf('month').startOf('day'), today.endOf('month').endOf('day')];
};
const number = (value) => Number(value) || 0;
const money = (value) => `${number(value).toLocaleString('vi-VN', { maximumFractionDigits: 0 })} ₫`;
const quantity = (value) => number(value).toLocaleString('vi-VN', { maximumFractionDigits: 2 });
const getRows = (response) => response?.data?.data || [];
const getHasNext = (meta, page, rowCount, pageSize = PAGE_SIZE) => {
  if (typeof meta?.hasNext === 'boolean') return meta.hasNext;
  if (meta?.totalPage != null) return Number(meta.page ?? page) < Number(meta.totalPage);
  const total = Number(meta?.count ?? meta?.total);
  return Number.isFinite(total) ? page * pageSize < total : rowCount === pageSize;
};

async function loadAll(collection, params, isCurrent = () => true, sort = ['id']) {
  const result = [];
  for (let page = 1; isCurrent(); page += 1) {
    const response = await ctx.request({
      url: `${collection}:list`, method: 'get',
      params: { ...params, sort, page, pageSize: PAGE_SIZE },
    });
    if (!isCurrent()) return [];
    const rows = getRows(response);
    result.push(...rows);
    if (!getHasNext(response?.data?.meta, page, rows.length)) break;
  }
  return result;
}

function SummaryCard({ title, value, icon: Icon, color, loading, breakdown, description }) {
  return (
    <Card size="small" bordered style={{ height: '100%', borderRadius: 8, background: 'linear-gradient(135deg, #f5faff 0%, #fff 100%)' }}>
      <Spin spinning={loading}>
        <Flex align="start" gap={12} style={{ padding: '5px 0' }}>
          <div style={{ width: 38, height: 38, flexShrink: 0, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', background: color, boxShadow: `0 4px 10px ${color}40` }}>
            <Icon style={{ fontSize: 19 }} />
          </div>
          <Flex vertical style={{ minWidth: 0 }}>
            <Flex align="center" gap={5}>
              <Typography.Title level={5} style={{ margin: 0 }}>{title}</Typography.Title>
            </Flex>
            <Typography.Title level={3} style={{ margin: '3px 0 0', fontWeight: 700, color: '#1f1f1f' }}>{value}</Typography.Title>
            {description && <Typography.Text style={{ fontSize: 12, color: color }}>{description}</Typography.Text>}
            {breakdown ? <Flex gap={14} wrap style={{ marginTop: 4 }}>
              <Typography.Text style={{ fontSize: 12, color: PUN_COLOR }}>PUN: {money(breakdown.pun)}</Typography.Text>
              <Typography.Text style={{ fontSize: 12, color: TP_COLOR }}>TP/NCC: {money(breakdown.subcontractor)}</Typography.Text>
            </Flex> : null}
          </Flex>
        </Flex>
      </Spin>
    </Card>
  );
}

function DailyComparisonChart({ rows, loading }) {
  const ref = useRef(null);
  const [chartError, setChartError] = useState('');
  useEffect(() => {
    let disposed = false;
    let chart;
    let observer;
    const resize = () => chart?.resize();
    const init = async () => {
      if (!ref.current) return;
      try {
        const echarts = await ctx.requireAsync('echarts@5/dist/echarts.min.js');
        if (disposed || !ref.current) return;
        chart = echarts.getInstanceByDom(ref.current) || echarts.init(ref.current);
        chart.setOption({
          color: [PUN_COLOR, TP_COLOR],
          tooltip: {
            trigger: 'axis', axisPointer: { type: 'shadow' },
            formatter: (items) => {
              const date = items?.[0]?.axisValueLabel || '';
              return [`<b>${date}</b>`, ...(items || []).map((item) => `${item.marker}${item.seriesName}: <b>${money(item.value)}</b>`)].join('<br/>');
            },
          },
          legend: { top: 4, data: ['PUN', 'TP/NCC'] },
          grid: { left: 78, right: 24, top: 42, bottom: 55, containLabel: false },
          xAxis: { type: 'category', data: rows.map((row) => row.label), axisLabel: { rotate: rows.length > 14 ? 45 : 0, hideOverlap: true } },
          yAxis: { type: 'value', axisLabel: { formatter: (value) => value >= 1e9 ? `${(value / 1e9).toFixed(1)} tỷ` : value >= 1e6 ? `${(value / 1e6).toFixed(0)} tr` : value.toLocaleString('vi-VN') } },
          series: [
            { name: 'PUN', type: 'bar', stack: 'total-production', barMaxWidth: 30, data: rows.map((row) => row.pun), emphasis: { focus: 'series' } },
            { name: 'TP/NCC', type: 'bar', stack: 'total-production', barMaxWidth: 30, data: rows.map((row) => row.subcontractor), emphasis: { focus: 'series' } },
          ],
        }, true);
        if (typeof ResizeObserver !== 'undefined') { observer = new ResizeObserver(resize); observer.observe(ref.current); }
        setChartError('');
      } catch (error) {
        if (!disposed) setChartError('Không thể tải biểu đồ. Vui lòng tải lại trang.');
        console.error('Lỗi khởi tạo biểu đồ sản lượng theo ngày:', error);
      }
    };
    init();
    return () => { disposed = true; observer?.disconnect(); if (chart) chart.dispose(); };
  }, [rows]);
  return <Spin spinning={loading}><div style={{ position: 'relative', minHeight: 330 }}>
    {rows.length ? <div ref={ref} style={{ width: '100%', height: 350 }} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có dữ liệu trong khoảng ngày đã chọn" />}
    {chartError ? <Typography.Text type="danger">{chartError}</Typography.Text> : null}
  </div></Spin>;
}

function AreaTreemap({ rows, loading, hasSelectedProject }) {
  const ref = useRef(null);
  const [chartError, setChartError] = useState('');
  useEffect(() => {
    let disposed = false;
    let chart;
    let observer;
    const resize = () => chart?.resize();
    const init = async () => {
      if (!ref.current) return;
      try {
        const echarts = await ctx.requireAsync('echarts@5/dist/echarts.min.js');
        if (disposed || !ref.current) return;
        chart = echarts.getInstanceByDom(ref.current) || echarts.init(ref.current);
        // Một tile đại diện cho một khu vực dùng chung; chỉ các khu vực có
        // khai báo PUN hoặc thầu phụ mới được đưa vào treemap.
        const data = rows.filter((area) => area.pun + area.subcontractor > 0).map((area) => ({
          name: area.name,
          value: area.pun + area.subcontractor,
          punAmount: area.pun,
          subcontractorAmount: area.subcontractor,
          itemStyle: { color: '#12b100ff' },
        }));
        chart.setOption({
          tooltip: {
            formatter: (info) => {
              const item = info?.data || {};
              return `<b>${String(item.name || '').replace(/[&<>"']/g, '')}</b><br/><span style="color:${PUN_COLOR}">●</span> PUN: <b>${money(item.punAmount)}</b><br/><span style="color:${TP_COLOR}">●</span> TP/NCC: <b>${money(item.subcontractorAmount)}</b><br/>Tổng: <b>${money(item.punAmount + item.subcontractorAmount)}</b>`;
            },
          },
          series: [{
            type: 'treemap', data, roam: false, nodeClick: false, sort: 'desc', squareRatio: 1.15,
            left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%',
            visibleMin: 1, breadcrumb: { show: false },
            label: {
              show: true,
              formatter: (params) => {
                const item = params?.data || {};
                return `${item.name || ''}\nTổng: ${money(item.punAmount + item.subcontractorAmount)}\nPUN: ${money(item.punAmount)}\nTP/NCC: ${money(item.subcontractorAmount)}`;
              },
              fontSize: 12,
              lineHeight: 18,
              overflow: 'truncate',
              ellipsis: '...',
            },
            upperLabel: { show: true, height: 26, color: '#262626', fontWeight: 600 },
            itemStyle: { borderColor: '#fff', borderWidth: 2, gapWidth: 2 },
            levels: [
              { itemStyle: { borderColor: '#fff', borderWidth: 3, gapWidth: 3 }, upperLabel: { show: false } },
            ],
          }],
        }, true);
        if (typeof ResizeObserver !== 'undefined') { observer = new ResizeObserver(resize); observer.observe(ref.current); }
        setChartError('');
      } catch (error) {
        if (!disposed) setChartError('Không thể tải biểu đồ. Vui lòng tải lại trang.');
        console.error('Lỗi khởi tạo treemap sản lượng theo khu vực:', error);
      }
    };
    init();
    return () => { disposed = true; observer?.disconnect(); if (chart) chart.dispose(); };
  }, [rows]);
  return <Spin spinning={loading}>
    {!hasSelectedProject
      ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chọn dự án ở bộ lọc chính để xem ma trận theo khu vực" />
      : rows.some((row) => row.pun + row.subcontractor > 0)
        ? <div style={{ position: 'relative', minHeight: 520 }}><div ref={ref} style={{ width: '100%', height: 540 }} />{chartError ? <Typography.Text type="danger">{chartError}</Typography.Text> : null}</div>
        : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Dự án chưa có sản lượng theo khu vực" />}
  </Spin>;
}

const App = () => {
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectPage, setProjectPage] = useState(1);
  const [projectHasMore, setProjectHasMore] = useState(true);
  const [projectSearch, setProjectSearch] = useState('');
  const [dateRange, setDateRange] = useState(getDefaultDateRange);
  const [mainProjectId, setMainProjectId] = useState(undefined);
  const [tableAreaFilter, setTableAreaFilter] = useState(undefined);
  const [punDeclarations, setPunDeclarations] = useState([]);
  const [tpDeclarations, setTpDeclarations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [detailModal, setDetailModal] = useState({ open: false, title: '', rows: [] });
  const requestRef = useRef(0);
  const projectRequestRef = useRef(0);
  const projectSearchTimerRef = useRef(null);
  const selectedProjectRef = useRef(mainProjectId);
  selectedProjectRef.current = mainProjectId;

  const loadProjects = useCallback(async (page = 1, search = '', append = false) => {
    const requestId = ++projectRequestRef.current;
    setProjectsLoading(true);
    try {
      const keyword = String(search || '').trim();
      const response = await ctx.request({
        url: `${PROJECT_COLLECTION}:list`,
        method: 'get',
        params: {
          page,
          pageSize: PAGE_SIZE_PROJECT,
          sort: ['Project_definition', 'Name'],
          fields: ['id', 'Name', 'Project_definition', 'title'],
          ...(keyword ? {
            filter: JSON.stringify({
              $or: [
                { Name: { $includes: keyword } },
                { Project_definition: { $includes: keyword } },
                { title: { $includes: keyword } },
              ],
            }),
          } : {}),
        },
      });
      if (requestId !== projectRequestRef.current) return;
      const rows = getRows(response).filter((project) => project?.id != null);
      setProjects((previous) => {
        const selected = previous.find((project) => String(project.id) === String(selectedProjectRef.current));
        const combined = append ? [...previous, ...rows] : [...rows, ...(selected ? [selected] : [])];
        return [...new Map(combined.map((project) => [String(project.id), project])).values()];
      });
      setProjectPage(page);
      setProjectHasMore(getHasNext(response?.data?.meta, page, rows.length, PAGE_SIZE_PROJECT));
    } catch (error) {
      console.error('Lỗi tải danh sách dự án:', error);
      if (requestId === projectRequestRef.current) message.error('Không thể tải danh sách dự án.');
    } finally {
      if (requestId === projectRequestRef.current) setProjectsLoading(false);
    }
  }, []);

  const loadDeclarations = useCallback(async () => {
    const requestId = ++requestRef.current;
    if (!dateRange?.[0] || !dateRange?.[1]) {
      setPunDeclarations([]); setTpDeclarations([]); return;
    }
    setLoading(true);
    const dateFilter = { $dateBetween: [dayjs(dateRange[0]).format('YYYY-MM-DD'), dayjs(dateRange[1]).format('YYYY-MM-DD')] };
    const punFilter = { declarationDate: dateFilter };
    const tpFilter = {
      declarationDate: dateFilter,
    };
    if (mainProjectId != null) {
      punFilter['masterDataApp.idProject'] = { $eq: Number(mainProjectId) };
      tpFilter['declarationItem.reportBoq.ID_Project_Definition'] = {
        $eq: projects.find((project) => String(project.id) === String(mainProjectId))?.Project_definition,
      };
      if (!tpFilter['declarationItem.reportBoq.ID_Project_Definition'].$eq) delete tpFilter['declarationItem.reportBoq.ID_Project_Definition'];
    }
    try {
      const [pun, tp] = await Promise.all([
        loadAll(PUN_DECLARATION_COLLECTION, {
          fields: ['id', 'parentId', 'declarationDate', 'productionAmountCompleted', 'idMasterDataApp', 'idBoqAreaMapping', 'convertedQuantity'],
          appends: ['masterDataApp', 'masterDataApp.parent', 'masterDataApp.project', 'masterDataApp.processType', 'boqAreaMapping', 'boqAreaMapping.area', 'boqAreaMapping.masterDataApp', 'area'],
          filter: JSON.stringify(punFilter),
        }, () => requestId === requestRef.current, ['declarationDate', '-id']),
        loadAll(TP_DECLARATION_COLLECTION, {
          fields: ['id', 'declarationItemId', 'declarationDate', 'quantity', 'amount', 'unitPrice', 'orderUnit', 'po', 'poLine', 'vendorId', 'areaId', 'orderId', 'orderType'],
          appends: ['declarationItem.reportBoq', 'vendor', 'area'],
          filter: JSON.stringify(tpFilter),
        }, () => requestId === requestRef.current, ['declarationDate', '-id']),
      ]);
      if (requestId !== requestRef.current) return;
      setPunDeclarations(pun);
      setTpDeclarations(tp);
    } catch (error) {
      console.error('Lỗi tải khai báo PUN và thầu phụ:', error);
      if (requestId === requestRef.current) {
        setPunDeclarations([]); setTpDeclarations([]);
        message.error('Không thể tải dữ liệu khai báo sản lượng.');
      }
    } finally { if (requestId === requestRef.current) setLoading(false); }
  }, [dateRange, mainProjectId, projects]);

  useEffect(() => {
    loadProjects(1, '', false);
    return () => {
      projectRequestRef.current += 1;
      clearTimeout(projectSearchTimerRef.current);
    };
  }, [loadProjects]);

  const handleProjectSearch = (value) => {
    setProjectSearch(value);
    clearTimeout(projectSearchTimerRef.current);
    projectSearchTimerRef.current = setTimeout(() => loadProjects(1, value, false), PROJECT_SEARCH_DEBOUNCE);
  };
  useEffect(() => { loadDeclarations(); return () => { requestRef.current += 1; }; }, [loadDeclarations]);

  const projectById = useMemo(() => new Map(projects.map((project) => [String(project.id), project])), [projects]);
  const projectByCode = useMemo(() => new Map(projects.map((project) => [String(project.Project_definition || ''), project])), [projects]);

  const scopedPun = useMemo(() => punDeclarations.filter((record) => {
    if (mainProjectId == null) return true;
    const projectId = record.masterDataApp?.idProject ?? record.masterDataApp?.project?.id;
    return String(projectId ?? '') === String(mainProjectId);
  }), [punDeclarations, mainProjectId]);
  const filteredPun = useMemo(() => scopedPun.filter((record) => record.parentId != null), [scopedPun]);
  const filteredTp = useMemo(() => tpDeclarations.filter((record) => {
    if (record.declarationItemId == null || record.declarationItemId === '') return false;
    if (mainProjectId == null) return true;
    const projectCode = record.declarationItem?.reportBoq?.ID_Project_Definition;
    return String(projectByCode.get(String(projectCode || ''))?.id ?? '') === String(mainProjectId);
  }), [tpDeclarations, mainProjectId, projectByCode]);

  const summary = useMemo(() => {
    const itemIds = new Set();
    const projectIds = new Set();
    let punValue = 0;
    let tpValue = 0;
    filteredPun.forEach((record) => {
      punValue += number(record.productionAmountCompleted);
      const itemId = record.idMasterDataApp ?? record.masterDataApp?.id;
      if (itemId != null) itemIds.add(`PUN:${itemId}`);
      const projectId = record.masterDataApp?.idProject ?? record.masterDataApp?.project?.id;
      if (projectId != null) projectIds.add(String(projectId));
    });
    filteredTp.forEach((record) => {
      tpValue += number(record.amount);
      const itemId = record.declarationItemId ?? record.declarationItem?.id;
      if (itemId != null) itemIds.add(`TP:${itemId}`);
      const code = record.declarationItem?.reportBoq?.ID_Project_Definition;
      const project = projectByCode.get(String(code || ''));
      if (project?.id != null) projectIds.add(String(project.id));
    });
    scopedPun.forEach((record) => {
      const projectId = record.masterDataApp?.idProject ?? record.masterDataApp?.project?.id;
      if (projectId != null) projectIds.add(String(projectId));
    });
    return { total: punValue + tpValue, itemCount: itemIds.size, projectCount: projectIds.size, punValue, tpValue };
  }, [filteredPun, filteredTp, scopedPun, projectByCode]);

  const dailyRows = useMemo(() => {
    if (!dateRange?.[0] || !dateRange?.[1]) return [];
    const values = new Map();
    const add = (record, source, amount) => {
      if (!record.declarationDate) return;
      const key = dayjs(record.declarationDate).format('YYYY-MM-DD');
      if (!values.has(key)) values.set(key, { pun: 0, subcontractor: 0 });
      values.get(key)[source] += number(amount);
    };
    filteredPun.forEach((record) => add(record, 'pun', record.productionAmountCompleted));
    filteredTp.forEach((record) => add(record, 'subcontractor', record.amount));
    const rows = [];
    let cursor = dayjs(dateRange[0]).startOf('day');
    const end = dayjs(dateRange[1]).startOf('day');
    while (cursor.isBefore(end) || cursor.isSame(end, 'day')) {
      const key = cursor.format('YYYY-MM-DD');
      rows.push({ date: key, label: cursor.format('DD/MM'), ...(values.get(key) || { pun: 0, subcontractor: 0 }) });
      cursor = cursor.add(1, 'day');
    }
    return rows;
  }, [dateRange, filteredPun, filteredTp]);

  const areaRows = useMemo(() => {
    const areas = new Map();
    if (mainProjectId == null) return [];
    const getArea = (name) => {
      const label = String(name || '').trim() || 'Khu vực chưa xác định';
      if (!areas.has(label)) areas.set(label, { key: label, name: label, pun: 0, subcontractor: 0 });
      return areas.get(label);
    };
    filteredPun.forEach((record) => {
      const projectId = record.masterDataApp?.idProject ?? record.masterDataApp?.project?.id;
      if (String(projectId ?? '') !== String(mainProjectId)) return;
      getArea(record.boqAreaMapping?.area?.fullName || record.area?.fullName).pun += number(record.productionAmountCompleted);
    });
    filteredTp.forEach((record) => {
      const boq = record.declarationItem?.reportBoq || {};
      const projectId = projectByCode.get(String(boq.ID_Project_Definition || ''))?.id;
      if (String(projectId ?? '') !== String(mainProjectId)) return;
      getArea(record.area?.fullName).subcontractor += number(record.amount);
    });
    return [...areas.values()].sort((a, b) => (b.pun + b.subcontractor) - (a.pun + a.subcontractor));
  }, [filteredPun, filteredTp, mainProjectId, projectByCode]);
  const areaTotal = useMemo(() => areaRows.reduce((total, area) => total + area.pun + area.subcontractor, 0), [areaRows]);

  const detailRows = useMemo(() => {
    const projectGroups = new Map();
    const getProject = (id, code, fallbackName) => {
      const project = projectById.get(String(id ?? '')) || projectByCode.get(String(code || ''));
      const key = String(project?.id ?? code ?? id ?? 'unknown');
      if (!projectGroups.has(key)) projectGroups.set(key, {
        key: `project:${key}`, rowType: 'project', projectId: project?.id ?? id,
        projectName: project?.Name || fallbackName || project?.Project_definition || 'Chưa xác định dự án',
        projectCode: project?.Project_definition || code || '', amount: 0, childrenByArea: new Map(),
      });
      return projectGroups.get(key);
    };
    const addLeaf = (projectRow, areaName, leaf) => {
      const areaKey = String(areaName || '').trim() || 'Khu vực chưa xác định';
      if (!projectRow.childrenByArea.has(areaKey)) projectRow.childrenByArea.set(areaKey, {
        key: `${projectRow.key}:area:${areaKey}`, rowType: 'area', areaName: areaKey, amount: 0, children: [],
      });
      const area = projectRow.childrenByArea.get(areaKey);
      area.children.push(leaf); area.amount += leaf.amount; projectRow.amount += leaf.amount;
    };
    filteredPun.forEach((record) => {
      const md = record.masterDataApp || {};
      const projectId = md.idProject ?? md.project?.id;
      const project = projectById.get(String(projectId ?? ''));
      const parent = md.parent || record.boqAreaMapping?.masterDataApp;
      const amount = number(record.productionAmountCompleted);
      const itemName = parent?.itemName || md.itemName || 'Hạng mục BOQ';
      const processName = md.processType?.name || md.processType?.code || '';
      const rawWeightRatio = md.weightRatio;
      const weightRatio = rawWeightRatio !== null && rawWeightRatio !== undefined && rawWeightRatio !== ''
        && Number.isFinite(Number(rawWeightRatio))
        ? Number((Number(rawWeightRatio) * 100).toFixed(2))
        : null;
      const process = processName
        ? `${processName}${weightRatio !== null ? ` - ${weightRatio}%` : ''}`
        : (weightRatio !== null ? `- ${weightRatio}%` : '-');
      const areaName = record.boqAreaMapping?.area?.fullName || record.area?.fullName;
      const row = getProject(projectId, project?.Project_definition, project?.Name);
      addLeaf(row, areaName, {
        key: `PUN:${record.id}`, rowType: 'declaration', declarationDate: record.declarationDate,
        areaName: String(areaName || '').trim() || 'Khu vực chưa xác định',
        itemName, itemCode: parent?.itemCode || md.itemCode || '', source: 'PUN', process,
        po: '-', poLine: '-', quantity: number(record?.boqAreaMapping?.quantity), unit: md.unit || '', amount,
      });
    });
    filteredTp.forEach((record) => {
      const boq = record.declarationItem?.reportBoq || {};
      const project = projectByCode.get(String(boq.ID_Project_Definition || ''));
      const row = getProject(project?.id, boq.ID_Project_Definition, boq.projectDescription);
      addLeaf(row, record.area?.fullName, {
        key: `TP:${record.id}`, rowType: 'declaration', declarationDate: record.declarationDate,
        areaName: String(record.area?.fullName || '').trim() || 'Khu vực chưa xác định',
        itemName: boq.serviceDescription || record.declarationItem?.serviceDescription || 'Hạng mục thầu phụ',
        itemCode: boq.serviceNumber || '', source: 'TP/NCC', process: '-',
        po: record.po || '-', poLine: record.poLine || '-', quantity: record.quantity, unit: record.orderUnit || boq.baseUnitOfMeasure || '', amount: number(record.amount),
        vendorName: record.vendor?.Vendor_Name || '',
      });
    });
    return [...projectGroups.values()].map((project) => ({
      ...project,
      children: [...project.childrenByArea.values()].map((area) => ({
        ...area,
        children: area.children.sort((a, b) => {
          const dateA = a.declarationDate ? dayjs(a.declarationDate).valueOf() : -Infinity;
          const dateB = b.declarationDate ? dayjs(b.declarationDate).valueOf() : -Infinity;
          return dateB - dateA;
        }),
      })).sort((a, b) => (b.amount - a.amount) || a.areaName.localeCompare(b.areaName, 'vi')),
    })).sort((a, b) => b.amount - a.amount);
  }, [filteredPun, filteredTp, projectById, projectByCode]);

  const areaFilterOptions = useMemo(() => [...new Set(
    detailRows.flatMap((project) => project.children.map((area) => area.areaName)),
  )].sort((a, b) => a.localeCompare(b, 'vi')).map((areaName) => ({ value: areaName, label: areaName })), [detailRows]);
  const visibleDetailRows = useMemo(() => {
    if (!tableAreaFilter) return detailRows;
    return detailRows.map((project) => {
      const children = project.children.filter((area) => area.areaName === tableAreaFilter);
      return { ...project, children, amount: children.reduce((total, area) => total + area.amount, 0) };
    }).filter((project) => project.children.length > 0);
  }, [detailRows, tableAreaFilter]);
  const visibleTotal = useMemo(() => visibleDetailRows.reduce((total, project) => total + project.amount, 0), [visibleDetailRows]);

  const openDetail = useCallback((row) => {
    const collectDeclarations = (node) => node.rowType === 'declaration'
      ? [node]
      : (node.children || []).flatMap(collectDeclarations);
    const title = row.rowType === 'project'
      ? `Chi tiết dự án: ${row.projectName}`
      : row.rowType === 'area'
        ? `Chi tiết khu vực: ${row.areaName}`
        : `Chi tiết khai báo: ${row.itemName}`;
    setDetailModal({ open: true, title, rows: collectDeclarations(row) });
  }, []);

  const detailModalColumns = useMemo(() => [
    {
      title: 'Hạng mục thi công', dataIndex: 'itemName', width: 280, fixed: 'left',
      render: (value, row) => <Flex vertical gap={2}><Typography.Text>{value || '-'}</Typography.Text>{row.itemCode ? <Typography.Text type="secondary" style={{ fontSize: 11 }}>Mã BOQ: {row.itemCode}</Typography.Text> : null}</Flex>,
    },
    { title: 'Ngày khai báo', dataIndex: 'declarationDate', width: 130, render: (value) => value ? dayjs(value).format('DD/MM/YYYY') : '-' },
    { title: 'Khu vực', dataIndex: 'areaName', width: 140 },
    { title: 'Nguồn', dataIndex: 'source', width: 100, render: (value) => <Tag color={value === 'PUN' ? 'green' : 'orange'}>{value}</Tag> },
    { title: 'Công đoạn', dataIndex: 'process', width: 80, render: (value, row) => row.source === 'PUN' ? value || '-' : '–' },
    { title: 'Nhà cung cấp', dataIndex: 'vendorName', width: 210, render: (value) => value || '–' },
    { title: 'PO / Line PO', width: 160, render: (_, row) => row.source === 'TP/NCC' ? `${row.po || '-'} / ${row.poLine || '-'}` : '–' },
    { title: 'SL lắp', width: 130, align: 'right', render: (_, row) => `${quantity(row.quantity)} ${row.unit || ''}`.trim() },
    { title: 'Trị giá BOQ hoàn thành', dataIndex: 'amount', width: 180, align: 'right', fixed: 'right', render: (value) => <Typography.Text strong style={{ color: PUN_COLOR }}>{money(value)}</Typography.Text> },
  ], []);

  const tableColumns = useMemo(() => [
    {
      title: 'STT', width: 68, align: 'center',
      render: (_, row, index) => row.rowType === 'project' ? <Typography.Text strong style={{ color: PUN_COLOR }}>{index + 1}</Typography.Text> : null,
    },
    {
      title: 'Dự án / Khu vực / Hạng mục thi công (Mã BOQ)', width: 240, fixed: 'left',
      render: (_, row) => {
        if (row.rowType === 'project') return <Flex vertical gap={2}><Typography.Text strong style={{ color: PUN_COLOR }}>{row.projectName}</Typography.Text><Typography.Text type="secondary" style={{ fontSize: 11 }}>Mã dự án: {row.projectCode || '-'}</Typography.Text></Flex>;
        if (row.rowType === 'area') return <Flex align="center" gap={8} style={{ paddingLeft: 12 }}><Typography.Text style={{ color: '#1677ff' }}><EnvironmentOutlined style={{ color: '#006affff' }} /></Typography.Text><Typography.Text strong>{row.areaName}</Typography.Text></Flex>;
        return <Flex vertical gap={2} style={{ paddingLeft: 24 }}><Typography.Text>{row.itemName || '-'}</Typography.Text><Typography.Text type="secondary" style={{ fontSize: 11 }}>{row.itemCode || (row.vendorName ? `NCC: ${row.vendorName}` : '')}</Typography.Text></Flex>;
      },
    },
    {
      title: 'Ngày khai báo', dataIndex: 'declarationDate', width: 125, align: 'center',
      render: (value, row) => row.rowType === 'declaration' && value ? dayjs(value).format('DD/MM/YYYY') : '–',
    },
    {
      title: 'Nguồn', dataIndex: 'source', width: 80, align: 'center',
      render: (value, row) => row.rowType === 'declaration' ? <Tag color={value === 'PUN' ? 'blue' : 'orange'}>{value}</Tag> : '–',
    },
    {
      title: 'Công đoạn sản xuất', dataIndex: 'process', width: 170, align: 'center',
      render: (value, row) => row.rowType === 'declaration' && row.source === 'PUN' ? <Tag color="blue">{value || '-'}</Tag> : '–',
    },
    {
      title: 'PO / Line PO', width: 165, align: 'center',
      render: (_, row) => row.rowType === 'declaration' && row.source === 'TP/NCC' ? `${row.po || '-'} / ${row.poLine || '-'}` : '–',
    },
    {
      title: 'SL lắp', width: 140, align: 'right',
      render: (_, row) => row.rowType === 'declaration' ? `${quantity(row.quantity)} ${row.unit || ''}`.trim() : row.rowType === 'area' ? <Typography.Text type="secondary">{row.children.length} bản ghi</Typography.Text> : '–',
    },
    {
      title: 'Trị giá BOQ hoàn thành', dataIndex: 'amount', width: 200, align: 'right', fixed: 'right',
      render: (value, row) => <Typography.Text strong style={{ color: row.rowType === 'declaration' && row.source === 'PUN' ? PUN_COLOR : row.source === 'TP/NCC' ? TP_COLOR : '#12b100ff' }}>{money(value)}</Typography.Text>,
    },
    {
      title: '', key: 'actions', width: 50, align: 'center', fixed: 'right',
      render: (_, row) => <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => openDetail(row)} />,
    },
  ], [openDetail]);

  const allExpandableKeys = useMemo(() => visibleDetailRows.flatMap((project) => [project.key, ...project.children.map((area) => area.key)]), [visibleDetailRows]);
  const [expandedKeys, setExpandedKeys] = useState([]);
  useEffect(() => { setExpandedKeys(allExpandableKeys); }, [allExpandableKeys]);
  useEffect(() => {
    if (tableAreaFilter && !areaFilterOptions.some((option) => option.value === tableAreaFilter)) setTableAreaFilter(undefined);
  }, [areaFilterOptions, tableAreaFilter]);
  const isAllExpanded = allExpandableKeys.length > 0 && allExpandableKeys.every((key) => expandedKeys.includes(key));

  const handleExportExcel = async () => {
    if (!visibleDetailRows.length) {
      message.info('Không có dữ liệu để xuất Excel.');
      return;
    }
    setExportLoading(true);
    try {
      const XLSXModule = await ctx.importAsync('xlsx@0.18.5');
      const XLSX = XLSXModule?.default || XLSXModule;
      if (!XLSX?.utils) throw new Error('Không thể tải thư viện xuất Excel.');

      const selectedProject = projects.find((project) => String(project.id) === String(mainProjectId));
      const filterRows = [
        ['Khoảng ngày', dateRange?.[0] && dateRange?.[1] ? `${dayjs(dateRange[0]).format('DD/MM/YYYY')} - ${dayjs(dateRange[1]).format('DD/MM/YYYY')}` : 'Tất cả'],
        ['Dự án', selectedProject ? `${selectedProject.Name || ''} (${selectedProject.Project_definition || ''})` : 'Tất cả dự án'],
        ['Khu vực', tableAreaFilter || 'Tất cả khu vực'],
      ];
      const headers = [
        'Cấp dữ liệu', 'Ngày khai báo', 'Dự án', 'Mã dự án', 'Khu vực',
        'Hạng mục thi công', 'Mã BOQ', 'Nguồn thực hiện', 'Công đoạn sản xuất',
        'Nhà cung cấp', 'PO', 'Line PO', 'Số lượng lắp', 'Đơn vị',
        'Trị giá BOQ hoàn thành (VNĐ)',
      ];
      const excelRows = [
        ['BẢNG MA TRẬN CHI TIẾT PHÂN RÃ KHAI BÁO THEO PUN & THẦU PHỤ/NCC'],
        ...filterRows,
        [],
        headers,
      ];
      visibleDetailRows.forEach((project) => {
        excelRows.push([
          'Dự án', '', project.projectName, project.projectCode, '', '', '', '', '', '', '', '', '', '', project.amount,
        ]);
        (project.children || []).forEach((area) => {
          excelRows.push([
            'Khu vực', '', project.projectName, project.projectCode, area.areaName, '', '', '', '', '', '', '', '', '', area.amount,
          ]);
          (area.children || []).forEach((row) => excelRows.push([
            'Khai báo', row.declarationDate ? dayjs(row.declarationDate).format('DD/MM/YYYY') : '',
            project.projectName, project.projectCode, row.areaName, row.itemName, row.itemCode,
            row.source, row.source === 'PUN' ? row.process : '', row.vendorName || '',
            row.source === 'TP/NCC' ? row.po : '', row.source === 'TP/NCC' ? row.poLine : '',
            number(row.quantity), row.unit || '', number(row.amount),
          ]));
        });
      });
      excelRows.push([], ['', '', '', '', '', '', '', '', '', '', '', '', '', 'TỔNG CỘNG', visibleTotal]);

      const worksheet = XLSX.utils.aoa_to_sheet(excelRows);
      worksheet['!cols'] = [
        { wch: 14 }, { wch: 16 }, { wch: 36 }, { wch: 18 }, { wch: 34 },
        { wch: 42 }, { wch: 18 }, { wch: 18 }, { wch: 24 }, { wch: 32 },
        { wch: 20 }, { wch: 14 }, { wch: 18 }, { wch: 12 }, { wch: 30 },
      ];
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'PUN & Thau phu');
      XLSX.writeFile(workbook, `Tong_quan_san_luong_PUN_Thau_phu_${dayjs().format('YYYYMMDD_HHmmss')}.xlsx`);
      message.success('Xuất file Excel thành công.');
    } catch (error) {
      console.error('Lỗi xuất Excel tổng quan sản lượng PUN và thầu phụ:', error);
      message.error(error?.message || 'Có lỗi xảy ra khi xuất file Excel.');
    } finally {
      setExportLoading(false);
    }
  };

  const onMainProjectChange = (value) => {
    setMainProjectId(value);
    setTableAreaFilter(undefined);
  };
  const onReset = () => {
    setDateRange(getDefaultDateRange());
    setMainProjectId(undefined);
    setTableAreaFilter(undefined);
    setExpandedKeys([]);
    setProjectSearch('');
    clearTimeout(projectSearchTimerRef.current);
    loadProjects(1, '', false);
  };

  return (
    <Flex vertical gap={16} style={{ width: '100%' }}>
      <Card size="small" bordered style={{ width: '100%', borderRadius: 8 }}
        title={<Flex align="center" gap={8} style={{ padding: '12px 0' }}><FilterOutlined style={{ fontSize: 20, color: PUN_COLOR }} /><Typography.Title level={5} style={{ margin: 0 }} strong>Bộ lọc tìm kiếm</Typography.Title></Flex>}
        extra={<Flex gap={8}><Button icon={<ReloadOutlined />} onClick={onReset}>Đặt lại</Button><Button icon={<SyncOutlined />} onClick={loadDeclarations}>Làm mới</Button></Flex>}>
        <Flex gap={16} wrap align="end">
          <div style={{ width: 300, maxWidth: '100%' }}><Typography.Text type="secondary">Khoảng ngày</Typography.Text><DatePicker.RangePicker value={dateRange} onChange={(value) => value?.[0] && value?.[1] && setDateRange(value)} format="DD/MM/YYYY" allowClear={false} style={{ width: '100%', marginTop: 6 }} /></div>
          <div style={{ width: 420, maxWidth: '100%' }}><Typography.Text type="secondary">Dự án</Typography.Text><Select
            allowClear
            showSearch
            filterOption={false}
            optionFilterProp="label"
            placeholder="Tất cả dự án"
            loading={projectsLoading}
            value={mainProjectId}
            options={projects.map((project) => ({
              value: project.id,
              label: project.title || [project.Project_definition, project.Name].filter(Boolean).join(' - '),
            }))}
            onSearch={handleProjectSearch}
            onClear={() => {
              setProjectSearch('');
              clearTimeout(projectSearchTimerRef.current);
              loadProjects(1, '', false);
            }}
            onPopupScroll={(event) => {
              const { target } = event;
              if (target.scrollTop + target.offsetHeight >= target.scrollHeight - 20 && !projectsLoading && projectHasMore) {
                loadProjects(projectPage + 1, projectSearch, true);
              }
            }}
            onChange={onMainProjectChange}
            style={{ width: '100%', marginTop: 6 }}
          /></div>
        </Flex>
      </Card>

      <Row gutter={[12, 12]} style={{ marginLeft: 0, marginRight: 0 }}>
        <Col xs={24} lg={8}><SummaryCard title="Tổng trị giá BOQ đã hoàn thành" value={money(summary.total)} icon={DollarOutlined} color={PUN_COLOR} loading={loading} breakdown={{ pun: summary.punValue, subcontractor: summary.tpValue }} /></Col>
        <Col xs={24} lg={8}><SummaryCard title="Tổng số hạng mục đã được khai báo" value={`${summary.itemCount.toLocaleString('vi-VN')}  hạng mục`} icon={AppstoreOutlined} description="Số lượng BOQ phát sinh lắp đặt" color="#722ed1" loading={loading} /></Col>
        <Col xs={24} lg={8}><SummaryCard title="Tổng dự án được khai báo" value={`${summary.projectCount.toLocaleString('vi-VN')} dự án`} icon={ProjectOutlined} description="Các dự án có phát sinh lắp đặt" color="#13c2c2" loading={loading} /></Col>
      </Row>

      <Row gutter={[12, 12]} style={{ marginLeft: 0, marginRight: 0 }}>
        <Col span={24}><Card size="small" bordered style={{ height: '100%', borderRadius: 8 }} title={<Flex align="center" gap={8}><div style={{ width: 34, height: 34, borderRadius: 8, background: '#e6f7ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><BarChartOutlined style={{ color: PUN_COLOR }} /></div><Flex vertical style={{ margin: '12px 0' }}><Typography.Title level={5} style={{ margin: 0 }}>Biểu Đồ So Sánh Sản Lượng Thi Công Theo Ngày</Typography.Title><Typography.Text type="secondary">{dailyRows.length} ngày · {money(summary.total)}</Typography.Text></Flex></Flex>}><DailyComparisonChart rows={dailyRows} loading={loading} /></Card></Col>
        <Col span={24}><Card size="small" bordered style={{ minHeight: 620, borderRadius: 8 }} title={<Flex align="center" gap={8}><div style={{ width: 34, height: 34, borderRadius: 8, background: '#e6f7ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><ProjectOutlined style={{ color: PUN_COLOR }} /></div><Flex vertical style={{ margin: '12px 0' }}><Typography.Title level={5} style={{ margin: 0 }}>Ma Trận Trị Giá Sản Lượng Theo Khu Vực Lắp Đặt</Typography.Title><Typography.Text type="secondary">{mainProjectId == null ? 'Chọn dự án ở bộ lọc chính' : `${areaRows.length} khu vực · ${money(areaTotal)}`}</Typography.Text></Flex></Flex>}><AreaTreemap rows={areaRows} loading={mainProjectId != null && (loading || projectsLoading)} hasSelectedProject={mainProjectId != null} /></Card></Col>
      </Row>

      <Card size="small" bordered style={{ width: '100%', borderRadius: 8 }}
        title={<Flex align="center" gap={10}><div style={{ width: 34, height: 34, borderRadius: 8, background: '#e6f7ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><ProjectOutlined style={{ color: PUN_COLOR }} /></div><Flex vertical style={{ margin: '8px 0' }}><Typography.Title level={5} style={{ margin: 0 }}>Bảng Ma Trận Chi Tiết Phân Rã Khai Báo Theo PUN &amp; TP/NCC</Typography.Title><Typography.Text type="secondary">{visibleDetailRows.length} dự án · {money(visibleTotal)}</Typography.Text></Flex></Flex>}
        extra={<Flex gap={8} wrap><Select allowClear showSearch optionFilterProp="label" placeholder="Lọc theo khu vực" style={{ width: 260 }} value={tableAreaFilter} options={areaFilterOptions} onChange={setTableAreaFilter} /><Button icon={<FileExcelOutlined />} loading={exportLoading} disabled={loading || visibleDetailRows.length === 0} onClick={handleExportExcel} color="green" variant="solid">Xuất Excel</Button><Button icon={isAllExpanded ? <UpOutlined /> : <DownOutlined />} onClick={() => setExpandedKeys(isAllExpanded ? [] : allExpandableKeys)} disabled={!visibleDetailRows.length}>{isAllExpanded ? 'Thu gọn tất cả' : 'Mở tất cả'}</Button></Flex>}>
        <Table
          rowKey="key" size="small" dataSource={visibleDetailRows} columns={tableColumns} loading={loading}
          expandable={{ expandedRowKeys: expandedKeys, onExpandedRowsChange: setExpandedKeys, childrenColumnName: 'children', rowExpandable: (row) => row.rowType !== 'declaration' && Boolean(row.children?.length) }}
          pagination={{ pageSize: 20, showSizeChanger: true, pageSizeOptions: ['10', '20', '50', '100'], showTotal: (total) => `Tổng ${total} dự án` }}
          scroll={{ x: 1560, y: 620 }}
          summary={() => <Table.Summary fixed><Table.Summary.Row><Table.Summary.Cell index={0} colSpan={6} align="right" /><Table.Summary.Cell index={6} colSpan={2} fixed="right" align="right"><Typography.Text strong >TỔNG TRỊ GIÁ BOQ HOÀN THÀNH LŨY KẾ: <span style={{ color: '#12b100ff' }}>{money(visibleTotal)}</span></Typography.Text></Table.Summary.Cell><Table.Summary.Cell index={8} /></Table.Summary.Row></Table.Summary>}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có dữ liệu trong khoảng lọc" /> }}
        />
      </Card>
      <Modal
        title={detailModal.title}
        open={detailModal.open}
        onCancel={() => setDetailModal((current) => ({ ...current, open: false }))}
        footer={null}
        width="90%"
        style={{ maxWidth: 1500 }}
        destroyOnClose
      >
        <Table
          columns={detailModalColumns}
          dataSource={detailModal.rows}
          rowKey="key"
          size="small"
          bordered
          pagination={{ pageSize: 20, showSizeChanger: true, pageSizeOptions: ['10', '20', '50'] }}
          scroll={{ x: 1450, y: 520 }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có khai báo chi tiết" /> }}
        />
      </Modal>
    </Flex>
  );
};

ctx.render(<App />);
