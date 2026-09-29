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

const PAGE_SIZE = 200;
const SEARCH_DEBOUNCE = 500;

// =========================================================
// DAYJS
// =========================================================

const dayjs = ctxDayjs || window.dayjs;

const getDefaultDateRange = () => {
    const now = dayjs();
    const dayOfWeek = now.day();
    const monday = dayOfWeek === 0 ? now.subtract(6, 'day') : now.subtract(dayOfWeek - 1, 'day');
    const sunday = monday.add(6, 'day');
    return [monday.startOf('day'), sunday.endOf('day')];
};

// =========================================================
// FORMAT CURRENCY
// =========================================================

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

// =========================================================
// APP COMPONENT
// =========================================================

const App = () => {
    const [form] = Form.useForm();

    const [projects, setProjects] = useState([]);
    const [projectLoading, setProjectLoading] = useState(false);
    const [dataLoading, setDataLoading] = useState(false);

    const [boqDeclarations, setBoqDeclarations] = useState([]);
    const [nonBoqDeclarations, setNonBoqDeclarations] = useState([]);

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
                        pageSize: 10000,
                        sort: ['declarationDate', '-id'],
                        fields: ['id', 'declarationDate', 'productionAmount', 'createdAt'],
                        appends: ['employeeWorkers', 'masterDataApp'],
                        filter: JSON.stringify({ $and: boqConditions }),
                    },
                }),
                ctx.request({
                    url: `${NON_BOQ_DECLARATION_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: 10000,
                        sort: ['declarationDate', '-id'],
                        fields: ['id', 'idProject', 'declarationDate', 'createdAt'],
                        appends: ['employeeWorkers'],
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
        loadData({ projectId: null, dateRange: defaultRange });
    }, [form, loadProjects, loadData]);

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

            const workers = item.employeeWorkers || [];
            if (workers.length > 0) {
                workers.forEach(w => {
                    boqInstSum += Number(w.actualTotalAmount || w.totalAmount || w.amount || 0);
                });
            } else {
                boqInstSum += Number(item.actualTotalAmount || item.totalAmount || 0);
            }
        });

        (nonBoqDeclarations || []).forEach(item => {
            const workers = item.employeeWorkers || [];
            if (workers.length > 0) {
                workers.forEach(w => {
                    nonBoqInstSum += Number(w.actualTotalAmount || w.totalAmount || w.amount || 0);
                });
            } else {
                nonBoqInstSum += Number(item.actualTotalAmount || item.totalAmount || 0);
            }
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

                    const workers = item.employeeWorkers || [];
                    if (workers.length > 0) {
                        workers.forEach(w => {
                            dailyBoqInst += Number(w.actualTotalAmount || w.totalAmount || w.amount || 0);
                        });
                    } else {
                        dailyBoqInst += Number(item.actualTotalAmount || item.totalAmount || 0);
                    }
                }
            });

            (nonBoqDeclarations || []).forEach(item => {
                if (getDeclDateStr(item.declarationDate) === dStr) {
                    const workers = item.employeeWorkers || [];
                    if (workers.length > 0) {
                        workers.forEach(w => {
                            dailyNonBoqInst += Number(w.actualTotalAmount || w.totalAmount || w.amount || 0);
                        });
                    } else {
                        dailyNonBoqInst += Number(item.actualTotalAmount || item.totalAmount || 0);
                    }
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

    return (
        <Flex gap={16} vertical style={{ width: '100%' }}>
            {/* FILTER CARD */}
            <Card
                size="small"
                title={
                    <Flex align="center" gap={8} style={{ padding: '12px 0' }}>
                        <FilterOutlined style={{ fontSize: 20, }} />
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
                            />
                        </Form.Item>
                    </Flex>
                </Form>
            </Card>

            {/* 4 CARDS */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                    gap: '16px',
                    width: '100%',
                }}
            >
                <CardSummary
                    title="Trị giá BOQ"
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
                <Flex align="center" gap={12} style={{ padding: '4px 0' }}>
                    <div
                        style={{
                            color: 'white',
                            backgroundColor: color,
                            borderRadius: '10px',
                            width: 42,
                            height: 42,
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
                    subtext: `Dự án: ${selectedProjectName ? selectedProjectName.toUpperCase() : 'TẤT CẢ DỰ ÁN'})`,
                    left: 'left',
                    top: 10,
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
                    top: 10,
                    right: 10,
                    icon: 'rect',
                    itemWidth: 12,
                    itemHeight: 12,
                    itemGap: 16,
                    textStyle: { color: '#434343', fontSize: 12, fontWeight: 500 },
                    data: [
                        'Tổng Sản Lượng Lắp Đặt BOQ Quy Tiền',
                        'PUN Lắp Đặt (BOQ)',
                        'PUN Phát Sinh (NON-BOQ)',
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
                        name: 'Giá Trị PUN (VNĐ)',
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
                        name: 'Tổng Sản Lượng Quy Tiền (VNĐ)',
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
                        name: 'PUN Lắp Đặt (BOQ)',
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
                        name: 'PUN Phát Sinh (NON-BOQ)',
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
                        name: 'Tổng Sản Lượng Lắp Đặt BOQ Quy Tiền',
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
// RENDER
// =========================================================

ctx.render(<App />);
