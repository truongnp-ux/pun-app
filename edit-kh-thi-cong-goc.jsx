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
    Card,
    Space,
    Tooltip,
    Input,
    Popconfirm,
} = antd;

const {
    SaveOutlined,
    UserOutlined,
    PlusOutlined,
    DeleteOutlined,
    CloseOutlined,
    CopyOutlined,
    SnippetsOutlined,
    SearchOutlined,
} = antdIcons;

const {
    useState,
    useEffect,
    useMemo,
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

const DECLARATION_STRUCTURE_COLLECTION =
    'PUN_Declaration_Structure';

const PAYROLL_PERIOD_COLLECTION =
    'PUN_Payroll_Periods';

const WORKING_HOURS_COLLECTION =
    'PUN_Working_Hours';

// =========================================================
// CONSTANT
// =========================================================

const DECLARATION_TYPE =
    'BOQ';

const MAX_EMPLOYEES_PER_PROCESS =
    100;

const WORKER_SKILL_LEVEL_ID =
    1;

const HELPER_SKILL_LEVEL_ID =
    2;

const PERCENT_EPSILON =
    0.000000001;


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
        Number(
            value
        );

    if (
        Number.isNaN(
            number
        )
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
        Number(
            value
        );

    return Number.isNaN(
        number
    )
        ? 0
        : number;

};


// =========================================================
// GET RECORD ID FROM URL
// =========================================================

const getRecordIdFromUrl = () => {

    try {

        const pathname =
            window.location.pathname;


        const filterMatch =
            pathname.match(
                /\/filterbytk\/(\d+)/
            );


        if (
            filterMatch &&
            filterMatch[1]
        ) {

            return Number(
                filterMatch[1]
            );

        }


        const parts =
            pathname
                .split('/')
                .filter(
                    Boolean
                );


        const lastPart =
            parts[
            parts.length - 1
            ];


        if (
            lastPart &&
            !Number.isNaN(
                Number(
                    lastPart
                )
            )
        ) {

            return Number(
                lastPart
            );

        }


        return null;

    } catch (error) {

        console.error(
            'Get record id from URL error:',
            error
        );

        return null;

    }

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
    // RECORD ID
    // =======================================================

    const recordId =
        useMemo(
            () =>
                getRecordIdFromUrl(),
            []
        );


    // =======================================================
    // STATE
    // =======================================================

    const [
        loading,
        setLoading,
    ] =
        useState(
            true
        );


    const [
        projects,
        setProjects,
    ] =
        useState([]);


    const [
        projectLoading,
        setProjectLoading,
    ] =
        useState(
            false
        );


    const [
        parentItems,
        setParentItems,
    ] =
        useState([]);


    const [
        parentItemLoading,
        setParentItemLoading,
    ] =
        useState(
            false
        );


    const [
        selectedProject,
        setSelectedProject,
    ] =
        useState(
            null
        );


    const [
        selectedParentItem,
        setSelectedParentItem,
    ] =
        useState(
            null
        );


    const [
        selectedArea,
        setSelectedArea,
    ] =
        useState(
            null
        );


    const [
        parentDeclaration,
        setParentDeclaration,
    ] =
        useState(
            null
        );


    const [
        parentDeclarationId,
        setParentDeclarationId,
    ] =
        useState(
            null
        );


    const [
        selectedParentRecord,
        setSelectedParentRecord,
    ] =
        useState(
            null
        );


    const [
        editRecord,
        setEditRecord,
    ] =
        useState(
            null
        );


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
        declarationStructures,
        setDeclarationStructures,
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
        useState(
            false
        );


    const [
        editingProcessId,
        setEditingProcessId,
    ] =
        useState(
            null
        );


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


    const [
        deletedDeclarations,
        setDeletedDeclarations,
    ] =
        useState([]);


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
    // EDIT CHILD DECLARATION MODE
    // =======================================================

    const [
        editingChildMasterDataId,
        setEditingChildMasterDataId,
    ] =
        useState(
            null
        );


    // =======================================================
    // LOAD PROJECTS
    // =======================================================

    const loadProjects = async (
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
                    10000,

                sort: [
                    '-id',
                ],

                fields: [

                    'id',

                    'Project_definition',

                    'Name',

                ],

            };


            if (
                keyword &&
                keyword.trim() !== ''
            ) {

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


            return data;

        } catch (error) {

            console.error(
                'Load project error:',
                error
            );

            return [];

        } finally {

            setProjectLoading(
                false
            );

        }

    };


    // =======================================================
    // LOAD PARENT MASTER DATA
    // =======================================================

    const loadParentItems = async (
        projectId
    ) => {

        if (
            !projectId
        ) {

            setParentItems(
                []
            );

            return [];

        }


        try {

            setParentItemLoading(
                true
            );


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
                            10000,

                        sort: [
                            '-id',
                        ],

                        fields: [

                            'id',

                            'parentId',

                            'sourceType',

                            'boqCode',

                            'boqLine',

                            'boqCategory',

                            'itemName',

                            'unit',

                            'quantity',

                            'unitPrice',

                            'idSalaryRate',

                            'idProject',

                            'consumptionRatePerUnit',

                        ],

                        filter:
                            JSON.stringify({

                                $and: [

                                    {

                                        parentId: {

                                            $eq:
                                                null,

                                        },

                                    },

                                    {

                                        idProject: {

                                            $eq:
                                                Number(
                                                    projectId
                                                ),

                                        },

                                    },

                                ],

                            }),

                    },

                });


            const data =
                response?.data?.data ||
                [];


            setParentItems(
                data
            );


            return data;

        } catch (error) {

            console.error(
                'Load parent item error:',
                error
            );

            return [];

        } finally {

            setParentItemLoading(
                false
            );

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

            setChildItems(
                []
            );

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
                            10000,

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

            return [];

        }

    };


    // =======================================================
    // LOAD AREA
    // =======================================================

    const loadAreas = async (
        masterDataId
    ) => {

        if (
            !masterDataId
        ) {

            setAreaOptions(
                []
            );

            return [];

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
                            10000,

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

                                idMasterDataApp: {

                                    $eq:
                                        Number(
                                            masterDataId
                                        ),

                                },

                            }),

                    },

                });


            const data =
                response?.data?.data ||
                [];


            setAreaOptions(
                data
            );


            return data;

        } catch (error) {

            console.error(
                'Load area error:',
                error
            );

            return [];

        }

    };


    // =======================================================
    // LOAD PROJECT EMPLOYEES BY ATTENDANCE DATE
    // =======================================================

    const loadProjectEmployees = async (
        projectId,
        declarationDate
    ) => {
        if (!projectId || !declarationDate) {
            setEmployees([]);
            return [];
        }

        try {
            const normalizedProjectId = Number(projectId);

            // 1. LẤY NHÂN VIÊN THUỘC DỰ ÁN
            const employeeResponse = await ctx.request({
                url: `${PROJECT_EMPLOYEE_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: 10000,
                    fields: ['id', 'idEmployee', 'idProject', 'idTeamLeader', 'isTeamLeader'],
                    appends: ['employee', 'employee.Position', 'employee.skillLevel'],
                    filter: JSON.stringify({
                        $and: [
                            { idProject: { $eq: normalizedProjectId } },
                            { isTeamLeader: { $eq: false } },
                        ],
                    }),
                },
            });

            const projectEmployeeData = employeeResponse?.data?.data || [];

            if (projectEmployeeData.length === 0) {
                setEmployees([]);
                return [];
            }

            // 2. LẤY DANH SÁCH ID NHÂN VIÊN TRONG DỰ ÁN
            const projectEmployeeIds = projectEmployeeData
                .map(item => Number(getRelationId(item.idEmployee)))
                .filter(id => Number.isFinite(id));

            if (projectEmployeeIds.length === 0) {
                setEmployees([]);
                return [];
            }

            // 3. LẤY DỮ LIỆU CHẤM CÔNG THEO NGÀY KHAI BÁO
            const attendanceResponse = await ctx.request({
                url: `${WORKING_HOURS_COLLECTION}:list`,
                method: 'get',
                params: {
                    page: 1,
                    pageSize: 10000,
                    fields: ['id', 'idEmployee', 'workingDate', 'workingHours'],
                    filter: JSON.stringify({
                        $and: [
                            { idEmployee: { $in: projectEmployeeIds } },
                            { workingDate: { $eq: declarationDate } },
                        ],
                    }),
                },
            });

            const attendanceData = attendanceResponse?.data?.data || [];

            // 4. TẠO SET CÁC ID NHÂN VIÊN ĐÃ CHẤM CÔNG
            const attendedEmployeeIds = new Set(
                attendanceData
                    .map(item => Number(getRelationId(item.idEmployee)))
                    .filter(id => Number.isFinite(id))
            );

            // 5. LỌC NHÂN VIÊN THUỘC DỰ ÁN VÀ ĐÃ CHẤM CÔNG
            const employeeList = projectEmployeeData
                .map(item => item.employee)
                .filter(
                    employee =>
                        employee &&
                        attendedEmployeeIds.has(Number(employee.id))
                );

            // 6. KHỬ TRÙNG LẶP DỮ LIỆU NHÂN VIÊN
            const uniqueEmployees = [
                ...new Map(
                    employeeList.map(emp => [Number(emp.id), emp])
                ).values(),
            ];

            setEmployees(uniqueEmployees);
            return uniqueEmployees;

        } catch (error) {
            console.error('Load project employees by attendance error:', error);
            setEmployees([]);
            message.error('Không thể tải danh sách nhân viên đã chấm công.');
            return [];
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
                            10000,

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


            const data =
                response?.data?.data ||
                [];


            setDeclarationStructures(
                data
            );


            return data;

        } catch (error) {

            console.error(
                'Load declaration structures error:',
                error
            );


            setDeclarationStructures(
                []
            );


            return [];

        }

    };


    // =======================================================
    // LOAD DECLARATION DETAIL
    // =======================================================

    const loadDeclarationDetail = async (
        declarationId
    ) => {

        const response =
            await ctx.request({

                url:
                    `${DECLARATION_COLLECTION}:get`,

                method:
                    'get',

                params: {

                    filterByTk:
                        declarationId,

                    appends: [

                        'masterDataApp',

                        'masterDataApp.parent',

                        'boqAreaMapping',

                        'employeeWorkers.employee',

                    ],

                },

            });


        return (
            response?.data?.data ||
            response?.data ||
            null
        );

    };


    // =======================================================
    // LOAD CHILD DECLARATIONS
    // =======================================================

    const loadChildDeclarations = async (
        declarationId
    ) => {

        if (
            !declarationId
        ) {

            return [];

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

                            'declarationDate',

                        ],

                        appends: [

                            'masterDataApp',

                            'employeeWorkers.employee',

                        ],

                        filter:
                            JSON.stringify({

                                parentId: {

                                    $eq:
                                        Number(
                                            declarationId
                                        ),

                                },

                            }),

                    },

                });


            return (
                response?.data?.data ||
                []
            );

        } catch (error) {

            console.error(
                'Load child declarations error:',
                error
            );

            return [];

        }

    };


    // =======================================================
    // LOAD ALL WORKERS OF DECLARATION
    // =======================================================

    const loadDeclarationWorkers = async (
        declarationId
    ) => {

        try {

            const response =
                await ctx.request({

                    url:
                        `${DECLARATION_WORKER_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            10000,

                        fields: [

                            'id',

                            'idConstructionDeclaration',

                            'idEmployee',

                            'actualTotalAmount',

                            'actualWorkHours',

                        ],

                        filter:
                            JSON.stringify({

                                idConstructionDeclaration: {

                                    $eq:
                                        Number(
                                            declarationId
                                        ),

                                },

                            }),

                    },

                });


            return (
                response?.data?.data ||
                []
            );

        } catch (error) {

            console.error(
                'Load declaration workers error:',
                error
            );

            return [];

        }

    };


    // =======================================================
    // INITIAL LOAD FOR EDIT
    // =======================================================

    const loadEditData = async () => {

        if (
            !recordId
        ) {

            message.error(
                'Không tìm thấy ID record khai báo trên URL.'
            );

            setLoading(
                false
            );

            return;

        }


        try {

            setLoading(
                true
            );


            let declaration =
                await loadDeclarationDetail(
                    recordId
                );


            if (
                !declaration
            ) {

                throw new Error(
                    'Không tìm thấy dữ liệu khai báo.'
                );

            }

            setEditRecord(declaration);


            const originalDeclaration =
                declaration;
            const originalDeclarationDate = originalDeclaration?.declarationDate;



            const originalParentId =
                getRelationId(
                    originalDeclaration.parentId
                );


            let childMasterDataId =
                null;


            if (
                originalParentId
            ) {

                childMasterDataId =
                    getRelationId(
                        originalDeclaration.idMasterDataApp
                    ) ||
                    originalDeclaration.masterDataApp?.id ||
                    null;


                if (
                    childMasterDataId
                ) {

                    setEditingChildMasterDataId(
                        Number(
                            childMasterDataId
                        )
                    );

                }


                declaration =
                    await loadDeclarationDetail(
                        originalParentId
                    );

            } else {

                setEditingChildMasterDataId(
                    null
                );

            }


            if (
                !declaration
            ) {

                throw new Error(
                    'Không tìm thấy khai báo hạng mục cha.'
                );

            }


            setParentDeclaration(
                declaration
            );


            setParentDeclarationId(
                declaration.id
            );


            const masterDataId =
                getRelationId(
                    declaration.idMasterDataApp
                ) ||
                declaration.masterDataApp?.id;


            const areaMappingId =
                getRelationId(
                    declaration.idBoqAreaMapping
                ) ||
                declaration.boqAreaMapping?.id;


            let parentMasterData =
                declaration.masterDataApp;


            if (
                !parentMasterData &&
                masterDataId
            ) {

                const masterResponse =
                    await ctx.request({

                        url:
                            `${MASTER_DATA_COLLECTION}:get`,

                        method:
                            'get',

                        params: {

                            filterByTk:
                                Number(
                                    masterDataId
                                ),

                        },

                    });


                parentMasterData =
                    masterResponse?.data?.data ||
                    masterResponse?.data;

            }


            if (
                !parentMasterData
            ) {

                throw new Error(
                    'Không tìm thấy dữ liệu hạng mục.'
                );

            }


            const projectId =
                getRelationId(
                    parentMasterData.idProject
                );


            if (
                !projectId
            ) {

                throw new Error(
                    'Không xác định được dự án của hạng mục.'
                );

            }


            // Lấy ra định dạng ngày YYYY-MM-DD từ record đang edit
            const formattedDeclarationDate = originalDeclarationDate
                ? (typeof originalDeclarationDate.format === 'function'
                    ? originalDeclarationDate.format('YYYY-MM-DD')
                    : originalDeclarationDate)
                : null;

            const [
                loadedProjects,
                loadedParentItems,
                loadedChildren,
                loadedAreas,
                loadedEmployees,
                loadedStructures,
                existingChildren,
            ] = await Promise.all([
                loadProjects(),
                loadParentItems(projectId),
                loadChildItems(masterDataId),
                loadAreas(masterDataId),

                // Cập nhật dòng này: Truyền thêm formattedDeclarationDate
                loadProjectEmployees(projectId, formattedDeclarationDate),

                loadDeclarationStructures(),
                loadChildDeclarations(declaration.id),
            ]);


            setSelectedProject(
                Number(
                    projectId
                )
            );


            setSelectedParentItem(
                Number(
                    masterDataId
                )
            );


            const foundParent =
                (
                    loadedParentItems ||
                    []
                ).find(
                    item =>
                        Number(
                            item.id
                        ) ===
                        Number(
                            masterDataId
                        )
                ) ||
                parentMasterData;


            setSelectedParentRecord(
                foundParent
            );


            const foundArea =
                (
                    loadedAreas ||
                    []
                ).find(
                    item =>
                        Number(
                            item.id
                        ) ===
                        Number(
                            areaMappingId
                        )
                );


            setSelectedArea(
                foundArea ||
                declaration.boqAreaMapping ||
                null
            );


            const declarationMap =
                new Map();


            existingChildren.forEach(
                item => {

                    const currentChildMasterDataId =
                        Number(
                            getRelationId(
                                item.idMasterDataApp
                            )
                        );


                    declarationMap.set(
                        currentChildMasterDataId,
                        item
                    );

                }
            );


            const childrenWithWorkers =
                await Promise.all(

                    existingChildren.map(
                        async item => {

                            const workers =
                                await loadDeclarationWorkers(
                                    item.id
                                );


                            return {

                                ...item,

                                declarationWorkers:
                                    workers,

                            };

                        }
                    )

                );


            const workerMap =
                new Map();


            childrenWithWorkers.forEach(
                item => {

                    const currentChildMasterDataId =
                        Number(
                            getRelationId(
                                item.idMasterDataApp
                            )
                        );


                    workerMap.set(

                        currentChildMasterDataId,

                        item.declarationWorkers ||
                        []

                    );

                }
            );


            let processItems =
                loadedChildren ||
                [];


            if (
                childMasterDataId
            ) {

                processItems =
                    processItems.filter(
                        item =>
                            Number(
                                item.id
                            ) ===
                            Number(
                                childMasterDataId
                            )
                    );

            }


            const rows =
                processItems.map(
                    item => {

                        const existingDeclaration =
                            declarationMap.get(
                                Number(
                                    item.id
                                )
                            );


                        const declarationWorkers =
                            workerMap.get(
                                Number(
                                    item.id
                                )
                            ) ||
                            [];


                        const employeeIds =
                            declarationWorkers
                                .map(
                                    worker =>
                                        Number(
                                            getRelationId(
                                                worker.idEmployee
                                            )
                                        )
                                )
                                .filter(
                                    id =>
                                        !Number.isNaN(
                                            id
                                        )
                                );


                        return {

                            key:
                                item.id,

                            id:
                                item.id,

                            name:
                                item.itemName ||
                                item.title ||
                                '-',

                            masterData:
                                item,

                            processType:
                                item.processType,

                            declarationId:
                                existingDeclaration?.id ||
                                null,

                            existingDeclaration:
                                existingDeclaration ||
                                null,

                            declarationWorkers,

                            employeeIds,

                        };

                    }
                );


            setProcessRows(
                rows
            );

            const declarationDateValue =
                originalDeclarationDate &&
                    dayjs
                    ? dayjs(
                        originalDeclarationDate
                    )
                    : null;


            form.setFieldsValue({

                idProject:
                    Number(
                        projectId
                    ),

                idMasterDataApp:
                    Number(
                        masterDataId
                    ),

                idBoqAreaMapping:
                    Number(
                        areaMappingId
                    ),

                declarationDate:
                    declarationDateValue,

            });

        } catch (error) {

            console.error(
                'Load edit data error:',
                error
            );


            message.error(
                error?.message ||
                'Không thể tải dữ liệu khai báo.'
            );

        } finally {

            setLoading(
                false
            );

        }

    };


    // =======================================================
    // INITIAL LOAD
    // =======================================================

    useEffect(() => {

        loadEditData();

    }, []);


    // =======================================================
    // GET EMPLOYEE
    // =======================================================

    const getEmployeeById = (
        employeeId
    ) =>
        employees.find(
            employee =>
                Number(
                    employee.id
                ) ===
                Number(
                    employeeId
                )
        );


    // =======================================================
    // GET EMPLOYEE SKILL LEVEL ID
    // =======================================================

    const getEmployeeSkillLevelId = (
        employee
    ) => {

        return Number(

            getRelationId(
                employee?.idSkillLevel
            ) ||

            employee?.skillLevel?.id ||

            employee?.skill_level?.id ||

            0

        );

    };


    // =======================================================
    // GET EMPLOYEE TYPE
    // =======================================================

    const getEmployeeType = (
        employee
    ) => {

        const skillLevelId =
            getEmployeeSkillLevelId(
                employee
            );


        if (
            skillLevelId ===
            WORKER_SKILL_LEVEL_ID
        ) {

            return 'WORKER';

        }


        if (
            skillLevelId ===
            HELPER_SKILL_LEVEL_ID
        ) {

            return 'HELPER';

        }


        return null;

    };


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
                            Number(
                                row.id
                            ) !==
                            Number(
                                processId
                            )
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
    // REMOVE EMPLOYEE FROM PROCESS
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
                            Number(
                                row.id
                            ) !==
                            Number(
                                processId
                            )
                        ) {

                            return row;

                        }


                        const updatedEmployeeIds =
                            (
                                row.employeeIds ||
                                []
                            ).filter(
                                id =>
                                    Number(
                                        id
                                    ) !==
                                    Number(
                                        employeeId
                                    )
                            );


                        return {

                            ...row,

                            employeeIds:
                                updatedEmployeeIds,

                        };

                    }
                )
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
                    Number(
                        id
                    )
            )
        );


        setSearchEmployeeText('');

        setEmployeeModalOpen(
            true
        );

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


        setEmployeeModalOpen(
            false
        );


        setEditingProcessId(
            null
        );

    };


    // =======================================================
    // OPEN BULK EMPLOYEE MODAL
    // =======================================================

    const openBulkEmployeeModal = () => {

        setBulkSelectedEmployeeIds(
            []
        );


        setSearchEmployeeText('');

        setBulkEmployeeModalOpen(
            true
        );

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


        setBulkEmployeeModalOpen(
            false
        );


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
                        Number(
                            id
                        )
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
    // UPDATE DECLARATION
    // =======================================================

    const updateDeclaration = async (
        declarationId,
        data
    ) => {

        const response =
            await ctx.request({

                url:
                    `${DECLARATION_COLLECTION}:update?filterByTk=${declarationId}`,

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
    // DELETE DECLARATION
    // =======================================================

    const deleteDeclaration = async (
        declarationId
    ) => {

        await ctx.request({

            url:
                `${DECLARATION_COLLECTION}:destroy?filterByTk=${declarationId}`,

            method:
                'post',

        });

    };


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
    // ALWAYS SAVE actualTotalAmount + actualWorkHours
    // =======================================================

    const createDeclarationWorker = async (
        declarationId,
        employeeId,
        actualTotalAmount = 0,
        actualWorkHours = 0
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

                actualTotalAmount:
                    toNumber(
                        actualTotalAmount
                    ),

                actualWorkHours:
                    toNumber(
                        actualWorkHours
                    ),

            },

        });

    };


    // =======================================================
    // UPDATE DECLARATION WORKER
    // =======================================================

    const updateDeclarationWorker = async (
        workerId,
        data
    ) => {

        await ctx.request({

            url:
                `${DECLARATION_WORKER_COLLECTION}:update?filterByTk=${workerId}`,

            method:
                'post',

            data,

        });

    };


    // =======================================================
    // DELETE DECLARATION WORKER
    // =======================================================

    const deleteDeclarationWorker = async (
        workerId
    ) => {

        await ctx.request({

            url:
                `${DECLARATION_WORKER_COLLECTION}:destroy?filterByTk=${workerId}`,

            method:
                'post',

        });

    };


    // =======================================================
    // SYNC DECLARATION WORKERS
    //
    // ALWAYS:
    //
    // 1. DELETE removed employees
    // 2. UPDATE existing employees:
    //    - actualTotalAmount
    //    - actualWorkHours
    // 3. CREATE new employees:
    //    - actualTotalAmount
    //    - actualWorkHours
    // =======================================================

    const syncDeclarationWorkers = async (
        declarationId,
        existingWorkers,
        employeeAmounts,
        actualWorkHours = 0
    ) => {

        const normalizedEmployeeAmounts =
            (
                employeeAmounts ||
                []
            )
                .map(
                    item => ({

                        employeeId:
                            Number(
                                item.employeeId
                            ),

                        actualTotalAmount:
                            toNumber(
                                item.actualTotalAmount
                            ),

                    })
                )
                .filter(
                    item =>
                        !Number.isNaN(
                            item.employeeId
                        )
                );


        const selectedEmployeeIds =
            normalizedEmployeeAmounts.map(
                item =>
                    item.employeeId
            );


        const employeeAmountMap =
            new Map();


        normalizedEmployeeAmounts.forEach(
            item => {

                employeeAmountMap.set(

                    Number(
                        item.employeeId
                    ),

                    item.actualTotalAmount

                );

            }
        );


        const currentEmployeeIds =
            (
                existingWorkers ||
                []
            )
                .map(
                    worker =>
                        Number(
                            getRelationId(
                                worker.idEmployee
                            )
                        )
                );


        // ===================================================
        // DELETE REMOVED EMPLOYEES
        // ===================================================

        const workersToDelete =
            (
                existingWorkers ||
                []
            ).filter(
                worker => {

                    const employeeId =
                        Number(
                            getRelationId(
                                worker.idEmployee
                            )
                        );


                    return !selectedEmployeeIds.includes(
                        employeeId
                    );

                }
            );


        for (
            const worker of workersToDelete
        ) {

            await deleteDeclarationWorker(
                worker.id
            );

        }


        // ===================================================
        // UPDATE EXISTING EMPLOYEES
        //
        // IMPORTANT:
        // Always update actualWorkHours.
        // This ensures when employee count changes,
        // all remaining employees receive new work hours.
        // ===================================================

        const existingWorkersToUpdate =
            (
                existingWorkers ||
                []
            ).filter(
                worker => {

                    const employeeId =
                        Number(
                            getRelationId(
                                worker.idEmployee
                            )
                        );


                    return selectedEmployeeIds.includes(
                        employeeId
                    );

                }
            );


        for (
            const worker of
            existingWorkersToUpdate
        ) {

            const employeeId =
                Number(
                    getRelationId(
                        worker.idEmployee
                    )
                );


            const actualTotalAmount =
                employeeAmountMap.get(
                    employeeId
                ) ?? 0;


            await updateDeclarationWorker(

                worker.id,

                {

                    actualTotalAmount:
                        toNumber(
                            actualTotalAmount
                        ),

                    actualWorkHours:
                        toNumber(
                            actualWorkHours
                        ),

                }

            );

        }


        // ===================================================
        // CREATE NEW EMPLOYEES
        // ===================================================

        const employeesToCreate =
            normalizedEmployeeAmounts.filter(
                item =>
                    !currentEmployeeIds.includes(
                        item.employeeId
                    )
            );


        for (
            const item of
            employeesToCreate
        ) {

            await createDeclarationWorker(

                declarationId,

                item.employeeId,

                item.actualTotalAmount,

                actualWorkHours

            );

        }

    };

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

                        filter: JSON.stringify({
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
    // SUBMIT EDIT
    // =======================================================

    const handleSubmit = async (
        values
    ) => {

        if (
            !parentDeclarationId
        ) {

            message.error(
                'Không tìm thấy record khai báo cần chỉnh sửa.'
            );

            return;

        }


        if (
            !selectedParentRecord
        ) {

            message.error(
                'Không tìm thấy thông tin hạng mục.'
            );

            return;

        }


        if (
            !selectedArea
        ) {

            message.error(
                'Không tìm thấy thông tin khu vực.'
            );

            return;

        }


        Modal.confirm({

            title:
                'Xác nhận cập nhật',

            content:
                'Hệ thống sẽ cập nhật khai báo và đồng bộ lại danh sách nhân viên, thành tiền và giờ công của từng công đoạn.',

            okText:
                'Xác nhận',

            cancelText:
                'Hủy',

            centered:
                true,

            onOk:
                async () => {

                    try {

                        setLoading(
                            true
                        );


                        const declarationDate =
                            values.declarationDate &&
                                typeof values.declarationDate.format ===
                                'function'
                                ? values.declarationDate.format(
                                    'YYYY-MM-DD'
                                )
                                : null;

                        // ==========================================
                        // CHECK PAYROLL PERIOD
                        // ==========================================

                        console.log("editRecord", editRecord);
                        const lockedPayrollPeriod =
                            await checkPayrollPeriodLocked(
                                editRecord?.declarationDate || declarationDate
                            );


                        if (
                            lockedPayrollPeriod
                        ) {

                            Modal.warning({
                                title:
                                    'Không thể cập nhật khai báo',
                                content:
                                    `Kỳ lương ${lockedPayrollPeriod.name || ''} đã đóng. Bạn không thể cập nhật khai báo. Vui lòng liên hệ với cấp trên để mở lại kỳ lương và tiếp tục cập nhật khai báo.`,
                                cancelText:
                                    'Hủy',
                                centered:
                                    true,
                            });

                            return;

                        }


                        // ==========================================
                        // CALCULATE PARENT
                        // ==========================================

                        const areaQuantity =
                            toNumber(
                                selectedArea?.quantity
                            );


                        const parentConsumptionRatePerUnit =
                            toNumber(
                                selectedParentRecord?.consumptionRatePerUnit
                            );


                        const parentActualConsumptionRate =
                            areaQuantity *
                            parentConsumptionRatePerUnit;


                        const parentUnitPrice =
                            toNumber(
                                selectedParentRecord?.unitPrice
                            );


                        const parentTotalAmount =
                            parentUnitPrice *
                            parentActualConsumptionRate


                        // ==========================================
                        // UPDATE PARENT DECLARATION
                        // ==========================================

                        await updateDeclaration(

                            parentDeclarationId,

                            {

                                idMasterDataApp:
                                    Number(
                                        selectedParentItem
                                    ),

                                idBoqAreaMapping:
                                    Number(
                                        selectedArea.id
                                    ),

                                declarationType:
                                    DECLARATION_TYPE,

                                actualConsumptionRate:
                                    parentActualConsumptionRate,

                                totalAmount:
                                    parentTotalAmount,

                                // declarationDate,

                            }

                        );


                        // ==========================================
                        // PROCESS CHILD DECLARATIONS
                        // ==========================================

                        for (
                            const row of processRows
                        ) {

                            const employeeIds =
                                (
                                    row.employeeIds ||
                                    []
                                ).map(
                                    id =>
                                        Number(
                                            id
                                        )
                                )
                                    .filter(
                                        id =>
                                            !Number.isNaN(
                                                id
                                            )
                                    );


                            const employeeCount =
                                employeeIds.length;


                            // ======================================
                            // NO EMPLOYEE
                            // ======================================

                            if (
                                employeeCount === 0
                            ) {

                                if (
                                    row.declarationId
                                ) {

                                    await syncDeclarationWorkers(

                                        row.declarationId,

                                        row.declarationWorkers ||
                                        [],

                                        [],

                                        0

                                    );

                                }


                                continue;

                            }


                            // ======================================
                            // GET SELECTED EMPLOYEES
                            // ======================================

                            const selectedEmployees =
                                employeeIds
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
                                selectedEmployees.length !==
                                employeeIds.length
                            ) {

                                throw new Error(
                                    `Không tìm thấy đầy đủ thông tin nhân viên của công đoạn "${row.name}".`
                                );

                            }


                            // ======================================
                            // CLASSIFY WORKER / HELPER
                            // ======================================

                            const workerEmployees =
                                selectedEmployees.filter(
                                    employee =>
                                        getEmployeeType(
                                            employee
                                        ) === 'WORKER'
                                );


                            const helperEmployees =
                                selectedEmployees.filter(
                                    employee =>
                                        getEmployeeType(
                                            employee
                                        ) === 'HELPER'
                                );


                            const workerCount =
                                workerEmployees.length;


                            const helperCount =
                                helperEmployees.length;


                            // ======================================
                            // CHILD CALCULATION
                            // ======================================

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


                            // ======================================
                            // CALCULATE WORKING HOURS
                            //
                            // Total work hours of process
                            // divided equally to selected employees.
                            // ======================================

                            const workingHours =
                                employeeCount > 0
                                    ? childActualConsumptionRate /
                                    employeeCount
                                    : 0;


                            // ======================================
                            // EACH EMPLOYEE WORK HOURS
                            // ======================================

                            const actualWorkHours =
                                workingHours;



                            // ======================================
                            // FIND DECLARATION STRUCTURE
                            // ======================================

                            const declarationStructure =
                                (
                                    declarationStructures ||
                                    []
                                ).find(
                                    item => {

                                        const structureWorkerCount =
                                            toNumber(
                                                item.workerCount
                                            );


                                        const structureHelperCount =
                                            toNumber(
                                                item.helperCount
                                            );


                                        return (

                                            structureWorkerCount ===
                                            workerCount &&

                                            structureHelperCount ===
                                            helperCount

                                        );

                                    }
                                );


                            // ======================================
                            // EMPLOYEE AMOUNT RESULT
                            // ======================================

                            const employeeAmounts =
                                [];


                            // ======================================
                            // CASE 1:
                            // STRUCTURE EXISTS
                            // ======================================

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





                                // ==================================
                                // CALCULATE WORKERS
                                // ==================================

                                workerEmployees.forEach(
                                    employee => {

                                        const actualTotalAmount =
                                            childTotalAmount *
                                            workerPercent;


                                        employeeAmounts.push({

                                            employeeId:
                                                Number(
                                                    employee.id
                                                ),

                                            actualTotalAmount,

                                        });

                                    }
                                );


                                // ==================================
                                // CALCULATE HELPERS
                                // ==================================

                                helperEmployees.forEach(
                                    employee => {

                                        const actualTotalAmount =
                                            childTotalAmount *
                                            helperPercent;


                                        employeeAmounts.push({

                                            employeeId:
                                                Number(
                                                    employee.id
                                                ),

                                            actualTotalAmount,

                                        });

                                    }
                                );


                                // ==================================
                                // OTHER EMPLOYEE TYPE
                                // ==================================

                                selectedEmployees.forEach(
                                    employee => {

                                        const employeeId =
                                            Number(
                                                employee.id
                                            );


                                        const exists =
                                            employeeAmounts.some(
                                                item =>
                                                    Number(
                                                        item.employeeId
                                                    ) ===
                                                    employeeId
                                            );


                                        if (
                                            !exists
                                        ) {

                                            employeeAmounts.push({

                                                employeeId,

                                                actualTotalAmount:
                                                    0,

                                            });

                                        }

                                    }
                                );

                            } else {

                                // ==================================
                                // CASE 2:
                                // NO DECLARATION STRUCTURE
                                //
                                // DIVIDE EQUALLY
                                // ==================================

                                const defaultActualTotalAmount =
                                    employeeCount > 0
                                        ? childTotalAmount /
                                        employeeCount
                                        : 0;


                                selectedEmployees.forEach(
                                    employee => {

                                        employeeAmounts.push({

                                            employeeId:
                                                Number(
                                                    employee.id
                                                ),

                                            actualTotalAmount:
                                                defaultActualTotalAmount,

                                        });

                                    }
                                );

                            }


                            let childDeclarationId =
                                row.declarationId;


                            // ======================================
                            // UPDATE EXISTING CHILD
                            // ======================================

                            if (
                                childDeclarationId
                            ) {

                                await updateDeclaration(

                                    childDeclarationId,

                                    {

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
                                                selectedArea.id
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

                                    }

                                );

                            } else {

                                // ==================================
                                // CREATE CHILD
                                // ==================================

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
                                                selectedArea.id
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

                                    });


                                childDeclarationId =
                                    childDeclaration?.id;


                                if (
                                    !childDeclarationId
                                ) {

                                    throw new Error(
                                        `Không thể tạo công đoạn "${row.name}".`
                                    );

                                }

                            }


                            // ======================================
                            // SYNC EMPLOYEES
                            //
                            // ALWAYS:
                            //
                            // - DELETE REMOVED EMPLOYEE
                            // - UPDATE actualTotalAmount
                            // - UPDATE actualWorkHours
                            // - CREATE NEW EMPLOYEE
                            // ======================================

                            await syncDeclarationWorkers(

                                childDeclarationId,

                                row.declarationWorkers ||
                                [],

                                employeeAmounts,

                                actualWorkHours

                            );

                        }


                        // ==========================================
                        // DELETE REMOVED PROCESS DECLARATIONS
                        // ==========================================

                        if (
                            deletedDeclarations &&
                            deletedDeclarations.length > 0
                        ) {

                            for (
                                const item of deletedDeclarations
                            ) {

                                if (
                                    item.declarationId
                                ) {

                                    const workers =
                                        item.declarationWorkers &&
                                            item.declarationWorkers.length > 0
                                            ? item.declarationWorkers
                                            : await loadDeclarationWorkers(
                                                item.declarationId
                                            );


                                    for (
                                        const worker of workers
                                    ) {

                                        await deleteDeclarationWorker(
                                            worker.id
                                        );

                                    }


                                    await deleteDeclaration(
                                        item.declarationId
                                    );

                                }

                            }

                        }


                        message.success(
                            'Cập nhật khai báo thi công thành công.'
                        );


                        setTimeout(
                            () => {

                                ctx.view.close();

                            },
                            500
                        );

                    } catch (error) {

                        console.error(
                            'Update declaration error:',
                            error
                        );


                        message.error(
                            error?.message ||
                            'Cập nhật khai báo thất bại.'
                        );

                    } finally {

                        setLoading(
                            false
                        );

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


    const parentItemOptions =
        parentItems.map(
            item => ({

                value:
                    item.id,

                label:
                    `${item.itemName || '-'}${item.boqCode
                        ? ` (BOQ: ${item.boqCode})`
                        : ''
                    }`,

            })
        );


    const areaSelectOptions =
        areaOptions.map(
            item => {

                const areaName =
                    item.area?.fullName ||
                    item.area?.name ||
                    item.idArea ||
                    '-';


                return {

                    value:
                        item.id,

                    label:
                        areaName,

                };

            }
        );


    // =======================================================
    // SALARY VALUE
    // =======================================================

    const salaryValue =
        selectedParentRecord?.unitPrice ??
        null;


    // =======================================================
    // DELETE PROCESS ROW
    // =======================================================

    const deleteProcessRow = (processId) => {
        const targetRow = processRows.find(
            row => Number(row.id) === Number(processId)
        );

        if (targetRow && targetRow.declarationId) {
            setDeletedDeclarations(previous => [
                ...previous,
                {
                    declarationId: targetRow.declarationId,
                    declarationWorkers: targetRow.declarationWorkers || [],
                },
            ]);
        }

        setProcessRows(previous =>
            previous.filter(
                row =>
                    Number(row.id) !== Number(processId)
            )
        );

        message.success('Đã xóa công đoạn khỏi danh sách.');
    };


    // =======================================================
    // FILTER EMPLOYEES BY CODE & NAME
    // =======================================================

    const normalizeText = (str) => {
        if (!str) return '';
        return str
            .toString()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/Đ/g, 'D')
            .toLowerCase();
    };

    const filteredEmployees = useMemo(() => {
        if (!employees || !Array.isArray(employees)) return [];
        const keyword = searchEmployeeText.trim();

        if (!keyword) {
            return employees;
        }

        const normalizedKeyword = normalizeText(keyword);

        return employees.filter(emp => {
            const empCode = normalizeText(emp?.code || '');
            const empName = normalizeText(emp?.name || emp?.fullName || '');

            return empCode.includes(normalizedKeyword) || empName.includes(normalizedKeyword);
        });
    }, [employees, searchEmployeeText]);


    // =======================================================
    // PROCESS COLUMNS
    // =======================================================

    const processColumns = [

        {

            title:
                'Tên công đoạn',

            dataIndex:
                'name',

            key:
                'name',

            width:
                150,

            fixed: 'left',

            render: (
                value,
                record
            ) => (

                <Typography.Text
                    strong
                >

                    {
                        record.processType?.name ||
                        value ||
                        '-'
                    }

                </Typography.Text>

            ),

        },


        {

            title:
                'Nhân viên thực hiện',

            dataIndex:
                'employeeIds',

            key:
                'employeeIds',

            render: (
                employeeIds,
                record
            ) => {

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
                            selectedEmployees.map(
                                employee => (

                                    <Tag
                                        color="blue"
                                        key={
                                            employee.id
                                        }
                                        closable={true}
                                        closeIcon={
                                            <CloseOutlined style={{
                                                color: '#dc2626',
                                            }} />
                                        }
                                        onClose={(event) => {

                                            event.preventDefault();

                                            event.stopPropagation();

                                            removeEmployeeFromProcess(

                                                record.id,

                                                employee.id

                                            )

                                        }}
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

            title:
                'Thao tác',

            key:
                'action',

            width:
                180,
            align: 'center',

            fixed:
                'right',

            render: (
                _,
                record
            ) => {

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
                        align='center'
                        justify='center'
                    >

                        <Tooltip
                            title="Thêm nhân viên thực hiện"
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
                            title="Copy nhân viên thực hiện"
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
                                    if (!isCopied) {
                                        copyEmployees(record);
                                    } else {
                                        setCopiedFromProcessId(null);
                                        setCopiedEmployeeIds([]);
                                    }
                                }}
                            />

                        </Tooltip>


                        {
                            copiedEmployeeIds.length > 0 &&
                            !isCopied &&
                            (
                                <Tooltip
                                    title="Paste nhân viên thực hiện"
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

    ];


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

            render: (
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

            render: (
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

            render: (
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

        onChange: (
            keys
        ) => {

            const normalizedKeys =
                keys.map(
                    key =>
                        Number(
                            key
                        )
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


        getCheckboxProps: (
            record
        ) => ({

            disabled:
                !selectedEmployeeIds.includes(
                    Number(
                        record.id
                    )
                ) &&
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


        onChange: (
            keys
        ) => {

            const normalizedKeys =
                keys.map(
                    key =>
                        Number(
                            key
                        )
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


        getCheckboxProps: (
            record
        ) => ({

            disabled:
                !bulkSelectedEmployeeIds.includes(
                    Number(
                        record.id
                    )
                ) &&
                bulkSelectedEmployeeIds.length >=
                MAX_EMPLOYEES_PER_PROCESS,

        }),

    };


    const handleCancel = () => {

        setEmployeeModalOpen(
            false
        );

        setEditingProcessId(
            null
        );

        setBulkEmployeeModalOpen(
            false
        );

        setBulkSelectedEmployeeIds(
            []
        );

        ctx?.view?.close?.();

    };


    // =======================================================
    // RENDER
    // =======================================================

    return (

        <div
            style={{
                width:
                    '100%',

                paddingBottom:
                    16,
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
                >

                    <div
                        style={{
                            display:
                                'grid',

                            gridTemplateColumns:
                                'repeat(2, minmax(0, 1fr))',

                            gap:
                                16,

                            marginBottom:
                                8,

                        }}
                    >

                        <Form.Item
                            label="Dự án"
                            name="idProject"
                        >

                            <Select
                                disabled
                                options={
                                    projectOptions
                                }
                            />

                        </Form.Item>


                        <Form.Item
                            label="Ngày khai báo"
                            name="declarationDate"
                            extra="Là ngày ghi nhận khai báo chính thức"
                            rules={[

                                {

                                    required:
                                        true,

                                    message:
                                        'Vui lòng chọn ngày khai báo.',

                                },

                            ]}
                        >

                            <DatePicker
                                style={{ width: '100%' }}
                                format="DD/MM/YYYY"
                                disabledDate={(current) =>
                                    current && current > dayjs().endOf('day')
                                }
                                onChange={async (date) => {
                                    const formattedDate = date ? date.format('YYYY-MM-DD') : null;

                                    // Reset lựa chọn nhân viên trên các công đoạn
                                    setSelectedEmployeeIds([]);
                                    setBulkSelectedEmployeeIds([]);

                                    if (selectedProject && formattedDate) {
                                        await loadProjectEmployees(selectedProject, formattedDate);
                                    } else {
                                        setEmployees([]);
                                    }
                                }}
                            />

                        </Form.Item>

                    </div>


                    <div
                        style={{
                            display:
                                'grid',

                            gridTemplateColumns:
                                'repeat(2, minmax(0, 1fr))',

                            gap:
                                16,

                            marginBottom:
                                8,

                        }}
                    >

                        <Form.Item
                            label="Hạng mục"
                            name="idMasterDataApp"
                        >

                            <Select
                                disabled
                                options={
                                    parentItemOptions
                                }
                            />

                        </Form.Item>


                        <Form.Item
                            label="Khu vực"
                            name="idBoqAreaMapping"
                        >

                            <Select
                                disabled
                                options={
                                    areaSelectOptions
                                }
                            />

                        </Form.Item>

                    </div>


                    <div
                        style={{
                            display:
                                'grid',

                            gridTemplateColumns:
                                'repeat(5, minmax(0, 1fr))',

                            gap:
                                16,

                            padding:
                                16,

                            marginBottom:
                                16,

                            border:
                                '1px solid #f0f0f0',

                            borderRadius:
                                8,

                            background:
                                '#fafafa',

                        }}
                    >

                        <div>

                            <Typography.Text
                                type="secondary"
                            >
                                Mã BOQ
                            </Typography.Text>

                            <div>

                                <Typography.Text
                                    strong
                                >

                                    {
                                        selectedParentRecord?.boqCode ||
                                        '-'
                                    }

                                </Typography.Text>

                            </div>

                        </div>


                        <div>

                            <Typography.Text
                                type="secondary"
                            >
                                Đơn vị
                            </Typography.Text>

                            <div>

                                <Typography.Text
                                    strong
                                >

                                    {
                                        selectedParentRecord?.unit ||
                                        '-'
                                    }

                                </Typography.Text>

                            </div>

                        </div>


                        <div>

                            <Typography.Text
                                type="secondary"
                            >
                                Số lượng
                            </Typography.Text>

                            <div>

                                <Typography.Text
                                    strong
                                >

                                    {
                                        formatNumber(
                                            selectedParentRecord?.quantity
                                        )
                                    }

                                </Typography.Text>

                            </div>

                        </div>


                        <div>

                            <Typography.Text
                                type="secondary"
                            >
                                Số lượng hoàn thành
                            </Typography.Text>

                            <div>

                                <Typography.Text
                                    strong
                                >

                                    {
                                        formatNumber(
                                            selectedArea?.quantity
                                        )
                                    }

                                </Typography.Text>

                            </div>

                        </div>


                        <div>

                            <Typography.Text
                                type="secondary"
                            >
                                Đơn giá (VNĐ)
                            </Typography.Text>

                            <div>

                                <Typography.Text
                                    strong
                                >

                                    {
                                        formatNumber(
                                            salaryValue
                                        )
                                    }

                                </Typography.Text>

                            </div>

                        </div>

                    </div>

                    <Card
                        size="small"
                        style={{
                            marginBottom:
                                16,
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
                                    Điều chỉnh số lượng nhân viên theo từng công đoạn.
                                </Typography.Text>

                            </Flex>

                        }
                        extra={

                            processRows.length > 0 && (
                                <Button
                                    type="primary"
                                    icon={
                                        <UserOutlined />
                                    }
                                    onClick={
                                        openBulkEmployeeModal
                                    }
                                    style={{
                                        margin: '10px 0'
                                    }}
                                >
                                    Chọn nhân viên thực hiện
                                </Button>
                            )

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
                                x:
                                    1000,
                            }}
                        />
                    </Card>





                    <Flex
                        justify="end"
                        style={{
                            marginTop:
                                20,
                        }}
                        gap={8}
                    >
                        <Button
                            onClick={handleCancel}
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


                <Modal
                    open={
                        employeeModalOpen
                    }
                    title="Chọn nhân viên thực hiện"
                    width={
                        850
                    }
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
                        Chọn nhân viên cho
                        mỗi công đoạn.
                    </Typography.Text>


                    <Flex
                        gap={12}
                        style={{
                            marginBottom: 16,
                        }}
                        align="center"
                        wrap="wrap"
                    >
                        <Input
                            placeholder="Tìm theo mã hoặc tên nhân viên..."
                            value={searchEmployeeText}
                            onChange={e =>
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

                {/* ============================================== */}
                {/* MODAL ÁP DỤNG NHÂN VIÊN CHO TẤT CẢ */}
                {/* ============================================== */}

                <Modal
                    open={
                        bulkEmployeeModalOpen
                    }
                    title="Thêm nhân viên thực hiện"
                    width={
                        850
                    }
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
                            marginBottom: 16,
                        }}
                        align="center"
                        wrap="wrap"
                    >
                        <Input
                            placeholder="Tìm theo mã hoặc tên nhân viên..."
                            value={searchEmployeeText}
                            onChange={e =>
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