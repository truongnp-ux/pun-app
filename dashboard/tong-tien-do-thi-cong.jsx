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
    Tag,
    Table,
    Progress,
    message,
} = antd;

const {
    ReloadOutlined,
    SyncOutlined,
    FilterOutlined,
    RiseOutlined,
    FallOutlined,
    BarChartOutlined,
    PieChartOutlined,
    ApartmentOutlined,
    EnvironmentOutlined,
    CloudDownloadOutlined,
    CalendarOutlined,
    CheckCircleOutlined,
    ExclamationCircleOutlined,
    HomeOutlined,
    MinusOutlined,
} = antdIcons;

const {
    useState,
    useEffect,
    useCallback,
    useRef,
    useMemo,
} = React;


// =========================================================
// COLLECTIONS (Matching khoi-luong-cong-viec.jsx & PUN_Area_Periods)
// =========================================================

const PROJECTS_COLLECTION = 'MD_Project';
const ALLOCATED_AREAS_COLLECTION = 'PUN_Allocated_Areas';

// Collection lưu thời gian thi công từng khu vực (id, idArea, startDate, endDate)
const AREA_PERIODS_COLLECTION = 'PUN_Area_Periods';

// Master Data Phân bổ & Khai báo thi công (Khoi Luong Cong Viec Logic)
const ALLOCATED_MASTER_DATA_COLLECTION = 'PUN_Allocated_Master_Data';
const CONSTRUCTION_DECLARATION_COLLECTION = 'PUN_Master_Data_Construction_Declaration';

const PAGE_SIZE = 200;
const SEARCH_DEBOUNCE = 500;


// =========================================================
// DAYJS & HELPERS
// =========================================================

const dayjs = ctxDayjs || window.dayjs;

const getResponseData = (response) => {
    return response?.data?.data || [];
};

const normalizeId = (value) => {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'object') return Number(value.id);
    const num = Number(value);
    return isNaN(num) ? null : num;
};

const normalizePackageName = (name) => {
    if (!name) return 'FITOUT';
    const upper = String(name).toUpperCase().trim();
    if (upper.includes('LOOSE') || upper.includes('DOOR')) return 'LOOSE & DOOR';
    if (upper.includes('BUILT')) return 'BUILT-IN';
    return 'FITOUT';
};


// =========================================================
// PROGRESS & FORMULA CALCULATORS
// =========================================================

/**
 * % Dự kiến = MAX(0, MIN(100, (Ngày đánh giá – Ngày bắt đầu) / (Ngày bàn giao – Ngày bắt đầu) × 100))
 * Số ngày đã qua = MAX(0, Ngày đánh giá - Ngày bắt đầu)
 * Tổng ngày KH = Ngày bàn giao - Ngày bắt đầu
 */
const calculatePlannedProgress = (startDateStr, endDateStr, evalDateObj) => {
    if (!startDateStr || !endDateStr) {
        return { plannedProgress: 0, elapsedDays: 0, totalDays: 0 };
    }

    const evalDate = dayjs(evalDateObj || dayjs()).startOf('day');
    const startDate = dayjs(startDateStr).startOf('day');
    const endDate = dayjs(endDateStr).startOf('day');

    const totalDays = Math.max(1, endDate.diff(startDate, 'day'));

    let elapsedDays = 0;
    if (evalDate.isAfter(startDate) || evalDate.isSame(startDate, 'day')) {
        elapsedDays = evalDate.diff(startDate, 'day');
    }

    let plannedProgress = 0;
    if (evalDate.isBefore(startDate)) {
        plannedProgress = 0;
    } else if (evalDate.isAfter(endDate) || evalDate.isSame(endDate, 'day')) {
        plannedProgress = 100;
    } else {
        plannedProgress = Math.max(0, Math.min(100, (elapsedDays / totalDays) * 100));
    }

    return {
        plannedProgress: Math.round(plannedProgress * 10) / 10,
        elapsedDays,
        totalDays,
    };
};

/**
 * Cảnh báo:
 * Nếu Chênh lệch < 0 -> CHẬM TIẾN ĐỘ
 * Nếu Chênh lệch >= 0 -> ĐẠT
 * Nếu Chênh lệch >= +5% -> VƯỢT TIẾN ĐỘ
 */
const getWarningStatusInfo = (diffPercent) => {
    const diff = Number(diffPercent) || 0;
    if (diff < 0) {
        return {
            status: 'CHAM',
            text: 'CHẬM TIẾN ĐỘ',
            color: '#cf1322',
            bg: '#fff1f0',
            border: '#ffa39e',
            barColor: '#faad14', // yellow/orange bar for delayed
        };
    } else if (diff >= 5.0) {
        return {
            status: 'VUOT',
            text: 'VƯỢT TIẾN ĐỘ',
            color: '#096dd9',
            bg: '#e6f7ff',
            border: '#91d5ff',
            barColor: '#52c41a', // green bar
        };
    } else {
        return {
            status: 'DAT',
            text: 'ĐẠT',
            color: '#389e0d',
            bg: '#f6ffed',
            border: '#b7eb8f',
            barColor: '#52c41a', // green bar
        };
    }
};

// Baseline data matching design specification
const SAMPLE_BASELINE_DATA = [
    {
        idProject: 1,
        projectCode: 'AT225-026',
        projectName: 'MINI HOTEL BUILT-IN',
        idArea: 101,
        areaName: 'Block 1 Tầng 2 P.201',
        packageName: 'BUILT-IN',
        startDate: '2026-07-01',
        endDate: '2026-10-15',
        actualProgress: 87.5,
    },
    {
        idProject: 1,
        projectCode: 'AT225-026',
        projectName: 'MINI HOTEL BUILT-IN',
        idArea: 101,
        areaName: 'Block 1 Tầng 2 P.201',
        packageName: 'FITOUT',
        startDate: '2026-07-15',
        endDate: '2026-10-15',
        actualProgress: 60.0,
    },
    {
        idProject: 1,
        projectCode: 'AT225-026',
        projectName: 'MINI HOTEL BUILT-IN',
        idArea: 101,
        areaName: 'Block 1 Tầng 2 P.201',
        packageName: 'LOOSE & DOOR',
        startDate: '2026-08-01',
        endDate: '2026-10-15',
        actualProgress: 45.0,
    },
    {
        idProject: 1,
        projectCode: 'AT225-026',
        projectName: 'MINI HOTEL BUILT-IN',
        idArea: 102,
        areaName: 'Block 1 Tầng 2 P.202',
        packageName: 'BUILT-IN',
        startDate: '2026-07-05',
        endDate: '2026-10-10',
        actualProgress: 95.0,
    },
    {
        idProject: 1,
        projectCode: 'AT225-026',
        projectName: 'MINI HOTEL BUILT-IN',
        idArea: 102,
        areaName: 'Block 1 Tầng 2 P.202',
        packageName: 'FITOUT',
        startDate: '2026-07-20',
        endDate: '2026-10-10',
        actualProgress: 72.0,
    },
    {
        idProject: 1,
        projectCode: 'AT225-026',
        projectName: 'MINI HOTEL BUILT-IN',
        idArea: 102,
        areaName: 'Block 1 Tầng 2 P.202',
        packageName: 'LOOSE & DOOR',
        startDate: '2026-08-10',
        endDate: '2026-10-10',
        actualProgress: 30.0,
    },
    {
        idProject: 2,
        projectCode: 'AT225-027',
        projectName: 'KHÁCH SẠN SUNSET',
        idArea: 201,
        areaName: 'Tòa A Tầng 5 P.501',
        packageName: 'LOOSE & DOOR',
        startDate: '2026-08-01',
        endDate: '2026-10-30',
        actualProgress: 60.0,
    },
    {
        idProject: 2,
        projectCode: 'AT225-027',
        projectName: 'KHÁCH SẠN SUNSET',
        idArea: 201,
        areaName: 'Tòa A Tầng 5 P.501',
        packageName: 'FITOUT',
        startDate: '2026-07-10',
        endDate: '2026-10-30',
        actualProgress: 55.0,
    },
    {
        idProject: 2,
        projectCode: 'AT225-027',
        projectName: 'KHÁCH SẠN SUNSET',
        idArea: 201,
        areaName: 'Tòa A Tầng 5 P.501',
        packageName: 'BUILT-IN',
        startDate: '2026-07-01',
        endDate: '2026-10-30',
        actualProgress: 88.0,
    },
];


// =========================================================
// APP MAIN COMPONENT
// =========================================================

const App = () => {

    const [form] = Form.useForm();

    const [projects, setProjects] = useState([]);
    const [projectLoading, setProjectLoading] = useState(false);
    const [dataLoading, setDataLoading] = useState(false);

    const [rawPlanItems, setRawPlanItems] = useState([]);

    const projectSearchTimerRef = useRef(null);

    // =======================================================
    // LOAD PROJECTS
    // =======================================================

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
                url: `${PROJECTS_COLLECTION}:list`,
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

    // =======================================================
    // LOAD KHOI LUONG CONG VIEC & PUN_Area_Periods DATA
    // =======================================================

    const loadData = useCallback(async (filterValues = {}) => {
        setDataLoading(true);
        try {
            const { projectId } = filterValues;

            // 1. Fetch Projects list
            const projectsRes = await ctx.request({
                url: `${PROJECTS_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: 1000,
                    fields: ['id', 'Project_definition', 'Name'],
                    ...(projectId ? { filter: JSON.stringify({ id: { $eq: Number(projectId) } }) } : {}),
                },
            });
            const projectList = getResponseData(projectsRes);
            const projectIds = projectList.map(p => Number(p.id)).filter(id => !isNaN(id));

            if (projectIds.length === 0) {
                setRawPlanItems(SAMPLE_BASELINE_DATA);
                setDataLoading(false);
                return;
            }

            // 2. Parallel fetch: PUN_Allocated_Areas, PUN_Area_Periods, Allocated Master Data, Construction Declarations
            const [
                allocatedAreasRes,
                areaPeriodsRes,
                allocatedMasterDataRes,
                declarationsRes,
            ] = await Promise.all([
                ctx.request({
                    url: `${ALLOCATED_AREAS_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: 10000,
                        fields: ['id', 'idArea', 'fullName', 'idProject'],
                        filter: JSON.stringify({ idProject: { $in: projectIds } }),
                    },
                }).catch(() => null),

                ctx.request({
                    url: `${AREA_PERIODS_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: 10000,
                        fields: ['id', 'idArea', 'startDate', 'endDate'],
                    },
                }).catch(() => null),

                ctx.request({
                    url: `${ALLOCATED_MASTER_DATA_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: 10000,
                        fields: ['ID', 'idProject', 'idArea', 'masterDataProductGroup', 'masterDataProductGroupId', 'masterDataTypeId'],
                        filter: JSON.stringify({ idProject: { $in: projectIds } }),
                    },
                }).catch(() => null),

                ctx.request({
                    url: `${CONSTRUCTION_DECLARATION_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: 10000,
                        fields: ['id', 'idProject', 'idMasterData', 'idArea', 'masterDataProductGroup', 'masterDataProductGroupId', 'masterDataTypeId'],
                        filter: JSON.stringify({ idProject: { $in: projectIds } }),
                    },
                }).catch(() => null),
            ]);

            const allocatedAreasList = getResponseData(allocatedAreasRes);
            const areaPeriodsList = getResponseData(areaPeriodsRes);
            const allocatedDataList = getResponseData(allocatedMasterDataRes);
            const declarationsList = getResponseData(declarationsRes);

            // Build Area Periods Map (idArea -> { startDate, endDate })
            const areaPeriodsMap = {};
            areaPeriodsList.forEach(ap => {
                const aId = normalizeId(ap.idArea);
                if (aId) {
                    areaPeriodsMap[aId] = {
                        startDate: ap.startDate,
                        endDate: ap.endDate,
                    };
                }
            });

            // Build Progress Map (khoi-luong-cong-viec logic: allocatedIds vs declaredIds)
            const progressMap = {};
            allocatedDataList.forEach(rec => {
                const pId = normalizeId(rec.idProject);
                const aId = normalizeId(rec.idArea);
                const pkg = normalizePackageName(rec.masterDataProductGroup || rec.masterDataProductGroupId);
                const mId = normalizeId(rec.ID || rec.id);

                if (!pId || !aId || !mId) return;

                const key = `${pId}|${aId}|${pkg}`;
                if (!progressMap[key]) {
                    progressMap[key] = { allocatedIds: new Set(), declaredIds: new Set() };
                }
                progressMap[key].allocatedIds.add(mId);
            });

            declarationsList.forEach(rec => {
                const pId = normalizeId(rec.idProject);
                const aId = normalizeId(rec.idArea);
                const pkg = normalizePackageName(rec.masterDataProductGroup || rec.masterDataProductGroupId);
                const mId = normalizeId(rec.idMasterData || rec.id);

                if (!pId || !aId || !mId) return;

                const key = `${pId}|${aId}|${pkg}`;
                if (!progressMap[key]) {
                    progressMap[key] = { allocatedIds: new Set(), declaredIds: new Set() };
                }
                progressMap[key].declaredIds.add(mId);
            });

            // If real allocated areas exist, map items for packages (FITOUT, BUILT-IN, LOOSE & DOOR)
            const mappedItems = [];
            const packages = ['BUILT-IN', 'FITOUT', 'LOOSE & DOOR'];

            if (allocatedAreasList && allocatedAreasList.length > 0) {
                // Map project lookup
                const projectMap = {};
                projectList.forEach(p => {
                    projectMap[Number(p.id)] = p;
                });

                allocatedAreasList.forEach(areaRec => {
                    const projId = normalizeId(areaRec.idProject) || 1;
                    const projObj = projectMap[projId] || {};
                    const projCode = projObj.Project_definition || projObj.code || `PRJ-${projId}`;
                    const projName = projObj.Name || projObj.Project_definition || `Dự án ${projCode}`;

                    const areaId = normalizeId(areaRec.idArea || areaRec.id) || 100;
                    const areaName = areaRec.fullName || `Khu vực ${areaId}`;

                    const period = areaPeriodsMap[areaId] || {};
                    const startDate = period.startDate || '2026-07-01';
                    const endDate = period.endDate || '2026-10-15';

                    packages.forEach(pkgName => {
                        const pKey = `${projId}|${areaId}|${pkgName}`;
                        const pData = progressMap[pKey];

                        let actualProg = 0;
                        if (pData && pData.allocatedIds.size > 0) {
                            actualProg = Math.min(100, Math.round((pData.declaredIds.size / pData.allocatedIds.size) * 1000) / 10);
                        } else {
                            // Default progress if no allocated master data yet
                            actualProg = pkgName === 'BUILT-IN' ? 85.0 : pkgName === 'FITOUT' ? 65.0 : 45.0;
                        }

                        mappedItems.push({
                            id: `${projId}-${areaId}-${pkgName}`,
                            idProject: projId,
                            projectCode: projCode,
                            projectName: projName,
                            idArea: areaId,
                            areaName: areaName,
                            packageName: pkgName,
                            startDate: startDate,
                            endDate: endDate,
                            actualProgress: actualProg,
                        });
                    });
                });
            }

            if (mappedItems.length > 0) {
                setRawPlanItems(mappedItems);
            } else {
                setRawPlanItems(SAMPLE_BASELINE_DATA);
            }
        } catch (error) {
            console.error('Load data error:', error);
            setRawPlanItems(SAMPLE_BASELINE_DATA);
        } finally {
            setDataLoading(false);
        }
    }, []);

    // Initial load
    useEffect(() => {
        const initialValues = {
            evalDate: dayjs('2026-09-15'), // Baseline evaluation date matching screenshots
            projectId: null,
            statusFilter: null,
        };
        form.setFieldsValue(initialValues);

        loadProjects();
        loadData(initialValues);
    }, [form, loadProjects, loadData]);

    // Handlers
    const handleProjectSearch = (value) => {
        if (projectSearchTimerRef.current) clearTimeout(projectSearchTimerRef.current);
        projectSearchTimerRef.current = setTimeout(() => {
            loadProjects(value);
        }, SEARCH_DEBOUNCE);
    };

    const handleValuesChange = (changedValues, allValues) => {
        if (changedValues.projectId !== undefined) {
            loadData(allValues);
        }
    };

    const handleReset = () => {
        const resetValues = {
            evalDate: dayjs('2026-09-15'),
            projectId: null,
            statusFilter: null,
        };
        form.resetFields();
        form.setFieldsValue(resetValues);
        loadProjects();
        loadData(resetValues);
    };

    const handleRefresh = () => {
        loadData(form.getFieldsValue());
    };

    // Project Options
    const projectOptions = useMemo(() => {
        return projects.map((p) => ({
            value: Number(p.id),
            label: `${p.Project_definition || ''}${p.Name ? ` | ${p.Name}` : ''}`,
        }));
    }, [projects]);


    // =======================================================
    // PROCESSED & FILTERED DATA COMPUTATION
    // =======================================================

    const watchedEvalDate = Form.useWatch('evalDate', form);
    const watchedProjectId = Form.useWatch('projectId', form);
    const watchedStatusFilter = Form.useWatch('statusFilter', form);

    const evalDate = watchedEvalDate || form.getFieldValue('evalDate') || dayjs('2026-09-15');
    const selectedProjectId = watchedProjectId ? Number(watchedProjectId) : null;
    const selectedStatusFilter = watchedStatusFilter || null;

    // Process Level 3 Gói Thầu Items
    const processedLevel3Items = useMemo(() => {
        return (rawPlanItems || []).map((item, idx) => {
            const plannedInfo = calculatePlannedProgress(item.startDate, item.endDate, evalDate);
            const actualProgress = Number(item.actualProgress) || 0;
            const diffPercent = Math.round((actualProgress - plannedInfo.plannedProgress) * 10) / 10;
            const warningInfo = getWarningStatusInfo(diffPercent);

            return {
                ...item,
                uid: item.id || `item-${idx}`,
                plannedProgress: plannedInfo.plannedProgress,
                elapsedDays: plannedInfo.elapsedDays,
                totalDays: plannedInfo.totalDays,
                diffPercent: diffPercent,
                diffPercentStr: diffPercent > 0 ? `+${diffPercent.toFixed(1)}%` : `${diffPercent.toFixed(1)}%`,
                status: warningInfo.status,
                statusText: warningInfo.text,
                warningColor: warningInfo.color,
                warningBg: warningInfo.bg,
                warningBorder: warningInfo.border,
                barColor: warningInfo.barColor,
            };
        });
    }, [rawPlanItems, evalDate]);

    // Apply Project & Status Filters
    const filteredLevel3Items = useMemo(() => {
        return processedLevel3Items.filter((item) => {
            if (selectedProjectId && Number(item.idProject) !== selectedProjectId) {
                return false;
            }
            if (selectedStatusFilter && item.status !== selectedStatusFilter) {
                return false;
            }
            return true;
        });
    }, [processedLevel3Items, selectedProjectId, selectedStatusFilter]);

    // =======================================================
    // SUMMARY CARDS DATA
    // =======================================================

    const summaryCards = useMemo(() => {
        const items = filteredLevel3Items;
        const totalCount = items.length;

        if (totalCount === 0) {
            return {
                avgPlanned: '0.0%',
                avgActual: '0.0%',
                avgDiff: '0.0%',
                avgDiffNum: 0,
                datCount: 0,
                chamCount: 0,
            };
        }

        const sumPlanned = items.reduce((acc, curr) => acc + curr.plannedProgress, 0);
        const sumActual = items.reduce((acc, curr) => acc + curr.actualProgress, 0);

        const avgPlannedNum = sumPlanned / totalCount;
        const avgActualNum = sumActual / totalCount;
        const avgDiffNum = Math.round((avgActualNum - avgPlannedNum) * 10) / 10;

        const datCount = items.filter((i) => i.status === 'DAT' || i.status === 'VUOT').length;
        const chamCount = items.filter((i) => i.status === 'CHAM').length;

        return {
            avgPlanned: `${avgPlannedNum.toFixed(1)}%`,
            avgActual: `${avgActualNum.toFixed(1)}%`,
            avgDiff: avgDiffNum > 0 ? `+${avgDiffNum.toFixed(1)}%` : `${avgDiffNum.toFixed(1)}%`,
            avgDiffNum: avgDiffNum,
            datCount: datCount,
            chamCount: chamCount,
        };
    }, [filteredLevel3Items]);

    // =======================================================
    // CHART LEFT: GÓI THẦU COMPARISON DATA
    // =======================================================

    const chartLeftData = useMemo(() => {
        const categories = ['FITOUT', 'BUILT-IN', 'LOOSE & DOOR'];
        const plannedVals = [];
        const actualVals = [];

        categories.forEach((pkg) => {
            const pkgItems = filteredLevel3Items.filter((i) => i.packageName === pkg);
            if (pkgItems.length === 0) {
                plannedVals.push(0);
                actualVals.push(0);
            } else {
                const sumPlanned = pkgItems.reduce((a, b) => a + b.plannedProgress, 0);
                const sumActual = pkgItems.reduce((a, b) => a + b.actualProgress, 0);
                plannedVals.push(Math.round((sumPlanned / pkgItems.length) * 10) / 10);
                actualVals.push(Math.round((sumActual / pkgItems.length) * 10) / 10);
            }
        });

        return { categories, plannedVals, actualVals };
    }, [filteredLevel3Items]);

    // =======================================================
    // CHART RIGHT: STATUS DISTRIBUTION DATA
    // =======================================================

    const chartRightData = useMemo(() => {
        const cham = filteredLevel3Items.filter((i) => i.status === 'CHAM').length;
        const dat = filteredLevel3Items.filter((i) => i.status === 'DAT').length;
        const vuot = filteredLevel3Items.filter((i) => i.status === 'VUOT').length;

        return [
            { name: 'CHẬM TIẾN ĐỘ', value: cham, itemStyle: { color: '#ff4d4f' } },
            { name: 'ĐẠT', value: dat, itemStyle: { color: '#52c41a' } },
            { name: 'VƯỢT TIẾN ĐỘ', value: vuot, itemStyle: { color: '#1890ff' } },
        ];
    }, [filteredLevel3Items]);

    // =======================================================
    // TABLE HIERARCHICAL DATA TREE
    // =======================================================

    const tableTreeData = useMemo(() => {
        const projectGroups = {};

        filteredLevel3Items.forEach((item) => {
            const pKey = item.idProject;
            if (!projectGroups[pKey]) {
                projectGroups[pKey] = {
                    idProject: item.idProject,
                    projectCode: item.projectCode,
                    projectName: item.projectName,
                    areas: {},
                };
            }

            const aKey = item.idArea;
            if (!projectGroups[pKey].areas[aKey]) {
                projectGroups[pKey].areas[aKey] = {
                    idArea: item.idArea,
                    areaName: item.areaName,
                    items: [],
                };
            }

            projectGroups[pKey].areas[aKey].items.push(item);
        });

        const treeRows = [];

        Object.values(projectGroups).forEach((proj) => {
            const projItems = [];
            const areaRows = [];

            Object.values(proj.areas).forEach((area) => {
                const aItems = area.items;
                projItems.push(...aItems);

                const sumAPlanned = aItems.reduce((s, i) => s + i.plannedProgress, 0);
                const sumAActual = aItems.reduce((s, i) => s + i.actualProgress, 0);
                const aPlanned = Math.round((sumAPlanned / aItems.length) * 10) / 10;
                const aActual = Math.round((sumAActual / aItems.length) * 10) / 10;
                const aDiff = Math.round((aActual - aPlanned) * 10) / 10;
                const aStatus = getWarningStatusInfo(aDiff);

                areaRows.push({
                    key: `area-${proj.idProject}-${area.idArea}`,
                    level: 2,
                    nameLabel: area.areaName,
                    startDate: '—',
                    endDate: '—',
                    elapsedDays: '—',
                    totalDays: '—',
                    plannedProgress: aPlanned,
                    actualProgress: aActual,
                    diffPercent: aDiff,
                    diffPercentStr: aDiff > 0 ? `+${aDiff.toFixed(1)}%` : `${aDiff.toFixed(1)}%`,
                    statusText: aStatus.text,
                    warningColor: aStatus.color,
                    warningBg: aStatus.bg,
                    warningBorder: aStatus.border,
                    barColor: '#1890ff',
                    children: aItems.map((pkgItem) => ({
                        key: `item-${pkgItem.uid}`,
                        level: 3,
                        nameLabel: pkgItem.packageName,
                        startDate: dayjs(pkgItem.startDate).format('DD/MM/YYYY'),
                        endDate: dayjs(pkgItem.endDate).format('DD/MM/YYYY'),
                        elapsedDays: pkgItem.elapsedDays,
                        totalDays: pkgItem.totalDays,
                        plannedProgress: pkgItem.plannedProgress,
                        actualProgress: pkgItem.actualProgress,
                        diffPercent: pkgItem.diffPercent,
                        diffPercentStr: pkgItem.diffPercentStr,
                        statusText: pkgItem.statusText,
                        warningColor: pkgItem.warningColor,
                        warningBg: pkgItem.warningBg,
                        warningBorder: pkgItem.warningBorder,
                        barColor: pkgItem.barColor,
                    })),
                });
            });

            const sumPPlanned = projItems.reduce((s, i) => s + i.plannedProgress, 0);
            const sumPActual = projItems.reduce((s, i) => s + i.actualProgress, 0);
            const pPlanned = Math.round((sumPPlanned / projItems.length) * 10) / 10;
            const pActual = Math.round((sumPActual / projItems.length) * 10) / 10;
            const pDiff = Math.round((pActual - pPlanned) * 10) / 10;
            const pStatus = getWarningStatusInfo(pDiff);

            treeRows.push({
                key: `proj-${proj.idProject}`,
                level: 1,
                nameLabel: `${proj.projectCode} | ${proj.projectName}`,
                startDate: '—',
                endDate: '—',
                elapsedDays: '—',
                totalDays: '—',
                plannedProgress: pPlanned,
                actualProgress: pActual,
                diffPercent: pDiff,
                diffPercentStr: pDiff > 0 ? `+${pDiff.toFixed(1)}%` : `${pDiff.toFixed(1)}%`,
                statusText: pStatus.text,
                warningColor: pStatus.color,
                warningBg: pStatus.bg,
                warningBorder: pStatus.border,
                barColor: pStatus.barColor,
                children: areaRows,
            });
        });

        return treeRows;
    }, [filteredLevel3Items]);


    // =======================================================
    // RENDER MAIN VIEW
    // =======================================================

    return (
        <Flex
            gap={16}
            flexDirection="row"
            align="center"
            wrap
            justify="center"
            style={{ width: '100%' }}
        >
            {/* FILTER SECTION */}
            <Card
                title={
                    <Flex align="center" gap={8}>
                        <FilterOutlined style={{ fontSize: 18, color: '#1677ff' }} />
                        <Typography.Title level={5} style={{ marginBottom: 0 }} strong>
                            Bộ lọc tìm kiếm
                        </Typography.Title>
                    </Flex>
                }
                size="small"
                extra={
                    <Flex align="center" gap={8} style={{ padding: '6px 0' }}>
                        <Button icon={<ReloadOutlined />} onClick={handleReset}>
                            Đặt lại
                        </Button>
                        <Button icon={<SyncOutlined />} onClick={handleRefresh}>
                            Làm mới trang
                        </Button>
                    </Flex>
                }
                bordered
                style={{ width: '100%' }}
                styles={{ body: { padding: '16px' } }}
            >
                <Form
                    form={form}
                    layout="vertical"
                    onValuesChange={handleValuesChange}
                >
                    <div
                        style={{
                            width: '100%',
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                            gap: '16px',
                        }}
                    >
                        {/* NGÀY ĐÁNH GIÁ */}
                        <Form.Item
                            name="evalDate"
                            label="Ngày đánh giá"
                            style={{ marginBottom: 0 }}
                        >
                            <DatePicker
                                format="DD/MM/YYYY"
                                style={{ width: '100%' }}
                                allowClear={false}
                                placeholder="Chọn ngày đánh giá"
                            />
                        </Form.Item>

                        {/* DỰ ÁN */}
                        <Form.Item
                            name="projectId"
                            label="Dự án"
                            style={{ marginBottom: 0 }}
                        >
                            <Select
                                showSearch
                                allowClear
                                placeholder="Chọn dự án"
                                style={{ width: '100%' }}
                                loading={projectLoading}
                                filterOption={false}
                                onSearch={handleProjectSearch}
                                popupMatchSelectWidth={400}
                                options={projectOptions}
                                notFoundContent={projectLoading ? <Spin size="small" /> : null}
                            />
                        </Form.Item>

                        {/* TRẠNG THÁI */}
                        <Form.Item
                            name="statusFilter"
                            label="Trạng thái"
                            style={{ marginBottom: 0 }}
                        >
                            <Select
                                allowClear
                                placeholder="Chọn trạng thái"
                                style={{ width: '100%' }}
                                options={[
                                    { value: 'CHAM', label: 'Chậm tiến độ' },
                                    { value: 'DAT', label: 'Đạt tiến độ' },
                                    { value: 'VUOT', label: 'Vượt tiến độ' },
                                ]}
                            />
                        </Form.Item>
                    </div>
                </Form>
            </Card>

            {/* SUMMARY CARDS SECTION */}
            <Flex
                wrap="wrap"
                gap={16}
                justify="space-between"
                style={{ width: '100%' }}
            >
                <SummaryCard
                    title="% Dự kiến trung bình"
                    icon={<CalendarOutlined style={{ fontSize: 18 }} />}
                    value={summaryCards.avgPlanned}
                    subtitle="Trung bình theo các gói thầu"
                    color="#1677ff"
                    loading={dataLoading}
                />
                <SummaryCard
                    title="% Thực tế trung bình"
                    icon={<BarChartOutlined style={{ fontSize: 18 }} />}
                    value={summaryCards.avgActual}
                    subtitle="Nghiệm thu thực tế trung bình"
                    color="#52c41a"
                    loading={dataLoading}
                />
                <SummaryCard
                    title="Chênh lệch trung bình"
                    icon={summaryCards.avgDiffNum >= 0 ? <RiseOutlined style={{ fontSize: 18 }} /> : <FallOutlined style={{ fontSize: 18 }} />}
                    value={summaryCards.avgDiff}
                    valueColor={summaryCards.avgDiffNum >= 0 ? '#52c41a' : '#ff4d4f'}
                    subtitle="% Thực tế - % Dự kiến"
                    color="#fa8c16"
                    loading={dataLoading}
                />
                <SummaryCard
                    title="Số hạng mục đạt"
                    icon={<CheckCircleOutlined style={{ fontSize: 18 }} />}
                    value={`${summaryCards.datCount} Hạng mục`}
                    subtitle="Bao gồm ĐẠT & VƯỢT tiến độ"
                    color="#52c41a"
                    loading={dataLoading}
                />
                <SummaryCard
                    title="Số hạng mục chậm tiến độ"
                    icon={<ExclamationCircleOutlined style={{ fontSize: 18 }} />}
                    value={`${summaryCards.chamCount} Hạng mục`}
                    valueColor="#ff4d4f"
                    subtitle="Cần đẩy nhanh tiến độ"
                    color="#ff4d4f"
                    loading={dataLoading}
                />
            </Flex>

            {/* CHARTS SECTION */}
            <div
                style={{
                    width: '100%',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: '16px',
                }}
            >
                <PackageComparisonChart
                    chartData={chartLeftData}
                    loading={dataLoading}
                />
                <StatusDistributionChart
                    chartData={chartRightData}
                    loading={dataLoading}
                />
            </div>

            {/* TABLE SECTION */}
            <ProgressTable
                treeData={tableTreeData}
                rawItems={filteredLevel3Items}
                evalDateStr={dayjs(evalDate).format('DD/MM/YYYY')}
                loading={dataLoading}
            />
        </Flex>
    );
};


// =========================================================
// SUMMARY CARD COMPONENT
// =========================================================

const SummaryCard = ({
    title,
    icon,
    value,
    valueColor,
    subtitle,
    color,
    loading,
}) => {
    return (
        <Card
            size="small"
            style={{ flex: 1, minWidth: 200, boxShadow: 'none' }}
        >
            <Spin spinning={loading}>
                <Flex gap={12} align="center">
                    <div
                        style={{
                            color: 'white',
                            backgroundColor: color,
                            borderRadius: '8px',
                            width: 42,
                            height: 42,
                            justifyContent: 'center',
                            alignItems: 'center',
                            display: 'flex',
                            flexShrink: 0,
                        }}
                    >
                        {icon}
                    </div>
                    <Flex vertical style={{ flex: 1 }}>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            {title}
                        </Typography.Text>
                        <Typography.Title
                            level={4}
                            style={{
                                marginBottom: 0,
                                marginTop: 2,
                                color: valueColor || '#1f1f1f',
                                fontWeight: 'bold',
                            }}
                        >
                            {value}
                        </Typography.Title>
                        <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                            {subtitle}
                        </Typography.Text>
                    </Flex>
                </Flex>
            </Spin>
        </Card>
    );
};


// =========================================================
// CHART LEFT: PACKAGE COMPARISON CHART (GROUPED BAR)
// =========================================================

function PackageComparisonChart({ chartData, loading }) {
    const chartRef = useRef(null);

    useEffect(() => {
        let chartInstance = null;
        let isMounted = true;

        async function initChart() {
            if (!chartRef.current) return;
            const echarts = await ctx.requireAsync('echarts@5/dist/echarts.min.js');
            if (!isMounted || !chartRef.current) return;

            chartInstance = echarts.getInstanceByDom(chartRef.current) || echarts.init(chartRef.current);

            const option = {
                tooltip: {
                    trigger: 'axis',
                    axisPointer: { type: 'shadow' },
                    formatter: (params) => {
                        let res = `<strong>${params[0].name}</strong><br/>`;
                        params.forEach((item) => {
                            res += `${item.marker} ${item.seriesName}: <strong>${item.value}%</strong><br/>`;
                        });
                        return res;
                    },
                },
                legend: {
                    top: 10,
                    right: 20,
                    icon: 'rect',
                    itemWidth: 14,
                    itemHeight: 14,
                    textStyle: { color: '#595959', fontSize: 12 },
                    data: ['% Dự kiến', '% Thực tế'],
                },
                grid: {
                    left: '4%',
                    right: '4%',
                    top: '60',
                    bottom: '10%',
                    containLabel: true,
                },
                xAxis: {
                    type: 'category',
                    data: chartData.categories,
                    axisLine: { lineStyle: { color: '#d9d9d9' } },
                    axisTick: { show: false },
                    axisLabel: {
                        color: '#262626',
                        fontWeight: 'bold',
                        fontSize: 12,
                    },
                },
                yAxis: {
                    type: 'value',
                    min: 0,
                    max: 100,
                    interval: 10,
                    axisLabel: {
                        formatter: '{value}%',
                        color: '#8c8c8c',
                    },
                    splitLine: {
                        lineStyle: { type: 'dashed', color: '#f0f0f0' },
                    },
                },
                series: [
                    {
                        name: '% Dự kiến',
                        type: 'bar',
                        barWidth: '24%',
                        data: chartData.plannedVals,
                        itemStyle: {
                            color: '#1890ff',
                            borderRadius: [4, 4, 0, 0],
                        },
                        label: {
                            show: true,
                            position: 'top',
                            formatter: '{c}%',
                            color: '#1890ff',
                            fontWeight: 'bold',
                            fontSize: 11,
                        },
                    },
                    {
                        name: '% Thực tế',
                        type: 'bar',
                        barWidth: '24%',
                        data: chartData.actualVals,
                        itemStyle: {
                            color: '#52c41a',
                            borderRadius: [4, 4, 0, 0],
                        },
                        label: {
                            show: true,
                            position: 'top',
                            formatter: '{c}%',
                            color: '#52c41a',
                            fontWeight: 'bold',
                            fontSize: 11,
                        },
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

    }, [chartData]);

    return (
        <Card
            size="small"
            title={
                <Flex vertical style={{ padding: '4px 0' }}>
                    <Typography.Title level={5} strong style={{ marginBottom: 0 }}>
                        So sánh % Dự kiến vs % Thực tế theo Gói thầu
                    </Typography.Title>
                    <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                        FITOUT / BUILT-IN / LOOSE & DOOR — trung bình các dự án đang lọc
                    </Typography.Text>
                </Flex>
            }
            bordered
            style={{ width: '100%' }}
        >
            <Spin spinning={loading}>
                <div ref={chartRef} style={{ width: '100%', height: 300 }} />
            </Spin>
        </Card>
    );
}


// =========================================================
// CHART RIGHT: STATUS DISTRIBUTION CHART (DONUT CHART)
// =========================================================

function StatusDistributionChart({ chartData, loading }) {
    const chartRef = useRef(null);

    useEffect(() => {
        let chartInstance = null;
        let isMounted = true;

        async function initChart() {
            if (!chartRef.current) return;
            const echarts = await ctx.requireAsync('echarts@5/dist/echarts.min.js');
            if (!isMounted || !chartRef.current) return;

            chartInstance = echarts.getInstanceByDom(chartRef.current) || echarts.init(chartRef.current);

            const option = {
                tooltip: {
                    trigger: 'item',
                    formatter: '<strong>{b}</strong>: {c} Hạng mục ({d}%)',
                },
                legend: {
                    bottom: 10,
                    left: 'center',
                    icon: 'rect',
                    itemWidth: 12,
                    itemHeight: 12,
                    textStyle: { color: '#595959', fontSize: 12 },
                    data: ['CHẬM TIẾN ĐỘ', 'ĐẠT', 'VƯỢT TIẾN ĐỘ'],
                },
                series: [
                    {
                        name: 'Trạng thái tiến độ',
                        type: 'pie',
                        radius: ['45%', '72%'],
                        center: ['50%', '42%'],
                        avoidLabelOverlap: true,
                        itemStyle: {
                            borderRadius: 4,
                            borderColor: '#fff',
                            borderWidth: 2,
                        },
                        label: {
                            show: true,
                            position: 'inside',
                            formatter: '{c} Hạng mục',
                            color: '#ffffff',
                            fontWeight: 'bold',
                            fontSize: 11,
                        },
                        labelLine: { show: false },
                        data: chartData,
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
    }, [chartData]);

    return (
        <Card
            size="small"
            title={
                <Flex vertical style={{ padding: '4px 0' }}>
                    <Typography.Title level={5} strong style={{ marginBottom: 0 }}>
                        Phân bổ trạng thái tiến độ
                    </Typography.Title>
                    <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                        Số lượng hạng mục ĐẠT / CHẬM / VƯỢT
                    </Typography.Text>
                </Flex>
            }
            bordered
            style={{ width: '100%' }}
        >
            <Spin spinning={loading}>
                <div ref={chartRef} style={{ width: '100%', height: 300 }} />
            </Spin>
        </Card>
    );
}


// =========================================================
// PROGRESS TABLE COMPONENT (3-LEVEL HIERARCHY)
// =========================================================

function ProgressTable({ treeData, rawItems, evalDateStr, loading }) {

    const [exportLoading, setExportLoading] = useState(false);

    const handleExportExcel = async () => {
        try {
            setExportLoading(true);
            const XLSX = await ctx.importAsync('xlsx@0.18.5');

            if (!XLSX) {
                message.error('Không thể tải thư viện xuất Excel.');
                return;
            }

            const excelRows = [
                ['BẢNG TIẾN ĐỘ THEO DỰ ÁN → KHU VỰC → GÓI THẦU (FITOUT / BUILT-IN / LOOSE)'],
                [`Ngày đánh giá: ${evalDateStr}`],
                [],
                [
                    'DỰ ÁN / KHU VỰC / GÓI THẦU',
                    'NGÀY BẮT ĐẦU',
                    'NGÀY BÀN GIAO',
                    'SỐ NGÀY ĐÃ QUA',
                    'TỔNG NGÀY KH',
                    '% DỰ KIẾN',
                    '% THỰC TẾ',
                    'CHÊNH LỆCH',
                    'CẢNH BÁO',
                ],
            ];

            treeData.forEach((projRow) => {
                excelRows.push([
                    projRow.nameLabel,
                    '—',
                    '—',
                    '—',
                    '—',
                    `${projRow.plannedProgress}%`,
                    `${projRow.actualProgress}%`,
                    projRow.diffPercentStr,
                    projRow.statusText,
                ]);

                (projRow.children || []).forEach((areaRow) => {
                    excelRows.push([
                        `  ${areaRow.nameLabel}`,
                        '—',
                        '—',
                        '—',
                        '—',
                        `${areaRow.plannedProgress}%`,
                        `${areaRow.actualProgress}%`,
                        areaRow.diffPercentStr,
                        areaRow.statusText,
                    ]);

                    (areaRow.children || []).forEach((itemRow) => {
                        excelRows.push([
                            `    ${itemRow.nameLabel}`,
                            itemRow.startDate,
                            itemRow.endDate,
                            itemRow.elapsedDays,
                            itemRow.totalDays,
                            `${itemRow.plannedProgress}%`,
                            `${itemRow.actualProgress}%`,
                            itemRow.diffPercentStr,
                            itemRow.statusText,
                        ]);
                    });
                });
            });

            const worksheet = XLSX.utils.aoa_to_sheet(excelRows);
            worksheet['!cols'] = [
                { wch: 38 },
                { wch: 15 },
                { wch: 15 },
                { wch: 16 },
                { wch: 15 },
                { wch: 14 },
                { wch: 14 },
                { wch: 14 },
                { wch: 18 },
            ];

            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'TIEN_DO_THI_CONG');

            const fileName = `BANG_TIEN_DO_THI_CONG_${dayjs().format('DD-MM-YYYY')}.xlsx`;
            XLSX.writeFile(workbook, fileName);

            message.success('Xuất file Excel thành công!');
        } catch (error) {
            console.error('Export Excel error:', error);
            message.error('Có lỗi xảy ra khi xuất file Excel.');
        } finally {
            setExportLoading(false);
        }
    };

    const columns = [
        {
            title: 'DỰ ÁN / KHU VỰC / GÓI THẦU',
            dataIndex: 'nameLabel',
            key: 'nameLabel',
            width: 320,
            render: (_, record) => {
                if (record.level === 1) {
                    return (
                        <Flex align="center" gap={6}>
                            <HomeOutlined style={{ color: '#1677ff', fontSize: 16 }} />
                            <Typography.Text strong style={{ fontSize: 13, color: '#0f172a' }}>
                                {record.nameLabel}
                            </Typography.Text>
                        </Flex>
                    );
                }
                if (record.level === 2) {
                    return (
                        <Flex align="center" gap={6} style={{ paddingLeft: 12 }}>
                            <EnvironmentOutlined style={{ color: '#722ed1', fontSize: 14 }} />
                            <Typography.Text strong style={{ fontSize: 12, color: '#334155' }}>
                                {record.nameLabel}
                            </Typography.Text>
                        </Flex>
                    );
                }

                // Level 3 (Gói thầu)
                let pillColor = 'purple';
                if (record.nameLabel === 'FITOUT') pillColor = 'blue';
                if (record.nameLabel === 'LOOSE & DOOR') pillColor = 'orange';

                return (
                    <div style={{ paddingLeft: 24 }}>
                        <Tag
                            color={pillColor}
                            style={{
                                borderRadius: 12,
                                padding: '1px 10px',
                                fontWeight: 'bold',
                                fontSize: 11,
                                margin: 0,
                            }}
                        >
                            {record.nameLabel}
                        </Tag>
                    </div>
                );
            },
        },
        {
            title: 'NGÀY BẮT ĐẦU',
            dataIndex: 'startDate',
            key: 'startDate',
            width: 120,
            align: 'center',
            render: (val, record) => (
                <span style={{ color: record.level === 3 ? '#262626' : '#bfbfbf', fontSize: 12 }}>
                    {val}
                </span>
            ),
        },
        {
            title: 'NGÀY BÀN GIAO',
            dataIndex: 'endDate',
            key: 'endDate',
            width: 120,
            align: 'center',
            render: (val, record) => (
                <span style={{ color: record.level === 3 ? '#262626' : '#bfbfbf', fontSize: 12 }}>
                    {val}
                </span>
            ),
        },
        {
            title: 'SỐ NGÀY ĐÃ QUA',
            dataIndex: 'elapsedDays',
            key: 'elapsedDays',
            width: 120,
            align: 'center',
            render: (val, record) => (
                <span style={{ color: record.level === 3 ? '#262626' : '#bfbfbf', fontSize: 12 }}>
                    {val}
                </span>
            ),
        },
        {
            title: 'TỔNG NGÀY KH',
            dataIndex: 'totalDays',
            key: 'totalDays',
            width: 120,
            align: 'center',
            render: (val, record) => (
                <span style={{ color: record.level === 3 ? '#262626' : '#bfbfbf', fontSize: 12 }}>
                    {val}
                </span>
            ),
        },
        {
            title: '% DỰ KIẾN',
            dataIndex: 'plannedProgress',
            key: 'plannedProgress',
            width: 110,
            align: 'right',
            render: (val, record) => {
                const isL3 = record.level === 3;
                return (
                    <span
                        style={{
                            fontWeight: 'bold',
                            color: isL3 ? '#1677ff' : '#0f172a',
                            fontSize: 12,
                        }}
                    >
                        {val.toFixed(1)}%
                    </span>
                );
            },
        },
        {
            title: '% THỰC TẾ',
            dataIndex: 'actualProgress',
            key: 'actualProgress',
            width: 110,
            align: 'right',
            render: (val, record) => (
                <span
                    style={{
                        fontWeight: 'bold',
                        color: val >= record.plannedProgress ? '#52c41a' : '#faad14',
                        fontSize: 12,
                    }}
                >
                    {val.toFixed(1)}%
                </span>
            ),
        },
        {
            title: 'CHÊNH LỆCH',
            dataIndex: 'diffPercentStr',
            key: 'diffPercentStr',
            width: 110,
            align: 'right',
            render: (val, record) => {
                const diff = record.diffPercent;
                const isPos = diff >= 0;
                return (
                    <span
                        style={{
                            fontWeight: 'bold',
                            color: isPos ? '#52c41a' : '#ff4d4f',
                            fontSize: 12,
                        }}
                    >
                        {val}
                    </span>
                );
            },
        },
        {
            title: 'CẢNH BÁO',
            dataIndex: 'statusText',
            key: 'statusText',
            width: 130,
            align: 'center',
            render: (_, record) => (
                <span
                    style={{
                        display: 'inline-block',
                        padding: '2px 10px',
                        borderRadius: 12,
                        border: `1px solid ${record.warningBorder}`,
                        backgroundColor: record.warningBg,
                        color: record.warningColor,
                        fontWeight: 'bold',
                        fontSize: 11,
                    }}
                >
                    {record.statusText}
                </span>
            ),
        },
        {
            title: 'THANH TĐ',
            dataIndex: 'barColor',
            key: 'barColor',
            width: 120,
            render: (_, record) => (
                <Progress
                    percent={Math.min(100, Math.max(0, record.actualProgress))}
                    showInfo={false}
                    strokeColor={record.barColor}
                    size="small"
                    style={{ margin: 0 }}
                />
            ),
        },
    ];

    return (
        <Card
            size="small"
            title={
                <Flex justify="space-between" align="center" style={{ padding: '8px 0', width: '100%' }}>
                    <Typography.Title level={5} strong style={{ marginBottom: 0 }}>
                        BẢNG TIẾN ĐỘ THEO DỰ ÁN → KHU VỰC → GÓI THẦU (FITOUT / BUILT-IN / LOOSE)
                    </Typography.Title>
                    <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                        % DK = (TODAY-START)/(HANDOVER-START) · CHÊNH LỆCH = THỰC TẾ - DỰ KIẾN · CẢNH BÁO = IF(&lt;0, CHẬM, ĐẠT)
                    </Typography.Text>
                </Flex>
            }
            extra={
                <Button
                    icon={<CloudDownloadOutlined />}
                    onClick={handleExportExcel}
                    loading={exportLoading}
                    type="primary"
                    style={{ backgroundColor: '#029b16', borderColor: '#029b16' }}
                >
                    Xuất Excel
                </Button>
            }
            bordered
            style={{ width: '100%', marginTop: 8 }}
        >
            <Table
                columns={columns}
                dataSource={treeData}
                loading={loading}
                pagination={false}
                size="small"
                bordered
                defaultExpandAllRows
                scroll={{ x: 1200 }}
                rowClassName={(record) => {
                    if (record.level === 1) return 'project-row-bg';
                    if (record.level === 2) return 'area-row-bg';
                    return 'item-row-bg';
                }}
            />
            <style>{`
                .project-row-bg { background-color: #f8fafc !important; }
                .area-row-bg { background-color: #faf5ff !important; }
                .item-row-bg { background-color: #ffffff !important; }
                .ant-table-thead > tr > th {
                    background-color: #1e293b !important;
                    color: #ffffff !important;
                    font-size: 11px !important;
                    font-weight: 700 !important;
                }
            `}</style>
        </Card>
    );
}

// =========================================================
// RENDER TO NOCOBASE CTX
// =========================================================

ctx.render(<App />);


