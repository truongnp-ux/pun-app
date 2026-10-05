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
    Modal,
    Tag,
    message,
    Tooltip
} = antd;

const {
    ReloadOutlined,
    SyncOutlined,
    FilterOutlined,
    DollarOutlined,
    ProjectOutlined,
    CloudDownloadOutlined,
    EyeOutlined,
} = antdIcons;

const {
    useState,
    useEffect,
    useCallback,
    useRef,
    useMemo,
} = React;

// =========================================================
// CONFIG & COLLECTIONS
// =========================================================

const PROJECT_COLLECTION = 'PUN_Projects';
const UNDECLARED_BOQ_COLLECTION = 'PUN_BOQ_Area_Mapping_Not_Construction_Declaration';
const UNALLOCATED_BOQ_COLLECTION = 'PUN_PUN_Master_Data_App_Not_BOQ_Area_Mapping';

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

const getResponseData = (response) => {
    return response?.data?.data || [];
};

const normalizeId = (val) => {
    if (val === null || val === undefined || val === '') return null;
    if (typeof val === 'object') return val.id ? String(val.id) : null;
    return String(val);
};

// =========================================================
// APP COMPONENT
// =========================================================

const App = () => {
    const [form] = Form.useForm();

    const [projects, setProjects] = useState([]);
    const [projectLoading, setProjectLoading] = useState(false);
    const [dataLoading, setDataLoading] = useState(false);

    const [undeclaredList, setUndeclaredList] = useState([]);
    const [unallocatedList, setUnallocatedList] = useState([]);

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

    // Load Data (Undeclared & Unallocated BOQ)
    const loadData = useCallback(async (filterValues = {}) => {
        const requestId = ++fetchRequestRef.current;
        setDataLoading(true);

        try {
            const { projectId } = filterValues;

            const undeclaredConditions = [];
            const unallocatedConditions = [];

            if (projectId) {
                undeclaredConditions.push({
                    $or: [
                        { idProject: { $eq: Number(projectId) } },
                        { idProject: { $eq: String(projectId) } },
                    ],
                });
                unallocatedConditions.push({
                    $or: [
                        { idProject: { $eq: Number(projectId) } },
                        { idProject: { $eq: String(projectId) } },
                    ],
                });
            }

            const filterUndeclared = undeclaredConditions.length > 0 ? { $and: undeclaredConditions } : {};
            const filterUnallocated = unallocatedConditions.length > 0 ? { $and: unallocatedConditions } : {};

            const fetchUndeclared = async () => {
                try {
                    const res = await ctx.request({
                        url: `${UNDECLARED_BOQ_COLLECTION}:list`,
                        method: 'get',
                        params: {
                            page: 1,
                            pageSize: 50000,
                            fields: ['id', 'idProject', 'projectCode', 'projectName', 'quantity', 'costPrice', 'boqValue', 'unit', 'itemName', 'areaName'],
                            appends: ['project', 'boqAreaMapping', 'boqAreaMapping.area', 'boqAreaMapping.masterDataApp', 'area', 'masterDataApp'],
                            filter: JSON.stringify(filterUndeclared),
                        },
                    });
                    return getResponseData(res);
                } catch (e) {
                    console.warn('Fallback undeclared collection request:', e);
                    const res = await ctx.request({
                        url: `PUN_PUN_BOQ_Area_Mapping_Not_Construction_Declaration:list`,
                        method: 'get',
                        params: {
                            page: 1,
                            pageSize: 50000,
                            fields: ['id', 'idProject', 'projectCode', 'projectName', 'quantity', 'costPrice', 'boqValue', 'unit', 'itemName', 'areaName'],
                            appends: ['project', 'boqAreaMapping', 'boqAreaMapping.area', 'boqAreaMapping.masterDataApp', 'area', 'masterDataApp'],
                            filter: JSON.stringify(filterUndeclared),
                        },
                    });
                    return getResponseData(res);
                }
            };

            const fetchUnallocated = async () => {
                try {
                    const res = await ctx.request({
                        url: `${UNALLOCATED_BOQ_COLLECTION}:list`,
                        method: 'get',
                        params: {
                            page: 1,
                            pageSize: 50000,
                            fields: ['id', 'idProject', 'projectCode', 'projectName', 'remainingQuantity', 'quantity', 'costPrice', 'boqValue', 'unit', 'itemName', 'areaName'],
                            appends: ['project', 'parent', 'processType', 'area'],
                            filter: JSON.stringify(filterUnallocated),
                        },
                    });
                    return getResponseData(res);
                } catch (e) {
                    console.warn('Fallback unallocated collection request:', e);
                    const res = await ctx.request({
                        url: `PUN_Master_Data_App_Not_BOQ_Area_Mapping:list`,
                        method: 'get',
                        params: {
                            page: 1,
                            pageSize: 50000,
                            fields: ['id', 'idProject', 'projectCode', 'projectName', 'remainingQuantity', 'quantity', 'costPrice', 'boqValue', 'unit', 'itemName', 'areaName'],
                            appends: ['project', 'parent', 'processType', 'area'],
                            filter: JSON.stringify(filterUnallocated),
                        },
                    });
                    return getResponseData(res);
                }
            };

            const [uDecData, uAllocData] = await Promise.all([
                fetchUndeclared(),
                fetchUnallocated(),
            ]);

            if (requestId !== fetchRequestRef.current) return;

            setUndeclaredList(uDecData);
            setUnallocatedList(uAllocData);
        } catch (error) {
            console.error('Load remaining BOQ data error:', error);
            if (requestId === fetchRequestRef.current) {
                message.error('Không thể tải dữ liệu sản lượng BOQ còn lại.');
                setUndeclaredList([]);
                setUnallocatedList([]);
            }
        } finally {
            if (requestId === fetchRequestRef.current) {
                setDataLoading(false);
            }
        }
    }, []);

    // Initial Load
    useEffect(() => {
        form.setFieldsValue({
            projectId: null,
        });

        loadProjects();
        loadData({ projectId: null });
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
        const resetValues = {
            projectId: null,
        };
        form.setFieldsValue(resetValues);
        loadData(resetValues);
    };

    const handleRefresh = () => {
        loadData(form.getFieldsValue());
    };

    // Calculate tableData aggregated by project
    const tableData = useMemo(() => {
        const projectMap = new Map();

        const getProjectKey = (pId, code, name) => {
            if (pId) return String(pId);
            if (code) return String(code);
            if (name) return String(name);
            return 'unknown';
        };

        // 1. Process Undeclared BOQ List
        (undeclaredList || []).forEach(item => {
            const rawPId = normalizeId(item.idProject || item.project?.id);
            const rawCode = item.projectCode || item.project?.Project_definition || '';
            const rawName = item.projectName || (typeof item.idProject === 'object' ? item.idProject.Name : '') || item.project?.Name || '';

            const key = getProjectKey(rawPId, rawCode, rawName);

            // Lookup canonical project info from projects state if available
            const matchedProject = projects.find(p => String(p.id) === String(rawPId) || p.Project_definition === rawCode);
            const projectCode = matchedProject?.Project_definition || rawCode || '';
            const projectName = matchedProject?.Name || rawName || (projectCode ? `Dự án ${projectCode}` : 'Dự án chưa xác định');
            const projectId = matchedProject ? String(matchedProject.id) : (rawPId || key);

            const boqVal = (item.boqValue !== null && item.boqValue !== undefined)
                ? Number(item.boqValue || 0)
                : (Number(item.quantity || 0) * Number(item.costPrice || 0));

            if (!projectMap.has(key)) {
                projectMap.set(key, {
                    key,
                    id: projectId,
                    projectCode,
                    projectName,
                    undeclaredBoqValue: 0,
                    unallocatedBoqValue: 0,
                    totalBoqValue: 0,
                });
            }

            const entry = projectMap.get(key);
            entry.undeclaredBoqValue += boqVal;
        });

        // 2. Process Unallocated BOQ List
        (unallocatedList || []).forEach(item => {
            const rawPId = normalizeId(item.idProject || item.project?.id);
            const rawCode = item.projectCode || item.project?.Project_definition || '';
            const rawName = item.projectName || (typeof item.idProject === 'object' ? item.idProject.Name : '') || item.project?.Name || '';

            const key = getProjectKey(rawPId, rawCode, rawName);

            const matchedProject = projects.find(p => String(p.id) === String(rawPId) || p.Project_definition === rawCode);
            const projectCode = matchedProject?.Project_definition || rawCode || '';
            const projectName = matchedProject?.Name || rawName || (projectCode ? `Dự án ${projectCode}` : 'Dự án chưa xác định');
            const projectId = matchedProject ? String(matchedProject.id) : (rawPId || key);

            const boqVal = (item.boqValue !== null && item.boqValue !== undefined)
                ? Number(item.boqValue || 0)
                : (Number(item.remainingQuantity || 0) * Number(item.costPrice || 0));

            if (!projectMap.has(key)) {
                projectMap.set(key, {
                    key,
                    id: projectId,
                    projectCode,
                    projectName,
                    undeclaredBoqValue: 0,
                    unallocatedBoqValue: 0,
                    totalBoqValue: 0,
                });
            }

            const entry = projectMap.get(key);
            entry.unallocatedBoqValue += boqVal;
        });

        // 3. Calculate totalBoqValue & convert map to array
        const result = [];
        projectMap.forEach(entry => {
            entry.totalBoqValue = entry.undeclaredBoqValue + entry.unallocatedBoqValue;
            if (entry.totalBoqValue > 0 || entry.undeclaredBoqValue > 0 || entry.unallocatedBoqValue > 0) {
                result.push(entry);
            }
        });

        // Sort descending by totalBoqValue
        result.sort((a, b) => b.totalBoqValue - a.totalBoqValue);

        return result;
    }, [undeclaredList, unallocatedList, projects]);

    // Calculate total summary metrics
    const { totalBoqValue, totalUndeclaredBoqValue, totalUnallocatedBoqValue } = useMemo(() => {
        let uDecSum = 0;
        let uAllocSum = 0;

        tableData.forEach(item => {
            uDecSum += item.undeclaredBoqValue || 0;
            uAllocSum += item.unallocatedBoqValue || 0;
        });

        return {
            totalBoqValue: uDecSum + uAllocSum,
            totalUndeclaredBoqValue: uDecSum,
            totalUnallocatedBoqValue: uAllocSum,
        };
    }, [tableData]);

    // Selected project name for titles
    const selectedProjectId = Form.useWatch('projectId', form);
    const selectedProjectName = useMemo(() => {
        if (!selectedProjectId) return null;
        const proj = projects.find(p => Number(p.id) === Number(selectedProjectId));
        return proj ? (proj.Name || proj.Project_definition || `Dự án ${selectedProjectId}`) : null;
    }, [selectedProjectId, projects]);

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
                        {/* DỰ ÁN */}
                        <Form.Item
                            name="projectId"
                            label="Dự án"
                            style={{ flex: 1, maxWidth: 350, marginBottom: 0 }}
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

            {/* 2 CARDS & TREEMAP CHART */}
            <Flex justify='space-between' gap={16} wrap style={{ width: '100%' }}>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(1, minmax(280px, 1fr))',
                        gap: '16px',
                        flex: 1,
                    }}
                >
                    <CardSummary
                        title="Tổng trị giá BOQ còn lại"
                        icon={<DollarOutlined style={{ fontSize: 20 }} />}
                        value={formatCurrency(totalBoqValue)}
                        color="#1677ff"
                        bgGradient="linear-gradient(135deg, #e6f4ff 0%, #ffffff 100%)"
                        loading={dataLoading}
                    />
                    <CardSummary
                        title="Trị giá BOQ - Chưa khai báo sản lượng"
                        icon={<DollarOutlined style={{ fontSize: 20 }} />}
                        value={formatCurrency(totalUndeclaredBoqValue)}
                        color="#f3ba00ff"
                        bgGradient="linear-gradient(135deg, #fff3e3ff 0%, #ffffff 100%)"
                        loading={dataLoading}
                    />
                    <CardSummary
                        title="Trị giá BOQ - Chưa phân bổ khu vực"
                        icon={<DollarOutlined style={{ fontSize: 20 }} />}
                        value={formatCurrency(totalUnallocatedBoqValue)}
                        color="#ed0000ff"
                        bgGradient="linear-gradient(135deg, #ffe9e6ff 0%, #ffffff 100%)"
                        loading={dataLoading}
                    />
                </div>
                <Card
                    size="small"
                    style={{ flex: 1.5, minWidth: 320 }}
                >
                    <Spin spinning={dataLoading}>
                        <TreemapChart
                            selectedProjectName={selectedProjectName}
                            tableData={tableData}
                        />
                    </Spin>
                </Card>
            </Flex>

            {/* PRODUCTION TREND CHART CARD (TOP 10 DỰ ÁN) */}
            <Card
                size="small"
                bordered
                style={{ width: '100%', borderRadius: 8 }}
            >
                <Spin spinning={dataLoading}>
                    <ProductionTrendChart
                        selectedProjectName={selectedProjectName}
                        tableData={tableData}
                    />
                </Spin>
            </Card>

            {/* PROJECT PIVOT TABLE COMPONENT */}
            <ProjectPivotTable
                selectedProjectId={selectedProjectId}
                selectedProjectName={selectedProjectName}
                tableData={tableData}
                loading={dataLoading}
                onOpenDetail={handleOpenDetailModal}
            />

            {/* PROJECT DETAIL MODAL */}
            <ProjectDetailModal
                open={detailModalOpen}
                onClose={() => setDetailModalOpen(false)}
                projectRecord={selectedProjectDetail}
                undeclaredList={undeclaredList}
                unallocatedList={unallocatedList}
                projects={projects}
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
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
            }}
        >
            <Spin spinning={loading}>
                <Flex align="center" gap={16} style={{ padding: '12px 8px' }}>
                    <div
                        style={{
                            color: 'white',
                            backgroundColor: color,
                            borderRadius: '10px',
                            width: 44,
                            height: 44,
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
// PRODUCTION TREND HORIZONTAL GROUPED BAR CHART COMPONENT (TOP 10)
// =========================================================

function ProductionTrendChart({ selectedProjectName, tableData }) {
    const chartRef = useRef(null);

    useEffect(() => {
        let chartInstance = null;
        let isMounted = true;

        async function initChart() {
            if (!chartRef.current) return;
            const echarts = await ctx.requireAsync('echarts@5/dist/echarts.min.js');
            if (!isMounted || !chartRef.current) return;

            chartInstance = echarts.getInstanceByDom(chartRef.current) || echarts.init(chartRef.current);

            // Format bar label values (e.g. 5.0B, 600M, 140K)
            const formatBarLabel = (v) => {
                if (!v || v === 0) return '';
                if (v >= 1e9) {
                    const b = v / 1e9;
                    return `${b % 1 === 0 ? `${b}.0` : b.toFixed(1)}B`;
                }
                if (v >= 1e6) {
                    return `${Math.round(v / 1e6)}M`;
                }
                if (v >= 1e3) return `${Math.round(v / 1e3)}K`;
                return `${v}`;
            };

            // Top 10 projects by totalBoqValue
            const top10Projects = (tableData || [])
                .filter(item => item.totalBoqValue > 0)
                .slice(0, 10);

            const projectNames = top10Projects.map((item, index) => `${index + 1}. ${(item.projectName || '').toUpperCase()}`);
            const undeclaredData = top10Projects.map(item => item.undeclaredBoqValue || 0);
            const unallocatedData = top10Projects.map(item => item.unallocatedBoqValue || 0);

            const option = {
                title: {
                    text: 'Top 10 Dự Án Có Trị Giá BOQ Chưa Khai Báo Và Chưa Phân Bổ Cao Nhất',
                    subtext: `Dự án: ${selectedProjectName || 'Top 10 dự án'}`,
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
                    data: ['Trị giá BOQ - Chưa khai báo sản lượng', 'Trị giá BOQ - Chưa phân bổ khu vực'],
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
                series: [
                    {
                        name: 'Trị giá BOQ - Chưa khai báo sản lượng',
                        type: 'bar',
                        stack: 'total',
                        itemStyle: { color: '#f3ba00ff' },
                        label: {
                            show: true,
                            position: 'inside',
                            fontWeight: 'bold',
                            fontSize: 10,
                            color: '#ffffff',
                            formatter: (params) => formatBarLabel(params.value),
                        },
                        data: undeclaredData,
                    },
                    {
                        name: 'Trị giá BOQ - Chưa phân bổ khu vực',
                        type: 'bar',
                        stack: 'total',
                        itemStyle: { color: '#ed0000ff' },
                        label: {
                            show: true,
                            position: 'inside',
                            fontWeight: 'bold',
                            fontSize: 10,
                            color: '#ffffff',
                            formatter: (params) => formatBarLabel(params.value),
                        },
                        data: unallocatedData,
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

        return () => {
            isMounted = false;
            if (chartInstance) {
                chartInstance.dispose();
                chartInstance = null;
            }
        };
    }, [selectedProjectName, tableData]);

    const chartHeight = useMemo(() => {
        const count = Math.min((tableData || []).length, 10);
        return Math.max(380, count * 45 + 110);
    }, [tableData]);

    return <div ref={chartRef} style={{ width: '100%', height: chartHeight }} />;
}

// =========================================================
// TREE MAP CHART COMPONENT
// =========================================================

function TreemapChart({
    selectedProjectName,
    tableData,
}) {
    const chartRef = useRef(null);

    useEffect(() => {
        let chartInstance = null;
        let isMounted = true;

        async function initChart() {
            if (!chartRef.current) return;
            const echarts = await ctx.requireAsync('echarts@5/dist/echarts.min.js');
            if (!isMounted || !chartRef.current) return;

            chartInstance = echarts.getInstanceByDom(chartRef.current) || echarts.init(chartRef.current);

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

            const projectColors = [
                '#1677ff', '#722ed1', '#52c41a', '#fa8c16', '#13c2c2',
                '#eb2f96', '#faad14', '#2f54eb', '#a0d911', '#fa541c',
                '#08979c', '#389e0d', '#d4b106', '#10239e', '#006d75',
            ];

            const getProjectColor = (index) => projectColors[index % projectColors.length];

            const activeProjects = (tableData || []).filter(item => Number(item.totalBoqValue || 0) > 0);
            const MIN_RATIO = 0.04; // mỗi ô tối thiểu chiếm ~4% diện tích
            const totalSum = activeProjects.reduce((s, i) => s + Number(i.totalBoqValue || 0), 0);
            const minValue = totalSum * MIN_RATIO;
            const treemapData = activeProjects.map((item, index) => {
                const realValue = Number(item.totalBoqValue || 0);

                const details = [
                    {
                        name: 'Trị giá BOQ Còn Lại',
                        value: Number(item.totalBoqValue),
                        color: getProjectColor(index),
                    }
                ];

                return {
                    name: `${index + 1}. ` + String(item.projectName || 'Chưa xác định').toUpperCase(),
                    value: Math.max(realValue, minValue),   // dùng để tính diện tích
                    realValue,
                    projectName: item.projectName || '',
                    projectId: item.id || null,
                    totalValue: realValue,
                    details,
                    itemStyle: {
                        color: getProjectColor(index),
                        borderColor: '#ffffff',
                        borderWidth: 3,
                        gapWidth: 3,
                    },
                };
            });

            const option = {
                title: {
                    text: 'Trị Giá BOQ Còn Lại Theo Dự Án',
                    subtext: `Dự án: ${selectedProjectName || 'Tất cả dự án'}`,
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
                            <div style="font-size:14px; font-weight:700; margin-bottom:10px;">
                                ${data.projectName}
                            </div>
                        `;

                        (data.details || []).forEach((item) => {
                            html += `
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:30px; margin-bottom:5px;">
                                    <span>
                                        <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:${item.color}; margin-right:7px;"></span>
                                        ${item.name}
                                    </span>
                                    <strong style="white-space:nowrap;">
                                        ${formatCurrency(item.value)}
                                    </strong>
                                </div>
                            `;
                        });

                        return html;
                    },
                },
                series: [
                    {
                        type: 'treemap',
                        data: treemapData,
                        roam: false,
                        nodeClick: false,
                        breadcrumb: { show: false },
                        left: 20,
                        right: 20,
                        top: 75,
                        bottom: 20,
                        squareRatio: 1.15,
                        label: {
                            show: true,
                            position: 'inside',
                            overflow: 'truncate',
                            formatter: (params) => {
                                const value = Number(params.data?.realValue ?? params.value ?? 0);
                                return `{name|${params.name}}\n{value|${formatCompact(value)}}`;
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

            chartInstance.setOption(option, true);
        }

        initChart();

        const handleResize = () => {
            if (chartInstance) {
                chartInstance.resize();
            }
        };

        window.addEventListener('resize', handleResize);

        return () => {
            isMounted = false;
            if (chartInstance) {
                chartInstance.dispose();
                chartInstance = null;
            }
        };
    }, [selectedProjectName, tableData]);

    const chartHeight = 400;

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
    selectedProjectId,
    selectedProjectName,
    tableData,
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

            const projectText = selectedProjectName || 'Tất cả dự án';

            const headers = [
                'STT',
                'Dự Án',
                'Mã Dự Án',
                'Trị Giá BOQ - Chưa khai báo (VNĐ)',
                'Trị Giá BOQ - Chưa phân bổ (VNĐ)',
                'Tổng Trị Giá BOQ (VNĐ)',
            ];

            const excelRows = [
                ['BÁO CÁO PHÂN LOẠI SẢN LƯỢNG BOQ CÒN LẠI THEO DỰ ÁN'],
                [`Dự án: ${projectText}`],
                [],
                headers,
            ];

            let totalUndeclaredAll = 0;
            let totalUnallocatedAll = 0;
            let totalBoqAll = 0;

            tableData.forEach((row, index) => {
                const uDec = Number(row.undeclaredBoqValue || 0);
                const uAlloc = Number(row.unallocatedBoqValue || 0);
                const tot = Number(row.totalBoqValue || 0);

                totalUndeclaredAll += uDec;
                totalUnallocatedAll += uAlloc;
                totalBoqAll += tot;

                excelRows.push([
                    index + 1,
                    row.projectName,
                    row.projectCode || '',
                    uDec,
                    uAlloc,
                    tot,
                ]);
            });

            // Summary row
            excelRows.push([
                'Tổng cộng',
                '',
                '',
                totalUndeclaredAll,
                totalUnallocatedAll,
                totalBoqAll,
            ]);

            const worksheet = XLSX.utils.aoa_to_sheet(excelRows);

            const colWidths = [
                { wch: 6 },
                { wch: 35 },
                { wch: 20 },
                { wch: 30 },
                { wch: 30 },
                { wch: 30 },
            ];
            worksheet['!cols'] = colWidths;

            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'SẢN LƯỢNG BOQ CÒN LẠI');

            const fileName = `SAN_LUONG_BOQ_CON_LAI_${dayjs().format('DD-MM-YYYY')}_${dayjs().format('HH:mm:ss')}.xlsx`;
            XLSX.writeFile(workbook, fileName);

            message.success('Xuất file Excel thành công!');
        } catch (error) {
            console.error('Export Excel error:', error);
            message.error('Có lỗi xảy ra khi xuất file Excel.');
        } finally {
            setExportLoading(false);
        }
    };

    const columns = useMemo(() => {
        return [
            {
                title: 'STT',
                key: 'stt',
                width: 60,
                align: 'center',
                render: (_, __, index) => (
                    <span style={{ fontSize: 13, color: '#595959', fontWeight: 500 }}>
                        {index + 1}
                    </span>
                ),
            },
            {
                title: 'DỰ ÁN',
                dataIndex: 'projectName',
                key: 'projectName',
                minWidth: 250,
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
                title: 'TRỊ GIÁ BOQ - CHƯA KHAI BÁO (VNĐ)',
                dataIndex: 'undeclaredBoqValue',
                key: 'undeclaredBoqValue',
                align: 'right',
                width: 240,
                render: (val) => (
                    <Typography.Text strong style={{ color: '#f3ba00ff', fontSize: 13 }}>
                        {formatCurrency(val)}
                    </Typography.Text>
                ),
            },
            {
                title: 'TRỊ GIÁ BOQ - CHƯA PHÂN BỔ (VNĐ)',
                dataIndex: 'unallocatedBoqValue',
                key: 'unallocatedBoqValue',
                align: 'right',
                width: 240,
                render: (val) => (
                    <Typography.Text strong style={{ color: '#ed0000ff', fontSize: 13 }}>
                        {formatCurrency(val)}
                    </Typography.Text>
                ),
            },
            {
                title: 'TỔNG TRỊ GIÁ BOQ (VNĐ)',
                dataIndex: 'totalBoqValue',
                key: 'totalBoqValue',
                align: 'right',
                width: 240,
                render: (val) => (
                    <Typography.Text strong style={{ color: '#0168e7ff', fontSize: 13 }}>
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
                    <Tooltip title="Xem chi tiết phân bổ sản lượng còn lại">
                        <Button
                            size="small"
                            type="link"
                            icon={<EyeOutlined />}
                            onClick={() => onOpenDetail && onOpenDetail(record)}
                            style={{ borderRadius: 6, fontSize: 12, fontWeight: 500 }}
                        />
                    </Tooltip>
                ),
            },
        ];
    }, [onOpenDetail]);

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
                                Phân loại sản lượng BOQ còn lại theo dự án
                            </Typography.Title>
                            <Typography.Text type="secondary" style={{ textTransform: 'uppercase' }}>
                                {`Dự án: ${selectedProjectId ? selectedProjectName : 'Tất cả dự án'}`}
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
                </Flex>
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
                    pageSize: 10,
                }}
                size="small"
                bordered
                scroll={{ x: 'max-content' }}
            />
        </Card>
    );
}

// =========================================================
// PROJECT DETAIL MODAL COMPONENT
// =========================================================

function ProjectDetailModal({
    open,
    onClose,
    projectRecord,
    undeclaredList,
    unallocatedList,
    projects = [],
}) {
    const [exportLoading, setExportLoading] = useState(false);

    const detailTableData = useMemo(() => {
        if (!projectRecord) return [];

        const pId = normalizeId(projectRecord.id);
        const pCode = projectRecord.projectCode ? String(projectRecord.projectCode).trim() : '';
        const pName = projectRecord.projectName ? String(projectRecord.projectName).trim() : '';
        const pKey = projectRecord.key ? String(projectRecord.key) : '';

        const getProjectKey = (rawPId, rawCode, rawName) => {
            if (rawPId) return String(rawPId);
            if (rawCode) return String(rawCode);
            if (rawName) return String(rawName);
            return 'unknown';
        };

        const isMatchProject = (item) => {
            const rawPId = normalizeId(item.idProject || item.project?.id);
            const rawCode = item.projectCode || item.project?.Project_definition || '';
            const rawName = item.projectName || (typeof item.idProject === 'object' ? item.idProject?.Name : '') || item.project?.Name || '';

            const itemKey = getProjectKey(rawPId, rawCode, rawName);

            // 1. Direct key match (matches tableData grouping key)
            if (pKey && String(itemKey) === pKey) return true;

            // 2. ID match
            if (pId && rawPId && String(pId) === String(rawPId)) return true;

            // 3. Project code match
            if (pCode && rawCode && pCode === String(rawCode).trim()) return true;

            // 4. Project name match
            if (pName && rawName && pName === String(rawName).trim()) return true;

            // 5. Canonical project match using projects list
            const matchedProject = projects.find(p => String(p.id) === String(rawPId) || p.Project_definition === rawCode);
            if (matchedProject) {
                if (pId && String(matchedProject.id) === String(pId)) return true;
                if (pCode && matchedProject.Project_definition === pCode) return true;
            }

            return false;
        };

        const rows = [];

        // 1. Undeclared items
        (undeclaredList || []).forEach((item, idx) => {
            if (isMatchProject(item)) {
                const qty = Number(item.quantity || 0);
                const cost = Number(item.costPrice || 0);
                const val = (item.boqValue !== null && item.boqValue !== undefined)
                    ? Number(item.boqValue || 0)
                    : (qty * cost);

                const areaName = item.areaName
                    || item.area?.fullName
                    || item.area?.name
                    || item.boqAreaMapping?.area?.fullName
                    || item.boqAreaMapping?.area?.name
                    || item.boqAreaMapping?.areaName
                    || 'Khu vực chưa xác định';
                const itemName = item.itemName || item.boqAreaMapping?.masterDataApp?.itemName || item.masterDataApp?.itemName || 'Hạng mục BOQ';
                const unit = item.unit || item.boqAreaMapping?.masterDataApp?.unit || item.masterDataApp?.unit || '-';

                rows.push({
                    key: `udec_${item.id || idx}`,
                    type: 'CHƯA KHAI BÁO',
                    typeTagColor: 'gold',
                    areaName,
                    itemName,
                    quantity: qty,
                    unit,
                    costPrice: cost,
                    boqValue: val,
                });
            }
        });

        // 2. Unallocated items
        (unallocatedList || []).forEach((item, idx) => {
            if (isMatchProject(item)) {
                const qty = Number(item.remainingQuantity !== undefined && item.remainingQuantity !== null ? item.remainingQuantity : (item.quantity || 0));
                const cost = Number(item.costPrice || 0);
                const val = (item.boqValue !== null && item.boqValue !== undefined)
                    ? Number(item.boqValue || 0)
                    : (qty * cost);

                const areaName = item.areaName
                    || item.area?.fullName
                    || item.area?.name
                    || item.boqAreaMapping?.area?.fullName
                    || item.boqAreaMapping?.areaName
                    || 'Chưa phân bổ KV';
                const itemName = item.itemName || item.parent?.itemName || item.description || 'Hạng mục BOQ';
                const unit = item.unit || item.parent?.unit || '-';

                rows.push({
                    key: `ualloc_${item.id || idx}`,
                    type: 'CHƯA PHÂN BỔ',
                    typeTagColor: 'red',
                    areaName,
                    itemName,
                    quantity: qty,
                    unit,
                    costPrice: cost,
                    boqValue: val,
                });
            }
        });

        return rows;
    }, [projectRecord, undeclaredList, unallocatedList, projects]);

    const modalColumns = useMemo(() => [
        {
            title: 'STT',
            key: 'stt',
            width: 60,
            align: 'center',
            render: (_, __, index) => (
                <span style={{ fontSize: 12, color: '#595959', fontWeight: 500 }}>
                    {index + 1}
                </span>
            ),
        },
        {
            title: 'Phân loại',
            dataIndex: 'type',
            key: 'type',
            width: 180,
            align: 'center',
            render: (val, record) => (
                <Tag color={record.typeTagColor} style={{ borderRadius: 10, padding: '2px 10px', fontWeight: 600, fontSize: 11, margin: 0 }}>
                    {val}
                </Tag>
            ),
        },
        {
            title: 'Khu vực thi công',
            dataIndex: 'areaName',
            key: 'areaName',
            minWidth: 180,
            render: (val) => (
                <Typography.Text style={{ fontSize: 12, color: '#1f1f1f' }}>
                    {val}
                </Typography.Text>
            ),
        },
        {
            title: 'Hạng mục / Công việc',
            dataIndex: 'itemName',
            key: 'itemName',
            minWidth: 220,
            render: (val) => (
                <Typography.Text strong style={{ fontSize: 13, color: '#1f1f1f' }}>
                    {val}
                </Typography.Text>
            ),
        },
        {
            title: 'KL chưa KB/ chưa PB',
            dataIndex: 'quantity',
            key: 'quantity',
            width: 140,
            align: 'center',
            render: (val, record) => (
                <Typography.Text style={{ fontSize: 12, color: '#262626', fontWeight: 500 }}>
                    {`${val} ${record.unit}`}
                </Typography.Text>
            ),
        },
        {
            title: 'Trị giá BOQ (VNĐ)',
            dataIndex: 'boqValue',
            key: 'boqValue',
            align: 'right',
            width: 180,
            fixed: 'right',
            render: (val) => (
                <Typography.Text strong style={{ color: '#1677ff', fontSize: 13 }}>
                    {formatCurrency(val)}
                </Typography.Text>
            ),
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
                'Phân loại',
                'Khu vực thi công',
                'Hạng mục / Công việc',
                'Khối lượng còn lại',
                'Đơn vị tính',
                'Đơn giá BOQ (VNĐ)',
                'Trị giá BOQ (VNĐ)',
            ];

            const excelRows = [
                ['BÁO CÁO CHI TIẾT SẢN LƯỢNG BOQ CÒN LẠI'],
                [`Dự án: ${projectText}`],
                [],
                headers,
            ];

            let totalValSum = 0;

            detailTableData.forEach((row, index) => {
                totalValSum += Number(row.boqValue || 0);
                excelRows.push([
                    index + 1,
                    row.type,
                    row.areaName,
                    row.itemName,
                    row.quantity,
                    row.unit,
                    row.costPrice,
                    row.boqValue,
                ]);
            });

            // Summary row
            excelRows.push([
                'Tổng cộng',
                '',
                '',
                '',
                '',
                '',
                '',
                totalValSum,
            ]);

            const worksheet = XLSX.utils.aoa_to_sheet(excelRows);

            const colWidths = [
                { wch: 6 },
                { wch: 25 },
                { wch: 25 },
                { wch: 35 },
                { wch: 20 },
                { wch: 15 },
                { wch: 20 },
                { wch: 25 },
            ];
            worksheet['!cols'] = colWidths;

            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'CHI TIẾT BOQ CÒN LẠI');

            const fileName = `CHI_TIET_SAN_LUONG_BOQ_CON_LAI_${dayjs().format('DD-MM-YYYY')}_${dayjs().format('HH:mm:ss')}.xlsx`;
            XLSX.writeFile(workbook, fileName);

            message.success('Xuất file Excel thành công!');
        } catch (error) {
            console.error('Export Excel detail error:', error);
            message.error('Có lỗi xảy ra khi xuất file Excel chi tiết.');
        } finally {
            setExportLoading(false);
        }
    };

    return (
        <Modal
            title={
                <Flex align="center" gap={8}>
                    <ProjectOutlined style={{ fontSize: 18, color: '#1677ff' }} />
                    <Typography.Title level={4} style={{ margin: 0 }}>
                        Chi tiết sản lượng BOQ còn lại: {projectRecord?.projectName}
                    </Typography.Title>
                </Flex>
            }
            open={open}
            onCancel={onClose}
            centered
            footer={null}
            width={1200}
            style={{ top: 30 }}
        >
            <Flex align="center" justify="flex-end" style={{ marginBottom: 12 }}>
                <Button
                    icon={<CloudDownloadOutlined />}
                    onClick={handleExportExcelDetail}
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
            <Table
                dataSource={detailTableData}
                columns={modalColumns}
                pagination={{
                    pageSize: 10,
                }}
                size="small"
                bordered
                scroll={{ x: 'max-content' }}
            />
        </Modal>
    );
}

// =========================================================
// RENDER
// =========================================================

ctx.render(<App />);

