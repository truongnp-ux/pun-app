const {
    React,
    antd,
    antdIcons,
    dayjs: ctxDayjs,
} = ctx.libs;

const {
    Form,
    Select,
    Button,
    Flex,
    Card,
    Typography,
    Spin,
    Table,
    Tag,
    message,
} = antd;

const {
    ReloadOutlined,
    SyncOutlined,
    FilterOutlined,
    CrownOutlined,
    DollarOutlined,
    FundOutlined,
    PieChartOutlined,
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
const PAYROLL_PERIOD_COLLECTION = 'PUN_Payroll_Periods';
const SALARY_COLLECTION = 'PUN_Salaries';
const CONSTRUCTION_DECLARATION_COLLECTION = 'PUN_Construction_Declaration';

const PAGE_SIZE = 200;
const SEARCH_DEBOUNCE = 500;

// =========================================================
// DAYJS & HELPERS
// =========================================================

const dayjs = ctxDayjs || window.dayjs;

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

const formatCompactCurrency = (value) => {
    if (value === null || value === undefined || value === '') return '0đ';
    const num = Number(value) || 0;
    if (Math.abs(num) >= 1e9) {
        return `${(num / 1e9).toFixed(1)} tỷ`;
    }
    if (Math.abs(num) >= 1e6) {
        return `${(num / 1e6).toFixed(1)} triệu`;
    }
    return formatCurrency(num);
};

const getResponseData = (response) => {
    return response?.data?.data || [];
};

const getEmployeeName = (record) => {
    if (!record) return '-';
    if (typeof record.employee === 'string') return record.employee;
    if (record.employee && typeof record.employee === 'object') {
        return record.employee.name || record.employee.employeeName || record.employee.fullName || record.employee.label || record.employeeCode || '-';
    }
    return record.employeeName || record.employeeCode || '-';
};

const getEmployeeCode = (record) => {
    if (!record) return '-';
    if (typeof record.employee === 'object' && record.employee?.code) {
        return record.employee.code;
    }
    return record.employeeCode || record.idEmployee || '-';
};

const getProjectCode = (record) => {
    if (!record) return '-';
    if (typeof record.project === 'object' && (record.project?.Project_definition || record.project?.code)) {
        return record.project.Project_definition || record.project.code;
    }
    return record.projectCode || record.idProject || '-';
};

// =========================================================
// APP COMPONENT
// =========================================================

const App = () => {
    const [form] = Form.useForm();

    const [payrollPeriods, setPayrollPeriods] = useState([]);
    const [projects, setProjects] = useState([]);

    const [periodLoading, setPeriodLoading] = useState(false);
    const [projectLoading, setProjectLoading] = useState(false);
    const [dataLoading, setDataLoading] = useState(false);
    const [yearLoading, setYearLoading] = useState(false);

    const [salaries, setSalaries] = useState([]);
    const [boqDeclarations, setBoqDeclarations] = useState([]);
    const [yearSalaries, setYearSalaries] = useState([]);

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

    // Load Payroll Periods
    const loadPayrollPeriods = useCallback(async () => {
        try {
            setPeriodLoading(true);
            const response = await ctx.request({
                url: `${PAYROLL_PERIOD_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: 200,
                    sort: ['-startDate', '-id'],
                    fields: ['id', 'name', 'startDate', 'endDate', 'status'],
                },
            });

            const list = getResponseData(response);
            setPayrollPeriods(list);

            // Determine default payroll period for current month
            const todayStr = dayjs().format('YYYY-MM-DD');
            const currentMonthStr = dayjs().format('YYYY-MM');

            let defaultPeriod = list.find(p => {
                if (!p.startDate || !p.endDate) return false;
                const start = dayjs(p.startDate).format('YYYY-MM-DD');
                const end = dayjs(p.endDate).format('YYYY-MM-DD');
                return todayStr >= start && todayStr <= end;
            });

            if (!defaultPeriod) {
                defaultPeriod = list.find(p => p.startDate && dayjs(p.startDate).format('YYYY-MM') === currentMonthStr);
            }

            if (!defaultPeriod && list.length > 0) {
                defaultPeriod = list[0];
            }

            if (defaultPeriod) {
                form.setFieldsValue({ payrollPeriodId: defaultPeriod.id, projectId: null });
                loadDataForPeriod(defaultPeriod, null);
            }
        } catch (error) {
            console.error('Load payroll periods error:', error);
            message.error('Không thể tải danh sách kỳ lương.');
        } finally {
            setPeriodLoading(false);
        }
    }, [form]);

    // Load Salary Data & BOQ Declarations for selected Payroll Period and Project
    const loadDataForPeriod = useCallback(async (periodObj, projectId) => {
        if (!periodObj) {
            setSalaries([]);
            setBoqDeclarations([]);
            return;
        }

        const periodId = periodObj.id;
        const requestId = ++fetchRequestRef.current;
        setDataLoading(true);

        try {
            // Build filter for PUN_Salaries
            const salaryConditions = [
                {
                    $or: [
                        { idPayrollPeriod: { $eq: Number(periodId) } },
                        { idPayrollPeriod: { $eq: String(periodId) } },
                    ],
                },
            ];
            if (projectId) {
                salaryConditions.push({
                    $or: [
                        { idProject: { $eq: Number(projectId) } },
                        { 'project.id': { $eq: Number(projectId) } },
                    ],
                });
            }

            // Build filter for PUN_Construction_Declaration (Card "TỔNG TRỊ GIÁ BOQ")
            const boqConditions = [];
            if (periodObj.startDate && periodObj.endDate) {
                const startDateStr = dayjs(periodObj.startDate).format('YYYY-MM-DD');
                const endDateStr = dayjs(periodObj.endDate).format('YYYY-MM-DD');
                boqConditions.push({
                    declarationDate: {
                        $dateBetween: [startDateStr, endDateStr],
                    },
                });
            }
            if (projectId) {
                boqConditions.push({
                    $or: [
                        { 'masterDataApp.idProject': { $eq: Number(projectId) } },
                        { idProject: { $eq: Number(projectId) } },
                    ],
                });
            }

            const [salariesRes, boqRes] = await Promise.all([
                ctx.request({
                    url: `${SALARY_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: 5000,
                        sort: ['-totalOutputValue'],
                        filter: JSON.stringify({ $and: salaryConditions }),
                        fields: [
                            'id',
                            'idPayrollPeriod',
                            'idEmployee',
                            'workingDays',
                            'boqSalary',
                            'nonBoqSalary',
                            'totalOutputValue',
                            'productivityBonus',
                            'totalIncome',
                            'position',
                            'skillLevel',
                            'standardSalary',
                            'projectCode',
                            'projectName',
                        ],
                        appends: ['employee', 'payrollPeriod', 'project'],
                    },
                }),
                boqConditions.length > 0 ? ctx.request({
                    url: `${CONSTRUCTION_DECLARATION_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: 50000,
                        fields: ['id', 'declarationDate', 'productionAmount'],
                        appends: ['masterDataApp'],
                        filter: JSON.stringify({ $and: boqConditions }),
                    },
                }) : Promise.resolve({ data: { data: [] } }),
            ]);

            if (requestId !== fetchRequestRef.current) return;

            setSalaries(getResponseData(salariesRes));
            setBoqDeclarations(getResponseData(boqRes));
        } catch (error) {
            console.error('Load data error:', error);
            if (requestId === fetchRequestRef.current) {
                message.error('Không thể tải dữ liệu.');
                setSalaries([]);
                setBoqDeclarations([]);
            }
        } finally {
            if (requestId === fetchRequestRef.current) {
                setDataLoading(false);
            }
        }
    }, []);

    // Load 12-month Salaries for Current Year (independent of selected filter)
    const loadYearSalaries = useCallback(async () => {
        setYearLoading(true);
        try {
            const response = await ctx.request({
                url: `${SALARY_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: 50000,
                    sort: ['-id'],
                    fields: [
                        'id',
                        'idPayrollPeriod',
                        'totalOutputValue',
                        'totalIncome',
                        'boqSalary',
                        'nonBoqSalary',
                    ],
                    appends: ['payrollPeriod'],
                },
            });
            setYearSalaries(getResponseData(response));
        } catch (error) {
            console.error('Load year salaries error:', error);
            setYearSalaries([]);
        } finally {
            setYearLoading(false);
        }
    }, []);

    // Initial Load
    useEffect(() => {
        loadProjects();
        loadPayrollPeriods();
        loadYearSalaries();
    }, [loadProjects, loadPayrollPeriods, loadYearSalaries]);

    const handleProjectSearch = (value) => {
        if (projectSearchTimerRef.current) {
            clearTimeout(projectSearchTimerRef.current);
        }
        projectSearchTimerRef.current = setTimeout(() => {
            loadProjects(value);
        }, SEARCH_DEBOUNCE);
    };

    const handleValuesChange = (_, allValues) => {
        const { payrollPeriodId, projectId } = allValues;
        const periodObj = payrollPeriods.find(p => String(p.id) === String(payrollPeriodId));
        if (periodObj) {
            loadDataForPeriod(periodObj, projectId);
        }
    };

    const handleReset = () => {
        const todayStr = dayjs().format('YYYY-MM-DD');
        const currentMonthStr = dayjs().format('YYYY-MM');

        let defaultPeriod = payrollPeriods.find(p => {
            if (!p.startDate || !p.endDate) return false;
            const start = dayjs(p.startDate).format('YYYY-MM-DD');
            const end = dayjs(p.endDate).format('YYYY-MM-DD');
            return todayStr >= start && todayStr <= end;
        });

        if (!defaultPeriod) {
            defaultPeriod = payrollPeriods.find(p => p.startDate && dayjs(p.startDate).format('YYYY-MM') === currentMonthStr);
        }

        if (!defaultPeriod && payrollPeriods.length > 0) {
            defaultPeriod = payrollPeriods[0];
        }

        if (defaultPeriod) {
            form.setFieldsValue({ payrollPeriodId: defaultPeriod.id, projectId: null });
            loadDataForPeriod(defaultPeriod, null);
        }
    };

    const handleRefresh = () => {
        const { payrollPeriodId, projectId } = form.getFieldsValue();
        const periodObj = payrollPeriods.find(p => String(p.id) === String(payrollPeriodId));
        if (periodObj) {
            loadDataForPeriod(periodObj, projectId);
        }
        loadYearSalaries();
    };

    // Total BOQ Value from PUN_Construction_Declaration
    const totalBoqValue = useMemo(() => {
        let sum = 0;
        (boqDeclarations || []).forEach(item => {
            sum += Number(item.productionAmount || 0);
        });
        return sum;
    }, [boqDeclarations]);

    // Calculate aggregated metrics over ALL PUN_Salaries matching current filters
    const {
        top1Worker,
        totalBoqInstallation,
        totalNonBoqInstallation,
        totalInstallationValue,
        totalSalaryCost,
        avgOutputPerWorker,
    } = useMemo(() => {
        const sorted = [...(salaries || [])].sort((a, b) => Number(b.totalOutputValue || 0) - Number(a.totalOutputValue || 0));
        const top1 = sorted[0] || null;

        let boqInstSum = 0;
        let nonBoqInstSum = 0;
        let outputValSum = 0;
        let salaryCostSum = 0;

        (salaries || []).forEach(item => {
            boqInstSum += Number(item.boqSalary || 0);
            nonBoqInstSum += Number(item.nonBoqSalary || 0);
            outputValSum += Number(item.totalOutputValue || 0);
            salaryCostSum += Number(item.totalIncome || 0);
        });

        const workerCount = salaries.length;
        const avgOutput = workerCount > 0 ? outputValSum / workerCount : 0;

        return {
            top1Worker: top1,
            totalBoqInstallation: boqInstSum,
            totalNonBoqInstallation: nonBoqInstSum,
            totalInstallationValue: outputValSum,
            totalSalaryCost: salaryCostSum,
            avgOutputPerWorker: avgOutput,
        };
    }, [salaries]);

    // Process 12 Months data for Chart 1
    const yearChartData = useMemo(() => {
        const currentYear = dayjs().year();
        const outputSeries = Array(12).fill(0);
        const salarySeries = Array(12).fill(0);

        // Map period IDs to month (0 to 11)
        const periodMonthMap = {};
        (payrollPeriods || []).forEach(p => {
            if (!p.startDate) return;
            const d = dayjs(p.startDate);
            if (d.year() === currentYear) {
                periodMonthMap[String(p.id)] = d.month();
            }
        });

        (yearSalaries || []).forEach(item => {
            const periodId = String(item.idPayrollPeriod || item.payrollPeriod?.id || '');
            let monthIdx = periodMonthMap[periodId];

            if (monthIdx === undefined && item.payrollPeriod?.startDate) {
                const d = dayjs(item.payrollPeriod.startDate);
                if (d.year() === currentYear) {
                    monthIdx = d.month();
                }
            }

            if (monthIdx !== undefined && monthIdx >= 0 && monthIdx < 12) {
                outputSeries[monthIdx] += Number(item.totalOutputValue || 0);
                salarySeries[monthIdx] += Number(item.totalIncome || 0);
            }
        });

        return { outputSeries, salarySeries };
    }, [payrollPeriods, yearSalaries]);

    // Selected period display name
    const selectedPeriodId = Form.useWatch('payrollPeriodId', form);
    const selectedPeriodObj = useMemo(() => {
        return payrollPeriods.find(p => String(p.id) === String(selectedPeriodId));
    }, [selectedPeriodId, payrollPeriods]);

    const periodOptions = useMemo(() => {
        return payrollPeriods.map(p => {
            return {
                value: p.id,
                label: p.name,
            };
        });
    }, [payrollPeriods]);

    const projectOptions = useMemo(() => {
        return (projects || []).map(p => ({
            value: p.id,
            label: `${p.Project_definition || ''}${p.Name ? ` - ${p.Name}` : ''}`,
        }));
    }, [projects]);

    return (
        <Flex gap={16} vertical style={{ width: '100%' }}>
            {/* FILTER CARD */}
            <Card
                size="small"
                title={
                    <Flex align="center" gap={8} style={{ padding: '8px 0' }}>
                        <FilterOutlined style={{ fontSize: 18 }} />
                        <Typography.Title level={5} style={{ margin: 0 }} strong>
                            Bộ lọc tìm kiếm
                        </Typography.Title>
                    </Flex>
                }
                extra={
                    <Flex align="center" gap={8} style={{ padding: '8px 0' }}>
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
                        {/* KỲ LƯƠNG */}
                        <Form.Item
                            name="payrollPeriodId"
                            label="Kỳ lương"
                            style={{ flex: 1, maxWidth: 300, marginBottom: 0 }}
                        >
                            <Select
                                placeholder="Chọn kỳ lương"
                                style={{ width: '100%' }}
                                loading={periodLoading}
                                popupMatchSelectWidth={400}
                                options={periodOptions}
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

            {/* TOP CARDS ROW */}
            <Flex gap={12} style={{ width: '100%' }}>
                {/* LEFT 1/4: TOP 1 WORKER */}
                <div style={{ flex: '0 0 25%', maxWidth: '25%' }}>
                    <Top1WorkerCard record={top1Worker} loading={dataLoading} />
                </div>

                {/* RIGHT 3/4: 5 SUMMARY CARDS */}
                <div style={{ flex: 1 }}>
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(2, 1fr)',
                            gap: '12px',
                            height: '100%',
                        }}
                    >
                        <CardSummary
                            title="Tổng trị giá BOQ"
                            value={formatCurrency(totalBoqValue)}
                            subtext="Giá trị BOQ của công trình(Giá giao)"
                            valueColor="#1677ff"
                            loading={dataLoading}
                        />
                        <CardSummary
                            title="Tổng chi phí lương trong kỳ"
                            value={formatCurrency(totalSalaryCost)}
                            subtext="Thu nhập thực tế công nhân"
                            valueColor="#52c41a"
                            loading={dataLoading}
                        />
                        <CardSummary
                            title="Tổng trị giá BOQ"
                            value={formatCurrency(totalBoqInstallation)}
                            subtext="Chi phí khoán BOQ"
                            valueColor="#722ed1"
                            loading={dataLoading}
                        />
                        <CardSummary
                            title="Tổng trị giá Non-BOQ"
                            value={formatCurrency(totalNonBoqInstallation)}
                            subtext="Chi phí phát sinh ngoài"
                            valueColor="#fa8c16"
                            loading={dataLoading}
                        />
                        {/* <CardSummary
                            title="TRỊ GIÁ BÌNH QUÂN TẠO RA / NGƯỜI"
                            value={formatCurrency(avgOutputPerWorker)}
                            subtext="Tổng GT tạo ra ÷ Số lượng công nhân"
                            valueColor="#13c2c2"
                            loading={dataLoading}
                        /> */}
                    </div>
                </div>
            </Flex>

            {/* CHARTS ROW (SIDE-BY-SIDE) */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', width: '100%' }}>
                <SalaryVsOutputYearChart yearData={yearChartData} loading={yearLoading} />

                <BoqVsNonBoqChart
                    totalBoqInstallation={totalBoqInstallation}
                    totalNonBoqInstallation={totalNonBoqInstallation}
                    loading={dataLoading}
                />
            </div>

            {/* TABLE (TOP 3 WORKERS BY TOTAL OUTPUT VALUE) */}
            <TopWorkersTable
                salaries={salaries}
                selectedPeriodName={selectedPeriodObj?.name}
                loading={dataLoading}
            />
        </Flex>
    );
};

// =========================================================
// CARD SUMMARY COMPONENT
// =========================================================

const CardSummary = ({ title, value, subtext, valueColor = '#1f1f1f', loading }) => {
    return (
        <Card
            size="small"
            style={{
                borderRadius: 8,
                height: '100%',
                boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
            }}
        >
            <Spin spinning={loading}>
                <Flex vertical gap={4} justify="space-between" style={{ height: '100%', minHeight: 75 }}>
                    <Typography.Title level={5} style={{ margin: 0 }}>
                        {title}
                    </Typography.Title>
                    <Typography.Title level={3} style={{ margin: 0, fontWeight: 800, color: valueColor, fontSize: 20 }}>
                        {value}
                    </Typography.Title>
                    <Typography.Text type="secondary" style={{ fontSize: 11, color: '#8c8c8c' }}>
                        {subtext}
                    </Typography.Text>
                </Flex>
            </Spin>
        </Card>
    );
};

// =========================================================
// TOP 1 WORKER CARD COMPONENT
// =========================================================

const Top1WorkerCard = ({ record, loading }) => {
    const name = getEmployeeName(record);
    const outputVal = record?.totalOutputValue || 0;

    return (
        <Card
            size="small"
            style={{
                borderRadius: 8,
                height: '100%',
                background: 'linear-gradient(135deg, #fffbe6 0%, #fff1b8 100%)',
                border: '1px solid #ffe58f',
                boxShadow: '0 2px 6px rgba(250, 173, 20, 0.15)',
            }}
        >
            <Spin spinning={loading}>
                <Flex vertical gap={4} justify="space-between" style={{ height: '100%', minHeight: 75 }}>
                    <Flex align="center" gap={8}>
                        <div style={{
                            color: '#ffffff',
                            backgroundColor: '#fa8c16',
                            borderRadius: '8px',
                            width: 32,
                            height: 32,
                            justifyContent: 'center',
                            alignItems: 'center',
                            display: 'flex',
                            boxShadow: '0 2px 6px rgba(250, 140, 22, 0.35)',
                            flexShrink: 0,
                        }}>
                            <CrownOutlined style={{ fontSize: 18 }} />
                        </div>
                        <Typography.Text style={{
                            color: '#d46b08',
                            fontSize: 11,
                            fontWeight: 800,
                            textTransform: 'uppercase',
                            letterSpacing: '0.4px'
                        }}>
                            TOP 1 HIỆU SUẤT XUẤT SẮC NHẤT
                        </Typography.Text>
                    </Flex>

                    <Typography.Title level={3} style={{
                        margin: '4px 0 0 0',
                        fontWeight: 800,
                        color: '#873800',
                        fontSize: 18,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                    }}>
                        {record ? name : 'Chưa có dữ liệu'}
                    </Typography.Title>

                    <Typography.Text style={{ color: '#2b6e13', fontWeight: 700, fontSize: 13 }}>
                        Giá trị tạo ra: <span style={{ color: '#389e0d', fontWeight: 800 }}>{formatCurrency(outputVal)}</span>
                    </Typography.Text>
                </Flex>
            </Spin>
        </Card>
    );
};

// =========================================================
// CHART 1: 12-MONTH YEARLY COMPARISON CHART COMPONENT
// =========================================================

function SalaryVsOutputYearChart({ yearData, loading }) {
    const chartRef = useRef(null);

    useEffect(() => {
        let chartInstance = null;
        let isMounted = true;

        async function initChart() {
            if (!chartRef.current) return;
            const echarts = await ctx.requireAsync('echarts@5/dist/echarts.min.js');
            if (!isMounted || !chartRef.current) return;

            chartInstance = echarts.getInstanceByDom(chartRef.current) || echarts.init(chartRef.current);

            const months = Array.from({ length: 12 }, (_, i) => `Tháng ${i + 1}`);

            const outputData = yearData?.outputSeries || Array(12).fill(0);
            const salaryData = yearData?.salarySeries || Array(12).fill(0);

            const formatCompactNumber = (v) => {
                if (!v || v === 0) return '';
                if (v >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
                if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
                if (v >= 1e3) return `${(v / 1e3).toFixed(1)}k`;
                return `${v}`;
            };

            const option = {
                tooltip: {
                    trigger: 'axis',
                    axisPointer: { type: 'shadow' },
                    formatter: (params) => {
                        if (!params || params.length === 0) return '';
                        let res = `<strong>${params[0].name}</strong><br/>`;
                        params.forEach(item => {
                            res += `${item.marker} ${item.seriesName}: <strong>${formatCurrency(item.value)}</strong><br/>`;
                        });
                        return res;
                    },
                },
                legend: {
                    top: 40,
                    left: 'center',
                    icon: 'rect',
                    itemWidth: 12,
                    itemHeight: 12,
                    itemGap: 16,
                    textStyle: { color: '#434343', fontSize: 12, fontWeight: 600 },
                    data: ['Tổng Giá Trị Lắp Đặt Tạo Ra', 'Tổng Quỹ Lương Phải Trả'],
                },
                grid: {
                    left: 50,
                    right: 20,
                    top: 80,
                    bottom: 30,
                    containLabel: true,
                },
                xAxis: {
                    type: 'category',
                    data: months,
                    axisLine: { lineStyle: { color: '#d9d9d9' } },
                    axisTick: { alignWithLabel: true },
                    axisLabel: {
                        color: '#595959',
                        fontSize: 11,
                    },
                },
                yAxis: {
                    type: 'value',
                    axisLine: { show: false },
                    splitLine: { lineStyle: { color: '#f0f0f0', type: 'solid' } },
                    axisLabel: {
                        color: '#8c8c8c',
                        fontSize: 11,
                        formatter: (val) => `${(val / 1e6).toFixed(0)} tr`,
                    },
                },
                series: [
                    {
                        name: 'Tổng Giá Trị Lắp Đặt Tạo Ra',
                        type: 'bar',
                        barWidth: '28%',
                        itemStyle: {
                            color: '#1677ff',
                            borderRadius: [2, 2, 0, 0],
                        },
                        label: {
                            show: true,
                            position: 'top',
                            color: '#1677ff',
                            fontWeight: 'bold',
                            fontSize: 10,
                            formatter: (params) => formatCompactNumber(params.value),
                        },
                        data: outputData,
                    },
                    {
                        name: 'Tổng Quỹ Lương Phải Trả',
                        type: 'bar',
                        barWidth: '28%',
                        itemStyle: {
                            color: '#52c41a',
                            borderRadius: [2, 2, 0, 0],
                        },
                        label: {
                            show: true,
                            position: 'top',
                            color: '#52c41a',
                            fontWeight: 'bold',
                            fontSize: 10,
                            formatter: (params) => formatCompactNumber(params.value),
                        },
                        data: salaryData,
                    },
                ],
            };

            chartInstance.setOption(option, true);
        }

        initChart();

        const handleResize = () => {
            if (chartInstance) chartInstance.resize();
        };

        window.addEventListener('resize', handleResize);
    }, [yearData]);

    return (
        <Card size="small" title={
            <Flex justify='start' align='center' gap={10} style={{ padding: '12px 0' }}>
                <div style={{
                    width: 35,
                    height: 35,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 10,
                    backgroundColor: 'rgba(24, 144, 255, 0.1)',
                }}>
                    <FundOutlined style={{ color: '#1890ff', fontSize: 20 }} />
                </div>
                <Flex vertical>
                    <Typography.Text strong>So sánh Tổng Chi Phí Lương Phải Trả vs Trị Giá Lắp Đặt Tạo Ra</Typography.Text>
                    <Typography.Text type='secondary'>Lấy từ dữ liệu thi công thực tế</Typography.Text>
                </Flex>
            </Flex>
        }
            styles={{
                body: {
                    paddingTop: 0,
                },
            }}
        >
            <Spin spinning={loading}>
                <div ref={chartRef} style={{ width: '100%', height: 350 }} />
            </Spin>
        </Card>
    );
}

// =========================================================
// CHART 2: BOQ vs NON-BOQ DONUT CHART COMPONENT
// =========================================================

function BoqVsNonBoqChart({ totalBoqInstallation, totalNonBoqInstallation, loading }) {
    const chartRef = useRef(null);

    useEffect(() => {
        let chartInstance = null;
        let isMounted = true;

        async function initChart() {
            if (!chartRef.current) return;
            const echarts = await ctx.requireAsync('echarts@5/dist/echarts.min.js');
            if (!isMounted || !chartRef.current) return;

            chartInstance = echarts.getInstanceByDom(chartRef.current) || echarts.init(chartRef.current);

            const boqVal = totalBoqInstallation || 0;
            const nonBoqVal = totalNonBoqInstallation || 0;

            const formatValueText = (val) => {
                if (val >= 1e9) return `${(val / 1e9).toFixed(1)} triệu`;
                if (val >= 1e6) return `${(val / 1e6).toFixed(1)} triệu`;
                return formatCurrency(val);
            };

            const option = {
                tooltip: {
                    trigger: 'item',
                    formatter: (params) => {
                        return `<strong>${params.name}</strong><br/>` +
                            `Giá trị: <strong>${formatCurrency(params.value)}</strong> (${params.percent}%)`;
                    },
                },
                legend: {
                    bottom: 10,
                    left: 'center',
                    icon: 'rect',
                    itemWidth: 12,
                    itemHeight: 12,
                    itemGap: 24,
                    textStyle: { color: '#434343', fontSize: 12, fontWeight: 600 },
                    data: ['Trị Giá Lắp Đặt BOQ', 'Trị Giá Lắp Đặt NON-BOQ'],
                },
                series: [
                    {
                        name: 'Cơ cấu Lương Khoán',
                        type: 'pie',
                        radius: ['42%', '68%'],
                        center: ['50%', '52%'],
                        avoidLabelOverlap: true,
                        itemStyle: {
                            borderRadius: 4,
                            borderColor: '#ffffff',
                            borderWidth: 2,
                        },
                        label: {
                            show: true,
                            position: 'inside',
                            color: '#ffffff',
                            fontWeight: 'bold',
                            fontSize: 11,
                            formatter: (params) => {
                                if (!params.value) return '';
                                return `${formatValueText(params.value)}\n(${params.percent.toFixed(1)}%)`;
                            },
                        },
                        labelLine: {
                            show: false,
                        },
                        data: [
                            {
                                value: boqVal,
                                name: 'Trị Giá Lắp Đặt BOQ',
                                itemStyle: { color: '#722ed1' },
                            },
                            {
                                value: nonBoqVal,
                                name: 'Trị Giá Lắp Đặt NON-BOQ',
                                itemStyle: { color: '#fa8c16' },
                            },
                        ],
                    },
                ],
            };

            chartInstance.setOption(option, true);
        }

        initChart();

        const handleResize = () => {
            if (chartInstance) chartInstance.resize();
        };

        window.addEventListener('resize', handleResize);

    }, [totalBoqInstallation, totalNonBoqInstallation]);

    return (
        <Card
            size='small'
            title={
                <Flex align='center' gap={4} justify='start' style={{ padding: '12px 0px' }}>
                    <div style={{ width: 35, height: 35, borderRadius: 10, backgroundColor: '#ffd4a6ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <PieChartOutlined style={{ fontSize: 20, color: '#e97900ff' }} />
                    </div>
                    <Flex vertical>
                        <Typography.Text strong>Cơ cấu Lương Khoán BOQ vs NON-BOQ</Typography.Text>
                        <Typography.Text type='secondary'>Phân bổ nguồn lương khoán thực hiện tại công trường</Typography.Text>
                    </Flex>
                </Flex>
            }
            styles={{
                body: {
                    padding: 0,
                },
            }}
        >
            <Spin spinning={loading}>
                <div ref={chartRef} style={{ width: '100%', height: 350 }} />
            </Spin>
        </Card>
    );
}

// =========================================================
// TOP WORKERS TABLE COMPONENT (TOP 3 BY TOTAL OUTPUT VALUE)
// =========================================================

function TopWorkersTable({ salaries, selectedPeriodName, loading }) {
    const top3Salaries = useMemo(() => {
        const sorted = [...(salaries || [])].sort((a, b) => Number(b.totalOutputValue || 0) - Number(a.totalOutputValue || 0));
        return sorted;
    }, [salaries]);

    const columns = useMemo(() => [
        {
            title: 'XẾP HẠNG',
            key: 'rank',
            align: 'center',
            width: 80,
            render: (_, __, index) => {
                const ranks = [
                    { emoji: '🥇', bg: '#fffbe6', border: '#ffe58f', text: '#d46b08' }, // Top 1: Vàng
                    { emoji: '🥈', bg: '#f5f5f5', border: '#d9d9d9', text: '#595959' }, // Top 2: Bạc
                    { emoji: '🥉', bg: '#fff7e6', border: '#ffd591', text: '#d46b08' }, // Top 3: Đồng
                ];

                const currentRank = ranks[index] || null;

                return (
                    <div
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 2,
                            padding: '2px 8px',
                            minWidth: 42,
                            height: 26,
                            borderRadius: 13,
                            background: currentRank?.bg || '#d9d9d9',
                            border: `1px solid ${currentRank?.border || '#b5b5b5ff'}`,
                            color: currentRank?.text || 'rgba(61, 61, 61, 1)',
                            fontWeight: 800,
                            fontSize: 12,
                            lineHeight: 1,
                        }}
                    >
                        <span style={{ fontSize: 13 }}>{currentRank?.emoji}</span>
                        <span>{index + 1}</span>
                    </div>
                );
            }
        },
        {
            title: 'TÊN NHÂN VIÊN',
            key: 'employeeName',
            minWidth: 150,
            fixed: 'left',
            render: (_, record) => (
                <Flex vertical>
                    <Typography.Text strong style={{ fontSize: 13, color: '#1f1f1f' }}>
                        {getEmployeeName(record)}
                    </Typography.Text>
                    <Typography.Text type="secondary">
                        {record.employeeCode}
                    </Typography.Text>
                </Flex>
            ),
        },
        {
            title: 'CHỨC VỤ',
            key: 'position',
            align: 'center',
            width: 110,
            render: (_, record) => (
                <Tag color="blue">
                    {record.position || 'CÔNG NHÂN'}
                </Tag>
            ),
        },
        {
            title: 'TAY NGHỀ',
            key: 'skillLevel',
            align: 'center',
            width: 100,
            render: (_, record) => (
                <Tag color={record.skillLevel === 'THỢ' ? 'blue' : 'default'}>
                    {record.skillLevel || 'THỢ'}
                </Tag>
            ),
        },
        {
            title: 'NGÀY CÔNG',
            key: 'workingDays',
            align: 'right',
            width: 110,
            render: (_, record) => (
                <Typography.Text strong style={{ fontSize: 13, color: '#1f1f1f' }}>
                    {Number(record.workingDays || 0).toFixed(2)}
                </Typography.Text>
            ),
        },
        {
            title: 'TRỊ GIÁ LẮP ĐẶT BOQ',
            key: 'boqSalary',
            align: 'right',
            width: 160,
            render: (_, record) => (
                <span style={{ fontSize: 13, color: '#434343' }}>
                    {formatCurrency(record.boqSalary)}
                </span>
            ),
        },
        {
            title: 'TRỊ GIÁ LẮP ĐẶT NON-BOQ',
            key: 'nonBoqSalary',
            align: 'right',
            width: 180,
            render: (_, record) => (
                <span style={{ fontSize: 13, color: '#434343' }}>
                    {formatCurrency(record.nonBoqSalary)}
                </span>
            ),
        },
        {
            title: 'GIÁ TRỊ TẠO RA',
            key: 'totalOutputValue',
            align: 'right',
            width: 160,
            render: (_, record) => (
                <Typography.Text strong style={{ color: '#722ed1', fontSize: 13 }}>
                    {formatCurrency(record.totalOutputValue)}
                </Typography.Text>
            ),
        },
        {
            title: 'LƯƠNG CHUẨN',
            key: 'standardSalary',
            align: 'right',
            width: 130,
            render: (_, record) => (
                <span style={{ fontSize: 13, color: '#595959' }}>
                    {formatCurrency(record.standardSalary)}
                </span>
            ),
        },
        {
            title: 'GT VƯỢT NS',
            key: 'productivityBonus',
            align: 'right',
            width: 140,
            render: (_, record) => (
                <Typography.Text strong style={{ color: '#52c41a', fontSize: 13 }}>
                    +{formatCurrency(record.productivityBonus || 0).replace('đ', '').trim()}
                </Typography.Text>
            ),
        },
        {
            title: 'THU NHẬP SAU THƯỞNG',
            key: 'totalIncome',
            align: 'right',
            width: 160,
            fixed: 'right',
            render: (_, record) => (
                <Typography.Text strong style={{ color: '#52c41a', fontSize: 13 }}>
                    {formatCurrency(record.totalIncome)}
                </Typography.Text>
            ),
        },
    ], []);

    return (
        <Card
            title={
                <Flex align="center" gap={4} style={{ padding: '12px 0' }}>
                    <div style={{
                        width: 35,
                        height: 35,
                        borderRadius: 10,
                        backgroundColor: '#fdb100ff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: 12,
                    }}>
                        <DollarOutlined style={{ fontSize: 24, color: '#fff' }} />
                    </div>
                    <Flex vertical>
                        <Typography.Title level={5} style={{ margin: 0 }}>
                            Bảng thống kê chi tiết lương khoán và thu nhập công nhân
                        </Typography.Title>
                        <Typography.Text type="secondary">
                            {selectedPeriodName ? `${selectedPeriodName.toUpperCase()}` : ''}
                        </Typography.Text>
                    </Flex>
                </Flex>
            }
        >
            <Table
                dataSource={top3Salaries}
                columns={columns}
                loading={loading}
                pagination={{
                    pageSize: 10,
                    showSizeChanger: true,
                    showTotal: (total) => `Total ${total} items`,
                }}
                size="small"
                bordered
                rowKey="id"
                scroll={{ x: 'max-content' }}
            />
        </Card>
    );
}

// =========================================================
// RENDER
// =========================================================

ctx.render(<App />);
