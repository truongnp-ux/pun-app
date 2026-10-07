const {
    React,
    antd,
    antdIcons,
    dayjs: ctxDayjs,
} = ctx.libs;

const {
    Form,
    Select,
    DatePicker,
    Button,
    Flex,
    Card,
    Typography,
    Spin,
    Table,
    Modal,
    Tag,
    message,
    Tooltip,
} = antd;

const {
    ReloadOutlined,
    SyncOutlined,
    FilterOutlined,
    RiseOutlined,
    DollarOutlined,
    BarChartOutlined,
    OrderedListOutlined,
    ProjectOutlined,
    EyeOutlined,
    CloudDownloadOutlined,
    CalendarOutlined,
    CloseOutlined,
    EnvironmentOutlined,
    FolderOutlined,
    CaretRightFilled
} = antdIcons;

const {
    useState,
    useEffect,
    useCallback,
    useRef,
    useMemo,
} = React;

// =========================================================
// CONFIG
// =========================================================

const PROJECT_COLLECTION = 'PUN_Projects';
const CONSTRUCTION_DECLARATION_COLLECTION = 'PUN_Construction_Declaration';
const NON_BOQ_DECLARATION_COLLECTION = 'PUN_Construction_Declaration_Non_BOQ';
const CONSTRUCTION_CODE_COLLECTION = 'PUN_Construction_Codes';

const PAYROLL_PERIOD_COLLECTION = 'PUN_Payroll_Periods';

const PAGE_SIZE = 200;
const SEARCH_DEBOUNCE = 500;

// =========================================================
// DAYJS & HELPERS
// =========================================================

const dayjs = ctxDayjs || window.dayjs;

const getDefaultDateRange = () => {
    const now = dayjs();
    const dayOfWeek = now.day();
    const monday = dayOfWeek === 0 ? now.subtract(6, 'day') : now.subtract(dayOfWeek - 1, 'day');
    const sunday = monday.add(6, 'day');
    return [monday.startOf('day'), sunday.endOf('day')];
};

const getPeriodRange = (period) => {
    if (!period?.startDate || !period?.endDate) return null;
    const start = dayjs(period.startDate).startOf('day');
    const end = dayjs(period.endDate).endOf('day');
    return start.isValid() && end.isValid() && !start.isAfter(end) ? [start, end] : null;
};

const getDefaultPayrollPeriod = (periods, today = dayjs()) => {
    const todayStr = today.format('YYYY-MM-DD');
    const currentMonthStr = today.format('YYYY-MM');

    let defaultPeriod = periods.find(period => {
        if (!period.startDate || !period.endDate) return false;
        const start = dayjs(period.startDate).format('YYYY-MM-DD');
        const end = dayjs(period.endDate).format('YYYY-MM-DD');
        return todayStr >= start && todayStr <= end;
    });

    if (!defaultPeriod) {
        defaultPeriod = periods.find(period =>
            period.startDate &&
            dayjs(period.startDate).format('YYYY-MM') === currentMonthStr,
        );
    }

    if (!defaultPeriod && periods.length > 0) {
        defaultPeriod = periods[0];
    }

    return defaultPeriod;
};

const formatCurrency = (value) => {
    if (value === null || value === undefined || value === '') {
        return '0đ';
    }
    const number = Number(value) || 0;
    return `${number.toLocaleString('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    })}đ`;
};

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

const normalizeId = (val) => {
    if (val === null || val === undefined || val === '') return null;
    if (typeof val === 'object') return val.id ? String(val.id) : null;
    return String(val);
};

const getWorkerMoney = (item) => {
    let sum = 0;
    const workers = item.employeeWorkers || [];
    if (workers.length > 0) {
        workers.forEach(w => {
            sum += Number(w.actualTotalAmount || w.totalAmount || w.amount || 0);
        });
    } else {
        sum += Number(item.actualTotalAmount || item.totalAmount || 0);
    }
    return sum;
};

// =========================================================
// APP COMPONENT
// =========================================================

const App = () => {
    const [form] = Form.useForm();

    const [projects, setProjects] = useState([]);
    const [payrollPeriods, setPayrollPeriods] = useState([]);
    const [periodLoading, setPeriodLoading] = useState(false);
    const [constructionCodes, setConstructionCodes] = useState([]);
    const [projectLoading, setProjectLoading] = useState(false);
    const [dataLoading, setDataLoading] = useState(false);

    const [boqDeclarations, setBoqDeclarations] = useState([]);
    const [nonBoqDeclarations, setNonBoqDeclarations] = useState([]);

    // Modal state for detail view
    const [detailModalOpen, setDetailModalOpen] = useState(false);
    const [selectedProjectDetail, setSelectedProjectDetail] = useState(null);

    const projectSearchTimerRef = useRef(null);
    const fetchRequestRef = useRef(0);
    const projectRequestRef = useRef(0);
    const mountedRef = useRef(true);
    const periodSelectionChangedRef = useRef(false);

    // Load Projects
    const loadProjects = useCallback(async (keyword = '') => {
        const requestId = ++projectRequestRef.current;
        try {
            setProjectLoading(true);
            const search = String(keyword || '').trim();
            const filter = {};

            if (search) {
                filter.$or = [
                    { Project_definition: { $includes: search } },
                    { Name: { $includes: search } },
                ];
            }

            const response = await fetchFirstPage({
                url: `${PROJECT_COLLECTION}:list`,
                method: 'get',
                params: {
                    sort: ['-id'],
                    fields: ['id', 'Project_definition', 'Name'],
                    filter: JSON.stringify(filter),
                },
            }, () => requestId === projectRequestRef.current);

            if (requestId !== projectRequestRef.current) return;
            setProjects(response);
        } catch (error) {
            console.error('Load projects error:', error);
            if (requestId === projectRequestRef.current) message.error('Không thể tải danh sách dự án.');
        } finally {
            if (requestId === projectRequestRef.current) setProjectLoading(false);
        }
    }, []);

    // Load Construction Codes
    const loadConstructionCodes = useCallback(async () => {
        try {
            const response = await fetchAllPages({
                url: `${CONSTRUCTION_CODE_COLLECTION}:list`,
                method: 'get',
                params: {
                    sort: ['code', 'id'],
                    fields: ['id', 'code'],
                },
            }, () => mountedRef.current);
            if (mountedRef.current) setConstructionCodes(response);
        } catch (error) {
            console.error('Load construction codes error:', error);
            if (mountedRef.current) setConstructionCodes([]);
        }
    }, []);

    // Load Declarations Data (BOQ & Non-BOQ)
    const loadData = useCallback(async (filterValues = {}) => {
        const requestId = ++fetchRequestRef.current;
        setDataLoading(true);

        try {
            const { projectId, dateRange } = filterValues;
            const range = dateRange || getDefaultDateRange();
            const startDateStr = range[0] ? dayjs(range[0]).format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD');
            const endDateStr = range[1] ? dayjs(range[1]).format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD');

            // Build filter for BOQ declarations
            const boqConditions = [
                {
                    // parentId: { $notEmpty: true },
                    declarationDate: {
                        $dateBetween: [startDateStr, endDateStr]
                    },
                },
            ];
            if (projectId) {
                boqConditions.push({
                    $or: [
                        { 'masterDataApp.idProject': { $eq: Number(projectId) } },
                    ],
                });
            }

            // Build filter for Non-BOQ declarations
            const nonBoqConditions = [
                {
                    declarationDate: {
                        $dateBetween: [startDateStr, endDateStr]
                    },
                },
            ];
            if (projectId) {
                nonBoqConditions.push({
                    idProject: { $eq: Number(projectId) },
                });
            }

            const [boqRes, nonBoqRes] = await Promise.all([
                fetchAllPages({
                    url: `${CONSTRUCTION_DECLARATION_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        sort: ['declarationDate', '-id'],
                        fields: ['id', 'declarationDate', 'productionAmount', 'createdAt'],
                        appends: [
                            'employeeWorkers',
                            'masterDataApp',
                            'masterDataApp.processType',
                            'masterDataApp.parent',
                            'masterDataApp.project',
                            'boqAreaMapping',
                            'boqAreaMapping.area',
                            'boqAreaMapping.masterDataApp',
                            'area'
                        ],
                        filter: JSON.stringify({ $and: boqConditions }),
                    },
                }, () => requestId === fetchRequestRef.current),
                fetchAllPages({
                    url: `${NON_BOQ_DECLARATION_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        sort: ['declarationDate', '-id'],
                        fields: ['id', 'idProject', 'idConstructionCode', 'declarationDate', 'createdAt', 'quantity', 'unit', 'itemName'],
                        appends: ['employeeWorkers', 'area', 'constructionCode', 'project'],
                        filter: JSON.stringify({ $and: nonBoqConditions }),
                    },
                }, () => requestId === fetchRequestRef.current),
            ]);

            if (requestId !== fetchRequestRef.current) return;

            setBoqDeclarations(boqRes);
            setNonBoqDeclarations(nonBoqRes);
        } catch (error) {
            console.error('Load declarations error:', error);
            if (requestId === fetchRequestRef.current) {
                message.error('Không thể tải dữ liệu sản lượng.');
                setBoqDeclarations([]);
                setNonBoqDeclarations([]);
            }
        } finally {
            if (requestId === fetchRequestRef.current) {
                setDataLoading(false);
            }
        }
    }, []);

    const loadPayrollPeriods = useCallback(async () => {
        try {
            setPeriodLoading(true);
            const periods = await fetchFirstPage({
                url: `${PAYROLL_PERIOD_COLLECTION}:list`,
                method: 'get',
                params: {
                    sort: ['-startDate', '-id'],
                    fields: ['id', 'name', 'startDate', 'endDate', 'status'],
                },
            }, () => mountedRef.current);
            if (mountedRef.current) setPayrollPeriods(periods);
            return periods;
        } catch (error) {
            console.error('Load payroll periods error:', error);
            if (mountedRef.current) message.error('Không thể tải danh sách kỳ lương.');
            return [];
        } finally {
            if (mountedRef.current) setPeriodLoading(false);
        }
    }, []);

    const selectedPeriodId = Form.useWatch('payrollPeriodId', form);
    const selectedPeriod = useMemo(() => payrollPeriods.find(
        period => String(period.id) === String(selectedPeriodId),
    ), [payrollPeriods, selectedPeriodId]);

    const periodRange = getPeriodRange(selectedPeriod);
    const disabledDate = (date) => Boolean(date && periodRange && (
        date.isBefore(periodRange[0], 'day') || date.isAfter(periodRange[1], 'day')
    ));
    const periodOptions = useMemo(() => payrollPeriods.map(period => ({
        value: period.id,
        label: period.name,
        disabled: !getPeriodRange(period),
    })), [payrollPeriods]);

    // Initial Load
    useEffect(() => {
        mountedRef.current = true;
        periodSelectionChangedRef.current = false;
        const defaultRange = getDefaultDateRange();
        form.setFieldsValue({
            projectId: null,
            payrollPeriodId: null,
            dateRange: defaultRange,
        });

        loadProjects();
        loadConstructionCodes();
        let cancelled = false;
        loadPayrollPeriods().then(periods => {
            if (cancelled || periodSelectionChangedRef.current) return;
            const period = getDefaultPayrollPeriod(periods);
            const values = {
                ...form.getFieldsValue(),
                payrollPeriodId: period?.id ?? null,
                dateRange: getPeriodRange(period) || defaultRange,
            };
            form.setFieldsValue(values);
            loadData(values);
        });
        return () => {
            cancelled = true;
            mountedRef.current = false;
            fetchRequestRef.current += 1;
            projectRequestRef.current += 1;
            clearTimeout(projectSearchTimerRef.current);
        };
    }, [form, loadProjects, loadConstructionCodes, loadPayrollPeriods, loadData]);

    const handleProjectSearch = (value) => {
        if (projectSearchTimerRef.current) {
            clearTimeout(projectSearchTimerRef.current);
        }
        projectSearchTimerRef.current = setTimeout(() => {
            loadProjects(value);
        }, SEARCH_DEBOUNCE);
    };

    const handleValuesChange = (changedValues, allValues) => {
        if ('payrollPeriodId' in changedValues || 'dateRange' in changedValues) {
            periodSelectionChangedRef.current = true;
        }
        if ('payrollPeriodId' in changedValues) {
            const period = payrollPeriods.find(p => String(p.id) === String(allValues.payrollPeriodId));
            const range = getPeriodRange(period);
            // Clearing the period unlocks the calendar and preserves the chosen dates.
            if (!range) return;
            form.setFieldsValue({ dateRange: range });
            loadData({ ...allValues, dateRange: range });
            return;
        }
        loadData(allValues);
    };

    const handleReset = () => {
        const period = getDefaultPayrollPeriod(payrollPeriods);
        const resetValues = {
            projectId: null,
            payrollPeriodId: period?.id ?? null,
            dateRange: getPeriodRange(period) || getDefaultDateRange(),
        };
        form.setFieldsValue(resetValues);
        loadData(resetValues);
    };

    const handleRefresh = () => {
        loadData(form.getFieldsValue());
    };

    // Calculate aggregated metrics for 4 Cards
    const { totalBoqValue, totalBoqInstallation, totalNonBoqInstallation, totalInstallationValue } = useMemo(() => {
        let boqValSum = 0;
        let boqInstSum = 0;
        let nonBoqInstSum = 0;

        (boqDeclarations || []).forEach(item => {
            boqValSum += Number(item.productionAmount || 0);
            boqInstSum += getWorkerMoney(item);
        });

        (nonBoqDeclarations || []).forEach(item => {
            nonBoqInstSum += getWorkerMoney(item);
        });

        return {
            totalBoqValue: boqValSum,
            totalBoqInstallation: boqInstSum,
            totalNonBoqInstallation: nonBoqInstSum,
            totalInstallationValue: boqInstSum + nonBoqInstSum,
        };
    }, [boqDeclarations, nonBoqDeclarations]);

    // Selected project name for chart title
    const selectedProjectId = Form.useWatch('projectId', form);
    const selectedProjectName = useMemo(() => {
        if (!selectedProjectId) return null;
        const proj = projects.find(p => Number(p.id) === Number(selectedProjectId));
        return proj ? (proj.Name || proj.Project_definition || `Dự án ${selectedProjectId}`) : null;
    }, [selectedProjectId, projects]);

    // Prepare date range and daily dataset for Chart
    const watchedDateRange = Form.useWatch('dateRange', form);
    const dateRangeStr = useMemo(() => {
        const range = watchedDateRange || getDefaultDateRange();
        if (!range || !range[0] || !range[1]) return '';
        return `${dayjs(range[0]).format('DD/MM/YYYY')} - ${dayjs(range[1]).format('DD/MM/YYYY')}`;
    }, [watchedDateRange]);

    const chartData = useMemo(() => {
        const range = watchedDateRange || getDefaultDateRange();
        const start = range[0] ? dayjs(range[0]).startOf('day') : dayjs().startOf('day');
        const end = range[1] ? dayjs(range[1]).startOf('day') : dayjs().startOf('day');

        const dateList = [];
        let curr = start.clone();
        while (curr.isBefore(end) || curr.isSame(end, 'day')) {
            dateList.push(curr.format('YYYY-MM-DD'));
            curr = curr.add(1, 'day');
        }

        const getDeclDateStr = (val) => {
            if (!val) return null;
            if (typeof val === 'string') return val.slice(0, 10);
            return dayjs(val).format('YYYY-MM-DD');
        };

        const categories = dateList.map(d => dayjs(d).format('DD/MM'));
        const boqValueData = [];
        const boqInstallationData = [];
        const nonBoqInstallationData = [];

        dateList.forEach(dStr => {
            let dailyBoqVal = 0;
            let dailyBoqInst = 0;
            let dailyNonBoqInst = 0;

            (boqDeclarations || []).forEach(item => {
                if (getDeclDateStr(item.declarationDate) === dStr) {
                    dailyBoqVal += Number(item.productionAmount || 0);
                    dailyBoqInst += getWorkerMoney(item);
                }
            });

            (nonBoqDeclarations || []).forEach(item => {
                if (getDeclDateStr(item.declarationDate) === dStr) {
                    dailyNonBoqInst += getWorkerMoney(item);
                }
            });

            boqValueData.push(dailyBoqVal);
            boqInstallationData.push(dailyBoqInst);
            nonBoqInstallationData.push(dailyNonBoqInst);
        });

        return {
            categories,
            boqValueData,
            boqInstallationData,
            nonBoqInstallationData,
        };
    }, [watchedDateRange, boqDeclarations, nonBoqDeclarations]);

    const projectOptions = projects.map(project => ({
        value: Number(project.id),
        label: `${project.Project_definition || ''}${project.Name ? ` - ${project.Name}` : ''}`,
    }));

    const handleOpenDetailModal = (projectRecord) => {
        setSelectedProjectDetail(projectRecord);
        setDetailModalOpen(true);
    };

    return (
        <Flex gap={16} vertical style={{ width: '100%' }}>
            {/* FILTER CARD */}
            <Card
                size="small"
                title={
                    <Flex align="center" gap={8} style={{ padding: '12px 0' }}>
                        <FilterOutlined style={{ fontSize: 20 }} />
                        <Typography.Title level={5} style={{ margin: 0 }} strong>
                            Bộ lọc tìm kiếm
                        </Typography.Title>
                    </Flex>
                }
                extra={
                    <Flex align="center" gap={8} style={{ padding: '12px 0' }}>
                        <Button icon={<ReloadOutlined />} onClick={handleReset}>
                            Đặt lại
                        </Button>
                        <Button icon={<SyncOutlined />} onClick={handleRefresh}>
                            Làm mới trang
                        </Button>
                    </Flex>
                }
                bordered
                style={{ width: '100%', borderRadius: 8 }}
            >
                <Form
                    form={form}
                    layout="vertical"
                    onValuesChange={handleValuesChange}
                >
                    <Flex gap={16} wrap align="center" style={{ width: '100%' }}>
                        <Form.Item
                            name="payrollPeriodId"
                            label="Kỳ lương"
                            style={{ flex: 1, maxWidth: 300, marginBottom: 0 }}
                        >
                            <Select
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                placeholder="Chọn kỳ lương"
                                loading={periodLoading}
                                options={periodOptions}
                                notFoundContent={periodLoading ? <Spin size="small" /> : null}
                            />
                        </Form.Item>
                        {/* KHOẢNG THỜI GIAN */}
                        <Form.Item
                            name="dateRange"
                            label="Khoảng thời gian (Từ ngày - Đến ngày)"
                            style={{ flex: 1, maxWidth: 300, marginBottom: 0 }}
                        >
                            <DatePicker.RangePicker
                                format="DD/MM/YYYY"
                                style={{ width: '100%' }}
                                allowClear={false}
                                disabledDate={disabledDate}
                            />
                        </Form.Item>
                        {/* DỰ ÁN */}
                        <Form.Item
                            name="projectId"
                            label="Dự án"
                            style={{ flex: 1, maxWidth: 300, marginBottom: 0 }}
                        >
                            <Select
                                showSearch
                                allowClear
                                placeholder="Tất cả dự án"
                                style={{ width: '100%' }}
                                loading={projectLoading}
                                filterOption={false}
                                onSearch={handleProjectSearch}
                                popupMatchSelectWidth={400}
                                options={projectOptions}
                                notFoundContent={projectLoading ? <Spin size="small" /> : null}
                            />
                        </Form.Item>
                    </Flex>
                </Form>
            </Card>

            {/* 4 CARDS */}
            <div
                className='responsive-grid'
            >
                <>
                    <style>{`
    .responsive-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 16px;
      width: 100%;
    }

    /* Laptop / màn hình nhỏ */
    @media (max-width: 1400px) {
      .responsive-grid {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
    }

    /* Tablet */
    @media (max-width: 1100px) {
      .responsive-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }

    @media (max-width: 768px) {
      .responsive-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    /* Mobile */
    @media (max-width: 480px) {
      .responsive-grid {
        grid-template-columns: 1fr;
      }
    }
  `}</style>

                </>
                <CardSummary
                    title="Trị giá BOQ - Cost"
                    icon={<DollarOutlined style={{ fontSize: 20 }} />}
                    value={formatCurrency(totalBoqValue)}
                    color="#1677ff"
                    bgGradient="linear-gradient(135deg, #e6f4ff 0%, #ffffff 100%)"
                    loading={dataLoading}
                />
                <CardSummary
                    title="Tổng trị giá lắp đặt"
                    icon={<RiseOutlined style={{ fontSize: 20 }} />}
                    value={formatCurrency(totalInstallationValue)}
                    color="#52c41a"
                    bgGradient="linear-gradient(135deg, #f6ffed 0%, #ffffff 100%)"
                    loading={dataLoading}
                />
                <CardSummary
                    title="Trị giá lắp đặt(BOQ)"
                    icon={<BarChartOutlined style={{ fontSize: 20 }} />}
                    value={formatCurrency(totalBoqInstallation)}
                    color="#722ed1"
                    bgGradient="linear-gradient(135deg, #f9f0ff 0%, #ffffff 100%)"
                    loading={dataLoading}
                />
                <CardSummary
                    title="Trị giá lắp đặt(Non BOQ)"
                    icon={<OrderedListOutlined style={{ fontSize: 20 }} />}
                    value={formatCurrency(totalNonBoqInstallation)}
                    color="#fa8c16"
                    bgGradient="linear-gradient(135deg, #fff7e6 0%, #ffffff 100%)"
                    loading={dataLoading}
                />
            </div>

            {/* CHART CARD */}
            <Card
                size="small"
                bordered
                style={{ width: '100%', borderRadius: 8 }}
            >
                <Spin spinning={dataLoading}>
                    <ProductionTrendChart
                        selectedProjectName={selectedProjectName}
                        chartData={chartData}
                    />
                </Spin>
            </Card>

            {/* PIVOT TABLE COMPONENT */}
            <ProjectPivotTable
                projects={projects}
                selectedProjectId={selectedProjectId}
                selectedProjectName={selectedProjectName}
                dateRangeStr={dateRangeStr}
                constructionCodes={constructionCodes}
                boqDeclarations={boqDeclarations}
                nonBoqDeclarations={nonBoqDeclarations}
                loading={dataLoading}
                onOpenDetail={handleOpenDetailModal}
            />

            {/* DETAIL MODAL FOR AREA BREAKDOWN */}
            <ProjectAreaDetailModal
                open={detailModalOpen}
                onClose={() => setDetailModalOpen(false)}
                projectRecord={selectedProjectDetail}
                constructionCodes={constructionCodes}
                boqDeclarations={boqDeclarations}
                nonBoqDeclarations={nonBoqDeclarations}
            />
        </Flex>
    );
};

// =========================================================
// CARD SUMMARY COMPONENT
// =========================================================

const CardSummary = ({ title, icon, value, color, bgGradient, loading }) => {
    return (
        <Card
            size="small"
            style={{
                background: bgGradient || '#ffffff',
            }}
        >
            <Spin spinning={loading}>
                <Flex align="start" gap={12} style={{ padding: '4px 0' }}>
                    <div
                        style={{
                            color: 'white',
                            backgroundColor: color,
                            borderRadius: '10px',
                            width: 35,
                            height: 35,
                            justifyContent: 'center',
                            alignItems: 'center',
                            display: 'flex',
                            boxShadow: `0 4px 10px ${color}40`,
                        }}
                    >
                        {icon}
                    </div>
                    <Flex vertical style={{ flex: 1 }}>
                        <Typography.Text type="secondary" style={{ fontSize: 13, fontWeight: 500 }}>
                            {title}
                        </Typography.Text>
                        <Typography.Title level={3} style={{ margin: 0, fontWeight: 700, color: '#1f1f1f' }}>
                            {value}
                        </Typography.Title>
                    </Flex>
                </Flex>
            </Spin>
        </Card>
    );
};

// =========================================================
// PRODUCTION TREND DUAL-AXIS CHART COMPONENT
// =========================================================

function ProductionTrendChart({ selectedProjectName, chartData }) {
    const chartRef = useRef(null);

    useEffect(() => {
        let chartInstance = null;
        let isMounted = true;

        async function initChart() {
            if (!chartRef.current) return;
            const echarts = await ctx.requireAsync('echarts@5/dist/echarts.min.js');
            if (!isMounted || !chartRef.current) return;

            chartInstance = echarts.getInstanceByDom(chartRef.current) || echarts.init(chartRef.current);

            const { categories, boqValueData, boqInstallationData, nonBoqInstallationData } = chartData;

            const formatCompactNumber = (v) => {
                if (!v || v === 0) return '';
                if (v >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
                if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
                if (v >= 1e3) return `${(v / 1e3).toFixed(1)}k`;
                return `${v}`;
            };

            const option = {
                title: {
                    text: `Tổng sản lượng lắp đặt theo ngày`,
                    subtext: `Dự án: ${selectedProjectName ? selectedProjectName.toUpperCase() : 'TẤT CẢ DỰ ÁN'}`,
                    left: 'left',
                    // top: 10,
                    textStyle: {
                        fontSize: 14,
                        fontWeight: 'bold',
                        color: '#1f1f1f',
                    },
                    subtextStyle: {
                        fontSize: 12,
                        color: '#8c8c8c',
                    },
                },
                tooltip: {
                    trigger: 'axis',
                    axisPointer: { type: 'cross' },
                    formatter: (params) => {
                        if (!params || params.length === 0) return '';
                        let res = `<strong>Ngày ${params[0].name}</strong><br/>`;
                        params.forEach(item => {
                            res += `${item.marker} ${item.seriesName}: <strong>${formatCurrency(item.value)}</strong><br/>`;
                        });
                        return res;
                    },
                },
                legend: {
                    top: 50,
                    right: 10,
                    icon: 'rect',
                    itemWidth: 12,
                    itemHeight: 12,
                    itemGap: 16,
                    textStyle: { color: '#434343', fontSize: 12, fontWeight: 500 },
                    data: [
                        'Trị Giá BOQ - Cost',
                        'Trị Giá Lắp Đặt (BOQ)',
                        'Trị Giá Lắp Đặt (NON-BOQ)',
                    ],
                },
                grid: {
                    left: 60,
                    right: 70,
                    top: 80,
                    bottom: 40,
                    containLabel: true,
                },
                xAxis: {
                    type: 'category',
                    data: categories,
                    axisLine: { lineStyle: { color: '#d9d9d9' } },
                    axisTick: { alignWithLabel: true },
                    axisLabel: {
                        color: '#434343',
                        fontWeight: 'bold',
                        fontSize: 12,
                    },
                },
                yAxis: [
                    {
                        type: 'value',
                        name: 'Trị Giá Lắp Đặt(VNĐ)',
                        nameLocation: 'middle',
                        nameGap: 45,
                        nameTextStyle: { color: '#595959', fontWeight: 'bold', fontSize: 11 },
                        axisLine: { show: true, lineStyle: { color: '#bfbfbf' } },
                        splitLine: { lineStyle: { color: '#f5f5f5', type: 'dashed' } },
                        axisLabel: {
                            color: '#595959',
                            formatter: (val) => `${(val / 1000000).toFixed(0)} tr`,
                        },
                    },
                    {
                        type: 'value',
                        name: 'Trị Giá BOQ - Cost(VNĐ)',
                        nameLocation: 'middle',
                        nameGap: 50,
                        nameTextStyle: { color: '#595959', fontWeight: 'bold', fontSize: 11 },
                        axisLine: { show: true, lineStyle: { color: '#bfbfbf' } },
                        splitLine: { show: false },
                        axisLabel: {
                            color: '#595959',
                            formatter: (val) => `${(val / 1000000).toFixed(0)} tr`,
                        },
                    },
                ],
                series: [
                    {
                        name: 'Trị Giá Lắp Đặt (BOQ)',
                        type: 'bar',
                        stack: 'punStack',
                        yAxisIndex: 0,
                        barWidth: '35%',
                        itemStyle: {
                            color: '#722ed1',
                        },
                        label: {
                            show: true,
                            position: 'inside',
                            color: '#ffffff',
                            fontWeight: 'bold',
                            fontSize: 11,
                            formatter: (params) => formatCompactNumber(params.value),
                        },
                        data: boqInstallationData,
                    },
                    {
                        name: 'Trị Giá Lắp Đặt (NON-BOQ)',
                        type: 'bar',
                        stack: 'punStack',
                        yAxisIndex: 0,
                        barWidth: '35%',
                        itemStyle: {
                            color: '#fa8c16',
                            borderRadius: [4, 4, 0, 0],
                        },
                        label: {
                            show: true,
                            position: 'inside',
                            color: '#ffffff',
                            fontWeight: 'bold',
                            fontSize: 11,
                            formatter: (params) => formatCompactNumber(params.value),
                        },
                        data: nonBoqInstallationData,
                    },
                    {
                        name: 'Trị Giá BOQ - Cost',
                        type: 'line',
                        yAxisIndex: 1,
                        smooth: true,
                        showSymbol: true,
                        symbol: 'circle',
                        symbolSize: 8,
                        itemStyle: {
                            color: '#1677ff',
                            borderColor: '#ffffff',
                            borderWidth: 2,
                        },
                        lineStyle: {
                            width: 3,
                            color: '#1677ff',
                        },
                        label: {
                            show: true,
                            position: 'top',
                            color: '#1677ff',
                            fontWeight: 'bold',
                            fontSize: 11,
                            formatter: (params) => formatCompactNumber(params.value),
                        },
                        data: boqValueData,
                    },
                ],
            };

            chartInstance.setOption(option, true);
        }

        initChart();

        const handleResize = () => {
            if (chartInstance) {
                chartInstance.resize();
            }
        };

        window.addEventListener('resize', handleResize);

    }, [selectedProjectName, chartData]);

    return <div ref={chartRef} style={{ width: '100%', height: 420 }} />;
}

// =========================================================
// PROJECT PIVOT TABLE COMPONENT
// =========================================================

function ProjectPivotTable({
    projects,
    selectedProjectId,
    selectedProjectName,
    dateRangeStr,
    constructionCodes,
    boqDeclarations,
    nonBoqDeclarations,
    loading,
    onOpenDetail,
}) {
    const [exportLoading, setExportLoading] = useState(false);

    const handleExportExcel = async () => {
        try {
            setExportLoading(true);
            const XLSX = await ctx.importAsync('xlsx@0.18.5');

            if (!XLSX) {
                message.error('Không thể tải thư viện xuất Excel.');
                return;
            }

            const dateText = dateRangeStr || 'Tất cả';
            const projectText = selectedProjectName || 'Tất cả dự án';

            const headers = [
                'STT',
                'Dự Án',
                'Mã Dự Án',
                'Trị Giá BOQ - Cost (VNĐ)',
                'Trị Giá Lắp Đặt BOQ (VNĐ)',
                ...(constructionCodes || []).map(c => c.code || `MÃ ${c.id}`),
                'Tổng Lắp Đặt Lũy Kế (VNĐ)',
            ];

            const excelRows = [
                ['BÁO CÁO PHÂN LOẠI SẢN LƯỢNG & THÀNH TIỀN THEO DỰ ÁN'],
                [`Khoảng thời gian: ${dateText}`, `Dự án: ${projectText}`],
                [],
                headers,
            ];

            let totalBoqValueAll = 0;
            let totalBoqInstAll = 0;
            const totalCodeMap = {};
            let totalCumulativeAll = 0;

            tableData.forEach((row, index) => {
                totalBoqValueAll += Number(row.boqValue || 0);
                totalBoqInstAll += Number(row.boqInstallation || 0);
                totalCumulativeAll += Number(row.totalCumulative || 0);

                const codeValues = (constructionCodes || []).map(c => {
                    const amt = Number(row.nonBoqCodes?.[normalizeId(c.id)] || 0);
                    totalCodeMap[c.id] = (totalCodeMap[c.id] || 0) + amt;
                    return amt;
                });

                excelRows.push([
                    index + 1,
                    row.projectName,
                    row.projectCode || '',
                    row.boqValue || 0,
                    row.boqInstallation || 0,
                    ...codeValues,
                    row.totalCumulative || 0,
                ]);
            });

            // Summary row
            excelRows.push([
                'Tổng cộng',
                '',
                '',
                totalBoqValueAll,
                totalBoqInstAll,
                ...(constructionCodes || []).map(c => totalCodeMap[c.id] || 0),
                totalCumulativeAll,
            ]);

            const worksheet = XLSX.utils.aoa_to_sheet(excelRows);

            const colWidths = [
                { wch: 6 },
                { wch: 30 },
                { wch: 30 },
                { wch: 20 },
                { wch: 20 },
                ...(constructionCodes || []).map(() => ({ wch: 20 })),
                { wch: 20 },
            ];
            worksheet['!cols'] = colWidths;

            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'SẢN LƯỢNG THEO DỰ ÁN');

            const fileName = `SAN_LUONG_THEO_DU_AN_${dayjs().format('DD-MM-YYYY')}_${dayjs().format('HH:mm:ss')}.xlsx`;
            XLSX.writeFile(workbook, fileName);

            message.success('Xuất file Excel thành công!');
        } catch (error) {
            console.error('Export Excel error:', error);
            message.error('Có lỗi xảy ra khi xuất file Excel.');
        } finally {
            setExportLoading(false);
        }
    };

    const tableData = useMemo(() => {
        const boqDeclarationProjects = boqDeclarations?.map(item => {
            return {
                id: normalizeId(item?.masterDataApp?.project?.id),
                code: item?.masterDataApp?.project?.Project_definition,
                name: item?.masterDataApp?.project?.Name,
            }
        });

        const nonBoqDeclarationProjects = nonBoqDeclarations?.map(item => {
            return {
                id: normalizeId(item?.project?.id),
                code: item?.project?.Project_definition,
                name: item?.project?.Name,
            }
        });

        const projectData = [];

        [...boqDeclarationProjects, ...nonBoqDeclarationProjects].forEach(proj => {
            if (!projectData.some(p => normalizeId(p.id) === normalizeId(proj.id))) {
                projectData.push(proj);
            }
        });

        const targetProjects = selectedProjectId ? projectData.filter(p => normalizeId(p.id) === normalizeId(selectedProjectId)) : projectData;

        const result = [];

        targetProjects.forEach(proj => {
            const pId = normalizeId(proj.id);
            let boqValue = 0;
            let boqInstallation = 0;
            const nonBoqCodes = {};
            let hasData = false;

            (boqDeclarations || []).forEach(item => {
                const itemPId = normalizeId(item.masterDataApp?.idProject);
                if (itemPId === pId) {
                    hasData = true;
                    boqValue += Number(item.productionAmount || 0);
                    boqInstallation += getWorkerMoney(item);
                }
            });

            let totalNonBoq = 0;
            (nonBoqDeclarations || []).forEach(item => {
                const itemPId = normalizeId(item.idProject);
                if (itemPId === pId) {
                    hasData = true;
                    const cId = normalizeId(item.idConstructionCode || item.constructionCode?.id);
                    const money = getWorkerMoney(item);
                    if (cId) {
                        nonBoqCodes[cId] = (nonBoqCodes[cId] || 0) + money;
                    }
                    totalNonBoq += money;
                }
            });

            const totalCumulative = boqInstallation + totalNonBoq;

            // Chỉ hiển thị các dự án có dữ liệu
            if (hasData || boqValue > 0 || totalCumulative > 0) {
                result.push({
                    key: proj.id,
                    id: proj.id,
                    projectName: proj.name,
                    projectCode: proj.code || '',
                    boqValue,
                    boqInstallation,
                    nonBoqCodes,
                    totalCumulative,
                    rawProject: proj,
                });
            }
        });

        return result;
    }, [projects, selectedProjectId, boqDeclarations, nonBoqDeclarations]);

    const columns = useMemo(() => {
        const baseCols = [
            {
                title: 'DỰ ÁN',
                dataIndex: 'projectName',
                key: 'projectName',
                minWidth: 220,
                fixed: 'left',
                render: (_, record) => (
                    <Flex align="start" gap={8}>
                        <ProjectOutlined style={{ fontSize: 16, color: '#1677ff', marginTop: 3 }} />
                        <Flex vertical>
                            <Typography.Text strong style={{ fontSize: 13, color: '#1f1f1f' }}>
                                {record.projectName}
                            </Typography.Text>
                            {record.projectCode && (
                                <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                                    Mã: {record.projectCode}
                                </Typography.Text>
                            )}
                        </Flex>
                    </Flex>
                ),
            },
            {
                title: 'TRỊ GIÁ BOQ - Cost',
                dataIndex: 'boqValue',
                key: 'boqValue',
                align: 'right',
                width: 170,
                render: (val) => (
                    <Typography.Text strong style={{ color: '#1677ff', fontSize: 13 }}>
                        {formatCurrency(val)}
                    </Typography.Text>
                ),
            },
            {
                title: 'TRỊ GIÁ LẮP ĐẶT(BOQ)',
                dataIndex: 'boqInstallation',
                key: 'boqInstallation',
                align: 'right',
                width: 150,
                render: (val) => (
                    <Typography.Text strong style={{ color: '#722ed1', fontSize: 13 }}>
                        {formatCurrency(val)}
                    </Typography.Text>
                ),
            },
        ];

        // Dynamic columns for construction codes
        const codeCols = (constructionCodes || []).map(codeObj => ({
            title: codeObj.code,
            dataIndex: ['nonBoqCodes', normalizeId(codeObj.id)],
            key: `code_${codeObj.id}`,
            align: 'center',
            width: 90,
            render: (_, record) => {
                const amount = record.nonBoqCodes?.[normalizeId(codeObj.id)] || 0;
                return (
                    <span style={{ fontSize: 12, color: amount > 0 ? '#262626' : '#bfbfbf', fontWeight: amount > 0 ? 600 : 'normal' }}>
                        {formatCurrency(amount)}
                    </span>
                );
            },
        }));

        const endCols = [
            {
                title: 'TỔNG LẮP ĐẶT LŨY KẾ',
                dataIndex: 'totalCumulative',
                key: 'totalCumulative',
                align: 'right',
                width: 150,
                fixed: 'right',
                render: (val) => (
                    <Typography.Text strong style={{ color: '#52c41a', fontSize: 13 }}>
                        {formatCurrency(val)}
                    </Typography.Text>
                ),
            },
            {
                title: '',
                key: 'action',
                align: 'center',
                width: 50,
                fixed: 'right',
                render: (_, record) => (
                    <Tooltip title="Xem chi tiết bóc tách">
                        <Button
                            size="small"
                            type="link"
                            color="primary"
                            icon={<EyeOutlined />}
                            onClick={() => onOpenDetail(record)}
                            style={{ borderRadius: 6, fontSize: 12, fontWeight: 500 }}
                        />
                    </Tooltip>
                ),
            },
        ];

        return [...baseCols, ...codeCols, ...endCols];
    }, [constructionCodes, onOpenDetail]);

    return (
        <Card
            title={
                <Flex align='center' justify='space-between' gap={16} style={{ padding: '12px 0' }}>
                    <Flex align='center' gap={16}>
                        <div style={{ width: 35, height: 35, backgroundColor: '#e6f7ff', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <ProjectOutlined style={{ fontSize: 18, color: '#1677ff' }} />
                        </div>
                        <Flex vertical>
                            <Typography.Title level={5} style={{ marginBottom: 0 }}>
                                Phân loại sản lượng & thành tiền theo dự án
                            </Typography.Title>
                            <Typography.Text type="secondary" style={{ textTransform: 'uppercase' }}>
                                <CalendarOutlined /> {dateRangeStr}{' • '}{`Dự án:${selectedProjectId ? selectedProjectName : 'Tất cả dự án'}`}
                            </Typography.Text>
                        </Flex>
                    </Flex>
                    <Flex align='center' gap={16}>
                        <Button
                            icon={<CloudDownloadOutlined />}
                            onClick={handleExportExcel}
                            loading={exportLoading}
                            style={{
                                backgroundColor: '#029b16ff',
                                color: 'white',
                                borderColor: '#029b16ff',
                            }}
                        >
                            Xuất Excel
                        </Button>

                    </Flex>
                </ Flex>
            }
            size="small"
            bordered
            style={{ width: '100%', overflow: 'hidden' }}
        >
            <Table
                dataSource={tableData}
                columns={columns}
                loading={loading}
                pagination={{
                    pageSize: 10
                }}
                size="small"
                bordered
                scroll={{ x: 'max-content' }}
            />
        </Card>
    );
}

// =========================================================
// PROJECT AREA DETAIL MODAL COMPONENT
// =========================================================

function ProjectAreaDetailModal({
    open,
    onClose,
    projectRecord,
    constructionCodes,
    boqDeclarations,
    nonBoqDeclarations,
}) {
    const [exportLoading, setExportLoading] = useState(false);

    const detailTableData = useMemo(() => {
        if (!projectRecord) return [];
        const pId = normalizeId(projectRecord.id);

        // Filter BOQ & Non-BOQ declarations for the selected project
        const projectBoqDecls = (boqDeclarations || []).filter(item => {
            const itemPId = normalizeId(item.masterDataApp?.idProject);
            return itemPId === pId;
        });

        const projectNonBoqDecls = (nonBoqDeclarations || []).filter(item => {
            const itemPId = normalizeId(item.idProject || item.project?.id);
            return itemPId === pId;
        });

        // Group BOQ declarations by BOQ item mapping / parent master data
        const boqGroupMap = new Map();

        projectBoqDecls.forEach(item => {
            const areaId = item.boqAreaMapping?.area?.id;
            const areaName = item.boqAreaMapping?.area?.fullName;
            const parentMasterData = item.boqAreaMapping?.masterDataApp;
            const mainItemId = parentMasterData?.id;
            const mainItemName = parentMasterData?.itemName;
            const mappingId = item.boqAreaMapping?.id;

            const groupKey = `boq_${mappingId}_${areaId}_${mainItemId}`;

            if (!boqGroupMap.has(groupKey)) {
                const mainQty = item.boqAreaMapping?.quantity;
                const mainUnit = parentMasterData?.unit;
                const boqAmount = item?.productionAmount || 0;

                boqGroupMap.set(groupKey, {
                    groupKey,
                    areaName,
                    mainItemName,
                    mainQty,
                    mainUnit,
                    boqAmount,
                    declarations: [],
                });
            } else {
                boqGroupMap.get(groupKey).boqAmount += item?.productionAmount || 0;
            }

            const group = boqGroupMap.get(groupKey);
            if (item.employeeWorkers.length > 0) {
                group.declarations.push(item);
            }
        });

        const rows = [];
        let sttCounter = 1;
        console.log(boqGroupMap);

        // 1. Process BOQ groups (Parent item row + Child process rows)
        boqGroupMap.forEach(group => {
            const parentStt = String(sttCounter++).padStart(2, '0');
            let totalNcPunMoney = 0;
            let latestDate = null;

            const childRows = group.declarations.map((item, idx) => {
                const ncPunMoney = getWorkerMoney(item);
                totalNcPunMoney += ncPunMoney;

                const dateStr = item.declarationDate ? dayjs(item.declarationDate).format('DD/MM/YYYY') : '';
                if (!latestDate || (item.declarationDate && dayjs(item.declarationDate).isAfter(dayjs(latestDate, 'DD/MM/YYYY')))) {
                    latestDate = dateStr;
                }

                const processTypeName = (item.masterDataApp?.processType?.name || item.masterDataApp?.processType?.code || item.masterDataApp?.itemName || '').toUpperCase();
                const subItemName = (item.masterDataApp?.itemName || group.mainItemName).toUpperCase();
                const rawRatio = item.masterDataApp?.weightRatio;

                return {
                    key: `child_${group.groupKey}_${item.id || idx}`,
                    isParent: false,
                    stt: '',
                    declarationDate: dateStr,
                    areaName: group.areaName,
                    itemName: subItemName,
                    type: 'BOQ',
                    nonBoqCode: '-',
                    processTypeName,
                    unit: item.masterDataApp?.unit || group.mainUnit,
                    quantity: item.masterDataApp?.quantity || group.mainQty,
                    boqAmount: null,
                    ncPunMoney,
                    rawWeightRatio: rawRatio,
                    rawItem: item,
                };
            });

            // Parent Row
            const parentRow = {
                key: `parent_${group.groupKey}`,
                isParent: true,
                stt: parentStt,
                declarationDate: latestDate || '',
                areaName: group.areaName,
                itemName: group.mainItemName,
                type: 'BOQ',
                nonBoqCode: '',
                processTypeName: '',
                unit: group.mainUnit,
                quantity: group.mainQty,
                boqAmount: group.boqAmount,
                ncPunMoney: totalNcPunMoney,
            };

            // Attach parent NcPunMoney to children for percentage calculation fallback
            childRows.forEach(child => {
                child.parentNcPunMoney = totalNcPunMoney;
            });

            rows.push(parentRow);
            rows.push(...childRows);
        });

        // 2. Process Non-BOQ declarations
        projectNonBoqDecls.forEach((item, idx) => {
            const parentStt = String(sttCounter++).padStart(2, '0');
            const ncPunMoney = getWorkerMoney(item);
            const dateStr = item.declarationDate ? dayjs(item.declarationDate).format('DD/MM/YYYY') : '';
            const areaName = item.area?.fullName || 'Khu vực chưa phân loại';
            const constructionCode = item.constructionCode?.code || (typeof item.constructionCode === 'string' ? item.constructionCode : '-');
            const itemName = item.itemName || item.description || item.constructionCode?.name || 'Công tác Non-BOQ';

            rows.push({
                key: `nonboq_${item.id || idx}`,
                isParent: true,
                stt: parentStt,
                declarationDate: dateStr,
                areaName,
                itemName,
                type: 'NON-BOQ',
                nonBoqCode: constructionCode,
                processTypeName: '-',
                unit: item.unit || 'Cái',
                quantity: item.quantity || item.workingDays || 1,
                boqAmount: null,
                ncPunMoney,
            });
        });

        return rows;
    }, [projectRecord, boqDeclarations, nonBoqDeclarations]);

    const modalColumns = useMemo(() => [
        {
            title: 'STT',
            dataIndex: 'stt',
            key: 'stt',
            width: 60,
            align: 'center',
            render: (val, record) => record.isParent ? (
                <span style={{ fontWeight: 'bold', color: '#262626', fontSize: 13 }}>{val}</span>
            ) : null,
        },
        {
            title: 'Ngày Hoàn Thành',
            dataIndex: 'declarationDate',
            key: 'declarationDate',
            width: 120,
            render: (val, record) => record.isParent ? (
                <Flex align="center" gap={4}>
                    <CalendarOutlined style={{ color: '#262626', fontSize: 12 }} />
                    <Typography.Text strong style={{ color: '#1f1f1f', fontSize: 13 }}>
                        {val}
                    </Typography.Text>
                </Flex>
            ) : (
                <Typography.Text type="secondary" style={{ fontSize: 12, color: '#595959' }}>
                    {val}
                </Typography.Text>
            ),
        },
        {
            title: 'Khu Vực Thi Công',
            dataIndex: 'areaName',
            key: 'areaName',
            minWidth: 150,
            render: (val, record) => record.isParent ? (
                <Tag
                    color="purple"
                    style={{
                        borderRadius: 12,
                        padding: '2px 10px',
                        margin: 0,
                        whiteSpace: 'normal',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 12,
                        fontWeight: 500,
                    }}
                >
                    <EnvironmentOutlined style={{ fontSize: 12 }} /> {val}
                </Tag>
            ) : (
                <span style={{ color: '#595959', fontSize: 12 }}>{val}</span>
            ),
        },
        {
            title: 'Hạng Mục/Công Đoạn',
            dataIndex: 'itemName',
            key: 'itemName',
            minWidth: 150,
            fixed: 'left',
            render: (_, record) => record.isParent ? (
                <Flex align="center" gap={6}>
                    <Typography.Text strong style={{ color: '#1f1f1f', fontSize: 13 }}>
                        {record.itemName}
                    </Typography.Text>
                </Flex>
            ) : (
                <Flex align="center" gap={6} style={{ paddingLeft: 8 }}>
                    <CaretRightFilled style={{ fontSize: 12, color: '#232323ff', marginTop: 4 }} />
                    <span style={{ color: '#262626', fontSize: 12, fontWeight: 500 }}>
                        {record.itemName}
                    </span>
                </Flex>
            ),
        },
        {
            title: 'Phân Loại',
            dataIndex: 'type',
            key: 'type',
            width: 100,
            align: 'center',
            render: (val) => val === 'NON-BOQ' ? (
                <Tag color="warning" style={{ borderRadius: 10, padding: '0 8px', fontWeight: 600, fontSize: 11, margin: 0, backgroundColor: '#fffbe6', borderColor: '#ffe58f', color: '#d46b08' }}>
                    NON-BOQ
                </Tag>
            ) : (
                <Tag color="processing" style={{ borderRadius: 10, padding: '0 8px', fontWeight: 600, fontSize: 11, margin: 0, backgroundColor: '#e6f7ff', borderColor: '#91caff', color: '#0958d9' }}>
                    BOQ
                </Tag>
            ),
        },
        {
            title: 'Nhóm NON-BOQ',
            dataIndex: 'nonBoqCode',
            key: 'nonBoqCode',
            width: 110,
            align: 'center',
            render: (val) => (val && val !== '-') ? (
                <span style={{ color: '#fa8c16', fontWeight: 'bold', fontSize: 12 }}>{val}</span>
            ) : (
                ''
            ),
        },
        {
            title: 'Công Đoạn',
            dataIndex: 'processTypeName',
            key: 'processTypeName',
            width: 100,
            align: 'center',
            render: (val, record) => (!record.isParent && val && val !== '-') ? (
                <Tag style={{ borderRadius: 10, padding: '0 8px', fontWeight: 'bold', fontSize: 11, margin: 0, textTransform: 'uppercase', color: '#595959', backgroundColor: '#f5f5f5' }}>
                    {val}
                </Tag>
            ) : (
                ''
            ),
        },
        {
            title: 'Khối Lượng',
            dataIndex: 'quantity',
            key: 'quantity',
            width: 90,
            align: 'center',
            render: (val, record) => {
                if (!record.isParent) return null
                return (
                    <Typography.Text strong style={{ color: '#1f1f1f', fontSize: 13 }}>
                        {`${val} ${record.unit}`}
                    </Typography.Text>
                )
            },
        },
        {
            title: 'Trị giá BOQ - Cost',
            dataIndex: 'boqAmount',
            key: 'boqAmount',
            align: 'right',
            width: 220,
            render: (val, record) => (record.isParent && record.type === 'BOQ' && val) ? (
                <Typography.Text strong style={{ color: '#1677ff', fontSize: 13 }}>
                    {formatCurrency(val)}
                </Typography.Text>
            ) : (
                ''
            ),
        },
        {
            title: 'Trị Giá Lắp Đặt',
            dataIndex: 'ncPunMoney',
            key: 'ncPunMoney',
            align: 'right',
            width: 150,
            fixed: 'right',
            render: (val, record) => {
                if (record.isParent) {
                    return val > 0 ? (
                        <Typography.Text strong style={{ color: '#d46b08', fontSize: 13 }}>
                            {formatCurrency(val)}
                        </Typography.Text>
                    ) : (
                        ''
                    );
                }

                // Child row percentage suffix from masterDataApp.weightRatio or parent ratio
                let ratioText = '';
                const rawRatio = record.rawWeightRatio;
                if (rawRatio !== null && rawRatio !== undefined && rawRatio !== '') {
                    const ratioNum = Number(rawRatio);
                    if (!isNaN(ratioNum)) {
                        const pct = ratioNum <= 1 && ratioNum > 0 ? Math.round(ratioNum * 100) : Math.round(ratioNum);
                        ratioText = `(${pct}%)`;
                    }
                } else if (record.parentNcPunMoney > 0 && val > 0) {
                    const pct = Math.round((val / record.parentNcPunMoney) * 100);
                    ratioText = `(${pct}%)`;
                }

                return (
                    <Flex align="center" justify="end" gap={4}>
                        <Typography.Text strong style={{ color: '#d46b08', fontSize: 12 }}>
                            {formatCurrency(val)}
                        </Typography.Text>
                        {ratioText && (
                            <span style={{ color: '#8c8c8c', fontSize: 11, fontWeight: 'normal' }}>
                                {ratioText}
                            </span>
                        )}
                    </Flex>
                );
            },
        },
    ], []);

    const handleExportExcelDetail = async () => {
        try {
            setExportLoading(true);
            const XLSX = await ctx.importAsync('xlsx@0.18.5');

            if (!XLSX) {
                message.error('Không thể tải thư viện xuất Excel.');
                return;
            }

            const projectText = projectRecord?.projectName || projectRecord?.Name || '';

            const headers = [
                'STT',
                'Ngày hoàn thành',
                'Khu vực thi công',
                'Hạng Mục/Công Đoạn',
                'Phân loại',
                'Nhóm NON-BOQ',
                'Công đoạn',
                'Khối Lượng',
                'Trị giá khoán BOQ(Giá Giao)',
                'Trị Giá Lắp Đặt'
            ];

            const excelRows = [
                ['BÁO CÁO CHI TIẾT BÓC TÁCH SẢN LƯỢNG LẮP ĐẶT'],
                [`Dự án: ${projectText}`],
                [],
                headers,
            ];


            detailTableData.forEach((row, index) => {
                excelRows.push([
                    index + 1,
                    row.declarationDate,
                    row.areaName,
                    row.itemName,
                    row.type,
                    row.nonBoqCode,
                    `${row.processTypeName ? `${row.processTypeName} ${row.rawWeightRatio ? `(${row.rawWeightRatio * 100}%)` : ''}` : ''}`,
                    `${row.quantity} ${row.unit}`,
                    `${row.boqAmount > 0 ? row.boqAmount : ''}`,
                    `${row.ncPunMoney > 0 ? row.ncPunMoney : ''}`,
                ]);
            });

            const worksheet = XLSX.utils.aoa_to_sheet(excelRows);

            const colWidths = [
                { wch: 6 },
                { wch: 30 },
                { wch: 30 },
                { wch: 30 },
                { wch: 20 },
                { wch: 20 },
                { wch: 20 },
                { wch: 20 },
                { wch: 20 },
                { wch: 20 }
            ];
            worksheet['!cols'] = colWidths;

            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'CHI TIẾT BÓC TÁCH SẢN LƯỢNG');

            const fileName = `CHI_TIET_BOC_TACH_SAN_LUONG_LAP_DAT_${dayjs().format('DD-MM-YYYY')}_${dayjs().format('HH:mm:ss')}.xlsx`;
            XLSX.writeFile(workbook, fileName);

            message.success('Xuất file Excel thành công!');
        } catch (error) {
            console.error('Export Excel error:', error);
            message.error('Có lỗi xảy ra khi xuất file Excel.');
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <Modal
            title={
                <Flex align="center" gap={8}>
                    <ProjectOutlined style={{ fontSize: 18, color: '#1677ff' }} />
                    <Typography.Title level={4} style={{ margin: 0 }}>Chi tiết bóc tách sản lượng lắp đặt: {projectRecord?.projectName}</Typography.Title>
                </Flex>
            }
            open={open}
            onCancel={onClose}
            centered
            footer={null}
            width={1500}
            style={{ top: 40 }}
        >
            <Flex align="center" justify="flex-end">
                <Button
                    icon={<CloudDownloadOutlined />}
                    onClick={handleExportExcelDetail}
                    style={{
                        backgroundColor: '#029b16ff',
                        color: 'white',
                        borderColor: '#029b16ff',
                    }}
                >
                    Xuất Excel
                </Button>
            </Flex>
            <Table
                dataSource={detailTableData}
                columns={modalColumns}
                pagination={false}
                size="small"
                bordered
                scroll={{ x: 900 }}
                style={{ marginTop: 16 }}
            />
        </Modal>
    );
}

// =========================================================
// RENDER
// =========================================================

ctx.render(<App />);
