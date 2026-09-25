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
    DeleteOutlined,
} = antdIcons;


// =========================================================
// REACT
// =========================================================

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
// COLLECTIONS
// =========================================================

const PROJECT_COLLECTION =
    'MD_Project';

const AREA_COLLECTION =
    'PUN_Areas';

const MASTER_DATA_COLLECTION =
    'PUN_Master_Data_App';

const PROJECT_EMPLOYEE_COLLECTION =
    'PUN_Employee_MDProjects';

const EXECUTION_PLAN_COLLECTION =
    'PUN_Execution_Plans';

const EXECUTION_PLAN_ASSIGNEE_COLLECTION =
    'PUN_Execution_Plan_Assignee';

const EXECUTION_PLAN_ITEM_COLLECTION =
    'PUN_Execution_Plan_Items';

const EXECUTION_PLAN_PARTICIPANT_COLLECTION =
    'PUN_Execution_Plan_Participants';


// =========================================================
// CONSTANTS
// =========================================================

const PAGE_SIZE =
    10000;

const MAX_PARTICIPANTS_PER_ITEM =
    100;


// =========================================================
// CURRENT RECORD ID
// =========================================================

const getExecutionPlanIdFromUrl =
    () => {

        try {

            const pathname =
                window.location?.pathname ||
                '';


            const match =
                pathname.match(
                    /filterbytk\/([^/?#]+)/i
                );


            if (
                match &&
                match[1]
            ) {

                return match[1];

            }


            // =================================================
            // FALLBACK
            // =================================================

            const search =
                window.location?.search ||
                '';


            const params =
                new URLSearchParams(
                    search
                );


            return (
                params.get(
                    'filterbytk'
                ) ||
                params.get(
                    'id'
                ) ||
                null
            );

        } catch (
        error
        ) {

            console.error(
                '[Execution Plans] Get record ID error:',
                error
            );

            return null;

        }

    };


const EXECUTION_PLAN_ID =
    getExecutionPlanIdFromUrl();


// =========================================================
// HELPERS
// =========================================================

const getResponseData =
    (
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
            Array.isArray(
                data?.data
            )
        ) {

            return data.data;

        }


        return [];

    };


const getResponseRecord =
    (
        response
    ) => {

        const data =
            response?.data?.data ||
            response?.data ||
            null;


        if (
            Array.isArray(data)
        ) {

            return (
                data[0] ||
                null
            );

        }


        return data;

    };


const isSameId =
    (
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


const normalizeId =
    (
        value
    ) => {

        if (
            value === null ||
            value === undefined
        ) {

            return null;

        }


        return String(
            value
        );

    };


const uniqueIds =
    (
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


const getProjectName =
    (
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


const getEmployeeName =
    (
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

            `Nhân viên #${employeeData?.id ||
            employee?.id
            }`

        );

    };


const getEmployeeCode =
    (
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


const getPositionName =
    (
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


const getSkillLevelName =
    (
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


// =========================================================
// COMPONENT
// =========================================================

const App = () => {

    // =======================================================
    // FORM
    // =======================================================

    const [
        form
    ] = Form.useForm();


    // =======================================================
    // GENERAL STATE
    // =======================================================

    const [
        loading,
        setLoading
    ] = useState(true);


    const [
        initialLoading,
        setInitialLoading
    ] = useState(true);


    const [
        projectLoading,
        setProjectLoading
    ] = useState(false);


    const [
        areaLoading,
        setAreaLoading
    ] = useState(false);


    const [
        masterDataLoading,
        setMasterDataLoading
    ] = useState(false);


    const [
        employeeLoading,
        setEmployeeLoading
    ] = useState(false);


    // =======================================================
    // DATA
    // =======================================================

    const [
        projects,
        setProjects
    ] = useState([]);


    const [
        areas,
        setAreas
    ] = useState([]);


    const [
        masterDataItems,
        setMasterDataItems
    ] = useState([]);


    const [
        projectEmployees,
        setProjectEmployees
    ] = useState([]);


    const [
        participantEmployees,
        setParticipantEmployees
    ] = useState([]);


    // =======================================================
    // SELECTED
    // =======================================================

    const [
        selectedProjectId,
        setSelectedProjectId
    ] = useState(null);


    const [
        selectedAreaId,
        setSelectedAreaId
    ] = useState(null);


    // =======================================================
    // EXISTING PLAN
    // =======================================================

    const [
        existingPlan,
        setExistingPlan
    ] = useState(null);


    const [
        existingPlanItems,
        setExistingPlanItems
    ] = useState([]);


    const [
        existingAssignees,
        setExistingAssignees
    ] = useState([]);


    const [
        existingParticipants,
        setExistingParticipants
    ] = useState([]);


    // =======================================================
    // SELECTED TABLE ROWS
    // =======================================================

    const [
        selectedItemIds,
        setSelectedItemIds
    ] = useState([]);


    // =======================================================
    // PARTICIPANTS
    // =======================================================

    const [
        itemParticipants,
        setItemParticipants
    ] = useState({});


    // =======================================================
    // ASSIGNEES
    // =======================================================

    const [
        assigneeIds,
        setAssigneeIds
    ] = useState([]);


    // =======================================================
    // EMPLOYEE MODAL
    // =======================================================

    const [
        employeeModalOpen,
        setEmployeeModalOpen
    ] = useState(false);


    const [
        employeeModalItemId,
        setEmployeeModalItemId
    ] = useState(null);


    const [
        employeeModalTargetItemIds,
        setEmployeeModalTargetItemIds
    ] = useState([]);


    const [
        employeeModalMode,
        setEmployeeModalMode
    ] = useState('SINGLE');


    const [
        employeeModalSelectedIds,
        setEmployeeModalSelectedIds
    ] = useState([]);


    // =======================================================
    // COPY / PASTE
    // =======================================================

    const [
        copiedEmployeeIds,
        setCopiedEmployeeIds
    ] = useState([]);


    const [
        copiedFromItemId,
        setCopiedFromItemId
    ] = useState(null);


    // =======================================================
    // LOAD PROJECTS
    // =======================================================

    const loadProjects =
        async () => {

            try {

                setProjectLoading(true);


                const response =
                    await ctx.request({

                        url:
                            `${PROJECT_COLLECTION}:list`,

                        method:
                            'get',

                        params: {

                            page:
                                1,

                            pageSize:
                                PAGE_SIZE,

                            fields: [
                                'id',
                                'Name',
                                'Project_definition',
                            ],

                        },

                    });


                setProjects(
                    getResponseData(
                        response
                    )
                );

            } catch (
            error
            ) {

                console.error(
                    '[Execution Plans] Load projects error:',
                    error
                );


                message.error(
                    'Không thể tải danh sách dự án.'
                );

            } finally {

                setProjectLoading(false);

            }

        };


    // =======================================================
    // LOAD AREAS
    // =======================================================

    const loadAreas =
        async (
            projectId
        ) => {

            if (
                !projectId
            ) {

                setAreas([]);

                return;

            }


            try {

                setAreaLoading(true);


                const response =
                    await ctx.request({

                        url:
                            `${AREA_COLLECTION}:list`,

                        method:
                            'get',

                        params: {

                            page:
                                1,

                            pageSize:
                                PAGE_SIZE,

                            fields: [
                                'id',
                                'f_IDProject',
                                'fullName',
                            ],

                            filter: {

                                f_IDProject: {

                                    $eq:
                                        projectId,

                                },

                            },

                        },

                    });


                setAreas(
                    getResponseData(
                        response
                    )
                );

            } catch (
            error
            ) {

                console.error(
                    '[Execution Plans] Load areas error:',
                    error
                );


                message.error(
                    'Không thể tải danh sách khu vực.'
                );

            } finally {

                setAreaLoading(false);

            }

        };


    // =======================================================
    // LOAD PROJECT EMPLOYEES
    // =======================================================

    const loadProjectEmployees =
        async (
            projectId
        ) => {

            if (
                !projectId
            ) {

                setProjectEmployees([]);

                return [];

            }


            try {

                setEmployeeLoading(true);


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

                            filter: JSON.stringify({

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


                const records =
                    getResponseData(
                        response
                    );


                setProjectEmployees(
                    records
                );


                return records;

            } catch (
            error
            ) {

                console.error(
                    '[Execution Plans] Load project employees error:',
                    error
                );


                message.error(
                    'Không thể tải danh sách đội thi công.'
                );


                return [];

            } finally {

                setEmployeeLoading(false);

            }

        };


    // =======================================================
    // LOAD EXECUTION PLAN
    // =======================================================

    const loadExecutionPlan =
        async () => {

            if (
                !EXECUTION_PLAN_ID
            ) {

                throw new Error(
                    'Không xác định được ID kế hoạch cần chỉnh sửa.'
                );

            }


            const response =
                await ctx.request({

                    url:
                        `${EXECUTION_PLAN_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            1,

                        fields: [
                            'id',
                            'idProject',
                            'idArea',
                            'startDate',
                            'endDate',
                        ],

                        filter: JSON.stringify({

                            id: {
                                $eq:
                                    EXECUTION_PLAN_ID,
                            },

                        }),

                    },

                });


            const records =
                getResponseData(
                    response
                );


            const plan =
                records[0];


            if (
                !plan
            ) {

                throw new Error(
                    `Không tìm thấy kế hoạch #${EXECUTION_PLAN_ID}.`
                );

            }


            setExistingPlan(
                plan
            );


            return plan;

        };


    // =======================================================
    // LOAD EXISTING ASSIGNEES
    // =======================================================

    const loadExistingAssignees =
        async (
            executionPlanId
        ) => {

            const response =
                await ctx.request({

                    url:
                        `${EXECUTION_PLAN_ASSIGNEE_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            PAGE_SIZE,

                        fields: [
                            'id',
                            'idEmployee',
                            'idExecutionPlan',
                        ],

                        filter: JSON.stringify({

                            idExecutionPlan: {

                                $eq:
                                    executionPlanId,

                            },

                        }),

                    },

                });


            const records =
                getResponseData(
                    response
                );


            setExistingAssignees(
                records
            );


            const ids =
                uniqueIds(
                    records.map(
                        record =>
                            record.idEmployee
                    )
                );


            setAssigneeIds(
                ids
            );


            return records;

        };


    // =======================================================
    // LOAD EXISTING PLAN ITEMS
    // =======================================================

    const loadExistingPlanItems =
        async (
            executionPlanId
        ) => {

            const response =
                await ctx.request({

                    url:
                        `${EXECUTION_PLAN_ITEM_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            PAGE_SIZE,

                        fields: [
                            'id',
                            'idMasterDataApp',
                            'idExecutionPlan',
                            'plannedQuantity',
                        ],

                        filter: JSON.stringify({

                            idExecutionPlan: {

                                $eq:
                                    executionPlanId,

                            },

                        }),

                    },

                });


            const records =
                getResponseData(
                    response
                );


            setExistingPlanItems(
                records
            );


            const masterDataIds =
                uniqueIds(
                    records.map(
                        record =>
                            record.idMasterDataApp
                    )
                );


            setSelectedItemIds(
                masterDataIds
            );


            return records;

        };


    // =======================================================
    // LOAD EXISTING PARTICIPANTS
    // =======================================================

    const loadExistingParticipants =
        async (
            executionPlanItemIds
        ) => {

            const ids =
                uniqueIds(
                    executionPlanItemIds
                );


            if (
                ids.length === 0
            ) {

                setExistingParticipants([]);

                return [];

            }


            const response =
                await ctx.request({

                    url:
                        `${EXECUTION_PLAN_PARTICIPANT_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            PAGE_SIZE,

                        fields: [
                            'id',
                            'idEmployee',
                            'idExecutionPlanItem',
                        ],

                        filter: JSON.stringify({

                            idExecutionPlanItem: {

                                $in:
                                    ids,

                            },

                        }),

                    },

                });


            const records =
                getResponseData(
                    response
                );


            setExistingParticipants(
                records
            );


            return records;

        };


    // =======================================================
    // BUILD PARTICIPANT MAP
    // =======================================================

    const buildParticipantMap =
        (
            participants = [],
            planItems = []
        ) => {

            const map = {};


            planItems.forEach(
                item => {

                    const masterDataId =
                        normalizeId(
                            item.idMasterDataApp
                        );


                    if (
                        !masterDataId
                    ) {

                        return;

                    }


                    const participantIds =
                        participants

                            .filter(
                                participant =>

                                    isSameId(
                                        participant.idExecutionPlanItem,
                                        item.id
                                    )
                            )

                            .map(
                                participant =>
                                    participant.idEmployee
                            );


                    map[masterDataId] =
                        uniqueIds(
                            participantIds
                        )
                            .slice(
                                0,
                                MAX_PARTICIPANTS_PER_ITEM
                            );

                }
            );


            return map;

        };


    // =======================================================
    // LOAD MASTER DATA
    //
    // EDIT: Chỉ load các Hạng mục đã chọn thuộc Kế hoạch hiện tại
    // =======================================================

    const loadMasterData =
        async (
            projectId,
            areaId,
            currentPlanItemRecords = []
        ) => {

            if (
                !projectId
            ) {

                setMasterDataItems([]);

                return [];

            }


            try {

                setMasterDataLoading(true);


                const currentPlanItemMasterDataIds = uniqueIds(
                    currentPlanItemRecords.map(item => item.idMasterDataApp)
                );


                if (currentPlanItemMasterDataIds.length === 0) {

                    setMasterDataItems([]);

                    return [];

                }


                const masterResponse =
                    await ctx.request({

                        url:
                            `${MASTER_DATA_COLLECTION}:list`,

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
                                'projectCode',
                                'itemCode',
                                'itemName',
                                'quantity',
                                'unit',
                                'area',
                                'productGroup',
                                'boqCode',
                                'weightRatio',
                                'idProcessType',
                                'processType',
                                'boqLine',
                                'boqCategory',
                                'plantCode',
                            ],

                            filter: JSON.stringify({

                                $and: [

                                    {
                                        idProject: {
                                            $eq:
                                                projectId,
                                        },
                                    },

                                    {
                                        id: {
                                            $in:
                                                currentPlanItemMasterDataIds,
                                        },
                                    },

                                ],

                            }),

                        },

                    });


                const allMasterData =
                    getResponseData(
                        masterResponse
                    );


                const filtered =
                    allMasterData.filter(
                        item => {

                            const masterDataId =
                                normalizeId(
                                    item.id
                                );


                            if (
                                !masterDataId
                            ) {

                                return false;

                            }


                            return currentPlanItemMasterDataIds.includes(
                                masterDataId
                            );

                        }
                    );


                setMasterDataItems(
                    filtered
                );


                return filtered;

            } catch (
            error
            ) {

                console.error(
                    '[Execution Plans] Load master data error:',
                    error
                );


                message.error(
                    'Không thể tải danh sách hạng mục.'
                );


                return [];

            } finally {

                setMasterDataLoading(false);

            }

        };


    // =======================================================
    // INITIAL LOAD - EDIT
    // =======================================================

    useEffect(
        () => {

            let cancelled =
                false;


            const initialize =
                async () => {

                    try {

                        setInitialLoading(
                            true
                        );


                        setLoading(
                            true
                        );


                        if (
                            !EXECUTION_PLAN_ID
                        ) {

                            throw new Error(
                                'Không xác định được ID kế hoạch cần chỉnh sửa.'
                            );

                        }


                        const projectsResponse =
                            await ctx.request({

                                url:
                                    `${PROJECT_COLLECTION}:list`,

                                method:
                                    'get',

                                params: {

                                    page:
                                        1,

                                    pageSize:
                                        PAGE_SIZE,

                                    fields: [
                                        'id',
                                        'Name',
                                        'Project_definition',
                                    ],

                                },

                            });


                        const loadedProjects =
                            getResponseData(
                                projectsResponse
                            );


                        if (
                            cancelled
                        ) {

                            return;

                        }


                        setProjects(
                            loadedProjects
                        );


                        const plan =
                            await loadExecutionPlan();


                        if (
                            cancelled
                        ) {

                            return;

                        }


                        const projectId =
                            plan.idProject;


                        const areaId =
                            plan.idArea;


                        setSelectedProjectId(
                            projectId
                        );


                        setSelectedAreaId(
                            areaId
                        );


                        const areasResponse =
                            await ctx.request({

                                url:
                                    `${AREA_COLLECTION}:list`,

                                method:
                                    'get',

                                params: {

                                    page:
                                        1,

                                    pageSize:
                                        PAGE_SIZE,

                                    fields: [
                                        'id',
                                        'f_IDProject',
                                        'fullName',
                                    ],

                                    filter: {

                                        f_IDProject: {

                                            $eq:
                                                projectId,

                                        },

                                    },

                                },

                            });


                        if (
                            cancelled
                        ) {

                            return;

                        }


                        setAreas(
                            getResponseData(
                                areasResponse
                            )
                        );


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

                                    filter: JSON.stringify({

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


                        const loadedProjectEmployees =
                            getResponseData(
                                employeeResponse
                            );


                        if (
                            cancelled
                        ) {

                            return;

                        }


                        setProjectEmployees(
                            loadedProjectEmployees
                        );


                        const assigneeResponse =
                            await ctx.request({

                                url:
                                    `${EXECUTION_PLAN_ASSIGNEE_COLLECTION}:list`,

                                method:
                                    'get',

                                params: {

                                    page:
                                        1,

                                    pageSize:
                                        PAGE_SIZE,

                                    fields: [
                                        'id',
                                        'idEmployee',
                                        'idExecutionPlan',
                                    ],

                                    filter: JSON.stringify({

                                        idExecutionPlan: {

                                            $eq:
                                                EXECUTION_PLAN_ID,

                                        },

                                    }),

                                },

                            });


                        const loadedAssignees =
                            getResponseData(
                                assigneeResponse
                            );


                        const loadedAssigneeIds =
                            uniqueIds(
                                loadedAssignees.map(
                                    record =>
                                        record.idEmployee
                                )
                            );


                        if (
                            cancelled
                        ) {

                            return;

                        }


                        setExistingAssignees(
                            loadedAssignees
                        );


                        setAssigneeIds(
                            loadedAssigneeIds
                        );


                        const itemResponse =
                            await ctx.request({

                                url:
                                    `${EXECUTION_PLAN_ITEM_COLLECTION}:list`,

                                method:
                                    'get',

                                params: {

                                    page:
                                        1,

                                    pageSize:
                                        PAGE_SIZE,

                                    fields: [
                                        'id',
                                        'idMasterDataApp',
                                        'idExecutionPlan',
                                        'plannedQuantity',
                                    ],

                                    filter: JSON.stringify({

                                        idExecutionPlan: {

                                            $eq:
                                                EXECUTION_PLAN_ID,

                                        },

                                    }),

                                },

                            });


                        const loadedPlanItems =
                            getResponseData(
                                itemResponse
                            );


                        const loadedItemIds =
                            uniqueIds(
                                loadedPlanItems.map(
                                    item =>
                                        item.idMasterDataApp
                                )
                            );


                        if (
                            cancelled
                        ) {

                            return;

                        }


                        setExistingPlanItems(
                            loadedPlanItems
                        );


                        setSelectedItemIds(
                            loadedItemIds
                        );


                        const executionPlanItemIds =
                            uniqueIds(
                                loadedPlanItems.map(
                                    item =>
                                        item.id
                                )
                            );


                        let loadedParticipants =
                            [];


                        if (
                            executionPlanItemIds.length > 0
                        ) {

                            const participantResponse =
                                await ctx.request({

                                    url:
                                        `${EXECUTION_PLAN_PARTICIPANT_COLLECTION}:list`,

                                    method:
                                        'get',

                                    params: {

                                        page:
                                            1,

                                        pageSize:
                                            PAGE_SIZE,

                                        fields: [
                                            'id',
                                            'idEmployee',
                                            'idExecutionPlanItem',
                                        ],

                                        filter: JSON.stringify({

                                            idExecutionPlanItem: {

                                                $in:
                                                    executionPlanItemIds,

                                            },

                                        }),

                                    },

                                });


                            loadedParticipants =
                                getResponseData(
                                    participantResponse
                                );

                        }


                        if (
                            cancelled
                        ) {

                            return;

                        }


                        setExistingParticipants(
                            loadedParticipants
                        );


                        const participantMap =
                            buildParticipantMap(
                                loadedParticipants,
                                loadedPlanItems
                            );


                        setItemParticipants(
                            participantMap
                        );


                        await loadMasterData(
                            projectId,
                            areaId,
                            loadedPlanItems
                        );


                        if (
                            cancelled
                        ) {

                            return;

                        }


                        form.setFieldsValue({

                            idProject:
                                projectId,

                            idArea:
                                areaId,

                            assigneeIds:
                                loadedAssigneeIds,

                            startDate:
                                plan.startDate
                                    ? dayjs(
                                        plan.startDate
                                    )
                                    : null,

                            endDate:
                                plan.endDate
                                    ? dayjs(
                                        plan.endDate
                                    )
                                    : null,

                        });

                    } catch (
                    error
                    ) {

                        console.error(
                            '[Execution Plans] Initialize edit error:',
                            error
                        );


                        message.error(
                            error?.message ||
                            'Không thể tải dữ liệu kế hoạch.'
                        );

                    } finally {

                        if (
                            !cancelled
                        ) {

                            setInitialLoading(
                                false
                            );

                            setLoading(
                                false
                            );

                        }

                    }

                };


            initialize();


            return () => {

                cancelled =
                    true;

            };

        },

        []
    );


    // =======================================================
    // PROJECT CHANGE
    // =======================================================

    const handleProjectChange =
        async (
            projectId
        ) => {

            if (
                existingPlan?.idProject &&
                !isSameId(
                    projectId,
                    existingPlan.idProject
                )
            ) {

                form.setFieldsValue({

                    idProject:
                        existingPlan.idProject,

                });

                return;

            }


            setSelectedProjectId(
                projectId ||
                null
            );


            setSelectedAreaId(
                null
            );


            setSelectedItemIds(
                []
            );


            setItemParticipants(
                {}
            );


            setAssigneeIds(
                []
            );


            setAreas(
                []
            );


            setMasterDataItems(
                []
            );


            setProjectEmployees(
                []
            );


            setParticipantEmployees(
                []
            );


            form.setFieldsValue({

                idProject:
                    projectId ||
                    null,

                idArea:
                    null,

                assigneeIds:
                    [],

                startDate:
                    dayjs(),

                endDate:
                    dayjs(),

            });


            if (
                !projectId
            ) {

                return;

            }


            await Promise.all([

                loadAreas(
                    projectId
                ),

                loadProjectEmployees(
                    projectId
                ),

                loadMasterData(
                    projectId,
                    null,
                    []
                ),

            ]);

        };


    // =======================================================
    // AREA CHANGE
    // =======================================================

    const handleAreaChange =
        async (
            areaId
        ) => {

            setSelectedAreaId(
                areaId ||
                null
            );


            setSelectedItemIds(
                []
            );


            setItemParticipants(
                {}
            );


            setCopiedEmployeeIds(
                []
            );


            setCopiedFromItemId(
                null
            );


            await loadMasterData(
                selectedProjectId,
                areaId,
                []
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

                setParticipantEmployees([]);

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

                        filter: JSON.stringify({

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


            const filteredRecords =
                records.filter(
                    record => {

                        if (
                            record.isTeamLeader === true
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


            setParticipantEmployees(
                filteredRecords
            );


            return filteredRecords;

        };


    // =======================================================
    // AUTO LOAD PARTICIPANTS
    // =======================================================

    useEffect(
        () => {

            let cancelled =
                false;


            const load =
                async () => {

                    const teamLeaderIds =
                        uniqueIds(
                            assigneeIds
                        );


                    if (
                        !selectedProjectId ||
                        teamLeaderIds.length === 0
                    ) {

                        if (
                            !cancelled
                        ) {

                            setParticipantEmployees(
                                []
                            );

                        }

                        return;

                    }


                    try {

                        setEmployeeLoading(
                            true
                        );


                        const participants =
                            await loadParticipants();


                        if (
                            cancelled
                        ) {

                            return;

                        }


                        setParticipantEmployees(
                            participants
                        );

                    } catch (
                    error
                    ) {

                        if (
                            cancelled
                        ) {

                            return;

                        }


                        console.error(
                            '[Execution Plans] Auto load participants error:',
                            error
                        );


                        setParticipantEmployees(
                            []
                        );


                        message.error(
                            'Không thể tải danh sách người tham gia.'
                        );

                    } finally {

                        if (
                            !cancelled
                        ) {

                            setEmployeeLoading(
                                false
                            );

                        }

                    }

                };


            load();


            return () => {

                cancelled =
                    true;

            };

        },

        [
            selectedProjectId,
            assigneeIds,
        ]
    );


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
        (
            itemId
        ) => {

            if (
                !itemId
            ) {

                return;

            }


            const participants =
                participantEmployees;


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

        };


    // =======================================================
    // OPEN EMPLOYEE MODAL - ALL
    // =======================================================

    const openEmployeeModalForAll =
        () => {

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


            const participants =
                participantEmployees;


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
                employeeModalSelectedIds.length >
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
                                    ...employeeIds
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
                            ...copiedEmployeeIds
                        ]
                            .slice(
                                0,
                                MAX_PARTICIPANTS_PER_ITEM
                            ),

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
    // REMOVE ITEM FROM PLAN
    // =======================================================

    const handleRemoveItem = (
        itemId
    ) => {

        if (!itemId) {
            return;
        }

        // Xoá khỏi danh sách hạng mục hiển thị
        setMasterDataItems(
            previous =>
                previous.filter(
                    record =>
                        !isSameId(
                            record.id,
                            itemId
                        )
                )
        );

        // Bỏ chọn hạng mục
        setSelectedItemIds(
            previous =>
                previous.filter(
                    id =>
                        !isSameId(
                            id,
                            itemId
                        )
                )
        );

        // Xoá danh sách nhân viên của hạng mục
        setItemParticipants(
            previous => {

                const next = {
                    ...previous,
                };

                delete next[
                    String(itemId)
                ];

                return next;
            }
        );

        // Nếu đang copy từ hạng mục này thì huỷ trạng thái copy
        if (
            isSameId(
                copiedFromItemId,
                itemId
            )
        ) {

            setCopiedEmployeeIds([]);

            setCopiedFromItemId(null);

        }

    };


    // =======================================================
    // TABLE COLUMNS
    // =======================================================

    const columns = [

        // {
        //     title:
        //         'Mã hạng mục',

        //     dataIndex:
        //         'itemCode',

        //     key:
        //         'itemCode',

        //     width:
        //         150,

        //     render:
        //         value =>
        //             value ||
        //             '-',

        // },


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

            render:
                value =>
                    value ||
                    '-',

        },


        // {
        //     title:
        //         'Mã BOQ',

        //     dataIndex:
        //         'boqCode',

        //     key:
        //         'boqCode',

        //     width:
        //         140,

        // },


        // {
        //     title:
        //         'Line BOQ',

        //     dataIndex:
        //         'boqLine',

        //     key:
        //         'boqLine',

        //     width:
        //         140,

        // },


        // {
        //     title:
        //         'Loại BOQ',

        //     dataIndex:
        //         'boqCategory',

        //     key:
        //         'boqCategory',

        //     width:
        //         140,

        // },


        // {
        //     title:
        //         'Mã nhà máy',

        //     dataIndex:
        //         'plantCode',

        //     key:
        //         'plantCode',

        //     width:
        //         100,

        // },


        // {
        //     title:
        //         'Nhóm sản phẩm',

        //     dataIndex:
        //         'productGroup',

        //     key:
        //         'productGroup',

        //     width:
        //         200,

        // },


        // ===================================================
        // PARTICIPANTS
        // ===================================================

        {
            title:
                'Nhân viên thực hiện',

            key:
                'participants',

            width:
                350,

            // fixed:
            //     'right',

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

                        <Flex align='center' justify='center' vertical>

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

                            {/* DELETE ITEM */}
                            <Tooltip
                                title="Xoá hạng mục"
                            >
                                <Button
                                    type="text"
                                    danger
                                    icon={
                                        <DeleteOutlined style={{ color: 'red' }} />
                                    }
                                    onClick={
                                        () =>
                                            handleRemoveItem(
                                                record.id
                                            )
                                    }
                                />
                            </Tooltip>

                        </Flex>

                    );

                },

        },

    ];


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
                        'Vui lòng tick chọn ít nhất một hạng mục để cập nhật kế hoạch.',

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
    // UPDATE RECORD
    // =======================================================

    const updateRecord = async (
        collection,
        recordId,
        data
    ) => {

        if (
            recordId === null ||
            recordId === undefined ||
            recordId === ''
        ) {

            throw new Error(
                `Không tìm thấy ID record cần cập nhật của collection ${collection}.`
            );

        }

        const response =
            await ctx.request({

                url:
                    `${collection}:update?filterByTk=${recordId}`,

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
    // CREATE RECORD
    // =======================================================

    const createRecord =
        async (
            collection,
            data
        ) => {

            const response =
                await ctx.request({

                    url:
                        `${collection}:create`,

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
                url: `${collection}:destroy?filterByTk=${id}`,
                method: 'post',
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
                        'Không xác định được dự án.',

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
                    'Xác nhận cập nhật kế hoạch',

                content:
                    `Bạn có chắc muốn cập nhật kế hoạch gồm ${selectedItemIds.length} hạng mục?`,

                okText:
                    'Xác nhận',

                cancelText:
                    'Huỷ',

                onOk:
                    async () => {

                        await updatePlanProcess(
                            values,
                            selectedAssignees
                        );

                    },

            });

        };


    // =======================================================
    // UPDATE PLAN PROCESS
    // =======================================================

    const updatePlanProcess =
        async (
            values,
            selectedAssignees
        ) => {

            const originalPlan =
                existingPlan;


            const originalAssignees =
                existingAssignees;


            const originalPlanItems =
                existingPlanItems;


            const originalParticipants =
                existingParticipants;


            const originalSelectedItemIds =
                uniqueIds(
                    originalPlanItems.map(
                        item =>
                            item.idMasterDataApp
                    )
                );


            const currentSelectedItemIds =
                uniqueIds(
                    selectedItemIds
                );


            const deletedItemRecords =
                originalPlanItems.filter(
                    item =>

                        !currentSelectedItemIds.includes(
                            normalizeId(
                                item.idMasterDataApp
                            )
                        )
                );


            const keptItemRecords =
                originalPlanItems.filter(
                    item =>

                        currentSelectedItemIds.includes(
                            normalizeId(
                                item.idMasterDataApp
                            )
                        )
                );


            const newItemIds =
                currentSelectedItemIds.filter(
                    itemId =>

                        !originalSelectedItemIds.includes(
                            itemId
                        )
                );


            const createdAssigneeRecords =
                [];


            const deletedAssigneeRecords =
                [];


            const createdItemRecords =
                [];


            const createdParticipantRecords =
                [];


            const deletedParticipantRecords =
                [];


            const deletedItemParticipantRecords =
                [];


            try {

                setLoading(true);


                await updateRecord(

                    EXECUTION_PLAN_COLLECTION,

                    EXECUTION_PLAN_ID,

                    {

                        idArea:
                            selectedAreaId,

                        startDate:
                            values.startDate.format(
                                'YYYY-MM-DD'
                            ),

                        endDate:
                            values.endDate.format(
                                'YYYY-MM-DD'
                            ),

                    }

                );


                for (
                    const record
                    of originalAssignees
                ) {

                    await deleteRecord(

                        EXECUTION_PLAN_ASSIGNEE_COLLECTION,

                        record.id

                    );


                    deletedAssigneeRecords.push(
                        record
                    );

                }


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

                        throw new Error(
                            `Không tìm thấy nhân viên được chỉ định #${employeeId}.`
                        );

                    }


                    const created =
                        await createRecord(

                            EXECUTION_PLAN_ASSIGNEE_COLLECTION,

                            {

                                idEmployee:
                                    employeeId,

                                idExecutionPlan:
                                    EXECUTION_PLAN_ID,

                            }

                        );


                    createdAssigneeRecords.push(
                        created
                    );

                }


                for (
                    const itemRecord
                    of deletedItemRecords
                ) {

                    const participantRecords =
                        originalParticipants.filter(
                            participant =>

                                isSameId(
                                    participant.idExecutionPlanItem,
                                    itemRecord.id
                                )

                        );


                    for (
                        const participant
                        of participantRecords
                    ) {

                        await deleteRecord(

                            EXECUTION_PLAN_PARTICIPANT_COLLECTION,

                            participant.id

                        );


                        deletedItemParticipantRecords.push(
                            participant
                        );

                    }

                }


                for (
                    const itemRecord
                    of deletedItemRecords
                ) {

                    await deleteRecord(

                        EXECUTION_PLAN_ITEM_COLLECTION,

                        itemRecord.id

                    );


                    deletedItemRecords.forEach(
                        () => { }
                    );

                }


                for (
                    const itemId
                    of newItemIds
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


                    const createdItem =
                        await createRecord(

                            EXECUTION_PLAN_ITEM_COLLECTION,

                            {

                                idMasterDataApp:
                                    masterData.id,

                                idExecutionPlan:
                                    EXECUTION_PLAN_ID,

                                plannedQuantity:
                                    masterData.quantity,

                            }

                        );


                    const createdItemId =
                        createdItem?.id;


                    if (
                        !createdItemId
                    ) {

                        throw new Error(
                            `Không thể tạo hạng mục "${masterData.itemName}".`
                        );

                    }


                    createdItemRecords.push(
                        createdItem
                    );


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


                    for (
                        const employeeId
                        of employeeIds
                    ) {

                        const createdParticipant =
                            await createRecord(

                                EXECUTION_PLAN_PARTICIPANT_COLLECTION,

                                {

                                    idEmployee:
                                        employeeId,

                                    idExecutionPlanItem:
                                        createdItemId,

                                }

                            );


                        createdParticipantRecords.push(
                            createdParticipant
                        );

                    }

                }


                for (
                    const itemRecord
                    of keptItemRecords
                ) {

                    const masterDataId =
                        normalizeId(
                            itemRecord.idMasterDataApp
                        );


                    const desiredEmployeeIds =
                        uniqueIds(
                            itemParticipants[
                            masterDataId
                            ] ||
                            []
                        )
                            .slice(
                                0,
                                MAX_PARTICIPANTS_PER_ITEM
                            );


                    const oldParticipantRecords =
                        originalParticipants.filter(
                            participant =>

                                isSameId(
                                    participant.idExecutionPlanItem,
                                    itemRecord.id
                                )

                        );


                    for (
                        const participant
                        of oldParticipantRecords
                    ) {

                        await deleteRecord(

                            EXECUTION_PLAN_PARTICIPANT_COLLECTION,

                            participant.id

                        );


                        deletedParticipantRecords.push(
                            participant
                        );

                    }


                    for (
                        const employeeId
                        of desiredEmployeeIds
                    ) {

                        const createdParticipant =
                            await createRecord(

                                EXECUTION_PLAN_PARTICIPANT_COLLECTION,

                                {

                                    idEmployee:
                                        employeeId,

                                    idExecutionPlanItem:
                                        itemRecord.id,

                                }

                            );


                        createdParticipantRecords.push(
                            createdParticipant
                        );

                    }

                }


                message.success(
                    'Cập nhật kế hoạch thành công.'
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

            } catch (
            error
            ) {

                console.error(
                    '[Execution Plans] Update error:',
                    error
                );


                for (
                    const record
                    of [
                        ...createdParticipantRecords,
                    ].reverse()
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


                for (
                    const record
                    of [
                        ...createdItemRecords,
                    ].reverse()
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


                for (
                    const record
                    of [
                        ...deletedItemParticipantRecords,
                    ].reverse()
                ) {

                    try {

                        await createRecord(

                            EXECUTION_PLAN_PARTICIPANT_COLLECTION,

                            {

                                idEmployee:
                                    record.idEmployee,

                                idExecutionPlanItem:
                                    record.idExecutionPlanItem,

                            }

                        );

                    } catch (
                    rollbackError
                    ) {

                        console.error(
                            'Rollback deleted item participant error:',
                            rollbackError
                        );

                    }

                }


                for (
                    const record
                    of [
                        ...deletedAssigneeRecords,
                    ]
                ) {

                    try {

                        await createRecord(

                            EXECUTION_PLAN_ASSIGNEE_COLLECTION,

                            {

                                idEmployee:
                                    record.idEmployee,

                                idExecutionPlan:
                                    EXECUTION_PLAN_ID,

                            }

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


                if (
                    originalPlan
                ) {

                    try {

                        await updateRecord(

                            EXECUTION_PLAN_COLLECTION,

                            EXECUTION_PLAN_ID,

                            {

                                idArea:
                                    originalPlan.idArea,

                                startDate:
                                    originalPlan.startDate,

                                endDate:
                                    originalPlan.endDate,

                            }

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


                try {

                    await loadExistingAssignees(
                        EXECUTION_PLAN_ID
                    );


                    await loadExistingPlanItems(
                        EXECUTION_PLAN_ID
                    );

                } catch (
                reloadError
                ) {

                    console.error(
                        'Reload after rollback error:',
                        reloadError
                    );

                }


                message.error(

                    error?.message ||

                    'Cập nhật kế hoạch thất bại.'

                );

            } finally {

                setLoading(false);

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
    // INITIAL LOADING SCREEN
    // =======================================================

    if (
        initialLoading
    ) {

        return (

            <div
                style={{

                    width:
                        '100%',

                    minHeight:
                        300,

                    display:
                        'flex',

                    justifyContent:
                        'center',

                    alignItems:
                        'center',

                }}
            >

                <Spin
                    size="large"
                />

            </div>

        );

    }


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

                    {/* ================================================= */}
                    {/* THÔNG TIN KẾ HOẠCH */}
                    {/* ================================================= */}



                    {/* ================================================= */}
                    {/* ROW 1 */}
                    {/* ================================================= */}

                    <Flex
                        gap={16}
                        align="center"
                        wrap
                    >

                        {/* ============================================= */}
                        {/* PROJECT */}
                        {/* ============================================= */}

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
                                flex: 1
                            }}
                        >

                            <Select
                                showSearch

                                allowClear={false}

                                loading={
                                    projectLoading
                                }

                                disabled={
                                    true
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

                                placeholder="Dự án"

                            />

                        </Form.Item>


                        {/* ============================================= */}
                        {/* AREA */}
                        {/* ============================================= */}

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
                                flex: 1
                            }}
                        >

                            <Select
                                showSearch
                                allowClear

                                loading={
                                    areaLoading
                                }

                                disabled={
                                    true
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
                        gap={16}
                        align="center"
                        wrap
                    >

                        {/* ============================================= */}
                        {/* ASSIGNEE */}
                        {/* ============================================= */}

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
                                flex: 1
                            }}
                        >

                            <Select
                                mode="multiple"

                                allowClear
                                showSearch

                                loading={
                                    employeeLoading
                                }

                                disabled={
                                    true
                                }

                                options={
                                    assigneeOptions
                                }

                                optionFilterProp="label"

                                placeholder="Chọn đội trưởng"

                                onChange={
                                    value => {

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
                            style={{ flex: 1 }}
                        >
                            {/* ============================================= */}
                            {/* START DATE */}
                            {/* ============================================= */}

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

                                style={{ flex: 1 }}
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


                            {/* ============================================= */}
                            {/* END DATE */}
                            {/* ============================================= */}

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
                                style={{ flex: 1 }}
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


                    <Divider />


                    {/* ================================================= */}
                    {/* HẠNG MỤC */}
                    {/* ================================================= */}

                    <Card
                        title="Hạng mục thực hiện"
                        extra={
                            <Flex
                                align="center"
                                gap={4}
                            >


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
                        }
                    >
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

                        />
                    </Card>






                    {/* ================================================= */}
                    {/* SUBMIT */}
                    {/* ================================================= */}

                    <Flex align='center' justify='flex-end' style={{ marginTop: 16 }}>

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

                            Cập nhật

                        </Button>

                    </Flex>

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

                    {/* ================================================= */}
                    {/* MODE INFO */}
                    {/* ================================================= */}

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


                    {/* ================================================= */}
                    {/* LIMIT INFO */}
                    {/* ================================================= */}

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


                    {/* ================================================= */}
                    {/* EMPLOYEE TABLE */}
                    {/* ================================================= */}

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