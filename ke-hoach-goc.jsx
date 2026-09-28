const {
    React,
    antd,
    antdIcons,
    dayjs: ctxDayjs,
} = ctx.libs;


// =========================================================
// ANT DESIGN
// =========================================================

const {
    Form,
    Select,
    DatePicker,
    Button,
    Typography,
    Modal,
    Table,
    Tag,
    Space,
    Spin,
    Divider,
    message,
    Tooltip,
    Flex,
    Input,
    Card,
} = antd;


// =========================================================
// ICONS
// =========================================================

const {
    SaveOutlined,
    PlusOutlined,
    TeamOutlined,
    CopyOutlined,
    SnippetsOutlined,
    CheckOutlined,
    SearchOutlined,
    CloseOutlined,
} = antdIcons;


// =========================================================
// REACT
// =========================================================

const {
    useState,
    useEffect,
    useMemo,
    useCallback, // <- Thêm useCallback
    useRef,
} = React;


// =========================================================
// DAYJS
// =========================================================

const dayjs =
    ctxDayjs ||
    window.dayjs;


// =========================================================
// COLLECTIONS
// =========================================================

const PROJECT_COLLECTION =
    'MD_Project';

const AREA_COLLECTION =
    'PUN_Areas';

const BOQ_AREA_MAPPING_COLLECTION =
    'PUN_BOQ_Area_Mapping';

const MASTER_DATA_COLLECTION =
    'PUN_Master_Data_App';

const PROJECT_EMPLOYEE_COLLECTION =
    'PUN_Employee_MDProjects';

const CONSTRUCTION_DECLARATION_COLLECTION =
    'PUN_Construction_Declaration';

const EXECUTION_PLAN_COLLECTION =
    'PUN_Execution_Plans';

const EXECUTION_PLAN_ASSIGNEE_COLLECTION =
    'PUN_Execution_Plan_Assignee';

const EXECUTION_PLAN_ITEM_COLLECTION =
    'PUN_Execution_Plan_Items';

const EXECUTION_PLAN_PARTICIPANT_COLLECTION =
    'PUN_Execution_Plan_Participants';

const DECLARATION_STRUCTURE_COLLECTION =
    'PUN_Declaration_Structure';



// =========================================================
// CONSTANTS
// =========================================================

const PAGE_SIZE =
    10000;

const MAX_PARTICIPANTS_PER_ITEM =
    100;

const WORKER_SKILL_LEVEL_ID =
    1;

const HELPER_SKILL_LEVEL_ID =
    2;


// =========================================================
// HELPERS
// =========================================================

const toNumber = (
    value
) => {

    const number =
        Number(value);

    return Number.isNaN(number)
        ? 0
        : number;

};


const getRelationId = (
    value
) => {

    if (
        value === null ||
        value === undefined
    ) {

        return null;

    }

    if (
        typeof value === 'object'
    ) {

        return value.id;

    }

    return value;

};


const getEmployeeSkillLevelId = (
    employee
) => {

    if (
        !employee
    ) {

        return null;

    }

    const empData =
        employee.employee ||
        employee;

    const skillLevelId =
        getRelationId(
            empData.skillLevel ||
            employee.skillLevel
        );

    if (
        skillLevelId === null ||
        skillLevelId === undefined
    ) {

        return null;

    }

    const normalizedId =
        Number(
            skillLevelId
        );

    return Number.isNaN(
        normalizedId
    )
        ? null
        : normalizedId;

};


const findMatchingDeclarationStructure = (
    structures = [],
    workerCount,
    helperCount
) => {

    return (

        structures.find(
            item =>

                Number(
                    item.workerCount
                ) ===
                Number(
                    workerCount
                )

                &&

                Number(
                    item.helperCount
                ) ===
                Number(
                    helperCount
                )

        )

        ||

        null

    );

};


const getResponseData = (
    response
) => {

    const data =
        response?.data?.data ||
        response?.data ||
        [];

    if (
        Array.isArray(data)
    ) {

        return data;

    }

    if (
        Array.isArray(data?.data)
    ) {

        return data.data;

    }

    return [];

};


const isSameId = (
    value1,
    value2
) => {

    if (
        value1 === null ||
        value1 === undefined ||
        value2 === null ||
        value2 === undefined
    ) {

        return false;

    }

    return (
        String(value1) ===
        String(value2)
    );

};


const normalizeId = (
    value
) => {

    if (
        value === null ||
        value === undefined
    ) {

        return null;

    }

    return String(value);

};


const uniqueIds = (
    values = []
) => {

    return [
        ...new Set(
            values
                .filter(
                    value =>
                        value !== null &&
                        value !== undefined &&
                        value !== ''
                )
                .map(
                    value =>
                        String(value)
                )
        ),
    ];

};


const getProjectName = (
    project
) => {

    return (

        [
            project?.Project_definition,
            project?.Name,
        ]
            .filter(Boolean)
            .join(' - ')

        ||

        `Dự án #${project?.id}`

    );

};


const getEmployeeName = (
    employee
) => {

    const employeeData =
        employee?.employee ||
        employee;

    return (

        employeeData?.name ||

        employeeData?.Name ||

        employeeData?.fullName ||

        employeeData?.code ||

        `#${employeeData?.id || ''}`

    );

};


const getEmployeeCode = (
    employee
) => {

    const employeeData =
        employee?.employee ||
        employee;

    return (
        employeeData?.code ||
        '-'
    );

};


const getPositionName = (
    employee
) => {

    return (

        employee?.Position?.name ||

        employee?.Position?.title ||

        employee?.position?.name ||

        employee?.idPosition ||

        '-'

    );

};


const getSkillLevelName = (
    employee
) => {

    return (

        employee?.skillLevel?.name ||

        employee?.skillLevel?.title ||

        employee?.SkillLevel?.name ||

        employee?.idSkillLevel ||

        '-'

    );

};


const formatNumber = (
    value
) => {

    if (
        value === null ||
        value === undefined ||
        value === ''
    ) {

        return '-';

    }

    const number =
        Number(value);

    if (
        Number.isNaN(number)
    ) {

        return '-';

    }

    return number.toLocaleString(
        'vi-VN'
    );

};


// =========================================================
// APP
// =========================================================

const App = () => {

    // =======================================================
    // FORM
    // =======================================================

    const [form] =
        Form.useForm();


    // =======================================================
    // GENERAL STATE
    // =======================================================

    const [
        loading,
        setLoading,
    ] =
        useState(false);

    const [
        projectIdsLoaded,
        setProjectIdsLoaded
    ] = useState(false);

    const [
        projectIds,
        setProjectIds,
    ] = useState([]);

    const currentUser = ctx.auth.user;
    const currentRoleName = ctx.auth.roleName;

    const [
        projectLoading,
        setProjectLoading,
    ] =
        useState(false);

    const [
        areaLoading,
        setAreaLoading,
    ] =
        useState(false);

    const [
        masterDataLoading,
        setMasterDataLoading,
    ] =
        useState(false);

    const [
        employeeLoading,
        setEmployeeLoading,
    ] =
        useState(false);


    // =======================================================
    // DATA
    // =======================================================

    const [
        projects,
        setProjects,
    ] =
        useState([]);

    const [
        areas,
        setAreas,
    ] =
        useState([]);

    // =======================================================
    // PARENT ITEM STATE (BOQ AREA MAPPING)
    // =======================================================

    const [
        parentItems,
        setParentItems,
    ] =
        useState([]);

    const [
        parentItemLoading,
        setParentItemLoading,
    ] =
        useState(false);

    const [
        selectedParentItem,
        setSelectedParentItem,
    ] =
        useState(null);

    const [
        parentItemPage,
        setParentItemPage,
    ] =
        useState(1);

    const [
        parentItemPageSize,
        setParentItemPageSize,
    ] =
        useState(5);

    const [
        parentItemTotal,
        setParentItemTotal,
    ] =
        useState(0);

    const [
        parentItemSearchInput,
        setParentItemSearchInput,
    ] =
        useState({
            keyword: '',
        });

    const [
        parentItemSearchFilters,
        setParentItemSearchFilters,
    ] =
        useState({});


    const [
        masterDataItems,
        setMasterDataItems,
    ] =
        useState([]);

    const [
        projectEmployees,
        setProjectEmployees,
    ] =
        useState([]);

    const [
        participantEmployees,
        setParticipantEmployees,
    ] =
        useState([]);


    // =======================================================
    // SELECTED
    // =======================================================

    const [
        selectedProjectId,
        setSelectedProjectId,
    ] =
        useState(null);

    const [
        selectedAreaId,
        setSelectedAreaId,
    ] =
        useState(null);


    // =======================================================
    // SELECTED TABLE ROWS
    // =======================================================

    const [
        selectedItemIds,
        setSelectedItemIds,
    ] =
        useState([]);


    // =======================================================
    // PARTICIPANTS
    //
    // {
    //   [masterDataId]: [
    //      employeeId,
    //      employeeId
    //   ]
    // }
    // =======================================================

    const [
        itemParticipants,
        setItemParticipants,
    ] =
        useState({});


    // =======================================================
    // ASSIGNEES
    // =======================================================

    const [
        assigneeIds,
        setAssigneeIds,
    ] =
        useState([]);


    // =======================================================
    // EMPLOYEE MODAL
    // =======================================================

    const [
        employeeModalOpen,
        setEmployeeModalOpen,
    ] =
        useState(false);

    const [
        employeeModalItemId,
        setEmployeeModalItemId,
    ] =
        useState(null);

    const [
        employeeModalTargetItemIds,
        setEmployeeModalTargetItemIds,
    ] =
        useState([]);

    const [
        employeeModalMode,
        setEmployeeModalMode,
    ] =
        useState('SINGLE');

    const [
        employeeModalSelectedIds,
        setEmployeeModalSelectedIds,
    ] =
        useState([]);


    // =======================================================
    // COPY / PASTE
    // =======================================================

    const [
        copiedEmployeeIds,
        setCopiedEmployeeIds,
    ] =
        useState([]);

    const [
        copiedFromItemId,
        setCopiedFromItemId,
    ] =
        useState(null);


    // =======================================================
    // MASTER DATA SEARCH
    //
    // 1 Input dùng chung cho:
    // - Mã hạng mục
    // - Tên hạng mục
    // - Mã BOQ
    // - Mã nhà máy
    // =======================================================

    const [
        masterDataSearch,
        setMasterDataSearch,
    ] =
        useState({

            keyword:
                '',

            idProcessType:
                null,

        });


    // =======================================================
    // APPLIED SEARCH
    //
    // Giá trị thực sự được gửi lên API.
    // =======================================================

    const [
        appliedMasterDataSearch,
        setAppliedMasterDataSearch,
    ] =
        useState({

            keyword:
                '',

            idProcessType:
                null,

        });


    // =======================================================
    // SEARCH DEBOUNCE
    // =======================================================

    const searchDebounceRef =
        useRef(null);


    // =======================================================
    // LOAD PROJECT
    // =======================================================

    const loadProjects = useCallback(async (
        keyword = ''
    ) => {

        try {

            setProjectLoading(
                true
            );


            const params = {

                page:
                    1,

                pageSize:
                    100,

                sort: [
                    '-id',
                ],

                fields: [

                    'id',

                    'Project_definition',

                    'Name',

                ]

            };

            console.log('projectIds', projectIds.length)

            if (projectIds.length) {
                params.filter = JSON.stringify({
                    $and: [{
                        'id': {
                            $in: projectIds
                        },
                    },
                    {
                        $or: [

                            {

                                Project_definition: {

                                    $includes:
                                        keyword.trim(),

                                },

                            },

                            {

                                Name: {

                                    $includes:
                                        keyword.trim(),

                                },

                            },

                        ],
                    }]

                })
            } else {
                params.filter =
                    JSON.stringify({
                        $or: [

                            {

                                Project_definition: {

                                    $includes:
                                        keyword.trim(),

                                },

                            },

                            {

                                Name: {

                                    $includes:
                                        keyword.trim(),

                                },

                            },

                        ],

                    });

            }


            const response =
                await ctx.request({

                    url:
                        `${PROJECT_COLLECTION}:list`,

                    method:
                        'get',

                    params,

                });


            const data =
                response?.data?.data ||
                [];


            setProjects(
                data
            );

        } catch (error) {

            console.error(
                'Load project error:',
                error
            );


            message.error(
                'Không thể tải danh sách dự án.'
            );

        } finally {

            setProjectLoading(
                false
            );

        }

    }, [projectIds]);

    // Ref lưu trữ timer của debounce dự án
    const projectSearchTimerRef = useRef(null);

    // Hàm trigger search có delay 500ms
    const handleProjectSearch = useCallback((keyword) => {

        if (projectSearchTimerRef.current) {
            clearTimeout(projectSearchTimerRef.current);
        }

        projectSearchTimerRef.current = setTimeout(() => {
            loadProjects(keyword);
        }, 500);

    }, [loadProjects]);

    // =======================================================
    // CURRENT PARENT MASTER DATA ID
    // =======================================================

    const currentParentMasterDataId = useMemo(() => {
        if (!selectedParentItem) return null;
        const rec = parentItems.find(item => Number(item.id) === Number(selectedParentItem));
        return rec?.idMasterDataApp || rec?.masterDataApp?.id || null;
    }, [parentItems, selectedParentItem]);


    // =======================================================
    // LOAD AREAS (PUN_BOQ_Area_Mapping)
    // =======================================================

    const loadAreas = async (projectId) => {
        if (!projectId) {
            setAreas([]);
            return;
        }

        try {
            setAreaLoading(true);

            const response = await ctx.request({
                url: `${BOQ_AREA_MAPPING_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: 1000,
                    sort: ['-id'],
                    fields: [
                        'id',
                        'idMasterDataApp',
                        'idArea',
                        'quantity',
                    ],
                    appends: [
                        'area',
                        'masterDataApp',
                    ],
                    filter: JSON.stringify({
                        'masterDataApp.idProject': {
                            $eq: Number(projectId),
                        },
                    }),
                },
            });

            const data = response?.data?.data || [];

            const uniqueData = data.reduce((acc, item) => {
                const existing = acc.find(i => i.idArea === item.idArea);
                if (!existing) {
                    acc.push(item);
                }
                return acc;
            }, []);

            const dataArea = uniqueData.sort((a, b) => {
                const areaA = a.area || {};
                const areaB = b.area || {};
                return (areaA.fullName || '')
                    .toLowerCase()
                    .localeCompare(
                        (areaB.fullName || '').toLowerCase()
                    );
            });

            setAreas(
                dataArea.map(item => ({
                    ...item,
                    id: item.idArea || item.area?.id,
                    fullName:
                        item.area?.fullName ||
                        item.area?.name ||
                        `Khu vực ${item.idArea}`,
                    value: item.idArea || item.area?.id,
                    label:
                        item.area?.fullName ||
                        item.area?.name ||
                        `Khu vực ${item.idArea}`,
                    area: item.area,
                }))
            );
        } catch (error) {
            console.error('[Execution Plans] Load areas error:', error);
            message.error('Không thể tải danh sách khu vực.');
        } finally {
            setAreaLoading(false);
        }
    };


    // =======================================================
    // LOAD PARENT ITEMS (PUN_BOQ_Area_Mapping)
    // =======================================================

    const loadParentItems = async (
        areaId,
        targetPage = 1,
        targetPageSize = 5,
        targetSearchFilters = {}
    ) => {
        if (!areaId) {
            setParentItems([]);
            setParentItemTotal(0);
            setParentItemPage(1);
            return;
        }

        try {
            setParentItemLoading(true);

            const filter = {
                $and: [
                    {
                        idArea: {
                            $eq: Number(areaId),
                        },
                    },
                ],
            };

            const keyword =
                targetSearchFilters?.keyword &&
                String(targetSearchFilters.keyword).trim();

            if (keyword) {
                filter.$and.push({
                    $or: [
                        {
                            'masterDataApp.itemCode': {
                                $includes: keyword,
                            },
                        },
                        {
                            'masterDataApp.itemName': {
                                $includes: keyword,
                            },
                        },
                    ],
                });
            }

            if (selectedProjectId) {
                filter.$and.push({
                    'masterDataApp.idProject': {
                        $eq: Number(selectedProjectId),
                    },
                });
            }

            const response = await ctx.request({
                url: `${BOQ_AREA_MAPPING_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: targetPage,
                    pageSize: targetPageSize,
                    sort: ['-id'],
                    fields: [
                        'id',
                        'idArea',
                        'idMasterDataApp',
                        'quantity',
                    ],
                    appends: [
                        'area',
                        'masterDataApp',
                    ],
                    filter: JSON.stringify(filter),
                },
            });

            const data = response?.data?.data || [];
            const meta = response?.data?.meta || {};

            const total =
                meta?.count ??
                meta?.total ??
                meta?.totalCount ??
                response?.data?.count ??
                response?.data?.total ??
                data.length;

            setParentItems(
                Array.isArray(data)
                    ? data.map(item => ({
                        id: item.id,
                        idMasterDataApp: item.idMasterDataApp || item.masterDataApp?.id || '',
                        idArea: item.idArea || item.area?.id || '',
                        itemCode: item.masterDataApp?.itemCode || item.masterDataApp?.code || '-',
                        itemName: item.masterDataApp?.name || item.masterDataApp?.itemName || '-',
                        plantCode: item.masterDataApp?.plantCode || '-',
                        boqCode: item.masterDataApp?.boqCode || '-',
                        unit: item.masterDataApp?.unit || '-',
                        quantity: item.quantity || 0,
                        unitPrice: item.masterDataApp?.unitPrice || 0,
                        consumptionRatePerUnit: item.masterDataApp?.consumptionRatePerUnit || 0,
                        masterDataApp: item.masterDataApp,
                        area: item.area,
                    }))
                    : []
            );

            setParentItemTotal(Number(total) || 0);
            setParentItemPage(targetPage);
            setParentItemPageSize(targetPageSize);
        } catch (error) {
            console.error('Load parent item error:', error);
            message.error('Không thể tải danh sách hạng mục.');
            setParentItems([]);
            setParentItemTotal(0);
        } finally {
            setParentItemLoading(false);
        }
    };


    // =======================================================
    // DEBOUNCE PARENT ITEM SEARCH (500ms)
    // =======================================================

    useEffect(() => {
        const timer = setTimeout(() => {
            const keyword =
                typeof parentItemSearchInput === 'object'
                    ? (parentItemSearchInput?.keyword || '')
                    : String(parentItemSearchInput || '');

            const trimmedKeyword = keyword.trim();

            const nextFilters = trimmedKeyword
                ? { keyword: trimmedKeyword }
                : {};

            if (
                JSON.stringify(nextFilters) !==
                JSON.stringify(parentItemSearchFilters)
            ) {
                setParentItemSearchFilters(nextFilters);

                if (selectedAreaId) {
                    loadParentItems(
                        selectedAreaId,
                        1,
                        parentItemPageSize,
                        nextFilters
                    );
                }
            }
        }, 500);

        return () => clearTimeout(timer);
    }, [parentItemSearchInput]);

    const handleParentItemSearch = async () => {
        const keyword =
            typeof parentItemSearchInput === 'object'
                ? (parentItemSearchInput?.keyword || '')
                : String(parentItemSearchInput || '');

        const trimmedKeyword = keyword.trim();

        const nextFilters = trimmedKeyword
            ? { keyword: trimmedKeyword }
            : {};

        setParentItemSearchFilters(nextFilters);

        if (selectedAreaId) {
            await loadParentItems(
                selectedAreaId,
                1,
                parentItemPageSize,
                nextFilters
            );
        }
    };

    const updateParentItemSearch = (field, value) => {
        const val = value !== undefined ? value : field;
        setParentItemSearchInput({
            keyword: val ?? '',
        });
    };

    const handleParentItemSearchKeyDown = (event) => {
        if (event.key === 'Enter') {
            handleParentItemSearch();
        }
    };


    // =======================================================
    // LOAD PROJECT EMPLOYEES
    //
    // Chỉ load Team Leader
    // =======================================================

    const loadProjectEmployees =
        async (
            projectId
        ) => {

            try {

                setEmployeeLoading(
                    true
                );

                const response =
                    await ctx.request({

                        url:
                            `${PROJECT_EMPLOYEE_COLLECTION}:list`,

                        method:
                            'get',

                        params: {

                            page:
                                1,

                            pageSize:
                                PAGE_SIZE,

                            fields: [
                                'id',
                                'idProject',
                                'idEmployee',
                                'isTeamLeader',
                            ],

                            appends: [
                                'project',
                                'teamLeader',
                                'employee',
                                'employee.position',
                                'employee.skillLevel',
                            ],

                            filter:
                                JSON.stringify({

                                    $and: [

                                        {
                                            isTeamLeader: {
                                                $isTruly:
                                                    true,
                                            },
                                        },

                                        {
                                            idProject: {
                                                $eq:
                                                    projectId,
                                            },
                                        },

                                    ],

                                }),

                        },

                    });


                const employeesData =
                    getResponseData(
                        response
                    );

                setProjectEmployees(
                    employeesData
                );

                if (
                    currentRoleName === 'pundtdp' &&
                    employeesData.length > 0
                ) {

                    const matchedLeader =
                        employeesData.find(
                            item =>
                                item.employee?.phoneNumber === currentUser?.phone ||
                                item.employee?.phone === currentUser?.phone ||
                                item.employee?.phoneNumber === currentUser?.phoneNumber ||
                                item.employee?.phone === currentUser?.phoneNumber
                        ) || employeesData[0];

                    if (
                        matchedLeader?.idEmployee
                    ) {

                        const leaderId =
                            normalizeId(
                                matchedLeader.idEmployee
                            );

                        const nextAssignees =
                            [leaderId];

                        setAssigneeIds(
                            nextAssignees
                        );

                        form.setFieldsValue({
                            assigneeIds:
                                nextAssignees,
                        });

                    }

                }

            } catch (error) {

                console.error(
                    '[Execution Plans] Load project employees error:',
                    error
                );

                message.error(
                    'Không thể tải danh sách đội thi công.'
                );

            } finally {

                setEmployeeLoading(
                    false
                );

            }

        };


    // =======================================================
    // BUILD MASTER DATA FILTER (CHILD ITEMS)
    // =======================================================

    const buildMasterDataFilter = (
        projectId,
        searchFilters,
        parentMasterDataId = null
    ) => {
        const filter = {
            $and: [
                {
                    idProject: {
                        $eq: Number(projectId),
                    },
                },
                {
                    parentId: parentMasterDataId
                        ? { $eq: Number(parentMasterDataId) }
                        : { $eq: -1 },
                },
            ],
        };

        const keyword = String(searchFilters?.keyword || '').trim();

        if (keyword) {
            filter.$and.push({
                $or: [
                    { itemCode: { $includes: keyword } },
                    { itemName: { $includes: keyword } },
                    { boqCode: { $includes: keyword } },
                    { plantCode: { $includes: keyword } },
                ],
            });
        }

        if (
            searchFilters?.idProcessType !== null &&
            searchFilters?.idProcessType !== undefined &&
            searchFilters?.idProcessType !== ''
        ) {
            filter.$and.push({
                idProcessType: {
                    $eq: Number(searchFilters.idProcessType),
                },
            });
        }

        return filter;
    };


    // =======================================================
    // LOAD MASTER DATA (CHILD ITEMS)
    // =======================================================

    const loadMasterData = async (
        projectId,
        areaId,
        searchFilters = appliedMasterDataSearch,
        parentMasterDataId = null,
        areaMappingId = null
    ) => {
        if (!projectId || !parentMasterDataId) {
            setMasterDataItems([]);
            setSelectedItemIds([]);
            setItemParticipants({});
            return;
        }

        try {
            setMasterDataLoading(true);

            const masterFilter = buildMasterDataFilter(
                projectId,
                searchFilters,
                parentMasterDataId
            );

            const masterResponse = await ctx.request({
                url: `${MASTER_DATA_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: PAGE_SIZE,
                    sort: [
                        '-groupCreatedAt',
                        '-groupId',
                        'sortOrder',
                        'idProcessType',
                    ],
                    fields: [
                        'id',
                        'idProject',
                        'projectCode',
                        'parentId',
                        'itemCode',
                        'itemName',
                        'quantity',
                        'unit',
                        'area',
                        'productGroup',
                        'boqCode',
                        'boqLine',
                        'boqCategory',
                        'weightRatio',
                        'idProcessType',
                        'processType',
                        'plantCode',
                        'unitPrice',
                        'idSalaryRate',
                        'consumptionRatePerUnit',
                    ],
                    appends: ['processType'],
                    filter: JSON.stringify(masterFilter),
                },
            });

            const allMasterData = getResponseData(masterResponse);

            // 2. LOAD CONSTRUCTION DECLARATIONS FOR THE SELECTED idBoqAreaMapping
            let declaredMasterDataIds = [];
            const targetMappingId = areaMappingId || selectedParentItem;

            if (targetMappingId) {
                const declarationResponse = await ctx.request({
                    url: `${CONSTRUCTION_DECLARATION_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: PAGE_SIZE,
                        fields: ['id', 'idMasterDataApp', 'idBoqAreaMapping'],
                        filter: JSON.stringify({
                            idBoqAreaMapping: {
                                $eq: Number(targetMappingId),
                            },
                        }),
                    },
                });

                const constructionDeclarations = getResponseData(declarationResponse);
                declaredMasterDataIds = uniqueIds(
                    constructionDeclarations.map(item => item.idMasterDataApp)
                );
            }

            // 3. EXISTING EXECUTION PLANS FOR THE SELECTED idBoqAreaMapping
            let existingPlanIds = [];
            if (targetMappingId) {
                const planResponse = await ctx.request({
                    url: `${EXECUTION_PLAN_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: PAGE_SIZE,
                        fields: ['id', 'idProject', 'idArea', 'idBoqAreaMapping'],
                        filter: JSON.stringify({
                            $and: [
                                { idBoqAreaMapping: { $eq: Number(targetMappingId) } },
                                { idProject: { $eq: Number(projectId) } },
                            ],
                        }),
                    },
                });

                const existingPlans = getResponseData(planResponse);
                const planIds = existingPlans.map(item => item.id).filter(Boolean);

                if (planIds.length > 0) {
                    const itemResponse = await ctx.request({
                        url: `${EXECUTION_PLAN_ITEM_COLLECTION}:list`,
                        method: 'get',
                        params: {
                            page: 1,
                            pageSize: PAGE_SIZE,
                            fields: ['id', 'idMasterDataApp', 'idExecutionPlan'],
                        },
                    });

                    const existingItems = getResponseData(itemResponse);
                    existingPlanIds = existingItems
                        .filter(item => planIds.some(planId => isSameId(planId, item.idExecutionPlan)))
                        .map(item => String(item.idMasterDataApp));
                }
            }

            // 5. FILTER MASTER DATA
            const filtered = allMasterData.filter(item => {
                const masterDataId = String(item.id);
                if (existingPlanIds.includes(masterDataId)) return false;
                if (declaredMasterDataIds.includes(masterDataId)) return false;
                return true;
            });

            setMasterDataItems(filtered);
            setSelectedItemIds([]);
            setItemParticipants({});
        } catch (error) {
            console.error('[Execution Plans] Load master data error:', error);
            message.error('Không thể tải danh sách hạng mục.');
        } finally {
            setMasterDataLoading(false);
        }
    };


    // =======================================================
    // SEARCH HANDLERS
    // =======================================================

    const handleMasterDataSearch = async (keywordOverride = null) => {
        if (!selectedProjectId) {
            message.warning('Vui lòng chọn dự án trước khi tìm kiếm.');
            return;
        }
        if (!selectedParentItem || !currentParentMasterDataId) {
            message.warning('Vui lòng chọn hạng mục chính trước khi tìm kiếm.');
            return;
        }

        if (searchDebounceRef.current) {
            clearTimeout(searchDebounceRef.current);
            searchDebounceRef.current = null;
        }

        const keyword = keywordOverride !== null
            ? String(keywordOverride || '').trim()
            : String(masterDataSearch.keyword || '').trim();

        const filters = {
            keyword: keyword,
            idProcessType: masterDataSearch.idProcessType || null,
        };

        setAppliedMasterDataSearch(filters);

        await loadMasterData(
            selectedProjectId,
            selectedAreaId,
            filters,
            currentParentMasterDataId
        );
    };

    const handleProcessTypeChange = value => {
        setMasterDataSearch(previous => ({
            ...previous,
            idProcessType: value || null,
        }));

        if (searchDebounceRef.current) {
            clearTimeout(searchDebounceRef.current);
            searchDebounceRef.current = null;
        }

        const filters = {
            keyword: String(masterDataSearch.keyword || '').trim(),
            idProcessType: value || null,
        };

        setAppliedMasterDataSearch(filters);

        if (selectedProjectId && currentParentMasterDataId) {
            loadMasterData(
                selectedProjectId,
                selectedAreaId,
                filters,
                currentParentMasterDataId
            );
        }
    };

    const handleClearMasterDataSearch = async () => {
        if (searchDebounceRef.current) {
            clearTimeout(searchDebounceRef.current);
            searchDebounceRef.current = null;
        }

        const emptyFilters = {
            keyword: '',
            idProcessType: null,
        };

        setMasterDataSearch(emptyFilters);
        setAppliedMasterDataSearch(emptyFilters);

        if (selectedProjectId && currentParentMasterDataId) {
            await loadMasterData(
                selectedProjectId,
                selectedAreaId,
                emptyFilters,
                currentParentMasterDataId
            );
        }
    };


    // =======================================================
    // CLEANUP DEBOUNCE
    // =======================================================

    useEffect(
        () => {

            return () => {

                if (
                    searchDebounceRef.current
                ) {

                    clearTimeout(
                        searchDebounceRef.current
                    );

                }

            };

        },
        []
    );


    // =======================================================
    // INITIAL LOAD
    // =======================================================
    useEffect(() => {
        const loadProjectAllowed = async () => {
            try {
                const response = await ctx.request({
                    url: `${PROJECT_EMPLOYEE_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: 10000,
                        fields: [
                            'idProject',
                            'idEmployee'
                        ],
                        appends: [
                            'employee',
                            'project'
                        ],
                        filter: JSON.stringify({
                            $and: [
                                {
                                    $and: {
                                        'employee.phoneNumber': {
                                            $eq: currentUser.phone,
                                        }
                                    }
                                },
                            ]
                        })
                    }
                })
                const data = response?.data?.data || [];

                setProjectIds(data.map(item => item.idProject));
                setProjectIdsLoaded(true);
            } catch (error) {
                setProjectIdsLoaded(true);
            }
        }
        if (currentRoleName === 'pundtdp') {
            loadProjectAllowed();
        }
    }, [currentRoleName]);

    useEffect(() => {

        if (currentRoleName === 'pundtdp') {

            if (!projectIdsLoaded) {
                return;
            }

            loadProjects();

            return;
        }

        loadProjects();

    }, [
        currentRoleName,
        projectIdsLoaded,
        loadProjects
    ]);


    // =======================================================
    // PROJECT CHANGE
    // =======================================================

    const handleProjectChange = async (projectId) => {
        setSelectedProjectId(projectId || null);
        setSelectedAreaId(null);
        setSelectedParentItem(null);
        setParentItems([]);
        setParentItemTotal(0);
        setParentItemPage(1);
        setParentItemPageSize(5);
        setMasterDataItems([]);
        setSelectedItemIds([]);
        setItemParticipants({});
        setAssigneeIds([]);
        setCopiedEmployeeIds([]);
        setCopiedFromItemId(null);
        setAreas([]);
        setProjectEmployees([]);

        if (searchDebounceRef.current) {
            clearTimeout(searchDebounceRef.current);
            searchDebounceRef.current = null;
        }

        const emptyFilters = {
            keyword: '',
            idProcessType: null,
        };

        setMasterDataSearch(emptyFilters);
        setAppliedMasterDataSearch(emptyFilters);
        setParentItemSearchInput({ keyword: '' });
        setParentItemSearchFilters({});

        form.setFieldsValue({
            idProject: projectId || null,
            idArea: null,
            assigneeIds: [],
            startDate: dayjs(),
            endDate: dayjs(),
        });

        if (!projectId) {
            return;
        }

        await Promise.all([
            loadAreas(projectId),
            loadProjectEmployees(projectId),
        ]);
    };


    // =======================================================
    // AREA CHANGE
    // =======================================================

    const handleAreaChange = async (areaId) => {
        setSelectedAreaId(areaId || null);
        setSelectedParentItem(null);
        setMasterDataItems([]);
        setSelectedItemIds([]);
        setItemParticipants({});
        setCopiedEmployeeIds([]);
        setCopiedFromItemId(null);
        setParentItems([]);
        setParentItemTotal(0);
        setParentItemPage(1);

        if (!areaId) {
            return;
        }

        await loadParentItems(
            areaId,
            1,
            parentItemPageSize,
            parentItemSearchFilters
        );
    };


    // =======================================================
    // PARENT ITEM CHANGE (PUN_BOQ_Area_Mapping)
    // =======================================================

    const handleParentItemChange = async (mappingId) => {
        setSelectedParentItem(mappingId);
        setMasterDataItems([]);
        setSelectedItemIds([]);
        setItemParticipants({});
        setCopiedEmployeeIds([]);
        setCopiedFromItemId(null);

        if (!mappingId) {
            return;
        }

        const mappingRecord = parentItems.find(
            item => Number(item.id) === Number(mappingId)
        );

        const parentMasterDataId =
            mappingRecord?.idMasterDataApp ||
            mappingRecord?.masterDataApp?.id;

        if (!parentMasterDataId) {
            console.warn('Selected mapping record does not have valid idMasterDataApp:', mappingRecord);
            return;
        }

        await loadMasterData(
            selectedProjectId,
            selectedAreaId,
            appliedMasterDataSearch,
            parentMasterDataId,
            mappingId
        );
    };


    // =======================================================
    // ASSIGNEE OPTIONS
    // =======================================================

    const assigneeOptions =
        useMemo(
            () =>

                projectEmployees.map(
                    record => ({

                        value:
                            normalizeId(
                                record.idEmployee
                            ),

                        label:
                            getEmployeeName(
                                record
                            ),

                    })
                ),

            [
                projectEmployees,
            ]
        );


    // =======================================================
    // LOAD PARTICIPANTS
    // =======================================================

    const loadParticipants =
        async () => {

            const selectedTeamLeaderIds =
                uniqueIds(
                    assigneeIds
                );


            if (
                selectedTeamLeaderIds.length === 0 ||
                !selectedProjectId
            ) {

                return [];

            }


            const response =
                await ctx.request({

                    url:
                        `${PROJECT_EMPLOYEE_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            PAGE_SIZE,

                        fields: [

                            'id',

                            'idProject',

                            'idEmployee',

                            'isTeamLeader',

                            'idTeamLeader',

                        ],

                        appends: [

                            'project',

                            'teamLeader',

                            'employee',

                            'employee.skillLevel',

                            'employee.Position',

                        ],

                        filter:
                            JSON.stringify({

                                $and: [

                                    {
                                        isTeamLeader: {

                                            $isFalsy:
                                                true,

                                        },

                                    },

                                    {
                                        idProject: {

                                            $eq:
                                                selectedProjectId,

                                        },

                                    },

                                    {
                                        idTeamLeader: {

                                            $in:
                                                selectedTeamLeaderIds,

                                        },

                                    },

                                ],

                            }),

                    },

                });


            const records =
                getResponseData(
                    response
                );


            return records.filter(
                record => {

                    if (
                        record.isTeamLeader ===
                        true
                    ) {

                        return false;

                    }


                    return selectedTeamLeaderIds.some(
                        teamLeaderId =>

                            isSameId(
                                record.idTeamLeader,
                                teamLeaderId
                            )

                    );

                }
            );

        };


    // =======================================================
    // GET COMMON EMPLOYEES
    // =======================================================

    const getCommonSelectedEmployeeIds =
        (
            targetItemIds
        ) => {

            const ids =
                uniqueIds(
                    targetItemIds
                );


            if (
                ids.length === 0
            ) {

                return [];

            }


            const participantLists =
                ids.map(
                    itemId =>

                        uniqueIds(
                            itemParticipants[
                            itemId
                            ] ||
                            []
                        )

                );


            if (
                participantLists.length === 1
            ) {

                return participantLists[0]
                    .slice(
                        0,
                        MAX_PARTICIPANTS_PER_ITEM
                    );

            }


            const first =
                participantLists[0];


            const same =
                participantLists.every(
                    list =>

                        list.length ===
                        first.length &&

                        list.every(
                            employeeId =>
                                first.includes(
                                    employeeId
                                )
                        )

                );


            if (
                same
            ) {

                return first
                    .slice(
                        0,
                        MAX_PARTICIPANTS_PER_ITEM
                    );

            }


            return [];

        };


    // =======================================================
    // OPEN EMPLOYEE MODAL - SINGLE
    // =======================================================

    const openEmployeeModal =
        async (
            itemId
        ) => {

            if (
                !itemId
            ) {

                return;

            }


            try {

                setEmployeeLoading(
                    true
                );


                const participants =
                    await loadParticipants();


                setParticipantEmployees(
                    participants
                );


                const existing =
                    itemParticipants[
                    itemId
                    ] ||
                    [];


                const validExisting =
                    uniqueIds(
                        existing
                    )
                        .filter(
                            employeeId =>

                                participants.some(
                                    employee =>

                                        isSameId(
                                            employee.idEmployee,
                                            employeeId
                                        )

                                )
                        )
                        .slice(
                            0,
                            MAX_PARTICIPANTS_PER_ITEM
                        );


                setEmployeeModalMode(
                    'SINGLE'
                );

                setEmployeeModalItemId(
                    itemId
                );

                setEmployeeModalTargetItemIds(
                    [
                        String(
                            itemId
                        ),
                    ]
                );

                setEmployeeModalSelectedIds(
                    validExisting
                );

                setEmployeeModalOpen(
                    true
                );

            } catch (error) {

                console.error(
                    '[Execution Plans] Load participants error:',
                    error
                );

                message.error(
                    'Không thể tải danh sách nhân viên.'
                );

            } finally {

                setEmployeeLoading(
                    false
                );

            }

        };


    // =======================================================
    // OPEN EMPLOYEE MODAL - ALL
    // =======================================================

    const openEmployeeModalForAll =
        async () => {

            const targetItemIds =
                uniqueIds(
                    selectedItemIds
                );


            if (
                targetItemIds.length === 0
            ) {

                Modal.warning({

                    title:
                        'Chưa chọn hạng mục',

                    content:
                        'Vui lòng tick chọn ít nhất một hạng mục.',

                });

                return;

            }


            try {

                setEmployeeLoading(
                    true
                );


                const participants =
                    await loadParticipants();


                setParticipantEmployees(
                    participants
                );


                const commonIds =
                    getCommonSelectedEmployeeIds(
                        targetItemIds
                    );


                const validCommonIds =
                    uniqueIds(
                        commonIds
                    )
                        .filter(
                            employeeId =>

                                participants.some(
                                    employee =>

                                        isSameId(
                                            employee.idEmployee,
                                            employeeId
                                        )
                                )
                        )
                        .slice(
                            0,
                            MAX_PARTICIPANTS_PER_ITEM
                        );


                setEmployeeModalMode(
                    'ALL'
                );

                setEmployeeModalItemId(
                    null
                );

                setEmployeeModalTargetItemIds(
                    targetItemIds
                );

                setEmployeeModalSelectedIds(
                    validCommonIds
                );

                setEmployeeModalOpen(
                    true
                );

            } catch (error) {

                console.error(
                    '[Execution Plans] Load participants error:',
                    error
                );

                message.error(
                    'Không thể tải danh sách nhân viên.'
                );

            } finally {

                setEmployeeLoading(
                    false
                );

            }

        };


    // =======================================================
    // APPLY EMPLOYEES
    // =======================================================

    const handleApplyEmployee =
        () => {

            const employeeIds =
                uniqueIds(
                    employeeModalSelectedIds
                )
                    .slice(
                        0,
                        MAX_PARTICIPANTS_PER_ITEM
                    );


            if (
                employeeIds.length >
                MAX_PARTICIPANTS_PER_ITEM
            ) {

                Modal.warning({

                    title:
                        'Vượt quá số lượng cho phép',

                    content:
                        `Mỗi hạng mục chỉ được chọn tối đa ${MAX_PARTICIPANTS_PER_ITEM} nhân viên.`,

                });

                return;

            }


            const targetItemIds =
                uniqueIds(
                    employeeModalTargetItemIds
                );


            if (
                targetItemIds.length === 0
            ) {

                message.warning(
                    'Không xác định được hạng mục cần áp dụng.'
                );

                return;

            }


            setItemParticipants(
                previous => {

                    const next = {
                        ...previous,
                    };


                    targetItemIds.forEach(
                        itemId => {

                            next[itemId] =
                                [
                                    ...employeeIds,
                                ];

                        }
                    );


                    return next;

                }
            );


            if (
                employeeModalMode ===
                'ALL'
            ) {

                message.success(
                    `Đã áp dụng ${employeeIds.length} nhân viên cho ${targetItemIds.length} hạng mục.`
                );

            } else {

                message.success(
                    `Đã áp dụng ${employeeIds.length} nhân viên cho hạng mục.`
                );

            }


            closeEmployeeModal();

        };


    // =======================================================
    // CLOSE EMPLOYEE MODAL
    // =======================================================

    const closeEmployeeModal =
        () => {

            setEmployeeModalOpen(
                false
            );

            setEmployeeModalItemId(
                null
            );

            setEmployeeModalTargetItemIds(
                []
            );

            setEmployeeModalMode(
                'SINGLE'
            );

            setEmployeeModalSelectedIds(
                []
            );

        };


    // =======================================================
    // REMOVE PARTICIPANT
    // =======================================================

    const removeParticipant =
        (
            itemId,
            employeeId
        ) => {

            setItemParticipants(
                previous => ({

                    ...previous,

                    [itemId]:
                        (
                            previous[itemId] ||
                            []
                        ).filter(
                            id =>
                                !isSameId(
                                    id,
                                    employeeId
                                )
                        ),

                })
            );

        };


    // =======================================================
    // COPY EMPLOYEES
    // =======================================================

    const handleCopyEmployees =
        (
            itemId
        ) => {

            const employeeIds =
                itemParticipants[
                itemId
                ] ||
                [];


            if (
                employeeIds.length === 0
            ) {

                Modal.warning({

                    title:
                        'Chưa có nhân viên',

                    content:
                        'Hạng mục này chưa có nhân viên để copy.',

                });

                return;

            }


            setCopiedEmployeeIds(
                uniqueIds(
                    employeeIds
                )
            );

            setCopiedFromItemId(
                itemId
            );


            message.success(
                'Đã copy danh sách nhân viên.'
            );

        };


    // =======================================================
    // PASTE EMPLOYEES
    // =======================================================

    const handlePasteEmployees =
        (
            itemId
        ) => {

            if (
                copiedEmployeeIds.length === 0
            ) {

                return;

            }


            setItemParticipants(
                previous => ({

                    ...previous,

                    [itemId]:
                        [
                            ...copiedEmployeeIds,
                        ],

                })
            );


            message.success(
                'Đã paste danh sách nhân viên.'
            );

        };


    // =======================================================
    // FIND EMPLOYEE
    // =======================================================

    const findEmployeeById =
        (
            employeeId
        ) => {

            return (

                participantEmployees.find(
                    employee =>

                        isSameId(
                            employee.idEmployee,
                            employeeId
                        )

                )

                ||

                projectEmployees.find(
                    employee =>

                        isSameId(
                            employee.idEmployee,
                            employeeId
                        )

                )

            );

        };


    // =======================================================
    // TABLE ROW SELECTION
    // =======================================================

    const rowSelection = {

        selectedRowKeys:
            selectedItemIds,

        onChange:
            selectedRowKeys => {

                setSelectedItemIds(
                    uniqueIds(
                        selectedRowKeys
                    )
                );

            },

    };


    // =======================================================
    // TABLE COLUMNS
    // =======================================================

    const columns = [

        {
            title:
                'Tên hạng mục',

            dataIndex:
                'itemName',

            key:
                'itemName',

            width:
                200,

            fixed:
                'left',

            render: (_, record) => {
                return (

                    <Typography.Text>
                        {`${record.itemName} ${record.itemCode ? `( ${record.itemCode} )` : ""}`}
                    </Typography.Text>
                )
            }
        },

        {
            title:
                'Công đoạn',

            dataIndex:
                'processType',

            key:
                'processType',

            width:
                80,

            render:
                value =>

                    value?.name ||

                    value?.code ||

                    '-',

        },


        {
            title:
                'Mã BOQ',

            dataIndex:
                'boqCode',

            key:
                'boqCode',

            width:
                140,

            render:
                value =>
                    value ||
                    '-',
        },

        // ===================================================
        // PARTICIPANTS
        // ===================================================

        {
            title:
                'Nhân viên thực hiện',

            key:
                'participants',

            width:
                200,

            fixed:
                'right',

            render:
                (
                    _,
                    record
                ) => {

                    const employeeIds =
                        itemParticipants[
                        record.id
                        ] ||
                        [];


                    if (
                        employeeIds.length === 0
                    ) {

                        return (

                            <Typography.Text
                                type="secondary"
                            >

                                Chưa chọn nhân viên

                            </Typography.Text>

                        );

                    }


                    return (

                        <Space
                            wrap
                            size={[
                                4,
                                4,
                            ]}
                        >

                            {
                                employeeIds.map(
                                    employeeId => {

                                        const employee =
                                            findEmployeeById(
                                                employeeId
                                            );


                                        return (

                                            <Tag
                                                key={
                                                    String(
                                                        employeeId
                                                    )
                                                }

                                                closable

                                                onClose={
                                                    () =>
                                                        removeParticipant(
                                                            record.id,
                                                            employeeId
                                                        )
                                                }
                                            >

                                                {
                                                    employee

                                                        ?

                                                        getEmployeeName(
                                                            employee
                                                        )

                                                        :

                                                        `#${employeeId}`

                                                }

                                            </Tag>

                                        );

                                    }
                                )
                            }

                        </Space>

                    );

                },

        },


        // ===================================================
        // ACTION
        // ===================================================

        {
            title:
                '',

            key:
                'action',

            fixed:
                'right',

            width:
                50,

            render:
                (
                    _,
                    record
                ) => {

                    const isSelected =
                        selectedItemIds.some(
                            itemId =>
                                isSameId(
                                    itemId,
                                    record.id
                                )
                        );


                    if (
                        !isSelected
                    ) {

                        return null;

                    }


                    const canPaste =
                        copiedEmployeeIds.length > 0 &&

                        !isSameId(
                            copiedFromItemId,
                            record.id
                        );


                    return (

                        <Flex
                            justify="center"
                            align="center"
                            vertical
                        >

                            <Tooltip
                                title="Nhân viên"
                            >

                                <Button
                                    type="text"

                                    icon={
                                        <TeamOutlined />
                                    }

                                    onClick={
                                        () =>
                                            openEmployeeModal(
                                                record.id
                                            )
                                    }

                                />

                            </Tooltip>


                            <Tooltip
                                title="Copy nhân viên"
                            >

                                <Button
                                    type="text"

                                    icon={
                                        <CopyOutlined />
                                    }

                                    onClick={
                                        () =>
                                            handleCopyEmployees(
                                                record.id
                                            )
                                    }

                                />

                            </Tooltip>


                            {
                                canPaste

                                    ?

                                    (

                                        <Tooltip
                                            title="Paste nhân viên"
                                        >

                                            <Button
                                                type="text"

                                                icon={
                                                    <SnippetsOutlined />
                                                }

                                                onClick={
                                                    () =>
                                                        handlePasteEmployees(
                                                            record.id
                                                        )
                                                }

                                            />

                                        </Tooltip>

                                    )

                                    :

                                    null
                            }

                        </Flex>

                    );

                },

        },

    ];


    // =======================================================
    // PARENT ITEM COLUMNS
    // =======================================================

    const parentItemColumns = [
        {
            title: 'Hạng mục',
            dataIndex: 'itemName',
            key: 'itemName',
            width: 250,
            fixed: 'left',
            render: value => (
                <Typography.Text strong>
                    {value || '-'}
                </Typography.Text>
            ),
        },
        {
            title: 'Mã hạng mục',
            dataIndex: 'itemCode',
            key: 'itemCode',
            width: 120,
            render: value => (
                <Typography.Text strong>
                    {value || '-'}
                </Typography.Text>
            ),
        },
        {
            title: 'Số lượng lắp đặt',
            dataIndex: 'quantity',
            key: 'quantity',
            width: 140,
            render: (value, record) => {

                return <Typography.Text>
                    {`${formatNumber(value)} ${record.unit}`}
                </Typography.Text>;
            },
        },
    ];

    const parentItemRowSelection = {
        type: 'radio',
        selectedRowKeys: selectedParentItem ? [selectedParentItem] : [],
        onChange: async (keys) => {
            const selectedId = keys?.length > 0 ? keys[0] : null;
            await handleParentItemChange(selectedId);
        },
    };


    // =======================================================
    // VALIDATE ITEMS
    // =======================================================

    const validateItems =
        () => {

            if (
                selectedItemIds.length === 0
            ) {

                Modal.warning({

                    title:
                        'Chưa chọn hạng mục',

                    content:
                        'Vui lòng tick chọn ít nhất một hạng mục để tạo kế hoạch.',

                });

                return false;

            }


            const missingItems =
                selectedItemIds.filter(
                    itemId =>

                        !(
                            itemParticipants[
                            itemId
                            ] ||

                            []
                        ).length

                );


            if (
                missingItems.length > 0
            ) {

                Modal.warning({

                    title:
                        'Chưa chọn nhân viên thực hiện',

                    content:
                        `Có ${missingItems.length} hạng mục chưa được chọn nhân viên thực hiện. Vui lòng kiểm tra lại.`,

                });

                return false;

            }


            const overLimit =
                selectedItemIds.filter(
                    itemId =>

                        (
                            itemParticipants[
                            itemId
                            ] ||

                            []
                        ).length >

                        MAX_PARTICIPANTS_PER_ITEM

                );


            if (
                overLimit.length > 0
            ) {

                Modal.warning({

                    title:
                        'Số lượng nhân viên không hợp lệ',

                    content:
                        `Mỗi hạng mục chỉ được chọn tối đa ${MAX_PARTICIPANTS_PER_ITEM} nhân viên.`,

                });

                return false;

            }


            return true;

        };


    // =======================================================
    // CREATE PLAN
    // =======================================================

    const createExecutionPlan =
        async (
            data
        ) => {

            const response =
                await ctx.request({

                    url:
                        `${EXECUTION_PLAN_COLLECTION}:create`,

                    method:
                        'post',

                    data,

                });


            return (

                response?.data?.data ||

                response?.data

            );

        };


    // =======================================================
    // CREATE ASSIGNEE
    // =======================================================

    const createAssignee =
        async (
            data
        ) => {

            const response =
                await ctx.request({

                    url:
                        `${EXECUTION_PLAN_ASSIGNEE_COLLECTION}:create`,

                    method:
                        'post',

                    data,

                });


            return (

                response?.data?.data ||

                response?.data

            );

        };


    // =======================================================
    // CREATE ITEM
    // =======================================================

    const createExecutionPlanItem =
        async (
            data
        ) => {

            const response =
                await ctx.request({

                    url:
                        `${EXECUTION_PLAN_ITEM_COLLECTION}:create`,

                    method:
                        'post',

                    data,

                });


            return (

                response?.data?.data ||

                response?.data

            );

        };


    // =======================================================
    // LOAD DECLARATION STRUCTURES
    // =======================================================

    const loadDeclarationStructures = async () => {

        try {

            const response =
                await ctx.request({

                    url:
                        `${DECLARATION_STRUCTURE_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            1000,

                        fields: [

                            'id',

                            'name',

                            'workerCount',

                            'helperCount',

                            'workerPercent',

                            'helperPercent',

                        ],

                    },

                });

            return getResponseData(response);

        } catch (error) {

            console.error(
                '[Declaration Structure] Load error:',
                error
            );

            return [];

        }

    };


    // =======================================================
    // CREATE PARTICIPANT
    // =======================================================

    const createParticipant =
        async (
            data
        ) => {

            const response =
                await ctx.request({

                    url:
                        `${EXECUTION_PLAN_PARTICIPANT_COLLECTION}:create`,

                    method:
                        'post',

                    data,

                });


            return (

                response?.data?.data ||

                response?.data

            );

        };


    // =======================================================
    // DELETE RECORD
    // =======================================================

    const deleteRecord =
        async (
            collection,
            id
        ) => {

            if (
                !id
            ) {

                return;

            }


            await ctx.request({

                url:
                    `${collection}:destroy`,

                method:
                    'post',

                data: {

                    filterByTk:
                        id,

                },

            });

        };


    // =======================================================
    // HANDLE SUBMIT
    // =======================================================

    const handleSubmit =
        async (
            values
        ) => {

            if (
                !selectedProjectId
            ) {

                Modal.warning({

                    title:
                        'Thiếu thông tin',

                    content:
                        'Vui lòng chọn dự án.',

                });

                return;

            }


            if (
                !selectedAreaId
            ) {

                Modal.warning({

                    title:
                        'Thiếu thông tin',

                    content:
                        'Vui lòng chọn khu vực.',

                });

                return;

            }


            if (
                !selectedParentItem
            ) {

                Modal.warning({

                    title:
                        'Thiếu thông tin',

                    content:
                        'Vui lòng chọn hạng mục chính.',

                });

                return;

            }



            if (
                !values.startDate ||
                !values.endDate
            ) {

                Modal.warning({

                    title:
                        'Thiếu thông tin',

                    content:
                        'Vui lòng chọn ngày bắt đầu và ngày kết thúc.',

                });

                return;

            }


            if (
                values.endDate.isBefore(
                    values.startDate,
                    'day'
                )
            ) {

                Modal.warning({

                    title:
                        'Ngày không hợp lệ',

                    content:
                        'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.',

                });

                return;

            }


            const selectedAssignees =
                uniqueIds(
                    assigneeIds
                );


            if (
                selectedAssignees.length === 0
            ) {

                Modal.warning({

                    title:
                        'Chưa chọn đội trưởng',

                    content:
                        'Vui lòng chọn ít nhất một đội trưởng.',

                });

                return;

            }


            if (
                !validateItems()
            ) {

                return;

            }


            Modal.confirm({

                title:
                    'Xác nhận tạo kế hoạch',

                content:
                    `Bạn có chắc muốn tạo kế hoạch gồm ${selectedItemIds.length} hạng mục?`,

                okText:
                    'Xác nhận',

                cancelText:
                    'Huỷ',

                onOk:
                    async () => {

                        await createPlanProcess(
                            values,
                            selectedAssignees
                        );

                    },

            });

        };


    // =======================================================
    // CREATE PLAN PROCESS
    // =======================================================

    const createPlanProcess =
        async (
            values,
            selectedAssignees
        ) => {

            let createdPlan =
                null;

            const createdItems =
                [];

            const createdAssignees =
                [];

            const createdParticipants =
                [];


            try {

                setLoading(
                    true
                );


                // =================================================
                // 1. PLAN
                // =================================================

                createdPlan =
                    await createExecutionPlan({

                        idProject:
                            selectedProjectId,

                        idArea:
                            selectedAreaId,

                        idBoqAreaMapping:
                            Number(selectedParentItem),

                        startDate:
                            values.startDate.format(
                                'YYYY-MM-DD'
                            ),

                        endDate:
                            values.endDate.format(
                                'YYYY-MM-DD'
                            ),

                    });


                const executionPlanId =
                    createdPlan?.id;


                if (
                    !executionPlanId
                ) {

                    throw new Error(
                        'Không thể xác định ID kế hoạch vừa tạo.'
                    );

                }


                // =================================================
                // 2. ASSIGNEES
                // =================================================

                for (
                    const employeeId
                    of selectedAssignees
                ) {

                    const assigneeRecord =
                        projectEmployees.find(
                            item =>

                                isSameId(
                                    item.idEmployee,
                                    employeeId
                                )

                        );


                    if (
                        !assigneeRecord
                    ) {

                        continue;

                    }


                    const created =
                        await createAssignee({

                            idEmployee:
                                employeeId,

                            idExecutionPlan:
                                executionPlanId,

                        });


                    createdAssignees.push(
                        created
                    );

                }


                // Load structure & parent calculation
                const declarationStructures =
                    await loadDeclarationStructures();

                const selectedParentRecord =
                    parentItems.find(
                        item =>
                            isSameId(
                                item.id,
                                selectedParentItem
                            )
                    );

                const areaQuantity =
                    toNumber(
                        selectedParentRecord?.quantity
                    );

                const parentConsumptionRatePerUnit =
                    toNumber(
                        selectedParentRecord?.consumptionRatePerUnit ||
                        selectedParentRecord?.masterDataApp?.consumptionRatePerUnit
                    );

                const parentActualConsumptionRate =
                    areaQuantity *
                    parentConsumptionRatePerUnit;

                const parentUnitPrice =
                    toNumber(
                        selectedParentRecord?.unitPrice ||
                        selectedParentRecord?.masterDataApp?.unitPrice
                    );

                const parentTotalAmount =
                    parentUnitPrice *
                    parentActualConsumptionRate;


                // =================================================
                // 3. ITEMS
                // =================================================

                for (
                    const itemId
                    of selectedItemIds
                ) {

                    const masterData =
                        masterDataItems.find(
                            item =>

                                isSameId(
                                    item.id,
                                    itemId
                                )

                        );


                    if (
                        !masterData
                    ) {

                        throw new Error(
                            `Không tìm thấy hạng mục #${itemId}.`
                        );

                    }


                    const weightRatio =
                        toNumber(
                            masterData?.weightRatio
                        );

                    const childActualConsumptionRate =
                        parentActualConsumptionRate *
                        weightRatio;

                    const childTotalAmount =
                        parentTotalAmount *
                        weightRatio;

                    const createdItem =
                        await createExecutionPlanItem({

                            idMasterDataApp:
                                masterData.id,

                            idExecutionPlan:
                                executionPlanId,

                            plannedQuantity:
                                masterData.quantity,
                            totalAmount: toNumber(childTotalAmount)

                        });


                    const executionPlanItemId =
                        createdItem?.id;


                    if (
                        !executionPlanItemId
                    ) {

                        throw new Error(
                            `Không thể tạo hạng mục "${masterData.itemName}".`
                        );

                    }


                    createdItems.push(
                        createdItem
                    );


                    // =================================================
                    // 4. PARTICIPANTS
                    // =================================================


                    const employeeIds =
                        uniqueIds(

                            itemParticipants[
                            itemId
                            ] ||

                            []

                        )
                            .slice(
                                0,
                                MAX_PARTICIPANTS_PER_ITEM
                            );

                    const employeeCount =
                        employeeIds.length;

                    const workingHours =
                        employeeCount > 0
                            ? childActualConsumptionRate / employeeCount
                            : 0;

                    const selectedEmployees =
                        employeeIds
                            .map(empId =>
                                findEmployeeById(empId)
                            )
                            .filter(Boolean);

                    const workerEmployees =
                        selectedEmployees.filter(
                            emp =>
                                getEmployeeSkillLevelId(emp) ===
                                WORKER_SKILL_LEVEL_ID
                        );

                    const helperEmployees =
                        selectedEmployees.filter(
                            emp =>
                                getEmployeeSkillLevelId(emp) ===
                                HELPER_SKILL_LEVEL_ID
                        );

                    const workerCount =
                        workerEmployees.length;

                    const helperCount =
                        helperEmployees.length;

                    const declarationStructure =
                        findMatchingDeclarationStructure(
                            declarationStructures,
                            workerCount,
                            helperCount
                        );

                    let workerActualTotalAmount = 0;
                    let helperActualTotalAmount = 0;

                    if (declarationStructure) {

                        const workerPercent =
                            toNumber(
                                declarationStructure.workerPercent
                            );

                        const helperPercent =
                            toNumber(
                                declarationStructure.helperPercent
                            );

                        workerActualTotalAmount =
                            childTotalAmount * workerPercent;

                        helperActualTotalAmount =
                            childTotalAmount * helperPercent;

                    } else {

                        const defaultActualTotalAmount =
                            employeeCount > 0
                                ? childTotalAmount / employeeCount
                                : 0;

                        workerActualTotalAmount =
                            defaultActualTotalAmount;

                        helperActualTotalAmount =
                            defaultActualTotalAmount;

                    }


                    for (
                        const employeeId
                        of employeeIds
                    ) {

                        const employeeRecord =
                            findEmployeeById(employeeId);

                        const skillLevelId =
                            getEmployeeSkillLevelId(employeeRecord);

                        let actualTotalAmount = 0;

                        if (
                            skillLevelId === WORKER_SKILL_LEVEL_ID
                        ) {

                            actualTotalAmount =
                                workerActualTotalAmount;

                        } else if (
                            skillLevelId === HELPER_SKILL_LEVEL_ID
                        ) {

                            actualTotalAmount =
                                helperActualTotalAmount;

                        } else {

                            actualTotalAmount =
                                employeeCount > 0
                                    ? childTotalAmount / employeeCount
                                    : 0;

                        }

                        const createdParticipant =
                            await createParticipant({

                                idEmployee:
                                    Number(employeeId),

                                idExecutionPlanItem:
                                    Number(executionPlanItemId),

                                actualWorkHours:
                                    toNumber(workingHours),

                                actualTotalAmount:
                                    toNumber(actualTotalAmount),

                            });


                        createdParticipants.push(
                            createdParticipant
                        );

                    }

                }


                // =================================================
                // SUCCESS
                // =================================================

                message.success(
                    'Tạo kế hoạch thành công.'
                );


                setTimeout(
                    () => {

                        if (

                            ctx.view &&

                            typeof ctx.view.close ===
                            'function'

                        ) {

                            ctx.view.close();

                        }

                    },
                    500
                );


            } catch (error) {

                console.error(
                    '[Execution Plans] Create error:',
                    error
                );


                // =================================================
                // ROLLBACK PARTICIPANTS
                // =================================================

                for (
                    const record
                    of createdParticipants.reverse()
                ) {

                    try {

                        await deleteRecord(

                            EXECUTION_PLAN_PARTICIPANT_COLLECTION,

                            record?.id

                        );

                    } catch (
                    rollbackError
                    ) {

                        console.error(
                            'Rollback participant error:',
                            rollbackError
                        );

                    }

                }


                // =================================================
                // ROLLBACK ITEMS
                // =================================================

                for (
                    const record
                    of createdItems.reverse()
                ) {

                    try {

                        await deleteRecord(

                            EXECUTION_PLAN_ITEM_COLLECTION,

                            record?.id

                        );

                    } catch (
                    rollbackError
                    ) {

                        console.error(
                            'Rollback item error:',
                            rollbackError
                        );

                    }

                }


                // =================================================
                // ROLLBACK ASSIGNEES
                // =================================================

                for (
                    const record
                    of createdAssignees.reverse()
                ) {

                    try {

                        await deleteRecord(

                            EXECUTION_PLAN_ASSIGNEE_COLLECTION,

                            record?.id

                        );

                    } catch (
                    rollbackError
                    ) {

                        console.error(
                            'Rollback assignee error:',
                            rollbackError
                        );

                    }

                }


                // =================================================
                // ROLLBACK PLAN
                // =================================================

                if (
                    createdPlan?.id
                ) {

                    try {

                        await deleteRecord(

                            EXECUTION_PLAN_COLLECTION,

                            createdPlan.id

                        );

                    } catch (
                    rollbackError
                    ) {

                        console.error(
                            'Rollback execution plan error:',
                            rollbackError
                        );

                    }

                }


                message.error(

                    error?.message ||

                    'Tạo kế hoạch thất bại.'

                );

            } finally {

                setLoading(
                    false
                );

            }

        };


    // =======================================================
    // DATE
    // =======================================================

    const disabledStartDate =
        current => {

            return (
                current &&
                current.isBefore(
                    dayjs(),
                    'day'
                )
            );

        };


    const disabledEndDate =
        current => {

            const startDate =
                form.getFieldValue(
                    'startDate'
                );


            if (
                !current
            ) {

                return false;

            }


            if (
                startDate
            ) {

                return current.isBefore(
                    startDate,
                    'day'
                );

            }


            return false;

        };


    // =======================================================
    // CURRENT MODAL ITEM
    // =======================================================

    const currentModalItem =
        useMemo(
            () =>

                masterDataItems.find(
                    item =>

                        isSameId(
                            item.id,
                            employeeModalItemId
                        )

                ),

            [
                masterDataItems,
                employeeModalItemId,
            ]
        );


    // =======================================================
    // MODAL TITLE
    // =======================================================

    const employeeModalTitle =
        useMemo(
            () => {

                if (
                    employeeModalMode ===
                    'ALL'
                ) {

                    return (
                        `Nhân viên thực hiện - ${employeeModalTargetItemIds.length} hạng mục`
                    );

                }


                if (
                    currentModalItem
                ) {

                    return (

                        `Nhân viên thực hiện - ${currentModalItem.itemName ||
                        `Hạng mục #${currentModalItem.id}`
                        }`

                    );

                }


                return 'Nhân viên thực hiện';

            },

            [
                employeeModalMode,
                employeeModalTargetItemIds,
                currentModalItem,
            ]
        );


    // =======================================================
    // RENDER
    // =======================================================

    return (

        <div
            style={{
                width:
                    '100%',
            }}
        >

            <Spin
                spinning={
                    loading
                }
            >

                <Form
                    form={
                        form
                    }

                    layout="vertical"

                    onFinish={
                        handleSubmit
                    }

                    initialValues={{

                        startDate:
                            dayjs(),

                        endDate:
                            dayjs(),

                        assigneeIds:
                            [],
                    }}
                >


                    <div>

                        {/* ================================================= */}
                        {/* ROW 1 */}
                        {/* ================================================= */}

                        <Flex
                            align="center"
                            gap={16}
                            wrap
                        >

                            {/* PROJECT */}

                            <Form.Item
                                label="Dự án"
                                name="idProject"

                                rules={[
                                    {
                                        required:
                                            true,

                                        message:
                                            'Vui lòng chọn dự án.',
                                    },
                                ]}
                                style={{
                                    flex: 1,
                                }}
                            >

                                <Select
                                    showSearch
                                    allowClear

                                    loading={
                                        projectLoading
                                    }

                                    options={
                                        projects.map(
                                            project => ({

                                                value:
                                                    project.id,

                                                label:
                                                    getProjectName(
                                                        project
                                                    ),

                                            })
                                        )
                                    }

                                    optionFilterProp="label"

                                    placeholder="Chọn dự án"
                                    onSearch={handleProjectSearch}
                                    onChange={
                                        handleProjectChange
                                    }

                                />

                            </Form.Item>


                            {/* AREA */}

                            <Form.Item
                                label="Khu vực"
                                name="idArea"

                                rules={[
                                    {
                                        required:
                                            true,

                                        message:
                                            'Vui lòng chọn khu vực.',
                                    },
                                ]}
                                style={{
                                    flex: 1,
                                }}
                            >

                                <Select
                                    showSearch
                                    allowClear

                                    loading={
                                        areaLoading
                                    }

                                    disabled={
                                        !selectedProjectId
                                    }

                                    options={
                                        areas.map(
                                            area => ({

                                                value:
                                                    area.id,

                                                label:
                                                    area.fullName ||
                                                    `Khu vực #${area.id}`,

                                            })
                                        )
                                    }

                                    optionFilterProp="label"

                                    placeholder="Chọn khu vực"

                                    onChange={
                                        handleAreaChange
                                    }

                                />

                            </Form.Item>
                        </Flex>

                        {/* ================================================= */}
                        {/* ROW 2 */}
                        {/* ================================================= */}

                        <Flex
                            align="center"
                            gap={16}
                            wrap
                        >

                            {/* ASSIGNEE */}

                            <Form.Item
                                label="Đội trưởng"
                                name="assigneeIds"

                                rules={[
                                    {
                                        required:
                                            true,

                                        message:
                                            'Vui lòng chọn đội trưởng.',
                                    },
                                ]}
                                style={{
                                    flex: 1,
                                }}
                            >

                                <Select
                                    mode="multiple"

                                    allowClear={currentRoleName !== 'pundtdp'}
                                    showSearch

                                    loading={
                                        employeeLoading
                                    }

                                    disabled={
                                        !selectedProjectId ||
                                        currentRoleName === 'pundtdp'
                                    }

                                    options={
                                        assigneeOptions
                                    }

                                    optionFilterProp="label"

                                    placeholder="Chọn đội trưởng"

                                    onChange={
                                        value => {

                                            if (currentRoleName === 'pundtdp') {
                                                return;
                                            }

                                            setAssigneeIds(
                                                uniqueIds(
                                                    value
                                                )
                                            );

                                        }
                                    }

                                />

                            </Form.Item>


                            <Flex
                                align="center"
                                gap={16}
                                wrap
                                style={{
                                    flex: 1,
                                }}
                            >

                                {/* START DATE */}

                                <Form.Item
                                    label="Ngày bắt đầu"
                                    name="startDate"

                                    rules={[
                                        {
                                            required:
                                                true,

                                            message:
                                                'Vui lòng chọn ngày bắt đầu.',
                                        },
                                    ]}
                                    style={{
                                        flex: 1,
                                    }}
                                >

                                    <DatePicker
                                        style={{
                                            width:
                                                '100%',
                                        }}

                                        format="DD/MM/YYYY"

                                        disabledDate={
                                            disabledStartDate
                                        }

                                        onChange={() => {

                                            const startDate =
                                                form.getFieldValue(
                                                    'startDate'
                                                );

                                            const endDate =
                                                form.getFieldValue(
                                                    'endDate'
                                                );


                                            if (

                                                startDate &&

                                                endDate &&

                                                endDate.isBefore(
                                                    startDate,
                                                    'day'
                                                )

                                            ) {

                                                form.setFieldsValue({

                                                    endDate:
                                                        startDate,

                                                });

                                            }

                                        }}

                                    />

                                </Form.Item>


                                {/* END DATE */}

                                <Form.Item
                                    label="Ngày kết thúc"
                                    name="endDate"

                                    rules={[
                                        {
                                            required:
                                                true,

                                            message:
                                                'Vui lòng chọn ngày kết thúc.',
                                        },

                                        ({
                                            getFieldValue,
                                        }) => ({

                                            validator:
                                                (
                                                    _,
                                                    value
                                                ) => {

                                                    const startDate =
                                                        getFieldValue(
                                                            'startDate'
                                                        );


                                                    if (
                                                        !value ||
                                                        !startDate
                                                    ) {

                                                        return Promise.resolve();

                                                    }


                                                    if (
                                                        value.isBefore(
                                                            startDate,
                                                            'day'
                                                        )
                                                    ) {

                                                        return Promise.reject(

                                                            new Error(
                                                                'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.'
                                                            )

                                                        );

                                                    }


                                                    return Promise.resolve();

                                                },

                                        }),

                                    ]}
                                    style={{
                                        flex: 1,
                                    }}
                                >

                                    <DatePicker
                                        style={{
                                            width:
                                                '100%',
                                        }}

                                        format="DD/MM/YYYY"

                                        disabledDate={
                                            disabledEndDate
                                        }

                                    />

                                </Form.Item>

                            </Flex>
                        </Flex>

                    </div>
                    {/* ================================================= */}
                    {/* HẠNG MỤC CHA */}
                    {/* ================================================= */}

                    <Card
                        size="small"
                        title="Danh sách hạng mục chính"
                        style={{
                            marginBottom: 16,
                        }}
                        extra={
                            <Flex
                                style={{
                                    padding: '12px 0',
                                }}
                            >
                                <Input
                                    allowClear
                                    prefix={
                                        <SearchOutlined />
                                    }
                                    value={
                                        typeof parentItemSearchInput === 'object'
                                            ? parentItemSearchInput.keyword
                                            : parentItemSearchInput
                                    }
                                    placeholder="Nhập mã hoặc tên hạng mục"
                                    onChange={
                                        e =>
                                            updateParentItemSearch(
                                                'keyword',
                                                e.target.value
                                            )
                                    }
                                    onKeyDown={
                                        handleParentItemSearchKeyDown
                                    }
                                    style={{
                                        width:
                                            350,
                                    }}
                                />
                            </Flex>
                        }
                    >
                        <Table
                            rowKey="id"
                            bordered
                            size="middle"
                            loading={
                                parentItemLoading
                            }
                            rowSelection={
                                parentItemRowSelection
                            }
                            columns={
                                parentItemColumns
                            }
                            dataSource={
                                parentItems
                            }
                            pagination={{
                                current:
                                    parentItemPage,
                                pageSize:
                                    parentItemPageSize,
                                total:
                                    parentItemTotal,
                                showSizeChanger:
                                    true,
                                pageSizeOptions: [
                                    5,
                                    10,
                                    20,
                                    50,
                                ],
                                showTotal:
                                    total =>
                                        `Tổng ${total} hạng mục`,
                                onChange:
                                    (
                                        newPage,
                                        newPageSize
                                    ) => {
                                        loadParentItems(
                                            selectedAreaId,
                                            newPage,
                                            newPageSize,
                                            parentItemSearchFilters
                                        );
                                    },
                            }}
                            scroll={{
                                x: 700,
                            }}
                            onRow={
                                record => ({
                                    onClick:
                                        async () => {
                                            if (
                                                Number(
                                                    selectedParentItem
                                                ) ===
                                                Number(
                                                    record.id
                                                )
                                            ) {
                                                return;
                                            }

                                            await handleParentItemChange(
                                                record.id
                                            );
                                        },
                                    style: {
                                        cursor:
                                            'pointer',
                                    },
                                })
                            }
                            locale={{
                                emptyText:
                                    parentItemLoading
                                        ? (
                                            <Spin />
                                        )
                                        : (
                                            selectedAreaId
                                                ? (
                                                    Object.keys(
                                                        parentItemSearchFilters
                                                    ).length > 0
                                                        ? 'Không tìm thấy hạng mục phù hợp.'
                                                        : 'Không có hạng mục.'
                                                )
                                                : 'Vui lòng chọn khu vực.'
                                        ),
                            }}
                        />
                    </Card>


                    {/* ================================================= */}
                    {/* HẠNG THỰC HIỆN (CON) */}
                    {/* ================================================= */}

                    <Card size="small" title="Danh sách hạng mục thực hiện"
                        style={{
                            marginBottom: 16,
                        }}
                    >


                        {/* ================================================= */}
                        {/* SEARCH */}
                        {/* ================================================= */}

                        <Flex align='center' justify='space-between' style={{
                            marginBottom: 16
                        }}>
                            <Input
                                allowClear

                                placeholder="Mã hạng mục / Tên hạng mục / Mã BOQ / Mã nhà máy"

                                prefix={
                                    <SearchOutlined />
                                }

                                value={
                                    masterDataSearch.keyword
                                }

                                onChange={
                                    handleMasterDataKeywordChange
                                }

                                onPressEnter={
                                    () =>
                                        handleMasterDataSearch()
                                }
                                style={{
                                    width: 350
                                }}
                            />
                            <Flex
                                align="center"
                                justify='flex-end'
                                gap={8}
                                style={{
                                    padding: '12px 0',
                                }}
                            >

                                {
                                    selectedItemIds.length >
                                        0

                                        ?

                                        (

                                            <Typography.Text
                                                strong
                                            >

                                                Đã chọn:
                                                {' '}
                                                {
                                                    selectedItemIds.length
                                                }

                                            </Typography.Text>

                                        )

                                        :

                                        null
                                }


                                <Tooltip
                                    title={
                                        selectedItemIds.length > 0
                                            ? `Áp dụng nhân viên cho ${selectedItemIds.length} hạng mục đang chọn`
                                            : 'Vui lòng chọn hạng mục'
                                    }
                                >

                                    <Button
                                        type="primary"

                                        icon={
                                            <PlusOutlined />
                                        }

                                        disabled={
                                            selectedItemIds.length === 0
                                        }

                                        onClick={
                                            openEmployeeModalForAll
                                        }
                                    >

                                        Nhân viên thực hiện

                                    </Button>

                                </Tooltip>

                            </Flex>
                        </Flex>


                        {/* ================================================= */}
                        {/* MASTER DATA TABLE */}
                        {/* ================================================= */}

                        <Table

                            rowKey={
                                record =>
                                    String(
                                        record.id
                                    )
                            }

                            loading={
                                masterDataLoading
                            }

                            columns={
                                columns
                            }

                            dataSource={
                                masterDataItems
                            }

                            rowSelection={
                                rowSelection
                            }

                            scroll={{
                                x:
                                    400,
                            }}

                            pagination={{

                                pageSize:
                                    5,

                                showSizeChanger:
                                    true,

                                showTotal:
                                    total =>
                                        `Tổng ${total} hạng mục`,

                            }}

                            size="middle"

                            locale={{
                                emptyText:
                                    masterDataLoading ? (
                                        <Spin />
                                    ) : selectedParentItem ? (
                                        'Không có hạng thực hiện phù hợp.'
                                    ) : selectedAreaId ? (
                                        'Vui lòng chọn hạng mục chính.'
                                    ) : (
                                        'Vui lòng chọn dự án và khu vực.'
                                    ),
                            }}

                        />
                    </Card>

                    {/* ================================================= */}
                    {/* SUBMIT */}
                    {/* ================================================= */}

                    <div
                        style={{

                            display:
                                'flex',

                            justifyContent:
                                'flex-end',

                            marginTop:
                                24,

                        }}
                    >

                        <Button
                            type="primary"

                            htmlType="submit"

                            icon={
                                <SaveOutlined />
                            }

                            loading={
                                loading
                            }
                        >

                            Tạo kế hoạch

                        </Button>

                    </div>

                </Form>


                {/* ================================================= */}
                {/* EMPLOYEE MODAL */}
                {/* ================================================= */}

                <Modal

                    open={
                        employeeModalOpen
                    }

                    title={
                        employeeModalTitle
                    }

                    width={
                        900
                    }

                    onCancel={
                        closeEmployeeModal
                    }

                    footer={[

                        <Button
                            key="cancel"

                            onClick={
                                closeEmployeeModal
                            }
                        >

                            Huỷ

                        </Button>,


                        <Button
                            key="apply"

                            type="primary"

                            icon={
                                <CheckOutlined />
                            }

                            onClick={
                                handleApplyEmployee
                            }
                        >

                            Áp dụng

                        </Button>,

                    ]}
                >

                    {
                        employeeModalMode ===
                            'ALL'

                            ?

                            (

                                <div
                                    style={{

                                        marginBottom:
                                            12,

                                        padding:
                                            '8px 12px',

                                        background:
                                            '#f0f5ff',

                                        border:
                                            '1px solid #adc6ff',

                                        borderRadius:
                                            6,

                                    }}
                                >

                                    <Typography.Text>

                                        Đang áp dụng cho{' '}

                                        <Typography.Text
                                            strong
                                        >

                                            {
                                                employeeModalTargetItemIds.length
                                            }

                                        </Typography.Text>

                                        {' '}hạng mục đang được chọn.

                                    </Typography.Text>

                                </div>

                            )

                            :

                            null
                    }


                    <div
                        style={{

                            marginBottom:
                                12,

                            padding:
                                '8px 12px',

                            background:
                                '#fafafa',

                            border:
                                '1px solid #f0f0f0',

                            borderRadius:
                                6,

                        }}
                    >

                        <Typography.Text
                            type="secondary"
                        >

                            Đã chọn:{' '}

                            <Typography.Text
                                strong
                            >

                                {
                                    employeeModalSelectedIds.length
                                }

                            </Typography.Text>

                            {' nhân viên'}

                        </Typography.Text>

                    </div>


                    <Table

                        rowKey={
                            record =>
                                String(
                                    record.idEmployee
                                )
                        }

                        loading={
                            employeeLoading
                        }

                        dataSource={
                            participantEmployees
                        }

                        rowSelection={{

                            selectedRowKeys:
                                uniqueIds(
                                    employeeModalSelectedIds
                                ),

                            onChange:
                                selectedRowKeys => {

                                    const normalizedIds =
                                        uniqueIds(
                                            selectedRowKeys
                                        );


                                    if (
                                        normalizedIds.length >
                                        MAX_PARTICIPANTS_PER_ITEM
                                    ) {

                                        message.warning(
                                            `Mỗi hạng mục chỉ được chọn tối đa ${MAX_PARTICIPANTS_PER_ITEM} nhân viên.`
                                        );

                                        return;

                                    }


                                    setEmployeeModalSelectedIds(
                                        normalizedIds
                                    );

                                },

                            getCheckboxProps:
                                record => {

                                    const recordId =
                                        normalizeId(
                                            record.idEmployee
                                        );


                                    const isAlreadySelected =
                                        employeeModalSelectedIds.includes(
                                            recordId
                                        );


                                    return {

                                        disabled:

                                            !isAlreadySelected &&

                                            employeeModalSelectedIds.length >=
                                            MAX_PARTICIPANTS_PER_ITEM,

                                    };

                                },

                        }}

                        columns={[

                            {
                                title:
                                    'Mã nhân viên',

                                key:
                                    'code',

                                width:
                                    150,

                                render:
                                    (
                                        _,
                                        record
                                    ) =>
                                        getEmployeeCode(
                                            record
                                        ),
                            },


                            {
                                title:
                                    'Tên nhân viên',

                                key:
                                    'name',

                                render:
                                    (
                                        _,
                                        record
                                    ) =>
                                        getEmployeeName(
                                            record
                                        ),
                            },


                            {
                                title:
                                    'Chức vụ',

                                key:
                                    'position',

                                width:
                                    180,

                                render:
                                    (
                                        _,
                                        record
                                    ) =>
                                        getPositionName(
                                            record.employee
                                        ),
                            },


                            {
                                title:
                                    'Tay nghề',

                                key:
                                    'skillLevel',

                                width:
                                    150,

                                render:
                                    (
                                        _,
                                        record
                                    ) =>
                                        getSkillLevelName(
                                            record.employee
                                        ),
                            },

                        ]}

                        pagination={{

                            pageSize:
                                10,

                            showSizeChanger:
                                true,

                        }}

                        size="middle"

                    />

                </Modal>

            </Spin>

        </div>

    );

};


// =========================================================
// RENDER
// =========================================================

ctx.render(
    <App />
);