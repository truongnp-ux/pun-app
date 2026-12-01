const { React, antd, antdIcons, dayjs: ctxDayjs } = ctx.libs;

const {
  Select,
  DatePicker,
  Button,
  Flex,
  Card,
  Typography,
  Spin,
  Table,
  Tag,
  Modal,
  message,
  Empty,
  Row,
  Col
} = antd;

const {
  FilterOutlined,
  ReloadOutlined,
  SyncOutlined,
  BarChartOutlined,
  TrophyOutlined,
  ProjectOutlined,
  EnvironmentOutlined,
  DownOutlined,
  UpOutlined,
  EyeOutlined,
  FileExcelOutlined,
} = antdIcons;

const { useState, useEffect, useMemo, useRef, useCallback } = React;
const dayjs = ctxDayjs || window.dayjs;

const PROJECT_COLLECTION = 'MD_Project';
const VENDOR_COLLECTION = 'MD_Vendor';
const DECLARATION_COLLECTION = 'PUN_TP_Construction_Declaration';
const PAGE_SIZE = 200;
const PAGE_SIZE_PROJECT = 20;
const PAGE_SIZE_VENDOR = 20;
const SEARCH_DEBOUNCE = 1000;
const PRIMARY_BLUE = '#1677ff';
const CHART_COLORS = ['#1677ff', '#52c41a', '#fa8c16', '#722ed1', '#13c2c2', '#eb2f96'];

const getDefaultDateRange = () => {
  const today = dayjs();
  return [today.startOf('month').startOf('day'), today.endOf('month').endOf('day')];
};

const formatCurrency = (value) => `${Number(value || 0).toLocaleString('vi-VN', { maximumFractionDigits: 0 })} VNĐ`;
const formatQuantity = (value) => Number(value || 0).toLocaleString('vi-VN', { maximumFractionDigits: 2 });
const idKey = (value) => value === null || value === undefined ? '' : String(value);

const fetchAll = async (collection, params = {}) => {
  const result = [];
  let page = 1;
  while (true) {
    const response = await ctx.request({
      url: `${collection}:list`,
      method: 'get',
      params: { page, pageSize: PAGE_SIZE, ...params },
    });
    const rows = response?.data?.data || [];
    result.push(...rows);
    const total = Number(response?.data?.meta?.count ?? response?.data?.meta?.total);
    if (rows.length < PAGE_SIZE || (Number.isFinite(total) && page * PAGE_SIZE >= total)) break;
    page += 1;
  }
  return result;
};

const App = () => {
  const [projects, setProjects] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [declarations, setDeclarations] = useState([]);
  const [dateRange, setDateRange] = useState(getDefaultDateRange);
  const [projectCode, setProjectCode] = useState(undefined);
  const [vendorId, setVendorId] = useState(undefined);
  const [matrixVendorKey, setMatrixVendorKey] = useState(undefined);
  const [projectLoading, setProjectLoading] = useState(false);
  const [vendorLoading, setVendorLoading] = useState(false);
  const [projectPage, setProjectPage] = useState(1);
  const [vendorPage, setVendorPage] = useState(1);
  const [projectHasMore, setProjectHasMore] = useState(true);
  const [vendorHasMore, setVendorHasMore] = useState(true);
  const [projectSearch, setProjectSearch] = useState('');
  const [vendorSearch, setVendorSearch] = useState('');
  const [dataLoading, setDataLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [expandedRowKeys, setExpandedRowKeys] = useState([]);
  const [detailModal, setDetailModal] = useState({ open: false, title: '', rows: [] });
  const requestIdRef = useRef(0);
  const projectSearchTimerRef = useRef(null);
  const vendorSearchTimerRef = useRef(null);
  const projectRequestRef = useRef(0);
  const vendorRequestRef = useRef(0);
  const selectedProjectRef = useRef(projectCode);
  const selectedVendorRef = useRef(vendorId);
  selectedProjectRef.current = projectCode;
  selectedVendorRef.current = vendorId;

  const loadProjects = useCallback(async (page = 1, search = '', append = false) => {
    const requestId = ++projectRequestRef.current;
    setProjectLoading(true);
    try {
      const keyword = String(search || '').trim();
      const response = await ctx.request({
        url: `${PROJECT_COLLECTION}:list`,
        method: 'get',
        params: {
          page,
          pageSize: PAGE_SIZE_PROJECT,
          sort: ['-id'],
          fields: ['id', 'Project_definition', 'Name'],
          ...(keyword ? {
            filter: JSON.stringify({
              $or: [
                { Project_definition: { $includes: keyword } },
                { Name: { $includes: keyword } },
              ],
            })
          } : {}),
        },
      });
      if (requestId !== projectRequestRef.current) return;
      const rows = response?.data?.data || [];
      const options = rows.filter((row) => row?.Project_definition);
      setProjects((prev) => {
        const selected = prev.find((row) => String(row.Project_definition) === String(selectedProjectRef.current));
        const combined = append ? [...prev, ...options] : [...options, ...(selected ? [selected] : [])];
        return [...new Map(combined.map((row) => [String(row.Project_definition), row])).values()];
      });
      const total = Number(response?.data?.meta?.count ?? rows.length);
      setProjectPage(page);
      setProjectHasMore(page * PAGE_SIZE_PROJECT < total);
    } catch (error) {
      console.error('Lỗi tải dự án:', error);
      if (requestId === projectRequestRef.current) message.error('Không thể tải danh sách dự án.');
    } finally {
      if (requestId === projectRequestRef.current) setProjectLoading(false);
    }
  }, []);

  const loadVendors = useCallback(async (page = 1, search = '', append = false) => {
    const requestId = ++vendorRequestRef.current;
    setVendorLoading(true);
    try {
      const keyword = String(search || '').trim();
      const conditions = [
        { ID_Vendor: { $notEmpty: true } },
        { Vendor_Name: { $notEmpty: true } },
      ];
      if (keyword) {
        conditions.push({
          $or: [
            { Vendor_Name: { $includes: keyword } },
            { ID_Vendor: { $includes: keyword } },
          ],
        });
      }
      const response = await ctx.request({
        url: `${VENDOR_COLLECTION}:list`,
        method: 'get',
        params: {
          page,
          pageSize: PAGE_SIZE_VENDOR,
          sort: ['-id'],
          fields: ['id', 'Vendor_Name', 'ID_Vendor'],
          filter: JSON.stringify({ $and: conditions }),
        },
      });
      if (requestId !== vendorRequestRef.current) return;
      const rows = response?.data?.data || [];
      setVendors((prev) => {
        const selected = prev.find((row) => String(row.id) === String(selectedVendorRef.current));
        const combined = append ? [...prev, ...rows] : [...rows, ...(selected ? [selected] : [])];
        return [...new Map(combined.map((row) => [String(row.id), row])).values()];
      });
      const total = Number(response?.data?.meta?.count ?? rows.length);
      setVendorPage(page);
      setVendorHasMore(page * PAGE_SIZE_VENDOR < total);
    } catch (error) {
      console.error('Lỗi tải nhà cung cấp:', error);
      if (requestId === vendorRequestRef.current) message.error('Không thể tải danh sách nhà cung cấp.');
    } finally {
      if (requestId === vendorRequestRef.current) setVendorLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects(1, '', false);
    loadVendors(1, '', false);
    return () => {
      projectRequestRef.current += 1;
      vendorRequestRef.current += 1;
      clearTimeout(projectSearchTimerRef.current);
      clearTimeout(vendorSearchTimerRef.current);
    };
  }, [loadProjects, loadVendors]);

  const handleProjectSearch = (value) => {
    setProjectSearch(value);
    clearTimeout(projectSearchTimerRef.current);
    projectSearchTimerRef.current = setTimeout(() => loadProjects(1, value, false), SEARCH_DEBOUNCE);
  };

  const handleVendorSearch = (value) => {
    setVendorSearch(value);
    clearTimeout(vendorSearchTimerRef.current);
    vendorSearchTimerRef.current = setTimeout(() => loadVendors(1, value, false), SEARCH_DEBOUNCE);
  };

  const loadDeclarations = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    if (!dateRange?.[0] || !dateRange?.[1]) {
      setDeclarations([]);
      return;
    }
    setDataLoading(true);
    try {
      const start = dayjs(dateRange[0]).format('YYYY-MM-DD');
      const end = dayjs(dateRange[1]).format('YYYY-MM-DD');
      const rows = await fetchAll(DECLARATION_COLLECTION, {
        sort: ['declarationDate', '-id'],
        fields: [
          'id', 'declarationItemId', 'declarationDate', 'quantity', 'amount', 'unitPrice',
          'orderUnit', 'po', 'poLine', 'vendorId', 'areaId', 'orderId', 'orderType',
        ],
        appends: ['declarationItem.reportBoq', 'vendor', 'area'],
        filter: JSON.stringify({ declarationDate: { $dateBetween: [start, end] } }),
      });
      if (requestId !== requestIdRef.current) return;
      setDeclarations(rows);
    } catch (error) {
      console.error('Lỗi tải sản lượng thầu phụ:', error);
      if (requestId === requestIdRef.current) {
        setDeclarations([]);
        message.error('Không thể tải dữ liệu sản lượng thầu phụ.');
      }
    } finally {
      if (requestId === requestIdRef.current) setDataLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    loadDeclarations();
    return () => { requestIdRef.current += 1; };
  }, [loadDeclarations]);

  const projectByCode = useMemo(() => new Map(
    projects.map((project) => [String(project.Project_definition || ''), project]),
  ), [projects]);

  const filteredDeclarations = useMemo(() => declarations.filter((record) => {
    const boq = record?.declarationItem?.reportBoq || {};
    const recordProjectCode = String(boq.ID_Project_Definition || '');
    const recordVendorId = idKey(record.vendorId ?? record.vendor?.id);
    const areaName = String(record?.area?.fullName || '').trim();

    // Chỉ đưa khai báo có đủ thông tin phân cấp vào dashboard. Các record
    // thiếu quan hệ BOQ/dự án hoặc khu vực không thể nhóm chính xác ở matrix.
    return Boolean(recordProjectCode && areaName)
      && (!projectCode || recordProjectCode === String(projectCode))
      && (!vendorId || recordVendorId === idKey(vendorId));
  }), [declarations, projectCode, vendorId]);

  const matrixVendorOptions = useMemo(() => {
    const optionsByKey = new Map();
    declarations.forEach((record) => {
      const recordProjectCode = String(record?.declarationItem?.reportBoq?.ID_Project_Definition || '');
      if (!recordProjectCode || !String(record?.area?.fullName || '').trim()) return;
      if (projectCode && recordProjectCode !== String(projectCode)) return;
      const vendor = record.vendor || {};
      const key = idKey(record.vendorId ?? vendor.id) || String(vendor.ID_Vendor || vendor.Vendor_Name || '').trim();
      if (!key) return;
      const name = vendor.Vendor_Name || 'Chưa xác định nhà cung cấp';
      const vendorCode = vendor.ID_Vendor || '';
      if (!optionsByKey.has(key)) optionsByKey.set(key, {
        value: key,
        label: vendorCode ? `${name} (${vendorCode})` : name,
      });
    });
    return [...optionsByKey.values()].sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  }, [declarations, projectCode]);

  useEffect(() => {
    if (matrixVendorKey && !matrixVendorOptions.some((option) => String(option.value) === String(matrixVendorKey))) {
      setMatrixVendorKey(undefined);
    }
  }, [matrixVendorOptions, matrixVendorKey]);

  const summary = useMemo(() => {
    const amountByDay = new Map();
    const vendorsMap = new Map();
    let totalAmount = 0;
    filteredDeclarations.forEach((record) => {
      const amount = Number(record.amount || 0);
      totalAmount += amount;
      const date = record.declarationDate ? dayjs(record.declarationDate).format('YYYY-MM-DD') : '';
      if (date) amountByDay.set(date, (amountByDay.get(date) || 0) + amount);
      const key = idKey(record.vendorId ?? record.vendor?.id) || record.vendor?.Vendor_Name || 'unknown';
      const vendor = vendorsMap.get(key) || {
        id: record.vendorId ?? record.vendor?.id,
        name: record.vendor?.Vendor_Name || 'Chưa xác định nhà cung cấp',
        amount: 0,
      };
      vendor.amount += amount;
      vendorsMap.set(key, vendor);
    });
    return {
      totalAmount,
      amountByDay,
      topVendors: [...vendorsMap.values()].sort((a, b) => b.amount - a.amount).slice(0, 6),
    };
  }, [filteredDeclarations]);

  const chartRows = useMemo(() => {
    if (!dateRange?.[0] || !dateRange?.[1]) return [];
    const rows = [];
    let date = dayjs(dateRange[0]).startOf('day');
    const end = dayjs(dateRange[1]).startOf('day');
    while (date.isBefore(end) || date.isSame(end, 'day')) {
      const key = date.format('YYYY-MM-DD');
      rows.push({ date: date.format('DD/MM'), amount: summary.amountByDay.get(key) || 0 });
      date = date.add(1, 'day');
    }
    return rows;
  }, [dateRange, summary.amountByDay]);

  const matrixRows = useMemo(() => {
    const projectGroups = new Map();
    filteredDeclarations.forEach((record) => {
      const recordVendorKey = idKey(record.vendorId ?? record.vendor?.id)
        || String(record.vendor?.ID_Vendor || record.vendor?.Vendor_Name || '').trim();
      if (matrixVendorKey && recordVendorKey !== String(matrixVendorKey)) return;
      const boq = record?.declarationItem?.reportBoq || {};
      const code = String(boq.ID_Project_Definition || '');
      const project = projectByCode.get(code);
      const projectKey = code || boq.projectDescription || 'unknown-project';
      const projectName = project?.Name || boq.projectDescription || code || 'Chưa xác định dự án';
      const areaName = String(record?.area?.fullName || '').trim();
      const areaKey = idKey(record.areaId ?? record.area?.id) || areaName;
      const vendorName = record.vendor?.Vendor_Name || 'Chưa xác định nhà cung cấp';
      const vendorCode = record.vendor?.ID_Vendor || '';
      const vendorKey = idKey(record.vendorId ?? record.vendor?.id) || vendorCode || vendorName;
      const po = String(record.po ?? '-').trim() || '-';
      const poLine = String(record.poLine ?? '-').trim() || '-';
      const itemName = String(
        boq.serviceDescription || record?.declarationItem?.serviceDescription || '',
      ).trim();
      const itemCode = String(boq.serviceNumber || '').trim();
      const groupKey = JSON.stringify([
        String(vendorKey).trim().toLocaleLowerCase(),
        po.toLocaleLowerCase(),
        poLine.toLocaleLowerCase(),
      ]);

      if (!projectGroups.has(projectKey)) {
        projectGroups.set(projectKey, {
          key: `project_${projectKey}`,
          type: 'project',
          projectCode: code,
          projectName,
          amount: 0,
          areaGroups: new Map(),
          declarations: [],
        });
      }
      const projectRow = projectGroups.get(projectKey);
      if (!projectRow.areaGroups.has(areaKey)) {
        projectRow.areaGroups.set(areaKey, {
          key: `area_${projectKey}_${areaKey}`,
          type: 'area',
          areaName,
          amount: 0,
          groupRows: new Map(),
          declarations: [],
        });
      }
      const areaRow = projectRow.areaGroups.get(areaKey);
      if (!areaRow.groupRows.has(groupKey)) {
        areaRow.groupRows.set(groupKey, {
          key: `group_${projectKey}_${areaKey}_${groupKey}`,
          type: 'group',
          vendorName,
          vendorCode,
          po,
          poLine,
          firstDeclarationDate: record.declarationDate || null,
          amount: 0,
          quantity: 0,
          unit: record.orderUnit || boq.baseUnitOfMeasure || '',
          constructionItems: new Map(),
          declarations: [],
        });
      }
      const groupRow = areaRow.groupRows.get(groupKey);
      const amount = Number(record.amount || 0);
      const quantity = Number(record.quantity || 0);
      const detail = {
        id: record.id,
        declarationDate: record.declarationDate,
        vendorName,
        vendorCode,
        areaName,
        po,
        poLine,
        orderQuantity: Number(record.orderQuantity || 0),
        quantity,
        itemName,
        itemCode,
        unit: record.orderUnit || boq.baseUnitOfMeasure || '',
        amount,
        note: record.note || '',
      };
      groupRow.amount += amount;
      groupRow.quantity += quantity;
      if (itemName || itemCode) {
        const itemKey = `${itemCode}\u0000${itemName}`;
        groupRow.constructionItems.set(itemKey, { itemName, itemCode });
      }
      groupRow.declarations.push(detail);
      if (!groupRow.firstDeclarationDate || (record.declarationDate && dayjs(record.declarationDate).isBefore(dayjs(groupRow.firstDeclarationDate)))) {
        groupRow.firstDeclarationDate = record.declarationDate || groupRow.firstDeclarationDate;
      }
      areaRow.amount += amount;
      areaRow.declarations.push(detail);
      projectRow.amount += amount;
      projectRow.declarations.push(detail);
    });

    const result = [...projectGroups.values()].map((projectRow) => {
      const areaRows = [...projectRow.areaGroups.values()].map((areaRow) => {
        const groupRows = [...areaRow.groupRows.values()].map((groupRow) => ({
          ...groupRow,
          constructionItems: [...groupRow.constructionItems.values()],
          declarationCount: groupRow.declarations.length,
          declarations: groupRow.declarations.sort((a, b) => String(b.declarationDate || '').localeCompare(String(a.declarationDate || ''))),
        })).sort((a, b) => {
          const aDate = a.firstDeclarationDate ? dayjs(a.firstDeclarationDate).valueOf() : -Infinity;
          const bDate = b.firstDeclarationDate ? dayjs(b.firstDeclarationDate).valueOf() : -Infinity;
          return bDate - aDate;
        });
        return {
          ...areaRow,
          declarationCount: areaRow.declarations.length,
          children: groupRows,
        };
      }).sort((a, b) => b.amount - a.amount);
      return {
        ...projectRow,
        areaCount: areaRows.length,
        declarationCount: projectRow.declarations.length,
        children: areaRows,
      };
    }).sort((a, b) => b.amount - a.amount);
    return result;
  }, [filteredDeclarations, projectByCode, matrixVendorKey]);

  const allExpandableKeys = useMemo(() => {
    return matrixRows.flatMap((project) => [
      project.key,
      ...(project.children || []).map((area) => area.key),
    ]);
  }, [matrixRows]);
  const isAllExpanded = allExpandableKeys.length > 0 && allExpandableKeys.every((key) => expandedRowKeys.includes(key));

  const matrixColumns = useMemo(() => [
    {
      title: 'Dự án / Khu vực / Nhà cung cấp',
      fixed: 'left',
      width: 300,
      render: (_, row) => {
        if (row.type === 'project') return <Flex vertical gap={2}>
          <Typography.Text strong style={{ color: PRIMARY_BLUE }}>{row.projectName}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 11 }}>Mã dự án: {row.projectCode || '-'}</Typography.Text>
        </Flex>;
        if (row.type === 'area') return <Flex align="center" gap={8} style={{ paddingLeft: 12 }}>
          <EnvironmentOutlined style={{ color: PRIMARY_BLUE }} />
          <Typography.Text strong>{row.areaName}</Typography.Text>
        </Flex>;
        return <Flex vertical gap={2} style={{ paddingLeft: 24 }}>
          <Typography.Text strong>{row.vendorName}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 11 }}>Mã NCC: {row.vendorCode || '-'}</Typography.Text>
        </Flex>;
      },
    },
    {
      title: 'Ngày khai báo',
      dataIndex: 'firstDeclarationDate',
      width: 130,
      align: 'center',
      render: (value, row) => row.type === 'group' && value ? dayjs(value).format('DD/MM/YYYY') : '—',
    },
    {
      title: 'Hạng mục thi công',
      width: 260,
      render: (_, row) => {
        if (row.type !== 'group') return '—';
        const items = row.constructionItems || [];
        if (!items.length) return '-';
        return <Flex vertical gap={2}>{items.map((item, index) => (
          <Flex vertical gap={2}>
            <Typography.Text key={`${item.itemCode}-${item.itemName}-${index}`}>
              {item.itemName || '-'}
            </Typography.Text>
            {item.itemCode ? <Typography.Text type="secondary">Mã BOQ: {item.itemCode}</Typography.Text> : null}
          </Flex>
        ))}</Flex>;
      },
    },
    {
      title: 'Khu vực / PO - Line PO',
      width: 220,
      render: (_, row) => {
        if (row.type === 'project') return <Tag color="blue">{row.areaCount} khu vực</Tag>;
        if (row.type === 'area') return <Typography.Text type="secondary">—</Typography.Text>;
        return <Flex vertical gap={2}><Tag color="blue" style={{ width: "fit-content" }}>PO: {row.po}</Tag><Typography.Text>Line: {row.poLine}</Typography.Text></Flex>;
      },
    },
    {
      title: 'Số khai báo / SL lắp đặt',
      width: 190,
      render: (_, row) => {
        if (row.type === 'project') return <Tag color="green">{row.declarationCount} khai báo</Tag>;
        if (row.type === 'area') return <Tag color="green">{row.declarationCount} khai báo</Tag>;
        return <Typography.Text strong>{formatQuantity(row.quantity)} {row.unit}</Typography.Text>;
      },
    },
    {
      title: 'Trị giá BOQ hoàn thành',
      dataIndex: 'amount',
      width: 180,
      align: 'right',
      fixed: "right",
      render: (value, row) => <Typography.Text strong style={{ color: row.type === 'area' ? '#722ed1' : PRIMARY_BLUE }}>{formatCurrency(value)}</Typography.Text>,
    },
    {
      title: '',
      key: 'actions',
      width: 50,
      align: 'center',
      fixed: "right",
      render: (_, row) => {
        const title = row.type === 'project'
          ? `Chi tiết dự án: ${row.projectName}`
          : row.type === 'area'
            ? `Chi tiết khai báo khu vực: ${row.areaName}`
            : `Chi tiết ${row.vendorName} · PO ${row.po} / Line ${row.poLine}`;
        return <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => setDetailModal({
          open: true,
          title,
          rows: row.declarations,
        })} />;
      },
    },
  ], []);

  const handleExportMatrixExcel = async () => {
    if (!matrixRows.length) {
      message.info('Không có dữ liệu để xuất Excel.');
      return;
    }
    setExportLoading(true);
    try {
      const XLSXModule = await ctx.importAsync('xlsx@0.18.5');
      const XLSX = XLSXModule?.default || XLSXModule;
      if (!XLSX?.utils) throw new Error('Không thể tải thư viện xuất Excel.');

      const selectedProject = projects.find((item) => String(item.Project_definition) === String(projectCode));
      const selectedVendor = vendors.find((item) => idKey(item.id) === idKey(vendorId));
      const selectedMatrixVendor = matrixVendorOptions.find((item) => String(item.value) === String(matrixVendorKey));
      const filterRows = [
        ['Khoảng ngày', dateRange?.[0] && dateRange?.[1] ? `${dayjs(dateRange[0]).format('DD/MM/YYYY')} - ${dayjs(dateRange[1]).format('DD/MM/YYYY')}` : 'Tất cả'],
        ['Dự án', selectedProject ? `${selectedProject.Name} (${selectedProject.Project_definition})` : 'Tất cả dự án'],
        ['Nhà cung cấp', selectedVendor ? `${selectedVendor.Vendor_Name} (${selectedVendor.ID_Vendor || ''})` : 'Tất cả nhà cung cấp'],
        ['Nhà cung cấp (bộ lọc bảng)', selectedMatrixVendor?.label || 'Tất cả nhà cung cấp'],
      ];
      const headers = [
        'Cấp dữ liệu', 'Dự án', 'Mã dự án', 'Khu vực', 'Ngày khai báo',
        'Hạng mục thi công', 'Mã BOQ', 'Nhà cung cấp', 'Mã nhà cung cấp', 'PO', 'Line PO', 'Số khai báo',
        'Số lượng lắp đặt', 'Đơn vị', 'Trị giá BOQ hoàn thành (VNĐ)',
      ];
      const excelRows = [
        ['BẢNG MA TRẬN SẢN LƯỢNG THẦU PHỤ'],
        ...filterRows,
        [],
        headers,
      ];
      const appendRows = (projectsRows) => projectsRows.forEach((project) => {
        excelRows.push([
          'Dự án', project.projectName, project.projectCode, '', '', '', '', '', '', '', '',
          project.declarationCount, '', '', project.amount,
        ]);
        (project.children || []).forEach((area) => {
          excelRows.push([
            'Khu vực', project.projectName, project.projectCode, area.areaName, '', '', '', '', '', '', '',
            area.declarationCount, '', '', area.amount,
          ]);
          (area.children || []).forEach((group) => excelRows.push([
            'Nhà cung cấp / PO', project.projectName, project.projectCode, area.areaName,
            group.firstDeclarationDate ? dayjs(group.firstDeclarationDate).format('DD/MM/YYYY') : '',
            (group.constructionItems || []).map((item) => item.itemName).filter(Boolean).join('; '),
            (group.constructionItems || []).map((item) => item.itemCode).filter(Boolean).join('; '),
            group.vendorName, group.vendorCode, group.po, group.poLine, group.declarationCount,
            group.quantity, group.unit, group.amount,
          ]));
        });
      });
      appendRows(matrixRows);

      const worksheet = XLSX.utils.aoa_to_sheet(excelRows);
      worksheet['!cols'] = [
        { wch: 22 }, { wch: 34 }, { wch: 20 }, { wch: 34 }, { wch: 16 },
        { wch: 40 }, { wch: 18 }, { wch: 34 }, { wch: 20 }, { wch: 20 },
        { wch: 14 }, { wch: 16 }, { wch: 20 }, { wch: 14 }, { wch: 28 },
      ];
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Ma tran san luong');
      XLSX.writeFile(workbook, `San_luong_thau_phu_${dayjs().format('YYYYMMDD_HHmmss')}.xlsx`);
      message.success('Xuất file Excel thành công.');
    } catch (error) {
      console.error('Lỗi xuất Excel sản lượng thầu phụ:', error);
      message.error(error?.message || 'Có lỗi xảy ra khi xuất file Excel.');
    } finally {
      setExportLoading(false);
    }
  };

  const detailModalColumns = useMemo(() => [
    {
      title: 'Ngày khai báo',
      dataIndex: 'declarationDate',
      width: 130,
      render: (value) => value ? dayjs(value).format('DD/MM/YYYY') : '-',
    },
    {
      title: 'Nhà cung cấp',
      dataIndex: 'vendorName',
      width: 220,
      render: (value, row) => <Flex vertical gap={2}><Typography.Text strong>{value || '-'}</Typography.Text><Typography.Text type="secondary" style={{ fontSize: 11 }}>Mã NCC: {row.vendorCode || '-'}</Typography.Text></Flex>,
    },
    {
      title: 'Hạng mục thi công',
      dataIndex: 'itemName',
      width: 260,
      render: (value, row) => <Flex vertical gap={2}>
        <Typography.Text>{value || '-'}</Typography.Text>
        {row.itemCode ? <Typography.Text type="secondary" style={{ fontSize: 11 }}>Mã BOQ: {row.itemCode}</Typography.Text> : null}
      </Flex>,
    },
    {
      title: 'Khu vực',
      dataIndex: 'areaName',
      width: 220,
    },
    {
      title: 'PO / Line PO',
      width: 170,
      render: (_, row) => `${row.po || '-'} / ${row.poLine || '-'}`,
    },
    {
      title: 'SL lắp đặt',
      dataIndex: 'quantity',
      width: 140,
      align: 'right',
      render: (value, row) => `${formatQuantity(value)} ${row.unit || ''}`,
    },
    {
      title: 'Trị giá BOQ hoàn thành',
      dataIndex: 'amount',
      width: 200,
      align: 'right',
      render: (value) => <Typography.Text strong style={{ color: PRIMARY_BLUE }}>{formatCurrency(value)}</Typography.Text>,
    },
    {
      title: 'Ghi chú',
      dataIndex: 'note',
      width: 220,
      ellipsis: true,
    },
  ], []);

  const handleReset = () => {
    setDateRange(getDefaultDateRange());
    setProjectCode(undefined);
    setVendorId(undefined);
    setMatrixVendorKey(undefined);
    selectedProjectRef.current = undefined;
    selectedVendorRef.current = undefined;
    clearTimeout(projectSearchTimerRef.current);
    clearTimeout(vendorSearchTimerRef.current);
    setProjectSearch('');
    setVendorSearch('');
    loadProjects(1, '', false);
    loadVendors(1, '', false);
    setExpandedRowKeys([]);
  };

  return (
    <Flex vertical gap={16} style={{ width: '100%' }}>
      <Card

        bordered
        style={{ width: '100%', borderRadius: 8 }}
        title={(
          <Flex align="center" gap={8} style={{ padding: '12px 0' }}>
            <FilterOutlined style={{ fontSize: 20, color: PRIMARY_BLUE }} />
            <Typography.Title level={5} style={{ margin: 0 }} strong>Bộ lọc tìm kiếm</Typography.Title>
          </Flex>
        )}
        extra={(
          <Flex align="center" gap={8} style={{ padding: '12px 0' }}>
            <Button icon={<ReloadOutlined />} onClick={handleReset}>Đặt lại</Button>
            <Button icon={<SyncOutlined />} onClick={loadDeclarations}>Làm mới trang</Button>
          </Flex>
        )}
      >
        <Flex gap={16} wrap align="center" style={{ width: '100%' }}>
          <div style={{ flex: '1 1 320px', maxWidth: 420 }}>
            <Typography.Text type="secondary" style={{ fontSize: 13, fontWeight: 500 }}>Khoảng thời gian (Từ ngày – Đến ngày)</Typography.Text>
            <DatePicker.RangePicker
              value={dateRange}
              format="DD/MM/YYYY"
              allowClear={false}
              style={{ width: '100%', marginTop: 4 }}
              onChange={(value) => value && setDateRange(value)}
            />
          </div>
          <div style={{ flex: '1 1 260px', maxWidth: 400 }}>
            <Typography.Text type="secondary" style={{ fontSize: 13, fontWeight: 500 }}>Dự án</Typography.Text>
            <Select
              allowClear
              showSearch
              filterOption={false}
              placeholder="Tất cả dự án"
              value={projectCode}
              loading={projectLoading}
              style={{ width: '100%', marginTop: 4 }}
              options={projects.map((project) => ({
                value: project.Project_definition,
                label: `${project.Project_definition || ''}${project.Name ? ` - ${project.Name}` : ''}`,
              }))}
              notFoundContent={projectLoading ? <Spin size="small" /> : 'Không có dữ liệu'}
              onSearch={handleProjectSearch}
              onClear={() => {
                setProjectSearch('');
                loadProjects(1, '', false);
              }}
              onPopupScroll={(event) => {
                const { target } = event;
                if (target.scrollTop + target.offsetHeight >= target.scrollHeight - 20 && !projectLoading && projectHasMore) {
                  loadProjects(projectPage + 1, projectSearch, true);
                }
              }}
              onChange={(value) => setProjectCode(value)}
            />
          </div>
          <div style={{ flex: '1 1 260px', maxWidth: 400 }}>
            <Typography.Text type="secondary" style={{ fontSize: 13, fontWeight: 500 }}>Nhà cung cấp</Typography.Text>
            <Select
              allowClear
              showSearch
              filterOption={false}
              placeholder="Tất cả nhà cung cấp"
              value={vendorId}
              loading={vendorLoading}
              style={{ width: '100%', marginTop: 4 }}
              options={vendors.map((vendor) => ({
                value: vendor.id,
                label: `${vendor.Vendor_Name || 'Chưa có tên'}${vendor.ID_Vendor ? ` (${vendor.ID_Vendor})` : ''}`,
              }))}
              notFoundContent={vendorLoading ? <Spin size="small" /> : 'Không có dữ liệu'}
              onSearch={handleVendorSearch}
              onClear={() => {
                setVendorSearch('');
                loadVendors(1, '', false);
              }}
              onPopupScroll={(event) => {
                const { target } = event;
                if (target.scrollTop + target.offsetHeight >= target.scrollHeight - 20 && !vendorLoading && vendorHasMore) {
                  loadVendors(vendorPage + 1, vendorSearch, true);
                }
              }}
              onChange={(value) => setVendorId(value)}
            />
          </div>

        </Flex>
      </Card>

      <Card bordered style={{ width: '100%', borderRadius: 8, background: 'linear-gradient(135deg, #e6f4ff 0%, #ffffff 100%)' }}>
        <Spin spinning={dataLoading}>
          <Flex align="center" gap={12} style={{ padding: '4px 0' }}>
            <div style={{ color: '#fff', backgroundColor: PRIMARY_BLUE, borderRadius: 10, width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 4px 10px ${PRIMARY_BLUE}40` }}>
              <ProjectOutlined style={{ fontSize: 20 }} />
            </div>
            <Flex vertical style={{ flex: 1 }}>
              <Typography.Text type="secondary" style={{ fontSize: 13, fontWeight: 500 }}>Tổng trị giá BOQ đã hoàn thành</Typography.Text>
              <Typography.Title level={3} style={{ color: PRIMARY_BLUE, margin: 0, fontWeight: 700 }}>
                {formatCurrency(summary.totalAmount)}
              </Typography.Title>
            </Flex>
          </Flex>
        </Spin>
      </Card>

      <Row>
        <Col lg={16} style={{ paddingRight: 6 }}>
          <Card
            bordered
            style={{ minWidth: 0, borderRadius: 8, height: '100%' }}
            title={<Flex align="center" gap={8} style={{ padding: "12px 0" }}>
              <div
                style={{
                  width: 35,
                  height: 35,
                  backgroundColor: "#d7e5f8ff",
                  borderRadius: 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <BarChartOutlined style={{ color: PRIMARY_BLUE, fontSize: 16 }} />
              </div> Biểu Đồ Sản Lượng Thi Công Theo Ngày</Flex>}
            extra={<Typography.Text type="secondary">VNĐ</Typography.Text>}
          >
            <Spin spinning={dataLoading}><DailyAmountChart rows={chartRows} /></Spin>
          </Card>
        </Col>
        <Col lg={8} style={{ paddingLeft: 6 }}>
          <Card
            bordered
            style={{ minWidth: 0, borderRadius: 8, height: '100%' }}
            title={<Flex align="center" gap={8} style={{ padding: "12px 0" }}>
              <div
                style={{
                  width: 35,
                  height: 35,
                  backgroundColor: "#fdeddbff",
                  borderRadius: 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <TrophyOutlined style={{ color: '#fa8c16', fontSize: 16 }} />
              </div>

              <Flex vertical>
                <Typography.Title level={5} style={{ marginBottom: 0 }}>
                  Các Nhà Cung Cấp Có Sản Lượng Cao Nhất
                </Typography.Title>
                <Typography.Text type="secondary" style={{ fontWeight: 400 }}>Xếp hạng theo trị giá hoàn thanh</Typography.Text>
              </Flex>
            </Flex>}
          >
            <Spin spinning={dataLoading}>
              {summary.topVendors.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có sản lượng" /> : (
                <Flex vertical gap={12}>
                  {summary.topVendors.map((vendor, index) => {
                    const maxAmount = summary.topVendors[0]?.amount || 1;
                    const color = CHART_COLORS[index % CHART_COLORS.length];
                    return (
                      <div key={idKey(vendor.id) || vendor.name}>
                        <Flex justify="space-between" align="center" gap={8}>
                          <Flex align="center" gap={8} style={{ minWidth: 0 }}>
                            <Tag color={index === 0 ? 'orange' : 'blue'} style={{ margin: 0, flexShrink: 0 }}>Top {index + 1}</Tag>
                            <Typography.Text strong>{vendor.name}</Typography.Text>
                          </Flex>
                          <Typography.Text strong style={{ color, whiteSpace: 'nowrap' }}>{formatCurrency(vendor.amount)}</Typography.Text>
                        </Flex>
                        <div style={{ height: 7, background: '#f0f0f0', borderRadius: 99, marginTop: 6, overflow: 'hidden' }}>
                          <div style={{ width: `${Math.max(3, vendor.amount / maxAmount * 100)}%`, height: '100%', borderRadius: 99, background: color }} />
                        </div>
                      </div>
                    );
                  })}
                </Flex>
              )}
            </Spin>
          </Card>
        </Col>
      </Row>

      <Card
        bordered
        style={{ borderRadius: 8 }}
        title={<Flex align="center" gap={8} style={{ padding: "12px 0" }}>
          <div
            style={{
              width: 35,
              height: 35,
              backgroundColor: "#e6f7ff",
              borderRadius: 8,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ProjectOutlined style={{ color: PRIMARY_BLUE }} />
          </div>
          <Flex vertical>
            <Typography.Title level={5} style={{ marginBottom: 0 }}>
              Bảng Ma Trận Sản Lượng Chi Tiết Theo Dự Án & Khu Vực Lắp Đặt
            </Typography.Title>
            <Tag color="blue" style={{ width: "fit-content" }}>{matrixRows.length} dự án</Tag>
          </Flex>
        </Flex>}
        extra={(
          <Flex gap={8} wrap>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Lọc theo nhà cung cấp"
              style={{ width: 260 }}
              value={matrixVendorKey}
              options={matrixVendorOptions}
              onChange={setMatrixVendorKey}
            />
            <Button
              icon={<FileExcelOutlined />}
              loading={exportLoading}
              disabled={dataLoading || matrixRows.length === 0}
              onClick={handleExportMatrixExcel}
              color="green"
              variant="solid"
            >
              Xuất Excel
            </Button>
            <Button
              icon={isAllExpanded ? <UpOutlined /> : <DownOutlined />}
              onClick={() => setExpandedRowKeys(isAllExpanded ? [] : allExpandableKeys)}
              disabled={matrixRows.length === 0}
            >
              {isAllExpanded ? 'Thu gọn tất cả' : 'Mở rộng tất cả'}
            </Button>
          </Flex>
        )}
      >
        <Spin spinning={dataLoading}>
          <Table
            className="subcontract-main-table"
            rowKey="key"
            columns={matrixColumns}
            dataSource={matrixRows}
            pagination={{
              showSizeChanger: true,
              pageSizeOptions: ['10', '20', '50', '100'],
              showTotal: (count) => `Tổng cộng: ${count} dự án`,
            }}
            summary={() => (
              <Table.Summary fixed="bottom">
                <Table.Summary.Row>
                  <Table.Summary.Cell index={0} colSpan={4} />
                  <Table.Summary.Cell index={4} colSpan={2} fixed="right" align="right">
                    <Typography.Text strong>TỔNG TRỊ GIÁ BOQ HOÀN THÀNH: <Typography.Text strong style={{ color: '#cf1322' }}>{formatCurrency(summary.totalAmount)}</Typography.Text></Typography.Text>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              </Table.Summary>
            )}
            scroll={{ x: 900, y: 700 }}
            expandedRowKeys={expandedRowKeys}
            onExpandedRowsChange={(keys) => setExpandedRowKeys(keys)}
            expandable={{
              fixed: 'left',
            }}
            rowClassName={() => 'subcontract-project-row'}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có dữ liệu trong khoảng lọc" /> }}
          />
        </Spin>
      </Card>
      <Modal
        title={detailModal.title}
        open={detailModal.open}
        onCancel={() => setDetailModal((prev) => ({ ...prev, open: false }))}
        footer={null}
        width="90%"
        style={{ maxWidth: 1400 }}
        destroyOnClose
      >
        <Table
          className="subcontract-detail-modal-table"
          columns={detailModalColumns}
          dataSource={detailModal.rows}
          rowKey="id"
          size="small"
          bordered
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50'],
            showTotal: (count) => `Tổng cộng: ${count} khai báo`,
          }}
          scroll={{ x: 1300, y: 520 }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có khai báo chi tiết" /> }}
        />
      </Modal>
    </Flex>
  );
};

function DailyAmountChart({ rows }) {
  const hostRef = useRef(null);
  const instanceRef = useRef(null);

  useEffect(() => {
    let active = true;
    let resizeHandler;
    const initialize = async () => {
      try {
        const echarts = await ctx.requireAsync('echarts@5/dist/echarts.min.js');
        if (!active || !hostRef.current) return;
        instanceRef.current = echarts.getInstanceByDom(hostRef.current) || echarts.init(hostRef.current);
        instanceRef.current.setOption({
          tooltip: {
            trigger: 'axis',
            formatter: (items) => `${items?.[0]?.name || ''}<br/>Trị giá: <strong>${formatCurrency(items?.[0]?.value)}</strong>`,
          },
          grid: { left: 56, right: 20, top: 28, bottom: 36, containLabel: true, },
          xAxis: {
            type: 'category',
            data: rows.map((row) => row.date),
            axisLine: { lineStyle: { color: '#d9d9d9' } },
            axisTick: { alignWithLabel: true },
            axisLabel: { color: '#434343' },
          },
          yAxis: {
            type: 'value',
            axisLabel: { color: '#8c8c8c', formatter: (value) => `${(value / 1e6).toFixed(0)} Tr` },
            splitLine: { lineStyle: { color: '#f0f0f0' } },
          },
          series: [{
            name: 'Trị giá BOQ hoàn thành',
            type: 'bar',
            barMaxWidth: 38,
            data: rows.map((row) => row.amount),
            itemStyle: { color: PRIMARY_BLUE, borderRadius: [5, 5, 0, 0] },
            label: {
              show: true,
              position: 'top',
              color: PRIMARY_BLUE,
              fontWeight: 600,
              formatter: ({ value }) => value ? `${(value / 1e6).toFixed(2)} Tr` : '',
            },
          }],
        }, true);
        resizeHandler = () => instanceRef.current?.resize();
        window.addEventListener('resize', resizeHandler);
      } catch (error) {
        console.error('Không thể khởi tạo biểu đồ sản lượng thầu phụ:', error);
      }
    };
    initialize();
    return () => {
      active = false;
      instanceRef.current?.dispose();
      instanceRef.current = null;
    };
  }, [rows]);

  return <div ref={hostRef} style={{ width: '100%', height: 300 }} />;
}

ctx.render(<App />);
