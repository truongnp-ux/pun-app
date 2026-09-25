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
    Table,
    Button,
    Typography,
    message,
    Modal,
    Spin,
    Flex,
    Tag,
    Space,
    Card,
    Tooltip,
    Input,
    Popconfirm,
} = antd;

const {
    SaveOutlined,
    UserOutlined,
    PlusOutlined,
    CopyOutlined,
    SnippetsOutlined,
    CheckOutlined,
    CloseOutlined,
    SearchOutlined,
    DeleteOutlined,
} = antdIcons;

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
// CONFIG
// =========================================================

const DECLARATION_COLLECTION =
    'PUN_Construction_Declaration';

const MASTER_DATA_COLLECTION =
    'PUN_Master_Data_App';

const BOQ_AREA_MAPPING_COLLECTION =
    'PUN_BOQ_Area_Mapping';

const PROJECT_COLLECTION =
    'MD_Project';

const DECLARATION_WORKER_COLLECTION =
    'PUN_Construction_Declaration_Workers';

const PROJECT_EMPLOYEE_COLLECTION =
    'PUN_Employee_MDProjects';

const WORKING_HOURS_COLLECTION =
    'PUN_Working_Hours';

const DECLARATION_STRUCTURE_COLLECTION =
    'PUN_Declaration_Structure';

const PAYROLL_PERIOD_COLLECTION =
    'PUN_Payroll_Periods';


// =========================================================
// CONSTANT
// =========================================================

const DECLARATION_TYPE =
    'BOQ';

const MAX_EMPLOYEES_PER_PROCESS =
    100;


// =========================================================
// SKILL LEVEL
// =========================================================

const WORKER_SKILL_LEVEL_ID =
    1;

const HELPER_SKILL_LEVEL_ID =
    2;

const statusConfig = {
    UNDIFINED: {
        color: 'default',
        text: 'Chưa khai báo',
    },
    PENDING: {
        color: 'warning',
        text: 'Chưa xác nhận',
    },
    CONFIRMED: {
        color: 'success',
        text: 'Đã xác nhận',
    },
    LOCKED: {
        color: 'red',
        text: 'Đã khoá',
    },
};


// =========================================================
// HELPER
// =========================================================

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


const toNumber = (
    value
) => {

    const number =
        Number(value);

    return Number.isNaN(number)
        ? 0
        : number;

};


// =========================================================
// NORMALIZE TEXT
// =========================================================

const normalizeText = (
    value
) => {

    if (
        value === null ||
        value === undefined
    ) {

        return '';

    }

    return String(value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .trim();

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
    // STATE
    // =======================================================

    const [
        selectedDeclarationDate,
        setSelectedDeclarationDate
    ] = useState(
        dayjs()
    );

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
        loading,
        setLoading,
    ] =
        useState(false);


    const [
        projects,
        setProjects,
    ] =
        useState([]);


    const [
        projectLoading,
        setProjectLoading,
    ] =
        useState(false);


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
        selectedProject,
        setSelectedProject,
    ] =
        useState(null);


    const [
        selectedParentItem,
        setSelectedParentItem,
    ] =
        useState(null);


    const [
        selectedArea,
        setSelectedArea,
    ] =
        useState(null);


    const [
        childItems,
        setChildItems,
    ] =
        useState([]);


    const [
        areaOptions,
        setAreaOptions,
    ] =
        useState([]);


    const [
        employees,
        setEmployees,
    ] =
        useState([]);


    const [
        existingChildMasterDataIds,
        setExistingChildMasterDataIds,
    ] =
        useState([]);


    const [
        processRows,
        setProcessRows,
    ] =
        useState([]);


    const [
        employeeModalOpen,
        setEmployeeModalOpen,
    ] =
        useState(false);


    const [
        editingProcessId,
        setEditingProcessId,
    ] =
        useState(null);


    const [
        selectedEmployeeIds,
        setSelectedEmployeeIds,
    ] =
        useState([]);


    const [
        searchEmployeeText,
        setSearchEmployeeText,
    ] =
        useState('');


    // =======================================================
    // BULK EMPLOYEE MODAL
    // =======================================================

    const [
        bulkEmployeeModalOpen,
        setBulkEmployeeModalOpen,
    ] =
        useState(false);


    const [
        bulkSelectedEmployeeIds,
        setBulkSelectedEmployeeIds,
    ] =
        useState([]);


    // =======================================================
    // COPY EMPLOYEE
    // =======================================================

    const [
        copiedEmployeeIds,
        setCopiedEmployeeIds,
    ] =
        useState([]);


    const [
        copiedFromProcessId,
        setCopiedFromProcessId,
    ] =
        useState(null);


    // =======================================================
    // PARENT ITEM PAGINATION
    // =======================================================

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


    // =======================================================
    // PARENT ITEM SEARCH
    // =======================================================

    /**
     * Giá trị đang nhập trên giao diện.
     *
     * Chưa được áp dụng Backend cho tới khi
     * người dùng click "Tìm kiếm".
     */
    const [
        parentItemSearchInput,
        setParentItemSearchInput,
    ] =
        useState({

            keyword: '',

        });


    /**
     * Filter đang thực sự áp dụng cho Table.
     */
    const [
        parentItemSearchFilters,
        setParentItemSearchFilters,
    ] =
        useState({});


    // =======================================================
    // DEFAULT DATE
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

        if (
            dayjs &&
            typeof dayjs === 'function'
        ) {

            const defaultDate =
                dayjs();

            form.setFieldsValue({

                declarationDate:
                    defaultDate,

            });

            setSelectedDeclarationDate(
                defaultDate
            );

        }

    }, []);


    // =======================================================
    // LOAD PROJECTS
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
    // LOAD PARENT MASTER DATA
    // =======================================================

    const loadParentItems = async (

        areaId,

        targetPage = 1,

        targetPageSize = 5,

        targetSearchFilters = {}

    ) => {

        if (
            !areaId
        ) {

            setParentItems([]);

            setParentItemTotal(0);

            setParentItemPage(1);

            return;

        }


        try {

            setParentItemLoading(
                true
            );


            // =================================================
            // BASE FILTER
            // =================================================

            const filter = {

                $and: [

                    {

                        idArea: {

                            $eq:
                                Number(
                                    areaId
                                ),

                        },

                    },

                ],

            };


            // =================================================
            // SEARCH FILTER (Unified search for itemCode & name)
            // =================================================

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

            if (selectedProject) {
                filter.$and.push({
                    'masterDataApp.idProject': {
                        $eq: Number(selectedProject),
                    },
                });
            }


            // =================================================
            // REQUEST
            // =================================================

            const response =
                await ctx.request({

                    url:
                        `${BOQ_AREA_MAPPING_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            targetPage,

                        pageSize:
                            targetPageSize,

                        sort: [
                            '-id',
                        ],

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

                        filter:
                            JSON.stringify(
                                filter
                            ),

                    },

                });


            const data =
                response?.data?.data ||
                [];


            const meta =
                response?.data?.meta ||
                {};


            /**
             * NocoBase có thể trả total/count
             * tùy version / response.
             */
            const total =
                meta?.count ??
                meta?.total ??
                meta?.totalCount ??
                response?.data?.count ??
                response?.data?.total ??
                data.length;


            setParentItems(
                Array.isArray(data)
                    ? data.map(item => {
                        return {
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
                        };
                    })
                    : []
            );


            setParentItemTotal(
                Number(total) || 0
            );


            setParentItemPage(
                targetPage
            );


            setParentItemPageSize(
                targetPageSize
            );

        } catch (error) {

            console.error(
                'Load parent item error:',
                error
            );


            message.error(
                'Không thể tải danh sách hạng mục.'
            );


            setParentItems([]);

            setParentItemTotal(0);

        } finally {

            setParentItemLoading(
                false
            );

        }

    };


    // =======================================================
    // SEARCH PARENT ITEM
    // =======================================================

    // =======================================================
    // DEBOUNCE SEARCH (500ms)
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

                setParentItemSearchFilters(
                    nextFilters
                );

                const areaId =
                    selectedArea?.value ||
                    selectedArea;

                if (
                    areaId
                ) {

                    loadParentItems(
                        areaId,
                        1,
                        parentItemPageSize,
                        nextFilters
                    );

                }

            }

        }, 500);

        return () => clearTimeout(timer);

    }, [
        parentItemSearchInput,
    ]);


    const handleParentItemSearch = async () => {

        const keyword =
            typeof parentItemSearchInput === 'object'
                ? (parentItemSearchInput?.keyword || '')
                : String(parentItemSearchInput || '');

        const trimmedKeyword = keyword.trim();

        const nextFilters = trimmedKeyword
            ? { keyword: trimmedKeyword }
            : {};


        setParentItemSearchFilters(
            nextFilters
        );


        /**
         * Search luôn về page 1.
         */
        const areaId = selectedArea?.value || selectedArea;

        await loadParentItems(

            areaId,

            1,

            parentItemPageSize,

            nextFilters

        );

    };


    // =======================================================
    // CLEAR PARENT ITEM SEARCH
    // =======================================================

    const handleClearParentItemSearch = async () => {

        const emptyFilters = {
            keyword: '',
        };


        setParentItemSearchInput(
            emptyFilters
        );


        setParentItemSearchFilters(
            {}
        );


        const areaId = selectedArea?.value || selectedArea;

        await loadParentItems(

            areaId,

            1,

            parentItemPageSize,

            {}

        );

    };


    // =======================================================
    // UPDATE SEARCH INPUT
    // =======================================================

    const updateParentItemSearch = (
        field,
        value
    ) => {

        const val = value !== undefined ? value : field;

        setParentItemSearchInput({
            keyword: val ?? '',
        });

    };


    // =======================================================
    // SEARCH ENTER
    // =======================================================

    const handleParentItemSearchKeyDown = (
        event
    ) => {

        if (
            event.key === 'Enter'
        ) {

            handleParentItemSearch();

        }

    };


    // =======================================================
    // LOAD CHILD MASTER DATA
    // =======================================================

    const loadChildItems = async (
        parentId
    ) => {

        if (
            !parentId
        ) {

            setChildItems([]);

            setProcessRows([]);

            return [];

        }


        try {

            const response =
                await ctx.request({

                    url:
                        `${MASTER_DATA_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            1000,

                        fields: [

                            'id',

                            'parentId',

                            'boqCode',

                            'itemName',

                            'unit',

                            'quantity',

                            'unitPrice',

                            'consumptionRate',

                            'consumptionRatePerUnit',

                            'weightRatio',

                            'idProcessType',

                        ],

                        appends: [

                            'processType',

                        ],

                        filter:
                            JSON.stringify({

                                parentId: {

                                    $eq:
                                        Number(
                                            parentId
                                        ),

                                },

                            }),

                    },

                });


            const data =
                response?.data?.data ||
                [];


            setChildItems(
                data
            );


            return data;

        } catch (error) {

            console.error(
                'Load child item error:',
                error
            );


            message.error(
                'Không thể tải danh sách công đoạn.'
            );


            return [];

        }

    };


    // =======================================================
    // LOAD EXISTING DECLARATIONS
    // =======================================================

    const loadExistingDeclarations = async (
        areaMappingId
    ) => {

        if (
            !areaMappingId
        ) {

            setExistingChildMasterDataIds([]);

            return {

                uniqueIds: [],

                data: [],

            };

        }


        try {

            const response =
                await ctx.request({

                    url:
                        `${DECLARATION_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            10000,

                        fields: [

                            'id',

                            'idMasterDataApp',

                            'parentId',

                            'idBoqAreaMapping',

                            'actualConsumptionRate',

                            'workingHours',

                            'totalAmount',

                            'declarationType',
                            'status',
                            'note',

                        ],

                        appends: [

                            'boqAreaMapping',

                            'masterDataApp',

                            'employeeWorkers.employee',

                        ],

                        filter:
                            JSON.stringify({

                                $and: [

                                    {

                                        idBoqAreaMapping: {

                                            $eq:
                                                Number(
                                                    areaMappingId
                                                ),

                                        },

                                    },

                                    {

                                        declarationType: {

                                            $eq:
                                                DECLARATION_TYPE,

                                        },

                                    },

                                ],

                            }),

                    },

                });


            const data =
                response?.data?.data ||
                [];


            const childDeclarations =
                data.filter(
                    item =>
                        item.parentId !== null &&
                        item.parentId !== undefined
                );


            const ids =
                childDeclarations
                    .map(
                        item =>
                            Number(
                                getRelationId(
                                    item.idMasterDataApp
                                )
                            )
                    )
                    .filter(
                        id =>
                            !Number.isNaN(id)
                    );


            const uniqueIds =
                [
                    ...new Set(ids),
                ];


            setExistingChildMasterDataIds(
                uniqueIds
            );


            return {

                uniqueIds,

                data:
                    childDeclarations,

            };

        } catch (error) {

            console.error(
                'Load existing declarations error:',
                error
            );


            setExistingChildMasterDataIds([]);

            return {

                uniqueIds: [],

                data: [],

            };

        }

    };


    // =======================================================
    // FIND EXISTING PARENT DECLARATION
    // =======================================================

    const findExistingParentDeclaration = async (
        masterDataId,
        areaMappingId
    ) => {

        try {

            const response =
                await ctx.request({

                    url:
                        `${DECLARATION_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            1,

                        fields: [

                            'id',

                            'idMasterDataApp',

                            'parentId',

                            'idBoqAreaMapping',

                            'declarationType',

                            'actualConsumptionRate',

                            'totalAmount',

                        ],

                        filter:
                            JSON.stringify({

                                $and: [

                                    {

                                        idMasterDataApp: {

                                            $eq:
                                                Number(
                                                    masterDataId
                                                ),

                                        },

                                    },

                                    {

                                        idBoqAreaMapping: {

                                            $eq:
                                                Number(
                                                    areaMappingId
                                                ),

                                        },

                                    },

                                    {

                                        parentId: {

                                            $is:
                                                null,

                                        },

                                    },

                                    {

                                        declarationType: {

                                            $eq:
                                                DECLARATION_TYPE,

                                        },

                                    },

                                ],

                            }),

                    },

                });


            const data =
                response?.data?.data ||
                [];


            return (
                data.length > 0
                    ? data[0]
                    : null
            );

        } catch (error) {

            console.error(
                'Find existing parent declaration error:',
                error
            );

            throw error;

        }

    };


    // =======================================================
    // LOAD AREA
    // =======================================================

    const loadAreas = async (
        projectId
    ) => {

        if (
            !projectId
        ) {

            setAreaOptions([]);

            return;

        }


        try {

            const response =
                await ctx.request({

                    url:
                        `${BOQ_AREA_MAPPING_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            1000,

                        sort: [
                            '-id',
                        ],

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

                        filter:
                            JSON.stringify({

                                'masterDataApp.idProject': {

                                    $eq:
                                        Number(
                                            projectId
                                        ),

                                },

                            }),

                    },

                });


            const data =
                response?.data?.data ||
                [];

            const uniqueData = data.reduce(
                (acc, item) => {
                    const existing = acc.find(
                        (i) => i.idArea === item.idArea
                    );
                    if (!existing) {
                        acc.push(item);
                    }
                    return acc;
                },
                []
            );


            const dataArea = uniqueData.sort((a, b) => {
                const areaA =
                    a.area || {};
                const areaB =
                    b.area || {};
                return (
                    (areaA.fullName || '')
                        .toLowerCase()
                        .localeCompare(
                            (areaB.fullName || '')
                                .toLowerCase()
                        )
                );
            })


            setAreaOptions(
                dataArea.map(
                    (item) => ({
                        ...item,
                        value:
                            item.idArea ||
                            item.area?.id,
                        label:
                            item.area?.fullName ||
                            item.area?.name ||
                            `Khu vực ${item.idArea}`,
                        area:
                            item.area,
                    })
                )
            );

        } catch (error) {

            console.error(
                'Load area error:',
                error
            );


            message.error(
                'Không thể tải danh sách khu vực.'
            );

        }

    };


    // =======================================================
    // LOAD PROJECT EMPLOYEES
    // =======================================================

    // =======================================================
    // LOAD PROJECT EMPLOYEES BY ATTENDANCE DATE
    // =======================================================

    const loadProjectEmployees = async (
        projectId,
        declarationDate
    ) => {

        if (
            !projectId ||
            !declarationDate
        ) {

            setEmployees([]);

            return [];

        }


        try {

            setLoading(true);


            const normalizedProjectId =
                Number(projectId);


            // ===================================================
            // 1. LOAD NHÂN VIÊN THUỘC DỰ ÁN
            // ===================================================

            const employeeResponse =
                await ctx.request({

                    url:
                        `${PROJECT_EMPLOYEE_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            10000,

                        fields: [

                            'id',

                            'idEmployee',

                            'idProject',

                            'idTeamLeader',

                            'isTeamLeader',

                        ],

                        appends: [

                            'employee',

                            'employee.Position',

                            'employee.skillLevel',

                        ],

                        filter:
                            JSON.stringify({

                                $and: [

                                    {

                                        idProject: {

                                            $eq:
                                                normalizedProjectId,

                                        },

                                    },

                                    {

                                        isTeamLeader: {

                                            $eq:
                                                false,

                                        },

                                    },

                                ],

                            }),

                    },

                });


            const projectEmployeeData =
                employeeResponse?.data?.data ||
                [];


            if (
                projectEmployeeData.length === 0
            ) {

                setEmployees([]);

                return [];

            }


            // ===================================================
            // 2. LẤY ID NHÂN VIÊN THUỘC DỰ ÁN
            // ===================================================

            const projectEmployeeIds =
                projectEmployeeData

                    .map(
                        item =>
                            Number(
                                getRelationId(
                                    item.idEmployee
                                )
                            )
                    )

                    .filter(
                        id =>
                            Number.isFinite(id)
                    );


            if (
                projectEmployeeIds.length === 0
            ) {

                setEmployees([]);

                return [];

            }


            // ===================================================
            // 3. LOAD CHẤM CÔNG THEO NGÀY KHAI BÁO
            // ===================================================

            const attendanceResponse =
                await ctx.request({

                    url:
                        `${WORKING_HOURS_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            10000,

                        fields: [

                            'id',

                            'idEmployee',

                            'workingDate',

                            'workingHours',

                            'dayType',

                            'salaryCoefficient',

                        ],

                        filter:
                            JSON.stringify({

                                $and: [

                                    {

                                        idEmployee: {

                                            $in:
                                                projectEmployeeIds,

                                        },

                                    },

                                    {

                                        workingDate: {

                                            $eq:
                                                declarationDate,

                                        },

                                    },

                                ],

                            }),

                    },

                });


            const attendanceData =
                attendanceResponse?.data?.data ||
                [];


            // ===================================================
            // 4. LẤY ID NHÂN VIÊN ĐÃ CHẤM CÔNG
            // ===================================================

            const attendedEmployeeIds =
                new Set(

                    attendanceData

                        .map(
                            attendance =>
                                Number(
                                    getRelationId(
                                        attendance.idEmployee
                                    )
                                )
                        )

                        .filter(
                            id =>
                                Number.isFinite(id)
                        )

                );


            // ===================================================
            // 5. CHỈ GIỮ NHÂN VIÊN:
            //    - THUỘC DỰ ÁN
            //    - ĐÃ CHẤM CÔNG NGÀY KHAI BÁO
            // ===================================================

            const employeeList =
                projectEmployeeData

                    .map(
                        item =>
                            item.employee
                    )

                    .filter(
                        employee =>
                            employee &&
                            attendedEmployeeIds.has(
                                Number(employee.id)
                            )
                    );


            // ===================================================
            // 6. LOẠI TRÙNG NHÂN VIÊN
            // ===================================================

            const uniqueEmployees = [
                ...new Map(

                    employeeList.map(
                        employee => [
                            Number(employee.id),
                            employee,
                        ]
                    )

                ).values(),
            ];


            setEmployees(
                uniqueEmployees
            );


            return uniqueEmployees;

        } catch (error) {

            console.error(
                'Load project employees by attendance error:',
                error
            );


            setEmployees([]);


            message.error(
                'Không thể tải danh sách nhân viên đã chấm công.'
            );


            return [];

        } finally {

            setLoading(false);

        }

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


            return (
                response?.data?.data ||
                []
            );

        } catch (error) {

            console.error(
                'Load declaration structures error:',
                error
            );


            throw new Error(
                'Không thể tải cơ cấu lương.'
            );

        }

    };


    // =======================================================
    // GET EMPLOYEE SKILL LEVEL ID
    // =======================================================

    const getEmployeeSkillLevelId = (
        employee
    ) => {

        if (
            !employee
        ) {

            return null;

        }


        const skillLevelId =
            getRelationId(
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


    // =======================================================
    // FIND MATCHING DECLARATION STRUCTURE
    // =======================================================

    const findMatchingDeclarationStructure = (
        structures,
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


    // =======================================================
    // INITIAL LOAD
    // =======================================================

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
    // HANDLE PROJECT CHANGE
    // =======================================================

    const handleProjectChange = async (
        projectId
    ) => {
        setSelectedProject(
            projectId
        );

        form.setFieldsValue({
            areaId: null,
        });

        setSelectedParentItem(
            null
        );

        setSelectedArea(
            null
        );

        setParentItems([]);
        setParentItemPage(1);
        setParentItemPageSize(5);
        setParentItemTotal(0);

        setParentItemSearchInput({
            itemCode: '',
            itemName: '',
            plantCode: '',
            boqCode: '',
            area: '',
        });

        setParentItemSearchFilters({});

        setChildItems([]);
        setProcessRows([]);
        setAreaOptions([]);
        setEmployees([]);
        setExistingChildMasterDataIds([]);
        setCopiedEmployeeIds([]);
        setCopiedFromProcessId(null);
        setSelectedEmployeeIds([]);
        setBulkSelectedEmployeeIds([]);

        if (
            !projectId
        ) {
            return;
        }

        const declarationDateValue =
            form.getFieldValue(
                'declarationDate'
            );

        const declarationDate =
            declarationDateValue &&
                typeof declarationDateValue.format === 'function'
                ? declarationDateValue.format('YYYY-MM-DD')
                : null;

        await loadAreas(projectId);

        if (declarationDate) {
            await loadProjectEmployees(
                projectId,
                declarationDate
            );
        }
    };


    // =======================================================
    // HANDLE PARENT ITEM CHANGE (PUN_BOQ_Area_Mapping)
    // =======================================================

    const handleParentItemChange = async (
        mappingId
    ) => {
        setSelectedParentItem(
            mappingId
        );

        setChildItems([]);
        setProcessRows([]);
        setExistingChildMasterDataIds([]);
        setCopiedEmployeeIds([]);
        setCopiedFromProcessId(null);

        if (
            !mappingId
        ) {
            return;
        }

        const mappingRecord = parentItems.find(
            item => Number(item.id) === Number(mappingId)
        );

        const parentMasterDataId =
            mappingRecord?.idMasterDataApp ||
            mappingRecord?.masterDataApp?.id;

        if (
            !parentMasterDataId
        ) {
            console.warn(
                'Selected mapping record does not have valid idMasterDataApp:',
                mappingRecord
            );
            return;
        }

        try {
            setLoading(true);

            const [
                children,
                existingResult,
            ] = await Promise.all([
                loadChildItems(
                    parentMasterDataId
                ),
                loadExistingDeclarations(
                    mappingId
                ),
            ]);

            const existingDeclarations =
                existingResult?.data || [];

            const existingIds =
                existingResult?.uniqueIds || [];

            const rows = (children || []).map(
                item => {
                    const existingDeclaration =
                        existingDeclarations.find(
                            decl =>
                                Number(
                                    getRelationId(
                                        decl.idMasterDataApp
                                    )
                                ) ===
                                Number(
                                    item.id
                                )
                        );

                    const isDeclared =
                        !!existingDeclaration ||
                        existingIds.includes(
                            Number(item.id)
                        );

                    const employeeWorks =
                        existingDeclaration?.employeeWorkers ||
                        [];

                    return {
                        key: item.id,
                        id: item.id,
                        name:
                            item.itemName ||
                            item.title ||
                            '-',
                        masterData: item,
                        processType:
                            item.processType,
                        employeeIds: [],
                        employeeWorks,
                        note: existingDeclaration?.note || '',
                        existingDeclaration:
                            existingDeclaration ||
                            null,
                        disabled: isDeclared,
                        status: isDeclared ? existingDeclaration?.status : 'UNDIFINED'
                    };
                }
            );

            setProcessRows(rows);
        } catch (error) {
            console.error(
                'Handle parent item error:',
                error
            );
            message.error(
                'Không thể tải danh sách công đoạn.'
            );
        } finally {
            setLoading(false);
        }
    };


    // =======================================================
    // HANDLE AREA CHANGE
    // =======================================================

    const handleAreaChange = async (
        areaId
    ) => {
        const area =
            areaOptions.find(
                item =>
                    Number(item.value) ===
                    Number(areaId)
            );

        setSelectedArea(
            areaId ? (area || { value: areaId }) : null
        );

        setSelectedParentItem(null);
        setChildItems([]);
        setProcessRows([]);
        setExistingChildMasterDataIds([]);
        setCopiedEmployeeIds([]);
        setCopiedFromProcessId(null);

        if (!areaId) {
            setParentItems([]);
            setParentItemTotal(0);
            setParentItemPage(1);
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
    // SELECTED PARENT RECORD
    // =======================================================

    const selectedParentRecord =
        useMemo(
            () =>
                parentItems.find(
                    item =>
                        Number(item.id) ===
                        Number(selectedParentItem)
                ),
            [
                parentItems,
                selectedParentItem,
            ]
        );


    // =======================================================
    // UNIT PRICE
    // =======================================================

    const salaryValue =
        selectedParentRecord?.unitPrice ??
        null;


    // =======================================================
    // UPDATE PROCESS ROW
    // =======================================================

    const updateProcessRow = (
        processId,
        field,
        value
    ) => {

        setProcessRows(
            previous =>
                previous.map(
                    row => {

                        if (
                            Number(row.id) !==
                            Number(processId)
                        ) {

                            return row;

                        }


                        return {

                            ...row,

                            [field]:
                                value,

                        };

                    }
                )
        );

    };


    // =======================================================
    // DELETE PROCESS ROW
    // =======================================================

    const deleteProcessRow = (
        processId
    ) => {

        setProcessRows(
            previous =>
                previous.filter(
                    row =>
                        Number(row.id) !==
                        Number(processId)
                )
        );


        message.success(
            'Đã xóa công đoạn khỏi danh sách.'
        );

    };


    // =======================================================
    // OPEN EMPLOYEE MODAL
    // =======================================================

    const openEmployeeModal = (
        record
    ) => {

        setEditingProcessId(
            record.id
        );


        setSelectedEmployeeIds(
            (
                record.employeeIds ||
                []
            ).map(
                id =>
                    Number(id)
            )
        );


        setSearchEmployeeText('');

        setEmployeeModalOpen(true);

    };


    // =======================================================
    // SAVE EMPLOYEE SELECTION
    // =======================================================

    const saveEmployeeSelection = () => {

        if (
            !editingProcessId
        ) {

            return;

        }


        updateProcessRow(

            editingProcessId,

            'employeeIds',

            selectedEmployeeIds

        );


        setEmployeeModalOpen(false);

        setEditingProcessId(null);

    };


    // =======================================================
    // OPEN BULK EMPLOYEE MODAL
    // =======================================================

    const openBulkEmployeeModal = () => {

        setBulkSelectedEmployeeIds([]);

        setSearchEmployeeText('');

        setBulkEmployeeModalOpen(true);

    };


    // =======================================================
    // APPLY EMPLOYEE TO ALL ENABLED PROCESS
    // =======================================================

    const applyEmployeesToAll = () => {

        if (
            !Array.isArray(
                bulkSelectedEmployeeIds
            ) ||
            bulkSelectedEmployeeIds.length === 0
        ) {

            message.warning(
                'Vui lòng chọn ít nhất một nhân viên.'
            );

            return;

        }


        setProcessRows(
            previous =>
                previous.map(
                    row => {

                        if (
                            row.disabled
                        ) {

                            return row;

                        }


                        return {

                            ...row,

                            employeeIds:
                                [
                                    ...bulkSelectedEmployeeIds,
                                ],

                        };

                    }
                )
        );


        setBulkEmployeeModalOpen(false);


        message.success(
            'Đã áp dụng nhân viên cho tất cả công đoạn đang thực hiện.'
        );

    };


    // =======================================================
    // COPY EMPLOYEE
    // =======================================================

    const copyEmployees = (
        record
    ) => {

        const employeeIds =
            Array.isArray(
                record.employeeIds
            )
                ? record.employeeIds.map(
                    id =>
                        Number(id)
                )
                : [];


        if (
            employeeIds.length === 0
        ) {

            message.warning(
                'Công đoạn này chưa có nhân viên để copy.'
            );

            return;

        }


        setCopiedEmployeeIds(
            employeeIds
        );


        setCopiedFromProcessId(
            record.id
        );


        message.success(
            'Đã copy danh sách nhân viên.'
        );

    };


    // =======================================================
    // PASTE EMPLOYEE
    // =======================================================

    const pasteEmployees = (
        record
    ) => {

        if (
            !Array.isArray(
                copiedEmployeeIds
            ) ||
            copiedEmployeeIds.length === 0
        ) {

            message.warning(
                'Chưa có danh sách nhân viên để paste.'
            );

            return;

        }


        if (
            record.disabled
        ) {

            message.warning(
                'Không thể cập nhật công đoạn đã khai báo.'
            );

            return;

        }


        updateProcessRow(

            record.id,

            'employeeIds',

            [
                ...copiedEmployeeIds,
            ]

        );


        message.success(
            'Đã cập nhật danh sách nhân viên.'
        );

    };


    // =======================================================
    // GET EMPLOYEE
    // =======================================================

    const getEmployeeById = (
        employeeId
    ) =>
        employees.find(
            employee =>
                Number(employee.id) ===
                Number(employeeId)
        );


    // =======================================================
    // CREATE DECLARATION
    // =======================================================

    const createDeclaration = async (
        data
    ) => {

        const response =
            await ctx.request({

                url:
                    `${DECLARATION_COLLECTION}:create`,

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
    // CREATE DECLARATION WORKER
    // =======================================================

    const createDeclarationWorker = async (

        declarationId,

        employeeId,

        actualWorkHours,

        actualTotalAmount

    ) => {

        await ctx.request({

            url:
                `${DECLARATION_WORKER_COLLECTION}:create`,

            method:
                'post',

            data: {

                idConstructionDeclaration:
                    Number(
                        declarationId
                    ),

                idEmployee:
                    Number(
                        employeeId
                    ),

                actualWorkHours:
                    toNumber(
                        actualWorkHours
                    ),

                actualTotalAmount:
                    toNumber(
                        actualTotalAmount
                    ),

            },

        });

    };


    // =======================================================
    // CANCEL
    // =======================================================

    const handleCancel = () => {

        setEmployeeModalOpen(false);

        setEditingProcessId(null);

        setBulkEmployeeModalOpen(false);

        setBulkSelectedEmployeeIds([]);

        ctx?.view?.close?.();

    };


    // =======================================================
    // CHECK PAYROLL PERIOD STATUS
    // =======================================================

    const checkPayrollPeriodLocked = async (
        declarationDate
    ) => {

        if (
            !declarationDate
        ) {

            return null;

        }


        try {

            const response =
                await ctx.request({

                    url:
                        `${PAYROLL_PERIOD_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            100,

                        fields: [

                            'id',

                            'name',

                            'startDate',

                            'endDate',

                            'status',

                        ],

                        filter:
                            JSON.stringify({

                                $and: [

                                    {

                                        $and: [

                                            {

                                                endDate: {

                                                    $dateNotBefore:
                                                        declarationDate,

                                                },

                                            },

                                            {

                                                status: {

                                                    $eq:
                                                        'CLOSED',

                                                },

                                            },

                                        ],

                                    },

                                ],

                            }),

                    },

                });


            const periods =
                response?.data?.data ||
                [];


            return (
                periods.find(
                    period =>
                        period.status ===
                        'CLOSED'
                ) ||
                null
            );

        } catch (error) {

            console.error(
                'Check payroll period error:',
                error
            );


            throw new Error(
                'Không thể kiểm tra trạng thái kỳ lương.'
            );

        }

    };


    // =======================================================
    // SUBMIT
    // =======================================================

    const handleSubmit = async (
        values
    ) => {

        if (
            !selectedProject
        ) {

            message.warning(
                'Vui lòng chọn dự án.'
            );

            return;

        }


        if (
            !selectedParentItem
        ) {

            message.warning(
                'Vui lòng chọn hạng mục.'
            );

            return;

        }


        if (
            !selectedArea
        ) {

            message.warning(
                'Vui lòng chọn khu vực.'
            );

            return;

        }


        if (
            !values.declarationDate
        ) {

            message.warning(
                'Vui lòng chọn ngày khai báo.'
            );

            return;

        }


        if (
            processRows.every(
                row =>
                    row.disabled
            )
        ) {

            Modal.warning({

                title:
                    'Thông báo',

                content:
                    'Tất cả các công đoạn đã được khai báo.',

                cancelText:
                    'Hủy',

                centered:
                    true,

            });

            return;

        }


        Modal.confirm({

            title:
                'Xác nhận lưu',

            content:
                'Hệ thống sẽ kiểm tra và bỏ qua các hạng mục đã tồn tại, chỉ tạo các công đoạn có nhân viên thực hiện.',

            okText:
                'Lưu',

            cancelText:
                'Hủy',

            centered:
                true,

            onOk:
                async () => {

                    try {

                        setLoading(true);


                        const declarationStructures =
                            await loadDeclarationStructures();


                        const declarationDate =
                            values.declarationDate &&
                                typeof values.declarationDate.format ===
                                'function'

                                ? values.declarationDate.format(
                                    'YYYY-MM-DD'
                                )

                                : null;


                        // ==================================
                        // CHECK PAYROLL PERIOD
                        // ==================================

                        const lockedPayrollPeriod =
                            await checkPayrollPeriodLocked(
                                declarationDate
                            );


                        if (
                            lockedPayrollPeriod
                        ) {

                            Modal.warning({

                                title:
                                    'Không thể tạo khai báo',

                                content:
                                    `Kỳ lương ${lockedPayrollPeriod.name || ''} đã đóng. Vui lòng liên hệ với cấp trên để mở lại kỳ lương và tiếp tục khai báo`,

                                cancelText:
                                    'Hủy',

                                centered:
                                    true,

                            });

                            return;

                        }


                        // ==================================
                        // PARENT CALCULATION
                        // ==================================

                        const areaMappingId =
                            selectedParentRecord?.id ||
                            selectedParentItem;

                        const parentMasterDataId =
                            selectedParentRecord?.idMasterDataApp ||
                            selectedParentRecord?.masterDataApp?.id;

                        if (
                            !areaMappingId ||
                            !parentMasterDataId
                        ) {
                            throw new Error(
                                'Vui lòng chọn đầy đủ thông tin khu vực và hạng mục.'
                            );
                        }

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


                        // ==================================
                        // FIND EXISTING PARENT
                        // ==================================

                        const existingParentDeclaration =
                            await findExistingParentDeclaration(
                                parentMasterDataId,
                                areaMappingId
                            );


                        let parentDeclarationId;


                        if (
                            !existingParentDeclaration
                        ) {

                            const parentDeclaration =
                                await createDeclaration({

                                    idMasterDataApp:
                                        Number(
                                            parentMasterDataId
                                        ),

                                    idBoqAreaMapping:
                                        Number(
                                            areaMappingId
                                        ),

                                    declarationType:
                                        DECLARATION_TYPE,

                                    actualConsumptionRate:
                                        parentActualConsumptionRate,

                                    totalAmount:
                                        parentTotalAmount,

                                    declarationDate,

                                });


                            parentDeclarationId =
                                parentDeclaration?.id;


                            if (
                                !parentDeclarationId
                            ) {

                                throw new Error(
                                    'Không thể tạo khai báo hạng mục cha.'
                                );

                            }

                        } else {

                            parentDeclarationId =
                                existingParentDeclaration.id;

                        }


                        // ==================================
                        // ACTIVE PROCESS
                        // ==================================

                        const activeRows =
                            processRows.filter(
                                row =>

                                    !row.disabled &&

                                    Array.isArray(
                                        row.employeeIds
                                    ) &&

                                    row.employeeIds.length > 0
                            );


                        // ==================================
                        // CREATE PROCESS
                        // ==================================

                        for (
                            const row of activeRows
                        ) {

                            const weightRatio =
                                toNumber(
                                    row.masterData?.weightRatio
                                );


                            const childActualConsumptionRate =
                                parentActualConsumptionRate *
                                weightRatio;


                            const childTotalAmount =
                                parentTotalAmount *
                                weightRatio;


                            const employeeCount =
                                Array.isArray(
                                    row.employeeIds
                                )
                                    ? row.employeeIds.length
                                    : 0;


                            const workingHours =
                                employeeCount > 0

                                    ? childActualConsumptionRate /
                                    employeeCount

                                    : 0;


                            const childDeclaration =
                                await createDeclaration({

                                    idMasterDataApp:
                                        Number(
                                            row.id
                                        ),

                                    parentId:
                                        Number(
                                            parentDeclarationId
                                        ),

                                    idBoqAreaMapping:
                                        Number(
                                            areaMappingId
                                        ),

                                    declarationType:
                                        DECLARATION_TYPE,

                                    actualConsumptionRate:
                                        childActualConsumptionRate,

                                    workingHours:
                                        workingHours,

                                    totalAmount:
                                        childTotalAmount,

                                    declarationDate,
                                    note: row.note || '',

                                });


                            const childDeclarationId =
                                childDeclaration?.id;


                            if (
                                !childDeclarationId
                            ) {

                                throw new Error(
                                    `Không thể tạo khai báo công đoạn "${row.name}".`
                                );

                            }


                            // ==================================
                            // EMPLOYEE
                            // ==================================

                            const selectedEmployees =
                                row.employeeIds

                                    .map(
                                        employeeId =>
                                            getEmployeeById(
                                                employeeId
                                            )
                                    )

                                    .filter(
                                        Boolean
                                    );


                            const workerEmployees =
                                selectedEmployees.filter(
                                    employee =>
                                        getEmployeeSkillLevelId(
                                            employee
                                        ) ===
                                        WORKER_SKILL_LEVEL_ID
                                );


                            const helperEmployees =
                                selectedEmployees.filter(
                                    employee =>
                                        getEmployeeSkillLevelId(
                                            employee
                                        ) ===
                                        HELPER_SKILL_LEVEL_ID
                                );


                            const workerCount =
                                workerEmployees.length;


                            const helperCount =
                                helperEmployees.length;


                            const classifiedEmployeeCount =
                                workerCount +
                                helperCount;


                            if (
                                classifiedEmployeeCount !==
                                employeeCount
                            ) {

                                throw new Error(
                                    `Công đoạn "${row.name}" có nhân viên chưa được xác định tay nghề Thợ hoặc Phụ.`
                                );

                            }


                            // ==================================
                            // SALARY STRUCTURE
                            // ==================================

                            const declarationStructure =
                                findMatchingDeclarationStructure(

                                    declarationStructures,

                                    workerCount,

                                    helperCount

                                );


                            let workerActualTotalAmount =
                                0;


                            let helperActualTotalAmount =
                                0;


                            if (
                                declarationStructure
                            ) {

                                const workerPercent =
                                    toNumber(
                                        declarationStructure.workerPercent
                                    );


                                const helperPercent =
                                    toNumber(
                                        declarationStructure.helperPercent
                                    );


                                const totalPercent =
                                    (
                                        workerCount *
                                        workerPercent
                                    ) +
                                    (
                                        helperCount *
                                        helperPercent
                                    );


                                // if (
                                //     totalPercent > 1
                                // ) {

                                //     throw new Error(

                                //         `Cơ cấu lương "${declarationStructure.name}" có tổng tỷ lệ phân bổ là ${totalPercent}, lớn hơn 1.`

                                //     );

                                // }


                                workerActualTotalAmount =
                                    childTotalAmount *
                                    workerPercent;


                                helperActualTotalAmount =
                                    childTotalAmount *
                                    helperPercent;

                            } else {

                                const defaultActualTotalAmount =
                                    employeeCount > 0

                                        ? childTotalAmount /
                                        employeeCount

                                        : 0;


                                workerActualTotalAmount =
                                    defaultActualTotalAmount;


                                helperActualTotalAmount =
                                    defaultActualTotalAmount;

                            }


                            // ==================================
                            // CREATE WORKER
                            // ==================================

                            for (
                                const employeeId of
                                row.employeeIds
                            ) {

                                const employee =
                                    getEmployeeById(
                                        employeeId
                                    );


                                if (
                                    !employee
                                ) {

                                    throw new Error(
                                        `Không tìm thấy thông tin nhân viên ID ${employeeId}.`
                                    );

                                }


                                const skillLevelId =
                                    getEmployeeSkillLevelId(
                                        employee
                                    );


                                let actualTotalAmount =
                                    0;


                                if (
                                    skillLevelId ===
                                    WORKER_SKILL_LEVEL_ID
                                ) {

                                    actualTotalAmount =
                                        workerActualTotalAmount;

                                }

                                else if (
                                    skillLevelId ===
                                    HELPER_SKILL_LEVEL_ID
                                ) {

                                    actualTotalAmount =
                                        helperActualTotalAmount;

                                }

                                else {

                                    throw new Error(

                                        `Nhân viên "${employee.name ||
                                        employee.fullName ||
                                        employee.code ||
                                        employeeId}" không có tay nghề hợp lệ.`

                                    );

                                }


                                await createDeclarationWorker(

                                    childDeclarationId,

                                    employeeId,

                                    workingHours,

                                    actualTotalAmount

                                );

                            }

                        }


                        message.success(

                            existingParentDeclaration

                                ? 'Đã sử dụng record hạng mục hiện có và bổ sung các công đoạn mới.'

                                : 'Tạo khai báo thi công thành công.'

                        );


                        setTimeout(
                            () => {

                                ctx.view.close();

                            },
                            500
                        );

                    } catch (error) {

                        console.error(
                            'Create declaration error:',
                            error
                        );


                        message.error(
                            error?.message ||
                            'Tạo khai báo thi công thất bại.'
                        );

                    } finally {

                        setLoading(false);

                    }

                },

        });

    };


    // =======================================================
    // OPTIONS
    // =======================================================

    const projectOptions =
        projects.map(
            project => ({

                value:
                    project.id,

                label:
                    `${project.Project_definition || ''}` +
                    (
                        project.Name
                            ? ` - ${project.Name}`
                            : ''
                    ),

            })
        );


    // =======================================================
    // PARENT ITEM COLUMNS
    // =======================================================

    const parentItemColumns = [

        {

            title:
                'Mã hạng mục',

            dataIndex:
                'itemCode',

            key:
                'itemCode',

            width:
                100,

            render:
                value => (

                    <Typography.Text
                        strong
                    >
                        {
                            value ||
                            '-'
                        }
                    </Typography.Text>

                ),

        },


        {

            title:
                'Hạng mục',

            dataIndex:
                'itemName',

            width:
                220,

            fixed:
                'left',

            key:
                'itemName',

            render:
                value => (

                    <Typography.Text
                        strong
                    >
                        {
                            value ||
                            '-'
                        }
                    </Typography.Text>

                ),

        },



        // {

        //     title:
        //         'Mã nhà máy',

        //     dataIndex:
        //         'plantCode',

        //     key:
        //         'plantCode',

        //     width:
        //         150,

        //     render:
        //         value =>
        //             value ||
        //             '-',

        // },


        // {

        //     title:
        //         'Mã BOQ',

        //     dataIndex:
        //         'boqCode',

        //     key:
        //         'boqCode',

        //     width:
        //         160,

        //     render:
        //         value =>
        //             value ||
        //             '-',

        // },


        {

            title:
                'Số lượng lắp đặt',

            dataIndex:
                'quantity',

            key:
                'quantity',

            width:
                100,

            render:
                value =>
                    value ||
                    '-',

        },


        {

            title:
                'Đơn vị',

            dataIndex:
                'unit',

            key:
                'unit',

            width:
                100,

            align:
                'center',

        },

    ];


    // =======================================================
    // PARENT ITEM ROW SELECTION
    // =======================================================

    const parentItemRowSelection = {

        type:
            'radio',

        selectedRowKeys:
            selectedParentItem
                ? [
                    selectedParentItem,
                ]
                : [],

        onChange:
            async (
                keys
            ) => {

                const selectedId =
                    keys?.length > 0
                        ? keys[0]
                        : null;


                await handleParentItemChange(
                    selectedId
                );

            },

    };


    // =======================================================
    // REMOVE EMPLOYEE
    // =======================================================

    const removeEmployeeFromProcess = (
        processId,
        employeeId
    ) => {

        setProcessRows(
            previous =>
                previous.map(
                    row => {

                        if (
                            Number(row.id) !==
                            Number(processId)
                        ) {

                            return row;

                        }


                        return {

                            ...row,

                            employeeIds:
                                (
                                    row.employeeIds ||
                                    []
                                ).filter(
                                    id =>
                                        Number(id) !==
                                        Number(employeeId)
                                ),

                        };

                    }
                )
        );

    };


    // =======================================================
    // PROCESS COLUMNS
    // =======================================================

    const processColumns = useMemo(() => [

        {

            title:
                'Tên công đoạn',

            dataIndex:
                'name',

            key:
                'name',

            width:
                150,

            fixed:
                'left',

            render:
                (
                    value,
                    record
                ) => (

                    <Flex
                        gap={4}
                        align="center"
                    >

                        <Typography.Text
                            strong
                            disabled={
                                record.disabled
                            }
                            style={{
                                minWidth: 40,
                            }}
                        >

                            {
                                record.processType?.name ||
                                value ||
                                '-'
                            }

                        </Typography.Text>


                        {
                            record.disabled &&
                            (

                                <Tag
                                    color="success"
                                >
                                    Đã khai báo
                                </Tag>

                            )
                        }

                    </Flex>

                ),

        },

        {
            title: 'Trạng thái',
            dataIndex: 'status',
            key: 'status',
            width: 100,
            align: 'center',
            render: (status, record) => {
                const config = statusConfig[status] || {
                    color: 'default',
                    text: 'Chưa khai báo',
                };

                // if (!record.disabled) {
                //     return null
                // }

                return (
                    <Tag color={config.color}>
                        {config.text}
                    </Tag>
                );
            }
        },


        {

            title:
                'Nhân viên thực hiện',

            dataIndex:
                'employeeIds',

            key:
                'employeeIds',

            render:
                (
                    employeeIds,
                    record
                ) => {

                    if (
                        record.disabled
                    ) {

                        const employeeWorks =
                            record.employeeWorks ||
                            [];


                        if (
                            employeeWorks.length === 0
                        ) {

                            return (

                                <Typography.Text
                                    type="secondary"
                                >
                                    Chưa có nhân viên
                                </Typography.Text>

                            );

                        }


                        return (

                            <Flex
                                wrap="wrap"
                                gap={8}
                                align="center"
                            >

                                {
                                    employeeWorks.map(
                                        item => {

                                            const employee =
                                                item?.employee ||
                                                {};


                                            return (

                                                <Tag
                                                    key={
                                                        item.id
                                                    }
                                                >
                                                    {
                                                        employee.name ||
                                                        employee.fullName ||
                                                        employee.code ||
                                                        '-'
                                                    }
                                                </Tag>

                                            );

                                        }
                                    )
                                }

                            </Flex>

                        );

                    }


                    const selectedEmployees =
                        (
                            employeeIds ||
                            []
                        )
                            .map(
                                employeeId =>
                                    getEmployeeById(
                                        employeeId
                                    )
                            )
                            .filter(
                                Boolean
                            );


                    if (
                        selectedEmployees.length === 0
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

                        <Flex
                            wrap="wrap"
                            gap={8}
                            align="center"
                        >

                            {
                                selectedEmployees.map(
                                    employee => (

                                        <Tag
                                            key={
                                                employee.id
                                            }
                                            color="blue"
                                            closable
                                            closeIcon={
                                                <CloseOutlined
                                                    style={{
                                                        color:
                                                            '#dc2626',
                                                    }}
                                                />
                                            }
                                            onClose={
                                                event => {

                                                    event.preventDefault();

                                                    event.stopPropagation();

                                                    removeEmployeeFromProcess(

                                                        record.id,

                                                        employee.id

                                                    );

                                                }
                                            }
                                        >

                                            {
                                                employee.name ||
                                                employee.fullName ||
                                                employee.code ||
                                                '-'
                                            }

                                        </Tag>

                                    )
                                )
                            }

                        </Flex>

                    );

                },

        },

        {
            title: 'Ghi chú',
            dataIndex: 'note',
            key: 'note',
            width: 150,
            render: (value, record) => {
                // Nếu công đoạn đã khai báo, chỉ hiển thị văn bản thường
                if (record.disabled) {
                    return (
                        <Typography.Text type="secondary">
                            {value || '-'}
                        </Typography.Text>
                    );
                }
                // Nếu công đoạn chưa khai báo, cho phép nhập text
                return (
                    <Input
                        placeholder="Nhập ghi chú (nếu có)"
                        value={value || ''}
                        onChange={(e) => updateProcessRow(record.id, 'note', e.target.value)}
                        allowClear
                    />
                );
            },
        },




        {

            title:
                'Thao tác',

            key:
                'action',

            width:
                180,

            align:
                'center',

            fixed:
                'right',

            render:
                (
                    _,
                    record
                ) => {

                    if (
                        record.disabled
                    ) {

                        return '';

                    }


                    const isCopied =
                        Number(
                            copiedFromProcessId
                        ) ===
                        Number(
                            record.id
                        );


                    return (

                        <Flex
                            gap={8}
                            align="center"
                            justify="center"
                        >

                            <Tooltip
                                title="Thêm nhân viên"
                            >

                                <Button
                                    icon={
                                        <UserOutlined />
                                    }
                                    onClick={() =>
                                        openEmployeeModal(
                                            record
                                        )
                                    }
                                />

                            </Tooltip>


                            <Tooltip
                                title="Copy danh sách nhân viên"
                            >

                                <Button
                                    icon={
                                        <CopyOutlined />
                                    }
                                    disabled={
                                        !record.employeeIds ||
                                        record.employeeIds.length === 0
                                    }
                                    type={
                                        isCopied
                                            ? 'primary'
                                            : 'default'
                                    }
                                    onClick={() => {

                                        if (
                                            !isCopied
                                        ) {

                                            copyEmployees(
                                                record
                                            );

                                        } else {

                                            setCopiedFromProcessId(
                                                null
                                            );

                                            setCopiedEmployeeIds(
                                                []
                                            );

                                        }

                                    }}
                                />

                            </Tooltip>


                            {
                                copiedEmployeeIds.length > 0 &&
                                !isCopied &&
                                (

                                    <Tooltip
                                        title="Paste danh sách nhân viên"
                                    >

                                        <Button
                                            icon={
                                                <SnippetsOutlined />
                                            }
                                            onClick={() =>
                                                pasteEmployees(
                                                    record
                                                )
                                            }
                                        />

                                    </Tooltip>

                                )
                            }


                            <Popconfirm

                                title="Xóa công đoạn?"

                                description="Bạn có chắc chắn muốn xóa công đoạn này không?"

                                onConfirm={() =>
                                    deleteProcessRow(
                                        record.id
                                    )
                                }

                                okText="Xóa"

                                cancelText="Hủy"

                            >

                                <Tooltip
                                    title="Xóa công đoạn"
                                >

                                    <Button
                                        danger
                                        icon={
                                            <DeleteOutlined />
                                        }
                                    />

                                </Tooltip>

                            </Popconfirm>

                        </Flex>

                    );

                },

        },

    ], [copy, selectedEmployeeIds, updateProcessRow, deleteProcessRow]);


    // =======================================================
    // FILTER EMPLOYEES
    // =======================================================

    const filteredEmployees =
        useMemo(
            () => {

                if (
                    !employees ||
                    !Array.isArray(employees)
                ) {

                    return [];

                }


                const keyword =
                    searchEmployeeText.trim();


                if (
                    !keyword
                ) {

                    return employees;

                }


                const normalizedKeyword =
                    normalizeText(
                        keyword
                    );


                return employees.filter(
                    emp => {

                        const empCode =
                            normalizeText(
                                emp?.code ||
                                ''
                            );


                        const empName =
                            normalizeText(
                                emp?.name ||
                                emp?.fullName ||
                                ''
                            );


                        return (

                            empCode.includes(
                                normalizedKeyword
                            )

                            ||

                            empName.includes(
                                normalizedKeyword
                            )

                        );

                    }
                );

            },

            [
                employees,
                searchEmployeeText,
            ]

        );


    // =======================================================
    // EMPLOYEE MODAL COLUMNS
    // =======================================================

    const employeeModalColumns = [

        {

            title:
                'Mã nhân viên',

            dataIndex:
                'code',

            key:
                'code',

            width:
                140,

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
                    record.name ||
                    record.fullName ||
                    '-',

        },


        {

            title:
                'Chức vụ',

            key:
                'position',

            width:
                160,

            render:
                (
                    _,
                    record
                ) =>
                    record?.Position?.name ||
                    record?.position?.name ||
                    '-',

        },


        {

            title:
                'Tay nghề',

            key:
                'skillLevel',

            width:
                140,

            render:
                (
                    _,
                    record
                ) =>
                    record?.skillLevel?.name ||
                    record?.skillLevel?.title ||
                    '-',

        },

    ];


    // =======================================================
    // EMPLOYEE ROW SELECTION
    // =======================================================

    const employeeRowSelection = {

        selectedRowKeys:
            selectedEmployeeIds,

        onChange:
            keys => {

                const normalizedKeys =
                    keys.map(
                        key =>
                            Number(key)
                    );


                if (
                    normalizedKeys.length >
                    MAX_EMPLOYEES_PER_PROCESS
                ) {

                    message.warning(
                        `Mỗi công đoạn chỉ được chọn tối đa ${MAX_EMPLOYEES_PER_PROCESS} nhân viên.`
                    );

                    return;

                }


                setSelectedEmployeeIds(
                    normalizedKeys
                );

            },

        getCheckboxProps:
            record => ({

                disabled:

                    !selectedEmployeeIds.includes(
                        Number(record.id)
                    )

                    &&

                    selectedEmployeeIds.length >=
                    MAX_EMPLOYEES_PER_PROCESS,

            }),

    };


    // =======================================================
    // BULK EMPLOYEE ROW SELECTION
    // =======================================================

    const bulkEmployeeRowSelection = {

        selectedRowKeys:
            bulkSelectedEmployeeIds,

        onChange:
            keys => {

                const normalizedKeys =
                    keys.map(
                        key =>
                            Number(key)
                    );


                if (
                    normalizedKeys.length >
                    MAX_EMPLOYEES_PER_PROCESS
                ) {

                    message.warning(
                        `Chỉ được chọn tối đa ${MAX_EMPLOYEES_PER_PROCESS} nhân viên.`
                    );

                    return;

                }


                setBulkSelectedEmployeeIds(
                    normalizedKeys
                );

            },

        getCheckboxProps:
            record => ({

                disabled:

                    !bulkSelectedEmployeeIds.includes(
                        Number(record.id)
                    )

                    &&

                    bulkSelectedEmployeeIds.length >=
                    MAX_EMPLOYEES_PER_PROCESS,

            }),

    };


    // =======================================================
    // RENDER
    // =======================================================

    return (

        <div
            style={{
                width: '100%',
            }}
        >

            <Spin
                spinning={loading}
            >

                <Form
                    form={form}
                    layout="vertical"
                    onFinish={handleSubmit}
                >

                    {/* ======================================
                     * THÔNG TIN KHAI BÁO
                     * ====================================== */}

                    <Card
                        size="small"
                        title="Thông tin khai báo"
                        style={{
                            marginBottom: 16,
                        }}
                    >

                        <div
                            style={{
                                display:
                                    'grid',

                                gridTemplateColumns:
                                    'repeat(3, minmax(0, 1fr))',

                                gap: 16,
                            }}
                        >

                            <Form.Item
                                label="Dự án"
                                name="idProject"
                                rules={[
                                    {
                                        required: true,
                                        message:
                                            'Vui lòng chọn dự án.',
                                    },
                                ]}
                            >

                                <Select
                                    showSearch
                                    allowClear
                                    filterOption={false}
                                    loading={
                                        projectLoading
                                    }
                                    placeholder="Chọn dự án"
                                    options={
                                        projectOptions
                                    }
                                    onSearch={handleProjectSearch}
                                    onChange={
                                        handleProjectChange
                                    }
                                />

                            </Form.Item>

                            <Form.Item
                                label="Khu vực"
                                name="areaId"
                                rules={[
                                    {
                                        required: true,
                                        message:
                                            'Vui lòng chọn khu vực.',
                                    },
                                ]}
                                style={{
                                    marginBottom: 0,
                                }}
                            >

                                <Select
                                    showSearch
                                    allowClear
                                    optionFilterProp="label"
                                    disabled={
                                        !selectedProject
                                    }
                                    placeholder="Chọn khu vực"
                                    options={
                                        areaOptions
                                    }
                                    onChange={
                                        handleAreaChange
                                    }
                                />

                            </Form.Item>


                            <Form.Item
                                label="Ngày khai báo"
                                name="declarationDate"
                                rules={[
                                    {
                                        required: true,
                                        message:
                                            'Vui lòng chọn ngày khai báo.',
                                    },
                                ]}
                            >
                                <DatePicker
                                    style={{
                                        width: '100%',
                                    }}
                                    format="DD/MM/YYYY"
                                    disabledDate={
                                        current =>
                                            current &&
                                            current >
                                            dayjs()
                                                .endOf('day')
                                    }
                                    onChange={
                                        async (
                                            date
                                        ) => {

                                            setSelectedDeclarationDate(
                                                date || null
                                            );


                                            // =========================================
                                            // XÓA NHÂN VIÊN ĐÃ CHỌN
                                            // =========================================

                                            setSelectedEmployeeIds([]);

                                            setBulkSelectedEmployeeIds([]);

                                            setSearchEmployeeText('');


                                            setProcessRows(
                                                previous =>
                                                    previous.map(
                                                        row => ({

                                                            ...row,

                                                            employeeIds:
                                                                row.disabled
                                                                    ? row.employeeIds
                                                                    : [],

                                                        })
                                                    )
                                            );


                                            // =========================================
                                            // KHÔNG CÓ NGÀY
                                            // =========================================

                                            if (
                                                !date
                                            ) {

                                                setEmployees([]);

                                                return;

                                            }


                                            // =========================================
                                            // KHÔNG CÓ DỰ ÁN
                                            // =========================================

                                            if (
                                                !selectedProject
                                            ) {

                                                setEmployees([]);

                                                return;

                                            }


                                            const formattedDate =
                                                date.format(
                                                    'YYYY-MM-DD'
                                                );


                                            // =========================================
                                            // LOAD NHÂN VIÊN ĐÃ CHẤM CÔNG
                                            // =========================================

                                            await loadProjectEmployees(

                                                selectedProject,

                                                formattedDate

                                            );

                                        }
                                    }
                                />
                            </Form.Item>

                        </div>

                    </Card>


                    {/* ======================================
                     * DANH SÁCH HẠNG MỤC
                     * ====================================== */}

                    <Card
                        size="small"
                        title="Danh sách hạng mục"
                        style={{
                            marginBottom: 16,
                        }}
                    >

                        {/* ==================================
                         * SEARCH HẠNG MỤC
                         * ================================== */}

                        <Flex
                            style={{
                                marginBottom: 16,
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
                                    maxWidth:
                                        350,
                                }}
                            />
                        </Flex>


                        {/* ==================================
                         * TABLE HẠNG MỤC
                         * ================================== */}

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

                                        const areaId =
                                            selectedArea?.value ||
                                            selectedArea;

                                        loadParentItems(

                                            areaId,

                                            newPage,

                                            newPageSize,

                                            parentItemSearchFilters

                                        );

                                    },

                            }}

                            scroll={{
                                x: 900,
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

                                            selectedProject

                                                ? (

                                                    Object.keys(
                                                        parentItemSearchFilters
                                                    ).length > 0

                                                        ? 'Không tìm thấy hạng mục phù hợp.'

                                                        : 'Không có hạng mục.'

                                                )

                                                : 'Vui lòng chọn dự án.'

                                        ),

                            }}

                        />

                    </Card>



                    {/* ======================================
                     * DANH SÁCH CÔNG ĐOẠN
                     * ====================================== */}

                    <Card

                        size="small"

                        style={{
                            marginBottom: 16,
                        }}

                        title={

                            <Flex
                                align="start"
                                vertical
                            >

                                <Typography.Text
                                    strong
                                >
                                    Danh sách công đoạn
                                </Typography.Text>

                                <Typography.Text
                                    type="secondary"
                                    style={{
                                        fontWeight: 400,
                                    }}
                                >
                                    Chỉ các công đoạn có nhân viên thực hiện mới được tạo khi lưu.
                                </Typography.Text>

                            </Flex>

                        }

                        extra={

                            <Button
                                type="primary"
                                icon={
                                    <UserOutlined />
                                }
                                disabled={
                                    processRows.filter(
                                        row =>
                                            !row.disabled
                                    ).length === 0
                                }
                                onClick={
                                    openBulkEmployeeModal
                                }
                                style={{
                                    margin:
                                        '10px 0',
                                }}
                            >
                                Chọn nhân viên thực hiện
                            </Button>

                        }

                    >

                        <Table

                            rowKey="id"

                            bordered

                            size="middle"

                            columns={
                                processColumns
                            }

                            dataSource={
                                processRows
                            }

                            pagination={
                                false
                            }

                            scroll={{
                                x: 1000,
                            }}

                            locale={{

                                emptyText:

                                    selectedParentItem

                                        ? 'Không có công đoạn.'

                                        : 'Vui lòng chọn hạng mục.',

                            }}

                        />

                    </Card>


                    {/* ======================================
                     * ACTION
                     * ====================================== */}

                    <Flex
                        justify="end"
                        style={{
                            marginTop: 20,
                        }}
                        gap={8}
                    >

                        <Button
                            onClick={
                                handleCancel
                            }
                        >
                            Huỷ
                        </Button>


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
                            Lưu
                        </Button>

                    </Flex>

                </Form>


                {/* =========================================
                 * MODAL CHỌN NHÂN VIÊN
                 * ========================================= */}

                <Modal

                    open={
                        employeeModalOpen
                    }

                    title="Chọn nhân viên thực hiện"

                    width={850}

                    centered

                    okText="Xác nhận"

                    cancelText="Hủy"

                    onCancel={() => {

                        setEmployeeModalOpen(
                            false
                        );

                        setEditingProcessId(
                            null
                        );

                    }}

                    onOk={
                        saveEmployeeSelection
                    }

                >

                    <Typography.Text
                        type="secondary"
                        style={{
                            display:
                                'block',
                            marginBottom:
                                12,
                        }}
                    >
                        Chọn nhân viên cho mỗi công đoạn.
                    </Typography.Text>


                    <Flex
                        gap={12}
                        style={{
                            marginBottom:
                                16,
                        }}
                        align="center"
                        wrap="wrap"
                    >

                        <Input

                            placeholder="Tìm theo mã hoặc tên nhân viên..."

                            value={
                                searchEmployeeText
                            }

                            onChange={
                                e =>
                                    setSearchEmployeeText(
                                        e.target.value
                                    )
                            }

                            allowClear

                            prefix={
                                <SearchOutlined />
                            }

                            style={{
                                width: 320,
                            }}

                        />

                    </Flex>


                    <Table

                        rowKey="id"

                        bordered

                        size="middle"

                        rowSelection={
                            employeeRowSelection
                        }

                        columns={
                            employeeModalColumns
                        }

                        dataSource={
                            filteredEmployees
                        }

                        pagination={{

                            pageSize:
                                10,

                            showSizeChanger:
                                false,

                        }}

                    />

                </Modal>


                {/* =========================================
                 * MODAL BULK EMPLOYEE
                 * ========================================= */}

                <Modal

                    open={
                        bulkEmployeeModalOpen
                    }

                    title="Thêm nhân viên thực hiện"

                    width={850}

                    centered

                    okText="Áp dụng tất cả"

                    cancelText="Hủy"

                    onCancel={() => {

                        setBulkEmployeeModalOpen(
                            false
                        );

                    }}

                    onOk={
                        applyEmployeesToAll
                    }

                >

                    <Typography.Text
                        type="secondary"
                        style={{
                            display:
                                'block',
                            marginBottom:
                                12,
                        }}
                    >
                        Danh sách nhân viên được chọn sẽ được áp dụng cho tất cả các công đoạn chưa khai báo.
                    </Typography.Text>


                    <Flex
                        gap={12}
                        style={{
                            marginBottom:
                                16,
                        }}
                        align="center"
                        wrap="wrap"
                    >

                        <Input

                            placeholder="Tìm theo mã hoặc tên nhân viên..."

                            value={
                                searchEmployeeText
                            }

                            onChange={
                                e =>
                                    setSearchEmployeeText(
                                        e.target.value
                                    )
                            }

                            allowClear

                            prefix={
                                <SearchOutlined />
                            }

                            style={{
                                width: 320,
                            }}

                        />

                    </Flex>


                    <Table

                        rowKey="id"

                        bordered

                        size="middle"

                        rowSelection={
                            bulkEmployeeRowSelection
                        }

                        columns={
                            employeeModalColumns
                        }

                        dataSource={
                            filteredEmployees
                        }

                        pagination={{

                            pageSize:
                                10,

                            showSizeChanger:
                                false,

                        }}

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
