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
    message,
} = antd;

const {
    ReloadOutlined,
    SyncOutlined,
    FilterOutlined,
    RiseOutlined,
    FallOutlined,
    DollarOutlined,
    OrderedListOutlined,
    TeamOutlined,
    EnvironmentOutlined,
    BarChartOutlined,
    ApartmentOutlined,
    CaretRightFilled,
    CloudDownloadOutlined,
    CalendarOutlined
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

const PROJECT_COLLECTION =
    'PUN_Projects';

const AREA_COLLECTION =
    'PUN_Areas';

const MASTER_DATA_COLLECTION =
    'PUN_Master_Data_App';

const EMPLOYEE_COLLECTION =
    'PUN_Employees';

const EMPLOYEE_PROJECT_COLLECTION =
    'PUN_Employee_MDProjects';

const EXECUTION_PLANS_COLLECTION =
    'PUN_Execution_Plans';

const CONSTRUCTION_DECLARATION_COLLECTION =
    'PUN_Construction_Declaration';

const PROCESS_TYPE_COLLECTION =
    'PUN_Process_Types';

const PAGE_SIZE = 200;

const SEARCH_DEBOUNCE = 500;



// =========================================================
// DAYJS
// =========================================================

const dayjs =
    ctxDayjs ||
    window.dayjs;

// =========================================================
// FORMAT CURRENCY
// =========================================================

const formatCurrency = (
    value
) => {
    if (
        value === null ||
        value === undefined ||
        value === ''
    ) {
        return '0đ';
    }

    const number = Number(value) || 0;

    return `${number.toLocaleString(
        'en-US',
        {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
        }
    )}đ`;
};

// =========================================================
// TREND CALCULATOR
// =========================================================

const calculateTrend = (todayVal, yesterdayVal) => {
    if (!yesterdayVal || yesterdayVal === 0) {
        if (todayVal > 0) {
            return { trend: '100%', trendType: 'up' };
        }
        return { trend: '0%', trendType: 'up' };
    }

    const diffPercent = ((todayVal - yesterdayVal) / yesterdayVal) * 100;
    if (diffPercent >= 0) {
        return {
            trend: `${diffPercent.toFixed(2)}%`,
            trendType: 'up',
        };
    }
    return {
        trend: `${Math.abs(diffPercent).toFixed(2)}%`,
        trendType: 'down',
    };
};

const getResponseData = (response) => {
    return response?.data?.data || [];
};

const normalizeId = (value) => {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'object') {
        return Number(value.id);
    }
    const num = Number(value);
    return isNaN(num) ? null : num;
};


// =========================================================
// APP
// =========================================================

const App = () => {

    // =======================================================
    // FORM
    // =======================================================

    const [form] = Form.useForm();


    // =======================================================
    // DATA
    // =======================================================

    const [projects, setProjects] = useState([]);
    const [areas, setAreas] = useState([]);
    const [masterData, setMasterData] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [processTypes, setProcessTypes] = useState([]);

    const [todayExecutionPlans, setTodayExecutionPlans] = useState([]);
    const [yesterdayExecutionPlans, setYesterdayExecutionPlans] = useState([]);
    const [weekExecutionPlans, setWeekExecutionPlans] = useState([]);

    const [todayDeclarations, setTodayDeclarations] = useState([]);
    const [yesterdayDeclarations, setYesterdayDeclarations] = useState([]);



    // =======================================================
    // LOADING
    // =======================================================

    const [cardsLoading, setCardsLoading] = useState(false);
    const [projectLoading, setProjectLoading] = useState(false);
    const [areaLoading, setAreaLoading] = useState(false);
    const [masterDataLoading, setMasterDataLoading] = useState(false);
    const [employeeLoading, setEmployeeLoading] = useState(false);


    // =======================================================
    // SEARCH TIMER
    // =======================================================

    const projectSearchTimerRef = useRef(null);
    const areaSearchTimerRef = useRef(null);
    const masterDataSearchTimerRef = useRef(null);
    const employeeSearchTimerRef = useRef(null);


    // =======================================================
    // REQUEST SEQUENCE
    // =======================================================

    const projectRequestRef = useRef(0);
    const areaRequestRef = useRef(0);
    const masterDataRequestRef = useRef(0);
    const employeeRequestRef = useRef(0);
    const planRequestRef = useRef(0);


    // =======================================================
    // HELPER
    // =======================================================

    const getSelectedProject = () => {
        const value = form.getFieldValue('projectId');
        return value ? Number(value) : null;
    };


    // =======================================================
    // FETCH EXECUTION PLANS FOR A SPECIFIC DATE (filtered by startDate)
    // =======================================================

    const fetchPlansForDate = useCallback(async (dateStr, filterValues = {}) => {
        const {
            projectId,
            areaId,
            masterDataId,
        } = filterValues;

        const conditions = [
            {
                startDate: {
                    $dateOn: dateStr,
                },
            },
        ];

        if (projectId) {
            conditions.push({
                idProject: {
                    $eq: Number(projectId),
                },
            });
        }

        if (areaId) {
            conditions.push({
                idArea: {
                    $eq: Number(areaId),
                },
            });
        }

        if (masterDataId) {
            conditions.push({
                $or: [
                    {
                        idBoqAreaMapping: {
                            $eq: Number(masterDataId),
                        },
                    },
                    {
                        'executionPlanItems.idMasterDataApp': {
                            $eq: Number(masterDataId),
                        },
                    },
                ],
            });
        }

        if (masterDataId) {
            conditions.push({
                'executionPlanItems.idMasterDataApp': {
                    $eq: Number(masterDataId),
                },
            });
        }

        const filter = { $and: conditions };

        const response = await ctx.request({
            url: `${EXECUTION_PLANS_COLLECTION}:list`,
            method: 'get',
            params: {
                page: 1,
                pageSize: 10000,
                sort: ['-id'],
                fields: [
                    'id',
                    'idProject',
                    'idBoqAreaMapping',
                    'idArea',
                    'startDate',
                    'endDate',
                    'status',
                ],
                appends: [
                    'project',
                    'area',
                    'executionPlanItems',
                    'executionPlanItems.masterDataApp',
                    'executionPlanItems.masterDataApp.processType',
                    'executionPlanItems.executionPlanParticipants',
                    'executionPlanItems.executionPlanParticipants.employee',
                    'executionPlanItems.executionPlanParticipants.employee.skillLevel',
                    'planAssignees',
                    'planAssignees.employee',
                    'planAssignees.employee.skillLevel',
                    'boqAreaMapping',
                    'boqAreaMapping.masterDataApp',
                    'boqAreaMapping.masterDataApp.processType',
                ],
                filter: JSON.stringify(filter),
            },
        });

        return getResponseData(response);
    }, []);


    // =======================================================
    // FETCH CONSTRUCTION DECLARATIONS FOR A SPECIFIC DATE (filtered by declarationDate)
    // =======================================================

    const fetchDeclarationsForDate = useCallback(async (dateStr, masterDataAppIds = [], filterValues = {}) => {
        const { projectId, areaId, masterDataId } = filterValues;

        const conditions = [
            {
                parentId: { $notEmpty: true },
                declarationDate: {
                    $eq: dateStr,
                },
            },
        ];

        if (masterDataId) {
            conditions.push({
                idMasterDataApp: {
                    $eq: Number(masterDataId),
                },
            });
        } else if (masterDataAppIds && masterDataAppIds.length > 0) {
            conditions.push({
                idMasterDataApp: {
                    $in: masterDataAppIds,
                },
            });
        }

        if (projectId) {
            conditions.push({ 'masterDataApp.idProject': { $eq: Number(projectId) } });
        }
        if (areaId) {
            conditions.push({ 'boqAreaMapping.idArea': { $eq: Number(areaId) } });
        }

        const filter = { $and: conditions };

        const response = await ctx.request({
            url: `${CONSTRUCTION_DECLARATION_COLLECTION}:list`,
            method: 'get',
            params: {
                page: 1,
                pageSize: 10000,
                sort: ['-id'],
                fields: [
                    'id',
                    'idMasterDataApp',
                    'declarationDate',
                    'createdAt',
                ],
                appends: ['employeeWorkers', 'masterDataApp', 'boqAreaMapping'],
                filter: JSON.stringify(filter),
            },
        });

        return getResponseData(response);
    }, []);


    // =======================================================
    // LOAD DASHBOARD DATA (Parallel fetch for 7 days of week and yesterday)
    // =======================================================

    const loadExecutionPlans = useCallback(async (filterValues = {}) => {
        const requestId = ++planRequestRef.current;

        try {
            setCardsLoading(true);

            const currentPlanDate = filterValues.planDate || form.getFieldValue('planDate') || dayjs();
            const selectedDate = dayjs(currentPlanDate);
            const selectedDateStr = selectedDate.format('YYYY-MM-DD');
            const yesterdayDateStr = selectedDate.subtract(1, 'day').format('YYYY-MM-DD');

            // 1. Parallel fetch for 7 days around selected date (-3 to +3)
            const weekDatesList = [];
            for (let i = -3; i <= 3; i++) {
                weekDatesList.push(selectedDate.add(i, 'day').format('YYYY-MM-DD'));
            }

            const weekPlansList = await Promise.all(
                weekDatesList.map(dateStr => fetchPlansForDate(dateStr, filterValues))
            );

            if (requestId !== planRequestRef.current) return;

            const todayPlans = weekPlansList[3] || [];
            const yesterdayPlans = weekPlansList[2] || [];

            setTodayExecutionPlans(todayPlans);
            setYesterdayExecutionPlans(yesterdayPlans);
            setWeekExecutionPlans(weekPlansList);

            // 2. Extract masterDataAppIds for declarations
            const todayMasterDataAppIds = [
                ...new Set(
                    todayPlans.flatMap(p =>
                        (p.executionPlanItems || [])
                            .map(item => normalizeId(item.idMasterDataApp || item.masterDataApp?.id))
                            .filter(Boolean)
                    )
                ),
            ];

            const yesterdayMasterDataAppIds = [
                ...new Set(
                    yesterdayPlans.flatMap(p =>
                        (p.executionPlanItems || [])
                            .map(item => normalizeId(item.idMasterDataApp || item.masterDataApp?.id))
                            .filter(Boolean)
                    )
                ),
            ];

            // 3. Parallel fetch for today and yesterday declarations (filtered by declarationDate)
            const [todayDecls, yesterdayDecls] = await Promise.all([
                fetchDeclarationsForDate(selectedDateStr, todayMasterDataAppIds, filterValues),
                fetchDeclarationsForDate(yesterdayDateStr, yesterdayMasterDataAppIds, filterValues),
            ]);

            if (requestId !== planRequestRef.current) return;

            setTodayDeclarations(todayDecls);
            setYesterdayDeclarations(yesterdayDecls);
        } catch (error) {
            console.error('Load dashboard execution plans error:', error);
            if (requestId === planRequestRef.current) {
                setTodayExecutionPlans([]);
                setYesterdayExecutionPlans([]);
                setWeekExecutionPlans([]);
                setTodayDeclarations([]);
                setYesterdayDeclarations([]);
            }
        } finally {
            if (requestId === planRequestRef.current) {
                setCardsLoading(false);
            }
        }
    }, [form, fetchPlansForDate, fetchDeclarationsForDate]);


    // =======================================================
    // LOAD PROCESS TYPES
    // =======================================================

    const loadProcessTypes = useCallback(async () => {
        try {
            const response = await ctx.request({
                url: `${PROCESS_TYPE_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: 1000,
                    sort: ['id'],
                    fields: ['id', 'name', 'code', 'type'],
                    filter: JSON.stringify({
                        $and: [
                            { type: { $eq: 'main' } },
                        ]
                    })
                },
            });
            setProcessTypes(getResponseData(response));
        } catch (error) {
            console.error('Load process types error:', error);
            setProcessTypes([]);
        }
    }, []);


    // =======================================================
    // LOAD PROJECTS
    // =======================================================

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

            if (requestId !== projectRequestRef.current) return;
            setProjects(getResponseData(response));
        } catch (error) {
            console.error('Load projects error:', error);
            if (requestId === projectRequestRef.current) {
                message.error('Không thể tải danh sách dự án.');
                setProjects([]);
            }
        } finally {
            if (requestId === projectRequestRef.current) {
                setProjectLoading(false);
            }
        }
    }, []);


    // =======================================================
    // LOAD AREAS
    // =======================================================

    const loadAreas = useCallback(async (projectId, keyword = '') => {
        const requestId = ++areaRequestRef.current;

        try {
            setAreaLoading(true);

            const search = String(keyword || '').trim();
            const conditions = [];

            if (projectId) {
                conditions.push({
                    f_IDProject: { $eq: Number(projectId) },
                });
            }

            if (search) {
                conditions.push({
                    $or: [{ fullName: { $includes: search } }],
                });
            }

            const filter = conditions.length > 0 ? { $and: conditions } : {};

            const response = await ctx.request({
                url: `${AREA_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: PAGE_SIZE,
                    sort: ['fullName'],
                    fields: ['id', 'fullName', 'f_IDProject'],
                    filter: JSON.stringify(filter),
                },
            });

            if (requestId !== areaRequestRef.current) return;
            setAreas(getResponseData(response));
        } catch (error) {
            console.error('Load areas error:', error);
            if (requestId === areaRequestRef.current) {
                message.error('Không thể tải danh sách khu vực.');
                setAreas([]);
            }
        } finally {
            if (requestId === areaRequestRef.current) {
                setAreaLoading(false);
            }
        }
    }, []);


    // =======================================================
    // LOAD MASTER DATA
    // =======================================================

    const loadMasterData = useCallback(async (projectId, keyword = '') => {
        const requestId = ++masterDataRequestRef.current;

        try {
            setMasterDataLoading(true);

            const search = String(keyword || '').trim();
            const conditions = [
                { parentId: { $notEmpty: true } }
            ];

            if (projectId) {
                conditions.push({
                    idProject: { $eq: Number(projectId) },
                });
            }

            if (search) {
                conditions.push({
                    $or: [
                        { itemCode: { $includes: search } },
                        { itemName: { $includes: search } },
                        { title: { $includes: search } },
                        { boqCode: { $includes: search } },
                    ],
                });
            }

            const filter = conditions.length > 0 ? { $and: conditions } : {};

            const response = await ctx.request({
                url: `${MASTER_DATA_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: PAGE_SIZE,
                    sort: ['itemName'],
                    fields: [
                        'id',
                        'title',
                        'itemName',
                        'itemCode',
                        'projectCode',
                        'idProject',
                        'boqCode',
                    ],
                    appends: [
                        'processType'
                    ],
                    filter: JSON.stringify(filter),
                },
            });

            if (requestId !== masterDataRequestRef.current) return;
            setMasterData(getResponseData(response));
        } catch (error) {
            console.error('Load master data error:', error);
            if (requestId === masterDataRequestRef.current) {
                message.error('Không thể tải danh sách hạng mục.');
                setMasterData([]);
            }
        } finally {
            if (requestId === masterDataRequestRef.current) {
                setMasterDataLoading(false);
            }
        }
    }, []);


    // =======================================================
    // LOAD EMPLOYEES
    // =======================================================

    const loadEmployees = useCallback(async (projectId, keyword = '') => {
        const requestId = ++employeeRequestRef.current;

        try {
            setEmployeeLoading(true);
            const search = String(keyword || '').trim();

            if (!projectId) {
                const conditions = [
                    { status: { $eq: 'ACTIVE' } },
                    { deletedAt: { $empty: true } },
                    { code: { $notEmpty: true } },
                    { idPosition: { $notIn: [1, 7, 8] } },
                ];

                if (search) {
                    conditions.push({
                        $or: [
                            { code: { $includes: search } },
                            { name: { $includes: search } },
                        ],
                    });
                }

                const filter = { $and: conditions };

                const response = await ctx.request({
                    url: `${EMPLOYEE_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: PAGE_SIZE,
                        sort: ['name'],
                        fields: ['id', 'code', 'name'],
                        appends: ['skillLevel'],
                        filter: JSON.stringify(filter),
                    },
                });

                if (requestId !== employeeRequestRef.current) return;
                setEmployees(getResponseData(response));
                return;
            }

            const mappingResponse = await ctx.request({
                url: `${EMPLOYEE_PROJECT_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: 10000,
                    fields: ['id', 'idEmployee', 'idProject'],
                    filter: JSON.stringify({
                        idProject: { $eq: Number(projectId) },
                    }),
                },
            });

            const mappings = getResponseData(mappingResponse);
            const employeeIds = [
                ...new Set(
                    mappings
                        .map(item => normalizeId(item.idEmployee))
                        .filter(id => Number.isFinite(id) && id > 0 && id !== 7 && id !== 8)
                ),
            ];

            if (employeeIds.length === 0) {
                if (requestId === employeeRequestRef.current) {
                    setEmployees([]);
                }
                return;
            }

            const conditions = [{ id: { $in: employeeIds } }];

            if (search) {
                conditions.push({
                    $or: [
                        { code: { $includes: search } },
                        { name: { $includes: search } },
                    ],
                });
            }

            const filter = { $and: conditions };

            const response = await ctx.request({
                url: `${EMPLOYEE_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: PAGE_SIZE,
                    sort: ['name'],
                    fields: ['id', 'code', 'name'],
                    filter: JSON.stringify(filter),
                },
            });

            if (requestId !== employeeRequestRef.current) return;
            setEmployees(getResponseData(response));
        } catch (error) {
            console.error('Load employees error:', error);
            if (requestId === employeeRequestRef.current) {
                message.error('Không thể tải danh sách nhân viên.');
                setEmployees([]);
            }
        } finally {
            if (requestId === employeeRequestRef.current) {
                setEmployeeLoading(false);
            }
        }
    }, []);


    // =======================================================
    // INITIAL LOAD
    // =======================================================

    useEffect(() => {
        const initialValues = {
            projectId: null,
            planDate: dayjs(),
            areaId: null,
            masterDataId: null,
            employeeId: null,
        };

        form.setFieldsValue(initialValues);

        loadProjects();
        loadAreas(null);
        loadMasterData(null);
        loadEmployees(null);
        loadProcessTypes();
        loadExecutionPlans(initialValues);
    }, [
        form,
        loadProjects,
        loadAreas,
        loadMasterData,
        loadEmployees,
        loadProcessTypes,
        loadExecutionPlans,
    ]);

    const handleRefreshPage = useCallback(() => {
        loadExecutionPlans(form.getFieldsValue());
    }, [loadExecutionPlans]);


    // =======================================================
    // SEARCH HANDLERS
    // =======================================================

    const handleProjectSearch = (value) => {
        if (projectSearchTimerRef.current) {
            clearTimeout(projectSearchTimerRef.current);
        }
        projectSearchTimerRef.current = setTimeout(() => {
            loadProjects(value);
        }, SEARCH_DEBOUNCE);
    };

    const handleAreaSearch = (value) => {
        if (areaSearchTimerRef.current) {
            clearTimeout(areaSearchTimerRef.current);
        }
        areaSearchTimerRef.current = setTimeout(() => {
            loadAreas(getSelectedProject(), value);
        }, SEARCH_DEBOUNCE);
    };

    const handleMasterDataSearch = (value) => {
        if (masterDataSearchTimerRef.current) {
            clearTimeout(masterDataSearchTimerRef.current);
        }
        masterDataSearchTimerRef.current = setTimeout(() => {
            loadMasterData(getSelectedProject(), value);
        }, SEARCH_DEBOUNCE);
    };

    const handleEmployeeSearch = (value) => {
        if (employeeSearchTimerRef.current) {
            clearTimeout(employeeSearchTimerRef.current);
        }
        employeeSearchTimerRef.current = setTimeout(() => {
            loadEmployees(getSelectedProject(), value);
        }, SEARCH_DEBOUNCE);
    };


    // =======================================================
    // PROJECT CHANGE
    // =======================================================

    const handleProjectChange = async (value) => {
        const projectId = value ? Number(value) : null;

        if (areaSearchTimerRef.current) clearTimeout(areaSearchTimerRef.current);
        if (masterDataSearchTimerRef.current) clearTimeout(masterDataSearchTimerRef.current);
        if (employeeSearchTimerRef.current) clearTimeout(employeeSearchTimerRef.current);

        const currentValues = {
            ...form.getFieldsValue(),
            projectId: projectId,
            areaId: null,
            masterDataId: null,
            employeeId: null,
        };

        form.setFieldsValue(currentValues);

        setAreas([]);
        setMasterData([]);
        setEmployees([]);

        await Promise.all([
            loadAreas(projectId),
            loadMasterData(projectId),
            loadEmployees(projectId),
            loadExecutionPlans(currentValues),
        ]);
    };


    // =======================================================
    // DATE CHANGE
    // =======================================================

    const handleDateChange = (value) => {
        const currentValues = {
            ...form.getFieldsValue(),
            planDate: value,
        };
        form.setFieldValue('planDate', value);
        loadExecutionPlans(currentValues);
    };


    // =======================================================
    // FORM VALUES CHANGE
    // =======================================================

    const handleValuesChange = (changedValues, allValues) => {
        loadExecutionPlans(allValues);
    };


    // =======================================================
    // RESET
    // =======================================================

    const handleReset = async () => {
        if (projectSearchTimerRef.current) clearTimeout(projectSearchTimerRef.current);
        if (areaSearchTimerRef.current) clearTimeout(areaSearchTimerRef.current);
        if (masterDataSearchTimerRef.current) clearTimeout(masterDataSearchTimerRef.current);
        if (employeeSearchTimerRef.current) clearTimeout(employeeSearchTimerRef.current);

        const resetValues = {
            projectId: null,
            planDate: dayjs(),
            areaId: null,
            masterDataId: null,
            employeeId: null,
        };

        form.resetFields();
        form.setFieldsValue(resetValues);

        setAreas([]);
        setMasterData([]);
        setEmployees([]);

        await Promise.all([
            loadProjects(),
            loadAreas(null),
            loadMasterData(null),
            loadEmployees(null),
            loadExecutionPlans(resetValues),
        ]);
    };


    // =======================================================
    // OPTIONS
    // =======================================================

    const projectOptions = projects.map(project => ({
        value: Number(project.id),
        label: `${project.Project_definition || ''}${project.Name ? ` - ${project.Name}` : ''}`,
    }));

    const areaOptions = areas.map(area => ({
        value: Number(area.id),
        label: area.fullName || `Khu vực ${area.id}`,
    }));

    const masterDataOptions = masterData.map(item => ({
        value: Number(item.id),
        label: (
            <Flex justify='space-between' align='center'>
                {item.itemName}
                <Tag color="blue">{item.processType.name}</Tag>
            </Flex>
        ),
    }));

    const employeeOptions = employees.map(employee => {
        const code = employee.code || '';
        return {
            value: Number(employee.id),
            label: (
                <Flex justify='space-between' align='center'>
                    {`${code ? `${code} - ` : ''}${employee.name}`}
                    <Tag color={employee?.skillLevel?.id === 1 ? 'blue' : 'default'}>{employee?.skillLevel?.name}</Tag>
                </Flex>
            ),
        };
    });


    // =======================================================
    // CARDS COMPUTATION BASED ON DATE-FILTERED PLANS & DECLARATIONS
    // =======================================================

    const watchedEmployeeId = Form.useWatch('employeeId', form);
    const selectedEmployeeId = watchedEmployeeId ? Number(watchedEmployeeId) : null;

    const watchedMasterDataId = Form.useWatch('masterDataId', form);
    const selectedMasterDataId = watchedMasterDataId ? Number(watchedMasterDataId) : null;

    const cards = useMemo(() => {
        const isSelectedEmp = (empId) => {
            const id = normalizeId(empId);
            if (id === null || isNaN(id)) return false;
            return !selectedEmployeeId || id === selectedEmployeeId;
        };

        const isSelectedMasterData = (masterDataId) => {
            const id = normalizeId(masterDataId);
            if (id === null || isNaN(id)) return false;
            return !selectedMasterDataId || id === selectedMasterDataId;
        };

        const planMatchesEmployee = (p) => {
            if (!selectedEmployeeId) return true;

            const assignees = p.planAssignees || p.assignees || [];
            if (assignees.some(a => normalizeId(a.idEmployee || a.employeeId || a.employee?.id) === selectedEmployeeId)) {
                return true;
            }

            const items = p.executionPlanItems || p.items || [];
            for (const item of items) {
                const participants = item.executionPlanParticipants || [];
                if (participants.some(part => normalizeId(part.idEmployee || part.employeeId || part.employee?.id) === selectedEmployeeId)) {
                    return true;
                }
            }

            return false;
        };

        const planMatchesMasterData = (p) => {
            if (!selectedMasterDataId) return true;
            const items = p.executionPlanItems || p.items || [];
            return items.some(item => isSelectedMasterData(item.idMasterDataApp || item.masterDataApp?.id || p.idBoqAreaMapping || p.boqAreaMapping?.idMasterDataApp));
        };

        // 1. Personnel (Nhân sự huy động) - idEmployee from executionPlanParticipants
        const getPersonnelIds = (planList) => {
            const ids = new Set();
            planList.forEach(p => {
                const items = p.executionPlanItems || p.items || [];
                items.forEach(item => {
                    const itemId = item.idMasterDataApp || item.masterDataApp?.id || p.idBoqAreaMapping || p.boqAreaMapping?.idMasterDataApp;
                    if (isSelectedMasterData(itemId)) {
                        const participants = item.executionPlanParticipants || [];
                        participants.forEach(part => {
                            const empId = normalizeId(part.idEmployee || part.employeeId || part.employee?.id);
                            if (empId !== null && !isNaN(empId) && isSelectedEmp(empId)) {
                                ids.add(empId);
                            }
                        });
                    }
                });
            });
            return ids;
        };

        const todayPersonnel = getPersonnelIds(todayExecutionPlans).size;
        const yesterdayPersonnel = getPersonnelIds(yesterdayExecutionPlans).size;
        const personnelTrend = calculateTrend(todayPersonnel, yesterdayPersonnel);

        // 2. Construction Areas (Khu vực thi công)
        const getAreaIds = (planList) => {
            const ids = new Set();
            planList.forEach(p => {
                if (planMatchesEmployee(p) && planMatchesMasterData(p)) {
                    const areaId = normalizeId(p.idArea || p.area?.id || p.boqAreaMapping?.idArea || p.boqAreaMapping?.area?.id);
                    if (areaId !== null && !isNaN(areaId)) ids.add(areaId);
                }
            });
            return ids;
        };

        const todayAreas = getAreaIds(todayExecutionPlans).size;
        const yesterdayAreas = getAreaIds(yesterdayExecutionPlans).size;
        const areaTrend = calculateTrend(todayAreas, yesterdayAreas);

        // 3. Construction Items (Hạng mục thi công)
        const getItemCount = (planList) => {
            const itemSet = new Set();
            planList.forEach(p => {
                const items = p.executionPlanItems || p.items || [];
                if (items.length > 0) {
                    items.forEach(item => {
                        const itemId = normalizeId(item.idMasterDataApp || item.masterDataApp?.id || p.idBoqAreaMapping || p.boqAreaMapping?.idMasterDataApp);
                        if (itemId !== null && !isNaN(itemId) && isSelectedMasterData(itemId)) {
                            let matchesEmp = !selectedEmployeeId;
                            if (selectedEmployeeId) {
                                const participants = item.executionPlanParticipants || [];
                                if (participants.some(part => normalizeId(part.idEmployee || part.employeeId || part.employee?.id) === selectedEmployeeId)) {
                                    matchesEmp = true;
                                } else {
                                    const assignees = p.planAssignees || p.assignees || [];
                                    if (assignees.some(a => normalizeId(a.idEmployee || a.employeeId || a.employee?.id) === selectedEmployeeId)) {
                                        matchesEmp = true;
                                    }
                                }
                            }

                            if (matchesEmp) {
                                itemSet.add(itemId);
                            }
                        }
                    });
                } else if (planMatchesEmployee(p) && planMatchesMasterData(p)) {
                    const itemId = normalizeId(p.idBoqAreaMapping || p.boqAreaMapping?.idMasterDataApp || p.boqAreaMapping?.masterDataApp?.id);
                    if (itemId !== null && !isNaN(itemId)) itemSet.add(itemId);
                }
            });
            return itemSet.size;
        };

        const todayItems = getItemCount(todayExecutionPlans);
        const yesterdayItems = getItemCount(yesterdayExecutionPlans);
        const itemTrend = calculateTrend(todayItems, yesterdayItems);

        // 4. Installation Value (Trị giá lắp đặt) 
        const getInstallationValue = (planList) => {
            let total = 0;
            planList.forEach(p => {
                let planParticipantTotal = 0;
                let hasParticipants = false;

                const items = p.executionPlanItems || [];
                items.forEach(item => {
                    const itemId = item.idMasterDataApp || item.masterDataApp?.id || p.idBoqAreaMapping || p.boqAreaMapping?.idMasterDataApp;
                    if (isSelectedMasterData(itemId)) {
                        const participants = item.executionPlanParticipants || [];
                        participants.forEach(part => {
                            const empId = normalizeId(part.idEmployee || part.employeeId || part.employee?.id);
                            if (empId !== null && isSelectedEmp(empId)) {
                                if (part.actualTotalAmount != null && part.actualTotalAmount !== '') {
                                    planParticipantTotal += Number(part.actualTotalAmount || 0);
                                    hasParticipants = true;
                                }
                            }
                        });
                    }
                });

                if (hasParticipants) {
                    total += planParticipantTotal;
                } else if (!selectedEmployeeId && planMatchesMasterData(p)) {
                    const boq = p.boqAreaMapping;
                    if (boq) {
                        if (boq.totalAmount != null && boq.totalAmount !== '') {
                            total += Number(boq.totalAmount || 0);
                        } else {
                            const qty = Number(boq.quantity || 0);
                            const rate = Number(boq.consumptionRatePerUnit || boq.masterDataApp?.consumptionRatePerUnit || 1);
                            const price = Number(boq.unitPrice || boq.masterDataApp?.unitPrice || 0);
                            total += qty * rate * price;
                        }
                    }
                }
            });
            return total;
        };

        const todayInstallation = getInstallationValue(todayExecutionPlans);
        const yesterdayInstallation = getInstallationValue(yesterdayExecutionPlans);
        const installationTrend = calculateTrend(todayInstallation, yesterdayInstallation);

        // 5. Planned BOQ Value (Trị giá BOQ kế hoạch) from executionPlanParticipants.actualTotalAmount
        const getBoqValue = (planList) => {
            let total = 0;
            planList.forEach(p => {
                const boq = p?.boqAreaMapping;
                if (boq) {
                    const qty = Number(boq.quantity || 0);
                    const price = Number(boq.masterDataApp?.costPrice || 0);
                    total += qty * price;
                }
            });
            return total;
        };

        const todayBoq = getBoqValue(todayExecutionPlans);
        const yesterdayBoq = getBoqValue(yesterdayExecutionPlans);
        const boqTrend = calculateTrend(todayBoq, yesterdayBoq);

        return [
            {
                id: 1,
                title: 'Nhân sự huy động',
                icon: <TeamOutlined style={{ fontSize: 18 }} />,
                value: todayPersonnel,
                prevValue: `vs ${yesterdayPersonnel} người ngày hôm trước`,
                trend: personnelTrend.trend,
                trendType: personnelTrend.trendType,
                color: '#06e8e4ff',
                bgGradient: '',
            },
            {
                id: 2,
                title: 'Khu vực thi công',
                icon: <EnvironmentOutlined style={{ fontSize: 18 }} />,
                value: todayAreas,
                prevValue: `vs ${yesterdayAreas} khu vực ngày hôm trước`,
                trend: areaTrend.trend,
                trendType: areaTrend.trendType,
                color: '#00a41eff',
                bgGradient: '',
            },
            {
                id: 3,
                title: 'Hạng mục thi công',
                icon: <OrderedListOutlined style={{ fontSize: 18 }} />,
                value: todayItems,
                prevValue: `vs ${yesterdayItems} hạng mục ngày hôm trước`,
                trend: itemTrend.trend,
                trendType: itemTrend.trendType,
                color: '#0080ffff',
                bgGradient: '',
            },
            {
                id: 4,
                title: 'Trị giá lắp đặt',
                icon: <DollarOutlined style={{ fontSize: 18 }} />,
                value: formatCurrency(todayInstallation),
                prevValue: `vs ${formatCurrency(yesterdayInstallation)} ngày hôm trước`,
                trend: installationTrend.trend,
                trendType: installationTrend.trendType,
                color: '#06c52cff',
                bgGradient: '',
            },
            {
                id: 5,
                title: 'Trị giá BOQ KH - Cost',
                icon: <DollarOutlined style={{ fontSize: 18 }} />,
                value: formatCurrency(todayBoq),
                prevValue: `vs ${formatCurrency(yesterdayBoq)} ngày hôm trước`,
                trend: boqTrend.trend,
                trendType: boqTrend.trendType,
                color: '#feaf1cff',
                bgGradient: '',
            },
        ];
    }, [todayExecutionPlans, yesterdayExecutionPlans, todayDeclarations, yesterdayDeclarations, selectedEmployeeId, selectedMasterDataId]);


    // =======================================================
    // CLEANUP
    // =======================================================

    useEffect(() => {
        return () => {
            if (projectSearchTimerRef.current) clearTimeout(projectSearchTimerRef.current);
            if (areaSearchTimerRef.current) clearTimeout(areaSearchTimerRef.current);
            if (masterDataSearchTimerRef.current) clearTimeout(masterDataSearchTimerRef.current);
            if (employeeSearchTimerRef.current) clearTimeout(employeeSearchTimerRef.current);
        };
    }, []);


    // =======================================================
    // RENDER
    // =======================================================

    const watchedPlanDate = Form.useWatch('planDate', form);
    const weekDates = useMemo(() => {
        const currentPlanDate = watchedPlanDate || form.getFieldValue('planDate') || dayjs();
        const centerDate = dayjs(currentPlanDate);
        const days = [];
        for (let i = -3; i <= 3; i++) {
            const d = centerDate.add(i, 'day');
            days.push({
                dateStr: d.format('YYYY-MM-DD'),
                label: d.format('DD/MM'),
            });
        }
        return days;
    }, [watchedPlanDate, form]);

    return (
        <Flex
            gap={16}
            flexDirection="row"
            align="center"
            wrap
            justify="center"
            style={{ width: '100%' }}
        >
            <Card
                title={
                    <Flex align="center" gap={6}>
                        <FilterOutlined style={{ fontSize: 20 }} />
                        <Typography.Title level={5} style={{ marginBottom: 0 }} strong>Bộ lọc tìm kiếm</Typography.Title>
                    </Flex>
                }
                size="small"
                extra={
                    <Flex align="center" gap={6} style={{ padding: '12px 0' }}>
                        <Button
                            icon={<ReloadOutlined />}
                            onClick={handleReset}
                        >
                            Đặt lại
                        </Button>
                        <Button
                            icon={<SyncOutlined />}
                            onClick={handleRefreshPage}
                        >
                            Làm mới trang
                        </Button>
                    </Flex>
                }
                bordered
                style={{ width: '100%' }}
                styles={{
                    body: {
                        padding: '12px 16px',
                    },
                }}
            >
                <Form
                    form={form}
                    layout="vertical"
                    onValuesChange={handleValuesChange}
                    initialValues={{
                        projectId: null,
                        planDate: dayjs(),
                        areaId: null,
                        masterDataId: null,
                        employeeId: null,
                    }}
                >
                    <div
                        style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '16px' }}
                    >
                        {/* DỰ ÁN */}
                        <Form.Item
                            name="projectId"
                            label="Dự án"
                            style={{ marginBottom: 0 }}
                        >
                            <Select
                                showSearch
                                allowClear
                                placeholder="Tất cả dự án"
                                style={{ width: '100%' }}
                                loading={projectLoading}
                                filterOption={false}
                                onSearch={handleProjectSearch}
                                onChange={handleProjectChange}
                                popupMatchSelectWidth={400}
                                options={projectOptions}
                                notFoundContent={
                                    projectLoading ? <Spin size="small" /> : null
                                }
                            />
                        </Form.Item>

                        {/* NGÀY LẶP KẾ HOẠCH */}
                        <Form.Item
                            name="planDate"
                            label="Ngày lặp kế hoạch"
                            style={{ marginBottom: 0 }}
                        >
                            <DatePicker
                                format="DD/MM/YYYY"
                                style={{ width: '100%' }}
                                allowClear={false}
                                onChange={handleDateChange}
                            />
                        </Form.Item>

                        {/* KHU VỰC */}
                        <Form.Item
                            name="areaId"
                            label="Khu vực thi công"
                            style={{ marginBottom: 0 }}
                        >
                            <Select
                                showSearch
                                allowClear
                                placeholder="Tất cả khu vực"
                                style={{ width: '100%' }}
                                loading={areaLoading}
                                popupMatchSelectWidth={400}
                                filterOption={false}
                                onSearch={handleAreaSearch}
                                options={areaOptions}
                                notFoundContent={
                                    areaLoading ? <Spin size="small" /> : null
                                }
                            />
                        </Form.Item>

                        {/* HẠNG MỤC */}
                        <Form.Item
                            name="masterDataId"
                            label="Hạng mục"
                            style={{ marginBottom: 0 }}
                        >
                            <Select
                                showSearch
                                allowClear
                                placeholder="Tất cả hạng mục"
                                style={{ width: '100%' }}
                                loading={masterDataLoading}
                                filterOption={false}
                                popupMatchSelectWidth={400}
                                onSearch={handleMasterDataSearch}
                                options={masterDataOptions}
                                notFoundContent={
                                    masterDataLoading ? <Spin size="small" /> : null
                                }
                            />
                        </Form.Item>

                        {/* NHÂN VIÊN */}
                        <Form.Item
                            name="employeeId"
                            label="Nhân viên"
                            style={{ marginBottom: 0 }}
                        >
                            <Select
                                showSearch
                                allowClear
                                placeholder="Tất cả nhân viên"
                                style={{ width: '100%' }}
                                loading={employeeLoading}
                                filterOption={false}
                                popupMatchSelectWidth={400}
                                onSearch={handleEmployeeSearch}
                                options={employeeOptions}
                                notFoundContent={
                                    employeeLoading ? <Spin size="small" /> : null
                                }
                            />
                        </Form.Item>
                    </div>
                </Form>
            </Card>

            <Flex
                wrap="wrap"
                gap={16}
                justify="space-between"
                style={{ width: '100%' }}
            >
                {cards.map((card) => (
                    <CardSummary
                        key={card.id}
                        title={card.title}
                        icon={card.icon}
                        value={card.value}
                        prevValue={card.prevValue}
                        trend={card.trend}
                        trendType={card.trendType}
                        color={card.color}
                        cardsLoading={cardsLoading}
                        bgGradient={card.bgGradient}
                    />
                ))}
            </Flex>

            {/* CHARTS SECTION */}
            <div
                style={{
                    width: '100%',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))',
                    gap: '16px',
                }}
            >
                <ProcessDistributionChart
                    processTypes={processTypes}
                    todayPlans={todayExecutionPlans}
                    selectedEmployeeId={selectedEmployeeId}
                    selectedMasterDataId={selectedMasterDataId}
                    loading={cardsLoading}
                />
                <MobilizationTrendChart
                    weekDates={weekDates}
                    weekPlansList={weekExecutionPlans}
                    selectedEmployeeId={selectedEmployeeId}
                    selectedMasterDataId={selectedMasterDataId}
                    loading={cardsLoading}
                />
            </div>

            {/* INSTALLATION PLAN DETAIL CARD */}
            <InstallationPlanDetailCard
                plans={todayExecutionPlans}
                projects={projects}
                form={form}
                loading={cardsLoading}
                selectedEmployeeId={selectedEmployeeId}
                selectedMasterDataId={selectedMasterDataId}
            />
        </Flex>
    );
};

const CardSummary = ({
    title,
    icon,
    value,
    prevValue,
    trend,
    trendType,
    color,
    cardsLoading,
    bgGradient,
}) => {
    return (
        <Card
            size="small"
            title={
                <Flex align="center" gap={4} style={{ padding: '10px 0' }}>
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
                        }}
                    >
                        {icon}
                    </div>
                    <Typography.Title level={5} style={{ flex: 1, marginBottom: 0 }}>
                        {title}
                    </Typography.Title>
                </Flex>
            }
            style={{ flex: 1, boxShadow: 'none', background: bgGradient || '#ffffff' }}
        >
            <Spin spinning={cardsLoading} style={{ width: '100%' }}>
                <Flex gap={4} align="end" wrap>
                    <Typography.Title level={3} style={{ marginBottom: 4 }}>
                        {value}
                    </Typography.Title>
                    <Tag
                        color={trendType === 'up' ? 'success' : 'error'}
                        style={{
                            borderRadius: 30,
                            marginBottom: 8,
                        }}
                        size="small"
                    >
                        <Flex align="center" gap={4}>
                            {trendType === 'up' ? (
                                <RiseOutlined style={{ color: 'green' }} />
                            ) : (
                                <FallOutlined style={{ color: 'red' }} />
                            )}
                            <Typography.Text style={{ fontSize: 10 }}>
                                {trend}
                            </Typography.Text>
                        </Flex>
                    </Tag>
                </Flex>
                <Typography.Text type="secondary">{prevValue}</Typography.Text>
            </Spin>
        </Card>
    );
};


// =========================================================
// CHART COMPONENTS
// =========================================================

function ProcessDistributionChart({
    processTypes,
    todayPlans,
    selectedEmployeeId,
    selectedMasterDataId,
    loading,
}) {
    const chartRef = useRef(null);

    const processData = useMemo(() => {
        const isSelectedEmp = (empId) => {
            const id = normalizeId(empId);
            if (id === null || isNaN(id)) return false;
            return !selectedEmployeeId || id === selectedEmployeeId;
        };

        const isSelectedMasterData = (masterDataId) => {
            const id = normalizeId(masterDataId);
            if (id === null || isNaN(id)) return false;
            return !selectedMasterDataId || id === selectedMasterDataId;
        };

        const list = processTypes && processTypes.length > 0 ? processTypes : [
            { id: 1, name: 'Mộc' },
            { id: 2, name: 'PU' },
            { id: 3, name: 'PK' },
            { id: 4, name: 'Đá' },
        ];

        const categories = list.map(p => (p.name || '').toUpperCase());
        const thoValues = [];
        const phuValues = [];
        const totals = [];

        list.forEach(proc => {
            const thoSet = new Set();
            const phuSet = new Set();

            (todayPlans || []).forEach(p => {
                const items = p.executionPlanItems || p.items || [];
                items.forEach(item => {
                    const itemId = item.idMasterDataApp || item.masterDataApp?.id || p.idBoqAreaMapping || p.boqAreaMapping?.idMasterDataApp;
                    if (isSelectedMasterData(itemId)) {
                        const itemProcId = normalizeId(
                            item.idProcessType ||
                            item.processType?.id ||
                            item.masterDataApp?.idProcessType ||
                            item.masterDataApp?.processType?.id ||
                            p.idProcessType ||
                            p.boqAreaMapping?.idProcessType ||
                            p.boqAreaMapping?.masterDataApp?.idProcessType ||
                            p.boqAreaMapping?.masterDataApp?.processType?.id
                        );

                        if (itemProcId === Number(proc.id)) {
                            const participants = item.executionPlanParticipants || [];
                            participants.forEach(part => {
                                const emp = part.employee || part;
                                const empId = normalizeId(part.idEmployee || part.employeeId || emp?.id);
                                if (empId !== null && !isNaN(empId) && isSelectedEmp(empId)) {
                                    const skillId = normalizeId(emp?.skillLevel?.id || emp?.idSkillLevel || part.idSkillLevel);
                                    if (skillId === 1) {
                                        thoSet.add(empId);
                                    } else {
                                        phuSet.add(empId);
                                    }
                                }
                            });
                        }
                    }
                });
            });

            thoValues.push(thoSet.size);
            phuValues.push(phuSet.size);
            totals.push(thoSet.size + phuSet.size);
        });

        return { categories, thoValues, phuValues, totals, processNames: list.map(p => p.name || '') };
    }, [processTypes, todayPlans, selectedEmployeeId, selectedMasterDataId]);

    useEffect(() => {
        let chartInstance = null;
        let resizeObserver = null;
        let isMounted = true;

        async function initChart() {
            if (!chartRef.current) return;
            const echarts = await ctx.requireAsync('echarts@5/dist/echarts.min.js');
            if (!isMounted || !chartRef.current) return;

            chartInstance = echarts.getInstanceByDom(chartRef.current) || echarts.init(chartRef.current);

            const { categories, thoValues, phuValues, totals } = processData;

            const option = {
                tooltip: {
                    trigger: 'axis',
                    axisPointer: { type: 'shadow' },
                    formatter: (params) => {
                        let res = `<strong>${params[0].name}</strong><br/>`;
                        let sum = 0;
                        params.forEach(item => {
                            if (item.seriesName !== 'Total') {
                                res += `${item.marker} ${item.seriesName}: ${item.value}<br/>`;
                                sum += item.value;
                            }
                        });
                        res += `Tổng: ${sum}`;
                        return res;
                    },
                },
                legend: {
                    bottom: 0,
                    icon: 'rect',
                    itemWidth: 12,
                    itemHeight: 12,
                    itemGap: 20,
                    textStyle: { color: '#595959', fontSize: 12 },
                    data: ['Thợ', 'Phụ'],
                },
                grid: {
                    left: 20,
                    right: 20,
                    top: 40,
                    bottom: 40,
                    containLabel: true,
                },
                xAxis: {
                    type: 'category',
                    data: categories,
                    axisLine: { lineStyle: { color: '#e8e8e8' } },
                    axisTick: { show: false },
                    axisLabel: {
                        color: '#262626',
                        fontWeight: 'bold',
                        fontSize: 12,
                    },
                },
                yAxis: {
                    type: 'value',
                    show: false,
                    splitLine: { show: false },
                },
                series: [
                    {
                        name: 'Phụ',
                        type: 'bar',
                        stack: 'total',
                        barWidth: '40%',
                        data: phuValues,
                        itemStyle: {
                            color: '#85cdfd',
                        },
                        label: {
                            show: true,
                            position: 'inside',
                            formatter: (params) => (params.value > 0 ? `${params.value}` : ''),
                            color: '#003a8c',
                            fontWeight: 'bold',
                            fontSize: 12,
                        },
                    },
                    {
                        name: 'Thợ',
                        type: 'bar',
                        stack: 'total',
                        barWidth: '40%',
                        data: thoValues,
                        itemStyle: {
                            color: '#1677ff',
                            borderRadius: [4, 4, 0, 0],
                        },
                        label: {
                            show: true,
                            position: 'inside',
                            formatter: (params) => (params.value > 0 ? `${params.value}` : ''),
                            color: '#ffffff',
                            fontWeight: 'bold',
                            fontSize: 12,
                        },
                    },
                    {
                        name: 'Total',
                        type: 'bar',
                        stack: 'total',
                        data: totals.map(() => 0),
                        label: {
                            show: true,
                            position: 'top',
                            formatter: (params) => {
                                const val = totals[params.dataIndex];
                                return val > 0 ? `${val}` : '0';
                            },
                            color: '#1f1f1f',
                            fontWeight: 'bold',
                            fontSize: 13,
                        },
                        itemStyle: {
                            color: 'transparent',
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
            if (chartInstance) chartInstance.dispose();
        };
    }, [processData]);

    return (
        <Card
            size='small'
            title={
                <Flex align="center" gap={4} style={{ padding: '10px 0' }}>
                    <div
                        style={{
                            color: 'white',
                            backgroundColor: '#33beffff',
                            width: 35,
                            height: 35,
                            borderRadius: 6,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <ApartmentOutlined style={{ fontSize: 18 }} />
                    </div>
                    <Typography.Title level={5} strong style={{ marginBottom: 0 }}>
                        Phân bổ nhân sự theo công đoạn
                    </Typography.Title>
                </Flex>
            }
            bordered
            style={{ width: '100%', height: '100%' }}
        >
            <Spin spinning={loading}>
                <div ref={chartRef} style={{ width: '100%', height: 280 }} />
            </Spin>
        </Card>
    );
}


function MobilizationTrendChart({
    weekDates,
    weekPlansList,
    selectedEmployeeId,
    selectedMasterDataId,
    loading,
}) {
    const chartRef = useRef(null);

    const trendData = useMemo(() => {
        const isSelectedEmp = (empId) => {
            const id = normalizeId(empId);
            if (id === null || isNaN(id)) return false;
            return !selectedEmployeeId || id === selectedEmployeeId;
        };

        const isSelectedMasterData = (masterDataId) => {
            const id = normalizeId(masterDataId);
            if (id === null || isNaN(id)) return false;
            return !selectedMasterDataId || id === selectedMasterDataId;
        };

        const planMatchesEmployee = (p) => {
            if (!selectedEmployeeId) return true;
            const assignees = p.planAssignees || p.assignees || [];
            if (assignees.some(a => normalizeId(a.idEmployee || a.employeeId || a.employee?.id) === selectedEmployeeId)) return true;
            const items = p.executionPlanItems || p.items || [];
            for (const item of items) {
                const participants = item.executionPlanParticipants || [];
                if (participants.some(part => normalizeId(part.idEmployee || part.employeeId || part.employee?.id) === selectedEmployeeId)) return true;
            }
            return false;
        };

        const planMatchesMasterData = (p) => {
            if (!selectedMasterDataId) return true;
            const items = p.executionPlanItems || p.items || [];
            return items.some(item => isSelectedMasterData(item.idMasterDataApp || item.masterDataApp?.id || p.idBoqAreaMapping || p.boqAreaMapping?.idMasterDataApp));
        };

        const categories = (weekDates || []).map(d => d.label);
        const values = (weekPlansList || []).map(planList => {
            const ids = new Set();
            (planList || []).forEach(p => {
                const items = p.executionPlanItems || p.items || [];
                if (items.length > 0) {
                    items.forEach(item => {
                        const itemId = item.idMasterDataApp || item.masterDataApp?.id || p.idBoqAreaMapping || p.boqAreaMapping?.idMasterDataApp;
                        if (isSelectedMasterData(itemId)) {
                            const participants = item.executionPlanParticipants || [];
                            participants.forEach(part => {
                                const empId = normalizeId(part.idEmployee || part.employeeId || part.employee?.id);
                                if (empId !== null && !isNaN(empId) && isSelectedEmp(empId)) {
                                    ids.add(empId);
                                }
                            });
                        }
                    });
                } else if (planMatchesEmployee(p) && planMatchesMasterData(p)) {
                    const assignees = p.planAssignees || p.assignees || [];
                    assignees.forEach(a => {
                        const empId = normalizeId(a.idEmployee || a.employeeId || a.employee?.id);
                        if (empId !== null && !isNaN(empId) && isSelectedEmp(empId)) {
                            ids.add(empId);
                        }
                    });
                }
            });
            return ids.size;
        });

        return { categories, values };
    }, [weekDates, weekPlansList, selectedEmployeeId, selectedMasterDataId]);

    useEffect(() => {
        let chartInstance = null;
        let resizeObserver = null;
        let isMounted = true;

        async function initChart() {
            if (!chartRef.current) return;
            const echarts = await ctx.requireAsync('echarts@5/dist/echarts.min.js');
            if (!isMounted || !chartRef.current) return;

            chartInstance = echarts.getInstanceByDom(chartRef.current) || echarts.init(chartRef.current);

            const { categories, values } = trendData;

            const option = {
                tooltip: {
                    trigger: 'axis',
                    axisPointer: { type: 'shadow' },
                    formatter: (params) => {
                        const item = params[0];
                        return `<strong>${item.name}</strong><br/>Nhân viên: ${item.value} người`;
                    },
                },
                grid: {
                    left: 20,
                    right: 20,
                    top: 40,
                    bottom: 40,
                    containLabel: true,
                },
                xAxis: {
                    type: 'category',
                    data: categories,
                    axisLine: { lineStyle: { color: '#e8e8e8' } },
                    axisTick: { show: false },
                    axisLabel: {
                        color: '#262626',
                        fontWeight: 'bold',
                        fontSize: 12,
                    },
                },
                yAxis: {
                    type: 'value',
                    show: false,
                    splitLine: { show: false },
                },
                series: [
                    {
                        name: 'Nhân sự huy động',
                        type: 'bar',
                        barWidth: '40%',
                        data: values,
                        itemStyle: {
                            color: '#52c41a',
                            borderRadius: [4, 4, 0, 0],
                        },
                        label: {
                            show: true,
                            position: 'top',
                            color: '#1f1f1f',
                            fontWeight: 'bold',
                            fontSize: 12,
                            formatter: '{c}',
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
            if (chartInstance) chartInstance.dispose();
        };
    }, [trendData]);

    return (
        <Card
            title={
                <Flex align="center" gap={4} style={{ padding: '10px 0' }}>
                    <div
                        style={{
                            color: 'white',
                            backgroundColor: '#04c217ff',
                            width: 35,
                            height: 35,
                            borderRadius: 6,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <BarChartOutlined style={{ fontSize: 18 }} />
                    </div>
                    <Typography.Title level={5} strong style={{ marginBottom: 0 }}>
                        Xu hướng huy động nhân sự trong tuần
                    </Typography.Title>
                </Flex>
            }
            bordered
            style={{ width: '100%', height: '100%' }}
            size="small"
        >
            <Spin spinning={loading}>
                <div ref={chartRef} style={{ width: '100%', height: 280 }} />
            </Spin>
        </Card>
    );
}


// =========================================================
// INSTALLATION PLAN DETAIL CARD COMPONENT
// =========================================================

function InstallationPlanDetailCard({
    plans,
    projects,
    form,
    loading,
    selectedEmployeeId,
    selectedMasterDataId,
}) {
    const watchedPlanDate = Form.useWatch('planDate', form);
    const watchedProjectId = Form.useWatch('projectId', form);

    const reportDateStr = useMemo(() => {
        const d = watchedPlanDate || form.getFieldValue('planDate') || dayjs();
        return dayjs(d).format('DD/MM/YYYY');
    }, [watchedPlanDate, form]);

    const reportProjectStr = useMemo(() => {
        const projId = watchedProjectId || form.getFieldValue('projectId');
        if (!projId) return 'Tất cả dự án';
        const proj = (projects || []).find(p => Number(p.id) === Number(projId));
        return proj ? (proj.Name || proj.Project_definition || 'Dự án') : 'Tất cả dự án';
    }, [watchedProjectId, projects, form]);

    const groupedData = useMemo(() => {
        const isSelectedEmp = (empId) => {
            const id = normalizeId(empId);
            if (id === null || isNaN(id)) return false;
            return !selectedEmployeeId || id === selectedEmployeeId;
        };

        const isSelectedMasterData = (masterDataId) => {
            const id = normalizeId(masterDataId);
            if (id === null || isNaN(id)) return false;
            return !selectedMasterDataId || id === selectedMasterDataId;
        };

        const result = [];

        (plans || []).forEach((plan, planIdx) => {
            const rawItems = plan.executionPlanItems || plan.items || [];

            const validItems = rawItems.filter(item => {
                const itemId = item.idMasterDataApp || item.masterDataApp?.id || plan.idBoqAreaMapping || plan.boqAreaMapping?.idMasterDataApp;
                if (!isSelectedMasterData(itemId)) return false;

                if (selectedEmployeeId) {
                    const participants = item.executionPlanParticipants || [];
                    const hasEmp = participants.some(part => {
                        const empId = normalizeId(part.idEmployee || part.employeeId || part.employee?.id);
                        return isSelectedEmp(empId);
                    });
                    if (!hasEmp) return false;
                }
                return true;
            });

            if (rawItems.length > 0 && validItems.length === 0) return;

            const stt = String(planIdx + 1).padStart(2, '0');
            const projectName = plan.project?.Name || plan.project?.Project_definition || 'DỰ ÁN';
            const projectCode = plan.project?.Project_definition || plan.project?.code || '';
            const areaName = plan.area?.fullName || plan.boqAreaMapping?.area?.fullName || 'Khu vực thi công';

            const mainItemName = plan.boqAreaMapping?.itemName ||
                plan.boqAreaMapping?.masterDataApp?.itemName ||
                (validItems[0] ? (validItems[0].itemName || validItems[0].masterDataApp?.itemName) : 'HẠNG MỤC');

            const mainQty = plan.boqAreaMapping?.quantity || validItems[0]?.quantity || validItems[0]?.masterDataApp?.quantity || '';
            const mainUnit = plan.boqAreaMapping?.unit || validItems[0]?.unit || validItems[0]?.masterDataApp?.unit || 'Set';

            const allPlanParticipantIds = new Set();
            let mainTotalAmount = 0;

            const processedItems = validItems.map(item => {
                const subItemName = item.itemName || item.masterDataApp?.itemName || mainItemName;
                const processTypeName = item.processType?.name || item.masterDataApp?.processType?.name || item.processType?.code || 'MỘC';
                const itemQty = item.quantity || item.masterDataApp?.quantity || mainQty;
                const itemUnit = item.unit || item.masterDataApp?.unit || mainUnit;

                const itemUnitPrice = Number(item.unitPrice || item.masterDataApp?.unitPrice || plan.boqAreaMapping?.unitPrice || 0);
                const itemTotalAmt = item.totalAmount != null ? Number(item.totalAmount) : (Number(itemQty || 0) * itemUnitPrice);

                mainTotalAmount += itemTotalAmt;

                const participants = (item.executionPlanParticipants || []).filter(part => {
                    const empId = normalizeId(part.idEmployee || part.employeeId || part.employee?.id);
                    return isSelectedEmp(empId);
                });

                const thoWorkers = [];
                const phuWorkers = [];

                participants.forEach(part => {
                    const emp = part.employee || part;
                    const empId = normalizeId(part.idEmployee || part.employeeId || emp?.id);
                    if (empId !== null && !isNaN(empId)) {
                        allPlanParticipantIds.add(empId);
                        const empName = emp.name || `NV ${empId}`;
                        const skillId = normalizeId(emp?.skillLevel?.id || emp?.idSkillLevel || part.idSkillLevel);
                        const isTho = skillId === 1;

                        const rawAmt = part.actualTotalAmount != null ? Number(part.actualTotalAmount) : null;

                        if (isTho) {
                            thoWorkers.push({ id: empId, name: empName, rawAmt, isTho: true });
                        } else {
                            phuWorkers.push({ id: empId, name: empName, rawAmt, isTho: false });
                        }
                    }
                });

                const thoCount = thoWorkers.length;
                const phuCount = phuWorkers.length;
                const totalWeight = thoCount * 1.15 + phuCount * 1.0;
                const unitShare = totalWeight > 0 ? itemTotalAmt / totalWeight : 0;

                const thoList = thoWorkers.map(w => ({
                    ...w,
                    amount: w.rawAmt !== null ? w.rawAmt : Math.round(unitShare * 1.15),
                }));

                const phuList = phuWorkers.map(w => ({
                    ...w,
                    amount: w.rawAmt !== null ? w.rawAmt : Math.round(unitShare * 1.0),
                }));

                return {
                    id: item.id || Math.random(),
                    subItemName,
                    processTypeName: processTypeName.toUpperCase(),
                    quantity: itemQty,
                    unit: itemUnit,
                    totalAmount: itemTotalAmt,
                    workerCount: thoCount + phuCount,
                    thoList,
                    phuList,
                };
            });

            result.push({
                id: plan.id || planIdx,
                stt,
                projectName,
                projectCode,
                areaName,
                mainItemName,
                mainQty,
                mainUnit,
                mainTotalAmount: plan.boqAreaMapping?.totalAmount ? Number(plan.boqAreaMapping.totalAmount) : mainTotalAmount,
                mainWorkerCount: allPlanParticipantIds.size,
                subItems: processedItems,
            });
        });

        return result;
    }, [plans, selectedEmployeeId, selectedMasterDataId]);

    const tableDataSource = useMemo(() => {
        return groupedData.map(group => ({
            key: `main-${group.id}`,
            isParent: true,
            stt: group.stt,
            projectName: group.projectName,
            projectCode: group.projectCode,
            areaName: group.areaName,
            mainItemName: group.mainItemName,
            mainQty: group.mainQty,
            mainUnit: group.mainUnit,
            mainTotalAmount: group.mainTotalAmount,
            mainWorkerCount: group.mainWorkerCount,
            children: group.subItems.length > 0
                ? group.subItems.map(sub => ({
                    key: `sub-${group.id}-${sub.id}`,
                    isParent: false,
                    projectCode: group.projectCode,
                    areaName: group.areaName,
                    subItemName: sub.subItemName,
                    processTypeName: sub.processTypeName,
                    quantity: sub.quantity,
                    unit: sub.unit,
                    totalAmount: sub.totalAmount,
                    workerCount: sub.workerCount,
                    thoList: sub.thoList,
                    phuList: sub.phuList,
                }))
                : undefined, // không có con thì không hiện nút mở
        }));
    }, [groupedData]);

    const columns = [
        {
            title: 'STT',
            dataIndex: 'stt',
            key: 'stt',
            width: 50,
            align: 'center',
            render: (_, record) => record.isParent ? <span style={{ color: '#595959', fontWeight: 600 }}>{record.stt}</span> : null,
        },
        {
            title: 'Dự Án',
            dataIndex: 'projectName',
            key: 'projectName',
            width: 140,
            render: (_, record) => record.isParent ? (
                <span style={{ color: '#1677ff', fontWeight: 'bold' }}>{record.projectName}</span>
            ) : (
                <span style={{ color: '#8c8c8c' }}>{record.projectCode}</span>
            ),
        },
        {
            title: 'Khu Vực Thi Công',
            dataIndex: 'areaName',
            key: 'areaName',
            width: 200,
            render: (_, record) => record.isParent ? (
                <Tag
                    color="purple"
                    style={{
                        borderRadius: 12,
                        padding: '2px 8px',
                        margin: 0,
                        whiteSpace: 'normal',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 12
                    }}
                >
                    <EnvironmentOutlined style={{ fontSize: 12 }} /> {record.areaName}
                </Tag>
            ) : (
                <span style={{ color: '#595959' }}>{record.areaName}</span>
            ),
        },
        {
            title: 'Hạng Mục/Công Đoạn',
            dataIndex: 'mainItemName',
            key: 'mainItemName',
            width: 240,
            render: (_, record) => record.isParent ? (
                <Flex align="start" gap={6}>
                    <span style={{ fontWeight: 'bold', color: '#262626' }}>{record.mainItemName}</span>
                </Flex>
            ) : (
                <Flex align="start" gap={4}>
                    <CaretRightFilled style={{ fontSize: 12, color: '#232323ff', marginTop: 4 }} />
                    <span style={{ color: '#262626' }}>{record.subItemName}</span>
                </Flex>
            ),
        },
        {
            title: 'Công Đoạn',
            dataIndex: 'processTypeName',
            key: 'processTypeName',
            width: 100,
            align: 'center',
            render: (_, record) => record.isParent ? null : (
                <Tag style={{ borderRadius: 10, padding: '0 8px', fontWeight: 'bold', fontSize: 11, margin: 0 }}>
                    {record.processTypeName}
                </Tag>
            ),
        },
        {
            title: 'Khối Lượng',
            dataIndex: 'quantity',
            key: 'quantity',
            width: 100,
            render: (_, record) => {
                if (!record.isParent) {
                    return null;
                }
                return (
                    <span style={{ fontWeight: 'bold', color: '#262626' }}>
                        {record.mainQty} <span style={{ fontSize: 11, fontWeight: 'normal', color: '#8c8c8c' }}>{record.mainUnit}</span>
                    </span>
                );
            },
        },
        {
            title: 'Trị Giá Lắp Đặt KH',
            dataIndex: 'totalAmount',
            key: 'totalAmount',
            width: 140,
            render: (_, record) => record.isParent ? (
                <span style={{ color: '#00bf03ff', fontWeight: 'bold' }}>
                    {formatCurrency(record.mainTotalAmount)}
                </span>
            ) : (
                <span style={{ color: '#00bf03ff', fontWeight: 600 }}>
                    {formatCurrency(record.totalAmount)}
                </span>
            ),
        },
        {
            title: 'SL nhân viên',
            dataIndex: 'workerCount',
            key: 'workerCount',
            width: 110,
            render: (_, record) => record.isParent ? (
                <span style={{ color: '#1677ff', fontWeight: 'bold' }}>
                    {record.mainWorkerCount} Người
                </span>
            ) : (
                <span style={{ fontWeight: 600, color: '#262626' }}>
                    {record.workerCount} Người
                </span>
            ),
        },
        {
            title: 'Nhân viên thực hiện',
            dataIndex: 'workers',
            key: 'workers',
            render: (_, record) => {
                if (record.isParent) {
                    return null;
                }

                return (
                    <Flex wrap="wrap" gap={4} align="center">
                        {(record.thoList || []).map((worker) => (
                            <Tag key={worker.id} color="blue" size="small" style={{
                                padding: 4,
                                margin: 0,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                            }}>
                                <Typography.Text strong style={{ fontSize: 10 }}>{worker.name.toUpperCase()}</Typography.Text>
                                <Typography.Text type="secondary" style={{ fontSize: 10 }}>(THỢ)</Typography.Text>{' - '}
                                <span style={{ fontWeight: 600, color: '#00bf03ff' }}>{formatCurrency(worker.amount)}</span>
                            </Tag>
                        ))}

                        {(record.phuList || []).map((worker) => (
                            <Tag
                                key={worker.id}
                                color="default"
                                size="small"
                                style={{
                                    padding: 4,
                                    margin: 0,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                }}
                            >
                                <Typography.Text strong style={{ fontSize: 10 }}>{worker.name.toUpperCase()}</Typography.Text>
                                <Typography.Text type="secondary" style={{ fontSize: 10 }}>(PHỤ)</Typography.Text>{' - '}
                                <span style={{ fontWeight: 600, color: '#00bf03ff' }}>{formatCurrency(worker.amount)}</span>
                            </Tag>
                        ))}
                    </Flex>
                )
            },
        },
    ];

    const [exportLoading, setExportLoading] = useState(false);
    const [expandedRowKeys, setExpandedRowKeys] = useState([]);

    // Mỗi khi dữ liệu đổi -> mở tất cả dòng cha
    useEffect(() => {
        setExpandedRowKeys(
            tableDataSource
                .filter(row => row.children && row.children.length > 0)
                .map(row => row.key)
        );
    }, [tableDataSource]);

    const handleExportExcel = async () => {
        try {
            setExportLoading(true);
            const XLSX = await ctx.importAsync('xlsx@0.18.5');

            if (!XLSX) {
                message.error('Không thể tải thư viện xuất Excel.');
                return;
            }

            const excelRows = [
                ['BÁO CÁO CHI TIẾT KẾ HOẠCH LẮP ĐẶT HẰNG NGÀY'],
                [`Ngày báo cáo: ${reportDateStr}`, `Dự án: ${reportProjectStr}`],
                [],
                [
                    'STT',
                    'Dự Án',
                    'Khu Vực Thi Công',
                    'Hạng Mục / Công Đoạn',
                    'Công Đoạn',
                    'Khối Lượng',
                    'Trị Giá Lắp Đặt KH (VNĐ)',
                    'SL Nhân Viên',
                    'Nhân Viên Thực Hiện',
                ],
            ];

            groupedData.forEach(group => {
                excelRows.push([
                    group.stt,
                    group.projectName,
                    group.areaName,
                    group.mainItemName,
                    '',
                    `${group.mainQty} ${group.mainUnit}`,
                    group.mainTotalAmount,
                    `${group.mainWorkerCount} Người`,
                    '',
                ]);

                group.subItems.forEach(sub => {
                    const thoStr = (sub.thoList || []).map(w => `${w.name.toUpperCase()} (THỢ): ${formatCurrency(w.amount)}`).join('; ');
                    const phuStr = (sub.phuList || []).map(w => `${w.name.toUpperCase()} (PHỤ): ${formatCurrency(w.amount)}`).join('; ');
                    const workersStr = [thoStr, phuStr].filter(Boolean).join(' | ');

                    excelRows.push([
                        '',
                        group.projectCode,
                        group.areaName,
                        `${sub.subItemName} - ${sub.processTypeName}`,
                        sub.processTypeName,
                        `${sub.quantity} ${sub.unit}`,
                        sub.totalAmount,
                        `${sub.workerCount} người`,
                        workersStr,
                    ]);
                });
            });

            const worksheet = XLSX.utils.aoa_to_sheet(excelRows);

            worksheet['!cols'] = [
                { wch: 6 },
                { wch: 20 },
                { wch: 30 },
                { wch: 40 },
                { wch: 15 },
                { wch: 15 },
                { wch: 22 },
                { wch: 15 },
                { wch: 65 },
            ];

            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'CHI TIẾT KẾ HOẠCH LẮP ĐẶT');

            const fileName = `CHI_TIET_KE_HOACH_LAP_DAT_HANG_NGAY_${dayjs().format('DD-MM-YYYY')}_${dayjs().format('HH:mm:ss')}.xlsx`;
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
        <Card
            size="small"
            title={
                <Flex align="center" gap={6} style={{ padding: '10px 0' }}>
                    <div
                        style={{
                            color: 'white',
                            backgroundColor: '#029b16ff',
                            width: 35,
                            height: 35,
                            borderRadius: 6,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <ApartmentOutlined style={{ fontSize: 18 }} />
                    </div>
                    <Flex vertical>
                        <Typography.Title level={5} strong style={{ marginBottom: 0 }}>
                            Chi tiết kế hoạch lắp đặt hằng ngày
                        </Typography.Title>
                        <Typography.Text type="secondary" style={{ textTransform: 'uppercase' }}>
                            <CalendarOutlined /> {reportDateStr}{' • '}{reportProjectStr}
                        </Typography.Text>
                    </Flex>
                </Flex>
            }
            extra={
                <Flex align="center" gap={12}>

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
            }
            bordered
            style={{ width: '100%', marginTop: '10px' }}
        >
            <Table
                columns={columns}
                dataSource={tableDataSource}
                loading={loading}
                pagination={{ pageSize: 10 }}
                size="small"
                bordered
                scroll={{ x: 1100 }}
                defaultExpandAllRows
                // expandable={{
                //     expandedRowKeys,
                //     onExpandedRowsChange: (keys) => setExpandedRowKeys(keys),
                //     expandRowByClick: true,          // bấm vào cả dòng cha để mở/đóng
                //     indentSize: 0,                   // bỏ thụt lề để giữ layout cột như cũ
                //     rowExpandable: (record) => record.isParent && record.children?.length > 0,
                // }}
                onRow={(record) => ({
                    style: {
                        backgroundColor: record.isParent ? '#ffffff' : '#fafafa',
                    },
                })}
            />
        </Card>
    );
}


// =========================================================
// RENDER
// =========================================================

ctx.render(<App />);


