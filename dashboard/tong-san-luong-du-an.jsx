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

const PROJECT_COLLECTION = 'MD_Project';
const CONSTRUCTION_DECLARATION_COLLECTION = 'PUN_Construction_Declaration';
const NON_BOQ_DECLARATION_COLLECTION = 'PUN_Construction_Declaration_Non_BOQ';
const CONSTRUCTION_CODE_COLLECTION = 'PUN_Construction_Codes';

const PAGE_SIZE = 200;
const SEARCH_DEBOUNCE = 500;

// =========================================================
// DAYJS & HELPERS
// =========================================================

const dayjs = ctxDayjs || window.dayjs;

const getDefaultDateRange = () => {
    const now = dayjs();
    const startDayOfMonth = now.startOf('month');
    const endDayOfMonth = now.endOf('month');
    return [startDayOfMonth, endDayOfMonth];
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

    // Load Projects
    const loadProjects = useCallback(async (keyword = '') => {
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

            const response = await ctx.request({
                url: `${PROJECT_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: PAGE_SIZE,
                    sort: ['-id'],
                    fields: ['id', 'Project_definition', 'Name'],
                    filter: JSON.stringify(filter),
                },
            });

            setProjects(getResponseData(response));
        } catch (error) {
            console.error('Load projects error:', error);
            message.error('Không thể tải danh sách dự án.');
        } finally {
            setProjectLoading(false);
        }
    }, []);

    // Load Construction Codes
    const loadConstructionCodes = useCallback(async () => {
        try {
            const response = await ctx.request({
                url: `${CONSTRUCTION_CODE_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: 1000,
                    sort: ['code'],
                    fields: ['id', 'code'],
                },
            });
            setConstructionCodes(getResponseData(response));
        } catch (error) {
            console.error('Load construction codes error:', error);
            setConstructionCodes([]);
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
                ctx.request({
                    url: `${CONSTRUCTION_DECLARATION_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: 50000,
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
                }),
                ctx.request({
                    url: `${NON_BOQ_DECLARATION_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: 50000,
                        sort: ['declarationDate', '-id'],
                        fields: ['id', 'idProject', 'idConstructionCode', 'declarationDate', 'createdAt', 'quantity', 'unit', 'itemName'],
                        appends: ['employeeWorkers', 'area', 'constructionCode', 'project'],
                        filter: JSON.stringify({ $and: nonBoqConditions }),
                    },
                }),
            ]);

            if (requestId !== fetchRequestRef.current) return;

            setBoqDeclarations(getResponseData(boqRes));
            setNonBoqDeclarations(getResponseData(nonBoqRes));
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

    // Initial Load
    useEffect(() => {
        const defaultRange = getDefaultDateRange();
        form.setFieldsValue({
            projectId: null,
            dateRange: defaultRange,
        });

        loadProjects();
        loadConstructionCodes();
        loadData({ projectId: null, dateRange: defaultRange });
    }, [form, loadProjects, loadConstructionCodes, loadData]);

    const handleProjectSearch = (value) => {
        if (projectSearchTimerRef.current) {
            clearTimeout(projectSearchTimerRef.current);
        }
        projectSearchTimerRef.current = setTimeout(() => {
            loadProjects(value);
        }, SEARCH_DEBOUNCE);
    };

    const handleValuesChange = (_, allValues) => {
        loadData(allValues);
    };

    const handleReset = () => {
        const defaultRange = getDefaultDateRange();
        const resetValues = {
            projectId: null,
            dateRange: defaultRange,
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

    // Calculate aggregated tableData for Chart and Pivot Table
    const tableData = useMemo(() => {
        const boqDeclarationProjects = (boqDeclarations || []).map(item => {
            return {
                id: normalizeId(item?.masterDataApp?.project?.id),
                code: item?.masterDataApp?.project?.Project_definition,
                name: item?.masterDataApp?.project?.Name,
            };
        });

        const nonBoqDeclarationProjects = (nonBoqDeclarations || []).map(item => {
            return {
                id: normalizeId(item?.project?.id),
                code: item?.project?.Project_definition,
                name: item?.project?.Name,
            };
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
                    nonBoqInstallation: totalNonBoq,
                    nonBoqCodes,
                    totalCumulative,
                    rawProject: proj,
                });
            }
        });

        return result;
    }, [projects, selectedProjectId, boqDeclarations, nonBoqDeclarations]);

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
                                ranges={{
                                    'Hôm nay': [dayjs(), dayjs()],
                                    'Tuần này': [dayjs().startOf('week'), dayjs().endOf('week')],
                                    'Tuần trước': [dayjs().startOf('week').subtract(1, 'week'), dayjs().endOf('week').subtract(1, 'week')],
                                    'Tháng này': [dayjs().startOf('month'), dayjs().endOf('month')],
                                    'Tháng trước': [dayjs().startOf('month').subtract(1, 'month'), dayjs().endOf('month').subtract(1, 'month')],
                                    'Quý 1': [dayjs().startOf('quarter'), dayjs().endOf('quarter')],
                                    'Quý 2': [dayjs().startOf('quarter').add(1, 'quarter'), dayjs().endOf('quarter').add(1, 'quarter')],
                                    'Quý 3': [dayjs().startOf('quarter').add(2, 'quarter'), dayjs().endOf('quarter').add(2, 'quarter')],
                                    'Quý 4': [dayjs().startOf('quarter').add(3, 'quarter'), dayjs().endOf('quarter').add(3, 'quarter')],
                                    'Năm nay': [dayjs().startOf('year'), dayjs().endOf('year')],
                                }}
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

            <Flex justify='space-between' gap={16} wrap style={{ width: '100%' }}>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, minmax(230px, 1fr))',
                        gap: '16px',
                        flex: 1,
                    }}
                >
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
                        icon={<DollarOutlined style={{ fontSize: 20 }} />}
                        value={formatCurrency(totalBoqInstallation)}
                        color="#8310c1ff"
                        bgGradient="linear-gradient(135deg, #efd9ffff 0%, #ffffff 100%)"
                        loading={dataLoading}
                    />
                    <CardSummary
                        title="Trị giá lắp đặt(Non BOQ)"
                        icon={<DollarOutlined style={{ fontSize: 20 }} />}
                        value={formatCurrency(totalNonBoqInstallation)}
                        color="#fa8c16"
                        bgGradient="linear-gradient(135deg, #fff7e6 0%, #ffffff 100%)"
                        loading={dataLoading}
                    />
                </div>
                <Card
                    size="small"
                    style={{ flex: 1, }}
                >
                    <Spin spinning={dataLoading}>
                        <TreemapChart
                            selectedProjectName={selectedProjectName}
                            tableData={tableData}
                            dateRangeStr={dateRangeStr}
                            constructionCodes={constructionCodes}
                        />
                    </Spin>
                </Card>
            </Flex>

            {/* CHART CARD */}
            <Card
                size="small"
                bordered
                style={{ width: '100%', borderRadius: 8 }}
            >
                <Spin spinning={dataLoading}>
                    <ProductionTrendChart
                        selectedProjectName={selectedProjectName}
                        tableData={tableData}
                        dateRangeStr={dateRangeStr}
                        constructionCodes={constructionCodes}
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
                tableData={tableData}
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
// PRODUCTION TREND HORIZONTAL GROUPED BAR CHART COMPONENT
// =========================================================

function ProductionTrendChart({ selectedProjectName, tableData, dateRangeStr, constructionCodes }) {
    const chartRef = useRef(null);

    useEffect(() => {
        let chartInstance = null;
        let isMounted = true;

        async function initChart() {
            if (!chartRef.current) return;
            const echarts = await ctx.requireAsync('echarts@5/dist/echarts.min.js');
            if (!isMounted || !chartRef.current) return;

            chartInstance = echarts.getInstanceByDom(chartRef.current) || echarts.init(chartRef.current);

            // Format bar label values (e.g. 5.0B, 600M, 140M)
            const formatBarLabel = (v) => {
                if (!v || v === 0) return '';
                if (v >= 1e9) {
                    const b = v / 1e9;
                    return `${b % 1 === 0 ? `${b}.0` : b.toFixed(1)}B`;
                }
                if (v >= 1e6) {
                    return `${Math.round(v / 1e6)}M`;
                }
                if (v >= 1e3) return `${Math.round(v / 1e3)}k`;
                return `${v}`;
            };

            const top10ProjectHasTotalCumulativeValue = (tableData || []).filter(item => item.totalCumulative > 0).sort((a, b) => b.totalCumulative - a.totalCumulative).slice(0, 10);

            const projectNames = (top10ProjectHasTotalCumulativeValue || []).map((item, index) => `${index + 1}. ${(item.projectName || '').toUpperCase()}`);
            const boqInstallationData = (top10ProjectHasTotalCumulativeValue || []).map(item => item.boqInstallation || 0);

            // Rich palette of visually distinct, vibrant colors for construction codes
            const distinctColors = [
                '#fa8c16', '#52c41a', '#13c2c2', '#eb2f96', '#faad14',
                '#2f54eb', '#a0d911', '#fa541c', '#722ed1', '#08979c',
                '#389e0d', '#d4b106', '#10239e', '#871400', '#5b8c00',
                '#006d75', '#700548', '#9254de', '#ff4d4f', '#36cfc9'
            ];

            const getCodeColor = (idx) => {
                if (idx < distinctColors.length) {
                    return distinctColors[idx];
                }
                // Golden ratio hue distribution for 100% unique distinct colors
                const hue = Math.round((idx * 137.5) % 360);
                return `hsl(${hue}, 75%, 45%)`;
            };

            const seriesList = [];
            const legendData = [];

            // 1. Trị Giá Lắp Đặt BOQ
            legendData.push('Trị Giá Lắp Đặt BOQ');
            seriesList.push({
                name: 'Trị Giá Lắp Đặt BOQ',
                type: 'bar',
                stack: 'total',
                itemStyle: {
                    color: '#722ed1',
                },
                label: {
                    show: true,
                    position: 'inside',
                    fontWeight: 'bold',
                    fontSize: 10,
                    color: '#ffffff',
                    formatter: (params) => formatBarLabel(params.value),
                },
                data: boqInstallationData,
            });

            // 2. Construction Codes (Non-BOQ)
            if (constructionCodes && constructionCodes.length > 0) {
                // Filter construction codes that have at least one project with amount > 0
                const activeCodes = constructionCodes.filter(c => {
                    const cId = normalizeId(c.id);
                    return (top10ProjectHasTotalCumulativeValue || []).some(item => (item.nonBoqCodes?.[cId] || 0) > 0);
                });

                const targetCodes = activeCodes.length > 0 ? activeCodes : constructionCodes;

                targetCodes.forEach((codeObj, idx) => {
                    const codeName = codeObj.code || `MÃ ${codeObj.id}`;
                    const codeColor = getCodeColor(idx);
                    const cId = normalizeId(codeObj.id);

                    const codeData = (top10ProjectHasTotalCumulativeValue || []).map(item => item.nonBoqCodes?.[cId] || 0);

                    legendData.push(codeName);
                    seriesList.push({
                        name: codeName,
                        type: 'bar',
                        stack: 'total',
                        itemStyle: {
                            color: codeColor,
                        },
                        label: {
                            show: true,
                            position: 'inside',
                            fontWeight: 'bold',
                            fontSize: 10,
                            color: '#ffffff',
                            formatter: (params) => formatBarLabel(params.value),
                        },
                        data: codeData,
                    });
                });
            }

            const option = {
                title: {
                    text: 'Top 10 Dự Án Có Sản Lượng Lắp Đặt BOQ và NON-BOQ Cao Nhất',
                    subtext: `Ngày xem: ${dateRangeStr} • Dự án: ${selectedProjectName || 'Top 10 dự án'}`,
                    left: 'left',
                    textStyle: {
                        fontSize: 15,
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
                    axisPointer: { type: 'shadow' },
                    formatter: (params) => {
                        if (!params || params.length === 0) return '';
                        let res = `<div style="font-weight: bold; margin-bottom: 6px; font-size: 13px;">${params[0].name}</div>`;
                        let total = 0;
                        params.forEach(item => {
                            const val = Number(item.value || 0);
                            if (val > 0) {
                                res += `<div style="display: flex; justify-content: space-between; gap: 16px; margin-bottom: 2px;">
                                    <span>${item.marker} ${item.seriesName}</span>
                                    <strong style="margin-left: 12px;">${formatCurrency(val)}</strong>
                                </div>`;
                                total += val;
                            }
                        });
                        res += `<div style="border-top: 1px solid rgba(255,255,255,0.2); margin-top: 6px; padding-top: 4px; display: flex; justify-content: space-between;">
                            <strong>Tổng cộng:</strong>
                            <strong style="color: #52c41a; margin-left: 12px;">${formatCurrency(total)}</strong>
                        </div>`;
                        return res;
                    },
                },
                legend: {
                    type: 'scroll',
                    top: 45,
                    right: 20,
                    icon: 'rect',
                    itemWidth: 12,
                    itemHeight: 12,
                    itemGap: 16,
                    textStyle: { color: '#434343', fontSize: 12, fontWeight: 500 },
                    data: legendData,
                },
                grid: {
                    left: 20,
                    right: 70,
                    top: 90,
                    bottom: 20,
                    containLabel: true,
                },
                xAxis: {
                    type: 'value',
                    axisLine: { show: false },
                    axisTick: { show: false },
                    splitLine: { lineStyle: { color: '#f0f0f0', type: 'solid' } },
                    axisLabel: {
                        color: '#595959',
                        fontSize: 11,
                        formatter: (val) => {
                            if (val === 0) return '0M';
                            if (val >= 1e9) return `${(val / 1e9).toFixed(0)}B`;
                            if (val >= 1e6) return `${(val / 1e6).toFixed(0)}M`;
                            return `${val}`;
                        },
                    },
                },
                yAxis: {
                    type: 'category',
                    inverse: true,
                    data: projectNames,
                    axisLine: { show: true, lineStyle: { color: '#d9d9d9' } },
                    axisTick: { show: false },
                    axisLabel: {
                        color: '#434343',
                        fontWeight: 'bold',
                        fontSize: 12,
                    },
                },
                series: seriesList,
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

    }, [selectedProjectName, tableData, dateRangeStr, constructionCodes]);

    const chartHeight = useMemo(() => {
        const count = (tableData || []).length;
        return Math.max(380, count * 55 + 110);
    }, [tableData]);

    return <div ref={chartRef} style={{ width: '100%', height: chartHeight }} />;
}

// =========================================================
// TREE MAP CHART COMPONENT
// =========================================================

function TreemapChart({
    selectedProjectName,
    tableData,
    dateRangeStr,
    constructionCodes,
}) {
    const chartRef = useRef(null);

    useEffect(() => {
        let chartInstance = null;
        let isMounted = true;

        async function initChart() {
            if (!chartRef.current) return;

            const echarts = await ctx.requireAsync(
                'echarts@5/dist/echarts.min.js'
            );

            if (!isMounted || !chartRef.current) return;

            chartInstance =
                echarts.getInstanceByDom(chartRef.current) ||
                echarts.init(chartRef.current);

            // =========================================================
            // FORMAT
            // =========================================================

            const formatCurrencyValue = (value) => {
                const v = Number(value || 0);

                return formatCurrency(v);
            };

            const formatCompact = (value) => {
                const v = Number(value || 0);

                if (!v) return '0';

                if (v >= 1e9) {
                    const n = v / 1e9;

                    return `${n % 1 === 0 ? n.toFixed(0) : n.toFixed(1)}B`;
                }

                if (v >= 1e6) {
                    const n = v / 1e6;

                    return `${n % 1 === 0 ? n.toFixed(0) : n.toFixed(1)}M`;
                }

                if (v >= 1e3) {
                    const n = v / 1e3;

                    return `${n % 1 === 0 ? n.toFixed(0) : n.toFixed(1)}K`;
                }

                return v.toLocaleString('vi-VN');
            };

            // =========================================================
            // COLORS
            // =========================================================

            const projectColors = [
                '#5B8FF9',
                '#61DDAA',
                '#65789B',
                '#F6BD16',
                '#7262FD',
                '#78D3F8',
                '#9661BC',
                '#F6903D',
                '#008685',
                '#F08BB4',
            ];

            const getProjectColor = (index) => {
                return projectColors[index % projectColors.length];
            };

            // =========================================================
            // TOP 10 PROJECT
            // =========================================================

            const top10Projects = (tableData || [])
                .filter(
                    (item) =>
                        Number(item.totalCumulative || 0) > 0
                )
                .sort(
                    (a, b) =>
                        Number(b.totalCumulative || 0) -
                        Number(a.totalCumulative || 0)
                );

            // =========================================================
            // CONSTRUCTION CODES CÓ DỮ LIỆU
            // =========================================================

            const activeCodes = (constructionCodes || []).filter(
                (code) => {
                    const codeId = normalizeId(code.id);

                    return top10Projects.some(
                        (item) =>
                            Number(
                                item.nonBoqCodes?.[codeId] || 0
                            ) > 0
                    );
                }
            );

            const targetCodes =
                activeCodes.length > 0
                    ? activeCodes
                    : constructionCodes || [];

            // =========================================================
            // COLOR MAP
            // =========================================================

            const codeColorMap = {};

            targetCodes.forEach((codeObj, index) => {
                const codeId = normalizeId(codeObj.id);

                codeColorMap[codeId] =
                    getProjectColor(index);
            });

            // =========================================================
            // BUILD TREEMAP
            //
            // Mỗi project = 1 node cấp 1
            //
            // Project
            //   ├── BOQ
            //   ├── Code 1
            //   ├── Code 2
            //   └── Code 3
            // =========================================================

            const treemapData = top10Projects.map((item, index) => {
                const boqValue = Number(
                    item.boqInstallation || 0
                );

                const details = [];

                // BOQ
                if (boqValue > 0) {
                    details.push({
                        name: 'Trị Giá Lắp Đặt BOQ',
                        value: boqValue,
                        color: '#722ed1',
                    });
                }

                // NON-BOQ
                targetCodes.forEach((codeObj, codeIndex) => {
                    const codeId = normalizeId(codeObj.id);

                    const value = Number(
                        item.nonBoqCodes?.[codeId] || 0
                    );

                    if (value <= 0) return;

                    details.push({
                        name:
                            codeObj.code ||
                            `MÃ ${codeObj.id}`,

                        value,

                        color: codeColorMap[codeId],
                    });
                });

                return {
                    // TÊN HIỂN THỊ TRÊN Ô
                    name:
                        `${index + 1}. ` +
                        String(
                            item.projectName || 'Không xác định'
                        ).toUpperCase(),

                    // DIỆN TÍCH Ô = TOTAL PROJECT
                    value: Number(
                        item.totalCumulative || 0
                    ),

                    projectName:
                        item.projectName || '',

                    projectId:
                        item.projectId ||
                        item.id ||
                        null,

                    totalValue: Number(
                        item.totalCumulative || 0
                    ),

                    // Dùng riêng cho tooltip
                    details,

                    itemStyle: {
                        color: getProjectColor(index),
                        borderColor: '#ffffff',
                        borderWidth: 3,
                        gapWidth: 3,
                    },
                };
            });

            // =========================================================
            // OPTION
            // =========================================================

            const option = {
                title: {
                    text:
                        'Sản Lượng Lắp Đặt BOQ và NON-BOQ Theo Dự Án',

                    subtext:
                        `Ngày xem: ${dateRangeStr} • ` +
                        `Dự án: ${selectedProjectName ||
                        'Tất cả dự án'
                        }`,

                    left: 20,
                    top: 10,

                    textStyle: {
                        fontSize: 15,
                        fontWeight: 'bold',
                        color: '#1f1f1f',
                    },

                    subtextStyle: {
                        fontSize: 12,
                        color: '#8c8c8c',
                    },
                },

                // =====================================================
                // TOOLTIP
                // =====================================================

                tooltip: {
                    trigger: 'item',

                    backgroundColor: 'rgba(31, 31, 31, 0.96)',
                    borderWidth: 0,
                    padding: 12,

                    textStyle: {
                        color: '#ffffff',
                        fontSize: 12,
                    },

                    formatter: (info) => {
                        const data = info.data;

                        if (!data) return '';

                        let html = `
            <div style="
                font-size:14px;
                font-weight:700;
                margin-bottom:10px;
            ">
                ${data.projectName}
            </div>
        `;

                        (data.details || []).forEach((item) => {
                            html += `
                <div style="
                    display:flex;
                    justify-content:space-between;
                    align-items:center;
                    gap:30px;
                    margin-bottom:5px;
                ">
                    <span>
                        <span style="
                            display:inline-block;
                            width:8px;
                            height:8px;
                            border-radius:50%;
                            background:${item.color};
                            margin-right:7px;
                        "></span>

                        ${item.name}
                    </span>

                    <strong style="
                        white-space:nowrap;
                    ">
                        ${formatCurrency(item.value)}
                    </strong>
                </div>
            `;
                        });

                        html += `
            <div style="
                border-top:1px solid rgba(255,255,255,0.2);
                margin-top:9px;
                padding-top:7px;

                display:flex;
                justify-content:space-between;
                gap:30px;
            ">
                <strong>Tổng cộng</strong>

                <strong style="
                    color:#73d13d;
                    white-space:nowrap;
                ">
                    ${formatCurrency(data.totalValue)}
                </strong>
            </div>
        `;

                        return html;
                    },
                },

                // =====================================================
                // TREEMAP
                // =====================================================

                series: [
                    {
                        type: 'treemap',

                        data: treemapData,

                        roam: false,

                        nodeClick: false,

                        breadcrumb: {
                            show: false,
                        },

                        left: 20,
                        right: 20,
                        top: 75,
                        bottom: 20,

                        squareRatio: 1.15,

                        label: {
                            show: true,

                            position: 'inside',

                            formatter: (params) => {
                                const value = Number(
                                    params.value || 0
                                );

                                return (
                                    `{name|${params.name}}\n` +
                                    `{value|${formatCompact(value)}}`
                                );
                            },

                            rich: {
                                name: {
                                    fontSize: 12,
                                    fontWeight: 'bold',
                                    color: '#ffffff',
                                    lineHeight: 20,
                                },

                                value: {
                                    fontSize: 11,
                                    color: 'rgba(255,255,255,0.9)',
                                    lineHeight: 17,
                                },
                            },
                        },

                        itemStyle: {
                            borderColor: '#ffffff',
                            borderWidth: 3,
                            gapWidth: 3,
                        },

                        emphasis: {
                            itemStyle: {
                                borderColor: '#ffffff',
                                borderWidth: 4,
                                gapWidth: 5,
                            },
                        },
                    },
                ],
            };

            chartInstance.setOption(
                option,
                true
            );
        }

        initChart();

        // =============================================================
        // RESIZE
        // =============================================================

        const handleResize = () => {
            if (chartInstance) {
                chartInstance.resize();
            }
        };

        window.addEventListener(
            'resize',
            handleResize
        );

        // =============================================================
        // CLEANUP
        // =============================================================

        return () => {
            isMounted = false;
            if (chartInstance) {
                chartInstance.dispose();
                chartInstance = null;
            }
        };
    }, [
        selectedProjectName,
        tableData,
        dateRangeStr,
        constructionCodes,
    ]);

    // ===============================================================
    // FIXED HEIGHT
    // Vì luôn chỉ hiển thị Top 10
    // ===============================================================

    const chartHeight = 300;

    return (
        <div
            ref={chartRef}
            style={{
                width: '100%',
                height: chartHeight,
            }}
        />
    );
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
                'Trị Giá BOQ - Cost(VNĐ)',
                'Trị Giá Lắp Đặt BOQ(VNĐ)',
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
                title: 'TRỊ GIÁ BOQ - COST (VNĐ)',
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
                title: 'TRỊ GIÁ LẮP ĐẶT BOQ',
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
                width: 180,
                fixed: 'right',
                render: (val) => (
                    <Typography.Text strong style={{ color: '#52c41a', fontSize: 13 }}>
                        {formatCurrency(val)}
                    </Typography.Text>
                ),
            },
            {
                title: 'THAO TÁC',
                key: 'action',
                align: 'center',
                width: 110,
                fixed: 'right',
                render: (_, record) => (
                    <Button
                        size="small"
                        type="link"
                        color="primary"
                        icon={<EyeOutlined />}
                        onClick={() => onOpenDetail(record)}
                        style={{ borderRadius: 6, fontSize: 12, fontWeight: 500 }}
                    >
                        Chi tiết
                    </Button>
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
                pagination={false}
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
            title: 'Trị giá BOQ-Cost(VNĐ)',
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
                'Trị giá BOQ-Cost(VNĐ)',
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
