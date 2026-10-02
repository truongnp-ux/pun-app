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
    EnvironmentOutlined,
    CloudDownloadOutlined,
    CalendarOutlined,
    CheckCircleOutlined,
    ExclamationCircleOutlined,
    HomeOutlined,
    PieChartOutlined,
    QuestionCircleOutlined,
} = antdIcons;

const {
    useState,
    useEffect,
    useCallback,
    useRef,
    useMemo,
} = React;


// =========================================================
// COLLECTIONS
// =========================================================

const PROJECTS_COLLECTION = 'PUN_Projects';
const ALLOCATED_AREAS_COLLECTION = 'PUN_Allocated_Areas';

// Thời gian thi công từng khu vực (id, idArea, startDate, endDate)
const AREA_PERIODS_COLLECTION = 'PUN_Area_Periods';

// Master Data Phân bổ & Khai báo thi công
const ALLOCATED_MASTER_DATA_COLLECTION = 'PUN_Allocated_Master_Data_V2';
const CONSTRUCTION_DECLARATION_COLLECTION = 'PUN_Master_Data_Construction_Declaration';

// Danh mục loại Master Data (thay cho BUILT-IN / FITOUT / LOOSE & DOOR cố định)
const MASTER_DATA_TYPES_COLLECTION = 'PUN_Master_Data_Types';

const PAGE_SIZE = 100000;
const SEARCH_DEBOUNCE = 500;
const NA = 'N/A';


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

// ID của PUN_Master_Data_Types là chuỗi (vd: "B001-BUILTIN") nên KHÔNG ép về số
const normalizeTypeId = (value) => {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'object') {
        const inner = value.id;
        return inner === null || inner === undefined || inner === '' ? null : String(inner).trim();
    }
    return String(value).trim();
};

// Tên hiển thị của 1 loại master data (PUN_Master_Data_Types.title)
const getTypeName = (rec) => {
    if (!rec) return null;
    return rec.title || rec.name || rec.Name || rec.typeName || rec.TypeName || rec.code || null;
};

const isValidDate = (value) => {
    if (!value) return false;
    return dayjs(value).isValid();
};

const fmtPct = (v) => (v === null || v === undefined || isNaN(v) ? NA : `${Number(v).toFixed(1)}%`);

const fmtDiff = (d) => {
    if (d === null || d === undefined || isNaN(d)) return NA;
    return d > 0 ? `+${d.toFixed(1)}%` : `${d.toFixed(1)}%`;
};

const fmtDate = (v) => (isValidDate(v) ? dayjs(v).format('DD/MM/YYYY') : NA);

// Trung bình, làm tròn 1 chữ số; mảng rỗng -> null
const avgOf = (arr) => {
    if (!arr || arr.length === 0) return null;
    const sum = arr.reduce((a, b) => a + b, 0);
    return Math.round((sum / arr.length) * 10) / 10;
};

const TAG_COLORS = ['blue', 'purple', 'orange', 'green', 'cyan', 'magenta', 'gold', 'geekblue', 'volcano', 'lime'];
const pickTagColor = (key) => {
    let h = 0;
    const s = String(key || '');
    for (let i = 0; i < s.length; i++) {
        h = (h * 31 + s.charCodeAt(i)) >>> 0;
    }
    return TAG_COLORS[h % TAG_COLORS.length];
};


// =========================================================
// PROGRESS & FORMULA CALCULATORS
// =========================================================

/**
 * % Dự kiến = MAX(0, MIN(100, (Ngày đánh giá – Ngày bắt đầu) / (Ngày bàn giao – Ngày bắt đầu) × 100))
 * Nếu thiếu startDate hoặc endDate -> trả về null (hiển thị N/A)
 */
const calculatePlannedProgress = (startDateStr, endDateStr, evalDateObj) => {
    if (!isValidDate(startDateStr) || !isValidDate(endDateStr)) {
        return { hasPeriod: false, plannedProgress: null, elapsedDays: null, totalDays: null };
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
        hasPeriod: true,
        plannedProgress: Math.round(plannedProgress * 10) / 10,
        elapsedDays,
        totalDays,
    };
};

/**
 * Cảnh báo:
 * diff === null (không có ngày) -> N/A
 * diff < 0  -> CHẬM TIẾN ĐỘ
 * diff >= 0 -> ĐẠT
 * diff >= 5 -> VƯỢT TIẾN ĐỘ
 */
const getWarningStatusInfo = (diffPercent) => {
    if (diffPercent === null || diffPercent === undefined || isNaN(diffPercent)) {
        return {
            status: 'NA',
            text: NA,
            color: '#8c8c8c',
            bg: '#fafafa',
            border: '#d9d9d9',
            barColor: '#1890ff',
        };
    }
    const diff = Number(diffPercent) || 0;
    if (diff < 0) {
        return {
            status: 'CHAM',
            text: 'CHẬM TIẾN ĐỘ',
            color: '#cf1322',
            bg: '#fff1f0',
            border: '#ffa39e',
            barColor: '#faad14',
        };
    } else if (diff >= 5.0) {
        return {
            status: 'VUOT',
            text: 'VƯỢT TIẾN ĐỘ',
            color: '#096dd9',
            bg: '#e6f7ff',
            border: '#91d5ff',
            barColor: '#52c41a',
        };
    } else {
        return {
            status: 'DAT',
            text: 'ĐẠT',
            color: '#389e0d',
            bg: '#f6ffed',
            border: '#b7eb8f',
            barColor: '#52c41a',
        };
    }
};

// Tổng hợp một nhóm item (area / project / toàn bộ)
// - planned: chỉ tính trên các item có đủ startDate & endDate
// - actual : tính trên tất cả item
// - diff   : null nếu không có item nào có thời gian
const aggregateItems = (items) => {
    const withPeriod = items.filter((i) => i.plannedProgress !== null && i.plannedProgress !== undefined);
    const planned = avgOf(withPeriod.map((i) => i.plannedProgress));
    const actual = avgOf(items.map((i) => i.actualProgress));
    const actualWithPeriod = avgOf(withPeriod.map((i) => i.actualProgress));
    const diff = planned === null ? null : Math.round((actualWithPeriod - planned) * 10) / 10;
    return { planned, actual, diff, info: getWarningStatusInfo(diff) };
};

// Dữ liệu mẫu (dùng khi chưa có dữ liệu thật)
const SAMPLE_BASELINE_DATA = [
    { idProject: 1, projectCode: 'AT225-026', projectName: 'MINI HOTEL BUILT-IN', idArea: 101, areaName: 'Block 1 Tầng 2 P.201', typeId: 1, typeName: 'BUILT-IN', startDate: '2026-07-01', endDate: '2026-10-15', actualProgress: 87.5 },
    { idProject: 1, projectCode: 'AT225-026', projectName: 'MINI HOTEL BUILT-IN', idArea: 101, areaName: 'Block 1 Tầng 2 P.201', typeId: 2, typeName: 'FITOUT', startDate: '2026-07-01', endDate: '2026-10-15', actualProgress: 60.0 },
    { idProject: 1, projectCode: 'AT225-026', projectName: 'MINI HOTEL BUILT-IN', idArea: 101, areaName: 'Block 1 Tầng 2 P.201', typeId: 3, typeName: 'LOOSE & DOOR', startDate: '2026-07-01', endDate: '2026-10-15', actualProgress: 45.0 },
    { idProject: 1, projectCode: 'AT225-026', projectName: 'MINI HOTEL BUILT-IN', idArea: 102, areaName: 'Block 1 Tầng 2 P.202', typeId: 1, typeName: 'BUILT-IN', startDate: null, endDate: null, actualProgress: 95.0 },
    { idProject: 1, projectCode: 'AT225-026', projectName: 'MINI HOTEL BUILT-IN', idArea: 102, areaName: 'Block 1 Tầng 2 P.202', typeId: 2, typeName: 'FITOUT', startDate: null, endDate: null, actualProgress: 72.0 },
    { idProject: 1, projectCode: 'AT225-026', projectName: 'MINI HOTEL BUILT-IN', idArea: 102, areaName: 'Block 1 Tầng 2 P.202', typeId: 3, typeName: 'LOOSE & DOOR', startDate: null, endDate: null, actualProgress: 30.0 },
    { idProject: 2, projectCode: 'AT225-027', projectName: 'KHÁCH SẠN SUNSET', idArea: 201, areaName: 'Tòa A Tầng 5 P.501', typeId: 3, typeName: 'LOOSE & DOOR', startDate: '2026-08-01', endDate: '2026-10-30', actualProgress: 60.0 },
    { idProject: 2, projectCode: 'AT225-027', projectName: 'KHÁCH SẠN SUNSET', idArea: 201, areaName: 'Tòa A Tầng 5 P.501', typeId: 2, typeName: 'FITOUT', startDate: '2026-08-01', endDate: '2026-10-30', actualProgress: 55.0 },
    { idProject: 2, projectCode: 'AT225-027', projectName: 'KHÁCH SẠN SUNSET', idArea: 201, areaName: 'Tòa A Tầng 5 P.501', typeId: 1, typeName: 'BUILT-IN', startDate: '2026-08-01', endDate: '2026-10-30', actualProgress: 88.0 },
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
    // LOAD DATA
    // =======================================================

    const loadData = useCallback(async (filterValues = {}) => {
        setDataLoading(true);
        try {
            const { projectId } = filterValues;

            // 1. Danh sách dự án
            const projectsRes = await ctx.request({
                url: `${PROJECTS_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: PAGE_SIZE,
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

            // 2. Fetch song song
            const [
                allocatedAreasRes,
                areaPeriodsRes,
                allocatedMasterDataRes,
                declarationsRes,
                masterTypesRes,
            ] = await Promise.all([
                ctx.request({
                    url: `${ALLOCATED_AREAS_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: PAGE_SIZE,
                        fields: ['id', 'idArea', 'fullName', 'idProject'],
                        filter: JSON.stringify({ idProject: { $in: projectIds } }),
                    },
                }).catch(() => null),

                ctx.request({
                    url: `${AREA_PERIODS_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: PAGE_SIZE,
                        fields: ['id', 'idArea', 'startDate', 'endDate'],
                    },
                }).catch(() => null),

                ctx.request({
                    url: `${ALLOCATED_MASTER_DATA_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: PAGE_SIZE,
                        fields: ['ID', 'idProject', 'idArea', 'masterDataProductGroup', 'masterDataProductGroupId', 'masterDataTypeId'],
                        filter: JSON.stringify({ idProject: { $in: projectIds } }),
                    },
                }).catch(() => null),

                ctx.request({
                    url: `${CONSTRUCTION_DECLARATION_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: PAGE_SIZE,
                        fields: ['id', 'idProject', 'idMasterData', 'idArea', 'masterDataProductGroup', 'masterDataProductGroupId', 'masterDataTypeId'],
                        filter: JSON.stringify({ idProject: { $in: projectIds } }),
                    },
                }).catch(() => null),

                // Loại master data: { id: "B001-BUILTIN", title: "B001 - BUILT IN", idProject }
                ctx.request({
                    url: `${MASTER_DATA_TYPES_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: PAGE_SIZE,
                        fields: ['id', 'title', 'idProject'],
                        filter: JSON.stringify({ idProject: { $in: projectIds } }),
                    },
                }).catch(() => null),
            ]);

            const allocatedAreasList = getResponseData(allocatedAreasRes);
            const areaPeriodsList = getResponseData(areaPeriodsRes);
            const allocatedDataList = getResponseData(allocatedMasterDataRes);
            const declarationsList = getResponseData(declarationsRes);
            const masterTypesList = getResponseData(masterTypesRes);

            // Map loại master data: `${idProject}|${typeId}` -> { id, idProject, name }
            const typeMap = {};
            masterTypesList.forEach((t) => {
                const tId = normalizeTypeId(t.id);
                const tProj = normalizeId(t.idProject);
                if (tId && tProj) {
                    typeMap[`${tProj}|${tId}`] = { id: tId, idProject: tProj, name: getTypeName(t) || tId };
                }
            });

            // Map thời gian khu vực: idArea -> { startDate, endDate }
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

            // Map masterDataId -> typeId (dùng khi bản khai báo không có masterDataTypeId)
            const allocatedTypeById = {};
            allocatedDataList.forEach(rec => {
                const mId = normalizeId(rec.ID || rec.id);
                const tId = normalizeTypeId(rec.masterDataTypeId);
                if (mId && tId) allocatedTypeById[mId] = tId;
            });

            // Map tiến độ: key = project|area|type
            const progressMap = {};
            const ensureKey = (key) => {
                if (!progressMap[key]) {
                    progressMap[key] = { allocatedIds: new Set(), declaredIds: new Set() };
                }
                return progressMap[key];
            };

            allocatedDataList.forEach(rec => {
                const pId = normalizeId(rec.idProject);
                const aId = normalizeId(rec.idArea);
                const tId = normalizeTypeId(rec.masterDataTypeId);
                const mId = normalizeId(rec.ID || rec.id);

                if (!pId || !aId || !tId || !mId) return;
                ensureKey(`${pId}|${aId}|${tId}`).allocatedIds.add(mId);
            });

            declarationsList.forEach(rec => {
                const pId = normalizeId(rec.idProject);
                const aId = normalizeId(rec.idArea);
                const mId = normalizeId(rec.idMasterData || rec.id);
                const tId = normalizeTypeId(rec.masterDataTypeId) || allocatedTypeById[mId];

                if (!pId || !aId || !tId || !mId) return;
                ensureKey(`${pId}|${aId}|${tId}`).declaredIds.add(mId);
            });

            // Bổ sung loại xuất hiện trong dữ liệu nhưng không có trong PUN_Master_Data_Types
            Object.keys(progressMap).forEach((key) => {
                const [pId, , tId] = key.split('|');
                if (pId && tId && !typeMap[`${pId}|${tId}`]) {
                    typeMap[`${pId}|${tId}`] = { id: tId, idProject: Number(pId), name: tId };
                }
            });
            const typeList = Object.values(typeMap)
                .sort((a, b) => String(a.id).localeCompare(String(b.id)));

            const mappedItems = [];

            if (allocatedAreasList && allocatedAreasList.length > 0 && typeList.length > 0) {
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

                    // Không có thời gian -> để null (hiển thị N/A)
                    const period = areaPeriodsMap[areaId] || {};
                    const startDate = isValidDate(period.startDate) ? period.startDate : null;
                    const endDate = isValidDate(period.endDate) ? period.endDate : null;

                    // Chỉ lấy các loại có dữ liệu ở khu vực này; nếu không có loại nào thì hiện tất cả với 0%
                    const projectTypes = typeList.filter((t) => Number(t.idProject) === Number(projId));
                    let areaTypes = projectTypes.filter((t) => progressMap[`${projId}|${areaId}|${t.id}`]);
                    if (areaTypes.length === 0) areaTypes = projectTypes;

                    areaTypes.forEach((t) => {
                        const pData = progressMap[`${projId}|${areaId}|${t.id}`];

                        let actualProg = 0;
                        if (pData && pData.allocatedIds.size > 0) {
                            actualProg = Math.min(100, Math.round((pData.declaredIds.size / pData.allocatedIds.size) * 1000) / 10);
                        }

                        mappedItems.push({
                            id: `${projId}-${areaId}-${t.id}`,
                            idProject: projId,
                            projectCode: projCode,
                            projectName: projName,
                            idArea: areaId,
                            areaName: areaName,
                            typeId: t.id,
                            typeName: t.name,
                            startDate,
                            endDate,
                            actualProgress: actualProg,
                        });
                    });
                });
            }

            if (mappedItems.length > 0) {
                setRawPlanItems(mappedItems);
            } else {
                setRawPlanItems([]);
            }
        } catch (error) {
            console.error('Load data error:', error);
            setRawPlanItems([]);
        } finally {
            setDataLoading(false);
        }
    }, []);

    // Initial load
    useEffect(() => {
        const initialValues = {
            evalDate: dayjs(),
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

    const projectOptions = useMemo(() => {
        return projects.map((p) => ({
            value: Number(p.id),
            label: `${p.Project_definition || ''}${p.Name ? ` | ${p.Name}` : ''}`,
        }));
    }, [projects]);


    // =======================================================
    // PROCESSED & FILTERED DATA
    // =======================================================

    const watchedEvalDate = Form.useWatch('evalDate', form);
    const watchedProjectId = Form.useWatch('projectId', form);
    const watchedStatusFilter = Form.useWatch('statusFilter', form);

    const evalDate = watchedEvalDate || form.getFieldValue('evalDate') || dayjs('2026-09-15');
    const selectedProjectId = watchedProjectId ? Number(watchedProjectId) : null;
    const selectedStatusFilter = watchedStatusFilter || null;

    const selectedProject = useMemo(() => {
        return projects.find((p) => Number(p.id) === selectedProjectId);
    }, [projects, selectedProjectId]);

    // Cấp 3: Loại master data
    const processedLevel3Items = useMemo(() => {
        return (rawPlanItems || []).map((item, idx) => {
            const plannedInfo = calculatePlannedProgress(item.startDate, item.endDate, evalDate);
            const actualProgress = Number(item.actualProgress) || 0;
            const diffPercent = plannedInfo.hasPeriod
                ? Math.round((actualProgress - plannedInfo.plannedProgress) * 10) / 10
                : null;
            const warningInfo = getWarningStatusInfo(diffPercent);

            return {
                ...item,
                uid: item.id || `item-${idx}`,
                hasPeriod: plannedInfo.hasPeriod,
                plannedProgress: plannedInfo.plannedProgress,
                elapsedDays: plannedInfo.elapsedDays,
                totalDays: plannedInfo.totalDays,
                actualProgress,
                diffPercent,
                diffPercentStr: fmtDiff(diffPercent),
                status: warningInfo.status,
                statusText: warningInfo.text,
                warningColor: warningInfo.color,
                warningBg: warningInfo.bg,
                warningBorder: warningInfo.border,
                barColor: warningInfo.barColor,
            };
        });
    }, [rawPlanItems, evalDate]);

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
    // SUMMARY CARDS
    // =======================================================

    const summaryCards = useMemo(() => {
        const items = filteredLevel3Items;
        const agg = aggregateItems(items);

        return {
            avgPlanned: fmtPct(agg.planned),
            avgActual: fmtPct(agg.actual),
            avgDiff: fmtDiff(agg.diff),
            avgDiffNum: agg.diff,
            datCount: items.filter((i) => i.status === 'DAT' || i.status === 'VUOT').length,
            chamCount: items.filter((i) => i.status === 'CHAM').length,
            naCount: items.filter((i) => i.status === 'NA').length,
        };
    }, [filteredLevel3Items]);

    // =======================================================
    // CHART LEFT: SO SÁNH THEO LOẠI MASTER DATA
    // =======================================================

    const chartLeftData = useMemo(() => {
        // Gộp các loại trùng id (ở nhiều dự án) thành 1 cột; nhãn lấy title đầu tiên gặp
        const groups = new Map();
        filteredLevel3Items.forEach((i) => {
            const gKey = String(i.typeId ?? i.typeName);
            if (!groups.has(gKey)) groups.set(gKey, { label: i.typeName, items: [] });
            groups.get(gKey).items.push(i);
        });

        const categories = [];
        const plannedVals = [];
        const actualVals = [];

        groups.forEach((g) => {
            const agg = aggregateItems(g.items);
            categories.push(g.label);
            plannedVals.push(agg.planned); // null nếu không có ngày -> không vẽ cột
            actualVals.push(agg.actual);
        });

        return { categories, plannedVals, actualVals };
    }, [filteredLevel3Items]);

    // =======================================================
    // CHART RIGHT: PHÂN BỔ TRẠNG THÁI
    // =======================================================

    const chartRightData = useMemo(() => {
        const count = (st) => filteredLevel3Items.filter((i) => i.status === st).length;

        return [
            { name: 'CHẬM TIẾN ĐỘ', value: count('CHAM'), itemStyle: { color: '#ff4d4f' } },
            { name: 'ĐẠT', value: count('DAT'), itemStyle: { color: '#52c41a' } },
            { name: 'VƯỢT TIẾN ĐỘ', value: count('VUOT'), itemStyle: { color: '#1890ff' } },
            { name: NA, value: count('NA'), itemStyle: { color: '#bfbfbf' } },
        ];
    }, [filteredLevel3Items]);

    // =======================================================
    // TABLE TREE (Dự án -> Khu vực -> Loại)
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

                const agg = aggregateItems(aItems);

                // Các loại trong cùng khu vực dùng chung thời gian của khu vực
                const first = aItems[0] || {};
                const areaHasPeriod = !!first.hasPeriod;

                areaRows.push({
                    key: `area-${proj.idProject}-${area.idArea}`,
                    level: 2,
                    nameLabel: area.areaName,
                    startDate: areaHasPeriod ? fmtDate(first.startDate) : NA,
                    endDate: areaHasPeriod ? fmtDate(first.endDate) : NA,
                    elapsedDays: areaHasPeriod ? first.elapsedDays : NA,
                    totalDays: areaHasPeriod ? first.totalDays : NA,
                    plannedProgress: agg.planned,
                    actualProgress: agg.actual,
                    diffPercent: agg.diff,
                    diffPercentStr: fmtDiff(agg.diff),
                    statusText: agg.info.text,
                    warningColor: agg.info.color,
                    warningBg: agg.info.bg,
                    warningBorder: agg.info.border,
                    barColor: '#1890ff',
                    children: aItems.map((typeItem) => ({
                        key: `item-${typeItem.uid}`,
                        level: 3,
                        nameLabel: typeItem.typeName,
                        startDate: typeItem.hasPeriod ? fmtDate(typeItem.startDate) : NA,
                        endDate: typeItem.hasPeriod ? fmtDate(typeItem.endDate) : NA,
                        elapsedDays: typeItem.hasPeriod ? typeItem.elapsedDays : NA,
                        totalDays: typeItem.hasPeriod ? typeItem.totalDays : NA,
                        plannedProgress: typeItem.plannedProgress,
                        actualProgress: typeItem.actualProgress,
                        diffPercent: typeItem.diffPercent,
                        diffPercentStr: typeItem.diffPercentStr,
                        statusText: typeItem.statusText,
                        warningColor: typeItem.warningColor,
                        warningBg: typeItem.warningBg,
                        warningBorder: typeItem.warningBorder,
                        barColor: typeItem.barColor,
                    })),
                });
            });

            const pAgg = aggregateItems(projItems);

            treeRows.push({
                key: `proj-${proj.idProject}`,
                level: 1,
                nameLabel: `${proj.projectCode} | ${proj.projectName}`,
                startDate: '—',
                endDate: '—',
                elapsedDays: '—',
                totalDays: '—',
                plannedProgress: pAgg.planned,
                actualProgress: pAgg.actual,
                diffPercent: pAgg.diff,
                diffPercentStr: fmtDiff(pAgg.diff),
                statusText: pAgg.info.text,
                warningColor: pAgg.info.color,
                warningBg: pAgg.info.bg,
                warningBorder: pAgg.info.border,
                barColor: pAgg.info.barColor,
                children: areaRows,
            });
        });

        return treeRows;
    }, [filteredLevel3Items]);


    // =======================================================
    // RENDER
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
                    <Flex align="center" gap={8} style={{ padding: '12px 0' }}>
                        <FilterOutlined style={{ fontSize: 20 }} />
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
                                    { value: 'NA', label: 'N/A (chưa có thời gian thi công)' },
                                ]}
                            />
                        </Form.Item>
                    </div>
                </Form>
            </Card>

            {/* SUMMARY CARDS */}
            <Flex
                gap={16}
                justify="space-between"
                style={{ width: '100%' }}
            >
                <div className="progress-grid">
                    <>
                        <style>{`
    .progress-grid {
      width: 65%;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
    }

    /* Tablet */
    @media (max-width: 1024px) {
      .progress-grid {
        grid-template-columns: repeat(2, 1fr);
      }
    }

    /* Mobile */
    @media (max-width: 768px) {
      .progress-grid {
        width: 100%;
        grid-template-columns: 1fr;
      }
    }
  `}</style>

                    </>
                    <SummaryCard
                        title="% Dự kiến trung bình"
                        icon={<CalendarOutlined style={{ fontSize: 18 }} />}
                        value={summaryCards.avgPlanned}
                        subtitle="Trung bình theo các loại (có thời gian)"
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
                        icon={summaryCards.avgDiffNum !== null && summaryCards.avgDiffNum < 0
                            ? <FallOutlined style={{ fontSize: 18 }} />
                            : <RiseOutlined style={{ fontSize: 18 }} />}
                        value={summaryCards.avgDiff}
                        valueColor={
                            summaryCards.avgDiffNum === null
                                ? '#8c8c8c'
                                : summaryCards.avgDiffNum >= 0 ? '#52c41a' : '#ff4d4f'
                        }
                        subtitle="% Thực tế - % Dự kiến"
                        color="#fa8c16"
                        loading={dataLoading}
                    />
                    <SummaryCard
                        title="Số hạng mục đạt"
                        icon={<CheckCircleOutlined style={{ fontSize: 18 }} />}
                        value={`${summaryCards.datCount}`}
                        subtitle="Bao gồm ĐẠT & VƯỢT tiến độ"
                        color="#52c41a"
                        loading={dataLoading}
                    />
                    <SummaryCard
                        title="Số hạng mục chậm tiến độ"
                        icon={<ExclamationCircleOutlined style={{ fontSize: 18 }} />}
                        value={`${summaryCards.chamCount}`}
                        valueColor="#ff4d4f"
                        subtitle="Cần đẩy nhanh tiến độ"
                        color="#ff4d4f"
                        loading={dataLoading}
                    />
                    <SummaryCard
                        title="Số hạng mục chưa có ngày đánh giá"
                        icon={<QuestionCircleOutlined style={{ fontSize: 18 }} />}
                        value={`${summaryCards.naCount}`}
                        valueColor="#8c8c8c"
                        subtitle="Chưa có ngày đánh giá"
                        color="#8c8c8c"
                        loading={dataLoading}
                    />
                </div>
                <div style={{ width: '35%' }}>
                    <StatusDistributionChart
                        chartData={chartRightData}
                        loading={dataLoading}
                    />
                </div>
            </Flex>

            {/* CHARTS */}
            <div
                style={{
                    width: '100%',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(1, minmax(0, 1fr))',
                    gap: '16px',
                }}
            >
                <TypeComparisonChart
                    chartData={chartLeftData}
                    loading={dataLoading}
                />
            </div>

            {/* TABLE */}
            <ProgressTable
                treeData={tableTreeData}
                evalDateStr={dayjs(evalDate).format('DD/MM/YYYY')}
                loading={dataLoading}
                selectedProject={selectedProject}
            />
        </Flex >
    );
};


// =========================================================
// SUMMARY CARD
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
                <Flex gap={12} align="start">
                    <div
                        style={{
                            color: 'white',
                            backgroundColor: color,
                            borderRadius: '8px',
                            width: 35,
                            height: 35,
                            justifyContent: 'center',
                            alignItems: 'center',
                            display: 'flex',
                            flexShrink: 0,
                        }}
                    >
                        {icon}
                    </div>
                    <Flex vertical style={{ flex: 1 }}>
                        <Typography.Title level={5} >
                            {title}
                        </Typography.Title>
                        <Typography.Title
                            level={3}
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
// CHART LEFT: SO SÁNH THEO LOẠI MASTER DATA (GROUPED BAR)
// =========================================================

function TypeComparisonChart({ chartData, loading }) {
    const chartRef = useRef(null);

    useEffect(() => {
        let chartInstance = null;
        let isMounted = true;
        let handleResize = null;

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
                            const hasVal = item.value !== null && item.value !== undefined && !isNaN(item.value);
                            res += `${item.marker} ${item.seriesName}: <strong>${hasVal ? `${item.value}%` : 'N/A'}</strong><br/>`;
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
                        interval: 0,          // luôn hiện tất cả nhãn
                        hideOverlap: false,   // không ẩn nhãn chồng nhau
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
                            formatter: (p) => (p.value === null || p.value === undefined ? 'N/A' : `${p.value}%`),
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
                            formatter: (p) => (p.value === null || p.value === undefined ? 'N/A' : `${p.value}%`),
                            color: '#52c41a',
                            fontWeight: 'bold',
                            fontSize: 11,
                        },
                    },
                ],
            };

            chartInstance.setOption(option, true);

            handleResize = () => {
                if (chartInstance) chartInstance.resize();
            };
            window.addEventListener('resize', handleResize);
        }

        initChart();

    }, [chartData]);

    return (
        <Card
            size="small"
            title={
                <Flex align="center" gap={4} style={{ padding: '12px 0' }}>
                    <div style={{
                        color: 'white',
                        backgroundColor: '#1890ff',
                        borderRadius: '8px',
                        width: 35,
                        height: 35,
                        justifyContent: 'center',
                        alignItems: 'center',
                        display: 'flex',
                    }}>
                        <BarChartOutlined style={{ fontSize: 20 }} />
                    </div>
                    <Flex vertical style={{ flex: 1 }}>
                        <Typography.Title level={5} strong style={{ marginBottom: 0 }}>
                            Biểu đồ tiến độ theo Loại
                        </Typography.Title>
                        <Typography.Text type="secondary" style={{ fontWeight: 400 }}>
                            So sánh % Dự kiến vs % Thực tế theo Loại
                        </Typography.Text>
                    </Flex>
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
// CHART RIGHT: PHÂN BỔ TRẠNG THÁI (DONUT)
// =========================================================

function StatusDistributionChart({ chartData, loading }) {
    const chartRef = useRef(null);

    useEffect(() => {
        let chartInstance = null;
        let isMounted = true;
        let handleResize = null;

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
                    data: ['CHẬM TIẾN ĐỘ', 'ĐẠT', 'VƯỢT TIẾN ĐỘ', 'N/A'],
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
                            formatter: (p) => (p.value > 0 ? `${p.value} Hạng mục` : ''),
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

            handleResize = () => {
                if (chartInstance) chartInstance.resize();
            };
            window.addEventListener('resize', handleResize);
        }

        initChart();

    }, [chartData]);

    return (
        <Card
            size="small"
            title={
                <Flex align="center" gap={4} style={{ padding: '12px 0' }}>
                    <div style={{
                        color: 'white',
                        backgroundColor: '#bfffc6ff',
                        borderRadius: '8px',
                        width: 35,
                        height: 35,
                        justifyContent: 'center',
                        alignItems: 'center',
                        display: 'flex',
                    }}>
                        <PieChartOutlined style={{ fontSize: 20, color: '#01db17ff' }} />
                    </div>
                    <Flex vertical style={{ flex: 1 }}>
                        <Typography.Title level={5} strong style={{ marginBottom: 0 }}>
                            Phân bổ trạng thái tiến độ
                        </Typography.Title>
                        <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                            Số lượng hạng mục ĐẠT / CHẬM / VƯỢT / N/A
                        </Typography.Text>
                    </Flex>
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
// PROGRESS TABLE (3 CẤP: DỰ ÁN -> KHU VỰC -> LOẠI)
// =========================================================

function ProgressTable({ treeData, evalDateStr, loading, selectedProject }) {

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
                ['BẢNG TIẾN ĐỘ THEO DỰ ÁN → KHU VỰC → LOẠI MASTER DATA'],
                [`Ngày đánh giá: ${evalDateStr}`],
                [],
                [
                    'DỰ ÁN / KHU VỰC / LOẠI',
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

            const pushRow = (row, indent) => {
                excelRows.push([
                    `${indent}${row.nameLabel}`,
                    row.startDate,
                    row.endDate,
                    row.elapsedDays,
                    row.totalDays,
                    fmtPct(row.plannedProgress),
                    fmtPct(row.actualProgress),
                    row.diffPercentStr,
                    row.statusText,
                ]);
            };

            treeData.forEach((projRow) => {
                pushRow(projRow, '');
                (projRow.children || []).forEach((areaRow) => {
                    pushRow(areaRow, '  ');
                    (areaRow.children || []).forEach((itemRow) => {
                        pushRow(itemRow, '    ');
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

    // Ô văn bản thường: '—' xám nhạt, 'N/A' xám đậm, còn lại màu thường
    const renderPlainCell = (val) => {
        let color = '#262626';
        if (val === '—') color = '#bfbfbf';
        else if (val === NA) color = '#8c8c8c';
        return <span style={{ color, fontSize: 12 }}>{val}</span>;
    };

    const columns = [
        {
            title: 'DỰ ÁN / KHU VỰC / LOẠI',
            dataIndex: 'nameLabel',
            key: 'nameLabel',
            width: 250,
            fixed: 'left',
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

                // Cấp 3: Loại master data
                return (
                    <div style={{ paddingLeft: 24 }}>
                        <Tag
                            color={pickTagColor(record.nameLabel)}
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
            render: (val) => renderPlainCell(val),
        },
        {
            title: 'NGÀY BÀN GIAO',
            dataIndex: 'endDate',
            key: 'endDate',
            width: 120,
            align: 'center',
            render: (val) => renderPlainCell(val),
        },
        {
            title: 'SỐ NGÀY ĐÃ QUA',
            dataIndex: 'elapsedDays',
            key: 'elapsedDays',
            width: 120,
            align: 'center',
            render: (val) => renderPlainCell(val),
        },
        {
            title: 'TỔNG NGÀY KH',
            dataIndex: 'totalDays',
            key: 'totalDays',
            width: 120,
            align: 'center',
            render: (val) => renderPlainCell(val),
        },
        {
            title: '% DỰ KIẾN',
            dataIndex: 'plannedProgress',
            key: 'plannedProgress',
            width: 110,
            align: 'right',
            render: (val, record) => {
                if (val === null || val === undefined) {
                    return <span style={{ color: '#8c8c8c', fontSize: 12 }}>{NA}</span>;
                }
                return (
                    <span
                        style={{
                            fontWeight: 'bold',
                            color: record.level === 3 ? '#1677ff' : '#0f172a',
                            fontSize: 12,
                        }}
                    >
                        {fmtPct(val)}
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
            render: (val, record) => {
                const planned = record.plannedProgress;
                let color = '#262626'; // không có % dự kiến -> màu trung tính
                if (planned !== null && planned !== undefined) {
                    color = val >= planned ? '#52c41a' : '#faad14';
                }
                return (
                    <span style={{ fontWeight: 'bold', color, fontSize: 12 }}>
                        {fmtPct(val)}
                    </span>
                );
            },
        },
        {
            title: 'CHÊNH LỆCH',
            dataIndex: 'diffPercentStr',
            key: 'diffPercentStr',
            width: 110,
            align: 'right',
            render: (val, record) => {
                const diff = record.diffPercent;
                let color = '#8c8c8c';
                if (diff !== null && diff !== undefined) {
                    color = diff >= 0 ? '#52c41a' : '#ff4d4f';
                }
                return (
                    <span style={{ fontWeight: 'bold', color, fontSize: 12 }}>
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
            fixed: 'right',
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
            fixed: 'right',
            render: (_, record) => (
                <Progress
                    percent={Math.min(100, Math.max(0, record.actualProgress || 0))}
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
                <Flex align="center" gap={4} style={{ padding: '12px 0' }}>
                    <div style={{
                        color: 'white',
                        backgroundColor: '#b2d6ffff',
                        borderRadius: '8px',
                        width: 35,
                        height: 35,
                        justifyContent: 'center',
                        alignItems: 'center',
                        display: 'flex',
                    }}>
                        <RiseOutlined style={{ fontSize: 20, color: '#4349f5ff' }} />
                    </div>
                    <Flex vertical style={{ flex: 1 }}>
                        <Typography.Title level={5} strong style={{ marginBottom: 0 }}>
                            Chi tiết tiến độ
                        </Typography.Title>
                        <Typography.Text type="secondary" style={{ fontWeight: 400 }}>
                            {`Ngày đánh giá: ${evalDateStr}  •  Dự án: ${selectedProject?.Name || 'Tất cả dự án'}`}
                        </Typography.Text>
                    </Flex>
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
                pagination={{
                    pageSize: 10
                }}
                size="small"
                bordered
                defaultExpandAllRows
                scroll={{ x: 1200 }}
            />
        </Card>
    );
}

// =========================================================
// RENDER TO NOCOBASE CTX
// =========================================================

ctx.render(<App />);