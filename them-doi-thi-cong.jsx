const {
    React,
    antd,
    antdIcons,
} = ctx.libs;

const {
    Button,
    Typography,
    Select,
    message,
    Modal,
} = antd;

const {
    SaveOutlined,
} = antdIcons;

const {
    useState,
    useEffect,
    useRef,
} = React;


// =========================================================
// CONFIG
// =========================================================

const TEAM_COLLECTION =
    'PUN_Employee_MDProjects';

const EMPLOYEE_COLLECTION =
    'PUN_Employees';

const PROJECT_COLLECTION =
    'MD_Project';

const SEARCH_LIMIT =
    500;

const SEARCH_DEBOUNCE =
    300;

const MAX_EMPLOYEES_PER_TEAM =
    100;


// =========================================================
// APP
// =========================================================

const App = () => {

    // =====================================================
    // STATE
    // =====================================================

    const [projects, setProjects] =
        useState([]);

    const [teamLeaders, setTeamLeaders] =
        useState([]);

    const [employees, setEmployees] =
        useState([]);

    const [selectedProject, setSelectedProject] =
        useState(null);

    const [selectedTeamLeader, setSelectedTeamLeader] =
        useState(null);

    const [selectedEmployees, setSelectedEmployees] =
        useState([]);

    const [loadingProjects, setLoadingProjects] =
        useState(false);

    const [loadingTeamLeaders, setLoadingTeamLeaders] =
        useState(false);

    const [loadingEmployees, setLoadingEmployees] =
        useState(false);

    const [saving, setSaving] =
        useState(false);

    const [errors, setErrors] =
        useState({});


    // =====================================================
    // SEARCH TIMER
    // =====================================================

    const projectSearchTimer =
        useRef(null);

    const teamLeaderSearchTimer =
        useRef(null);

    const employeeSearchTimer =
        useRef(null);


    // =====================================================
    // HELPER - NORMALIZE ID
    // =====================================================

    const normalizeId = (
        value
    ) => {

        if (
            value === null ||
            value === undefined ||
            value === ''
        ) {

            return null;

        }

        return String(
            value
        );

    };


    // =====================================================
    // GET RELATION ID
    // =====================================================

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

            if (
                value.id !== undefined &&
                value.id !== null
            ) {

                return normalizeId(
                    value.id
                );

            }

            return null;

        }


        return normalizeId(
            value
        );

    };


    // =====================================================
    // EMPLOYEE LABEL
    // =====================================================

    const getEmployeeLabel = (
        employee
    ) => {

        if (
            !employee
        ) {

            return '';

        }


        const employeeCode =
            employee.Employee_ID ||
            '';

        const employeeName =
            employee.fullName ||
            employee.Full_Name ||
            employee.name ||
            employee.Name ||
            '';


        return [

            employeeCode,

            employeeName,

        ]

            .filter(
                value =>
                    value !== null &&
                    value !== undefined &&
                    String(
                        value
                    ).trim() !== ''
            )

            .join(
                ' - '
            );

    };


    // =====================================================
    // PROJECT LABEL
    // =====================================================

    const getProjectLabel = (
        project
    ) => {

        return [

            project?.Project_definition,

            project?.Name,

        ]

            .filter(
                value =>
                    value !== null &&
                    value !== undefined &&
                    String(
                        value
                    ).trim() !== ''
            )

            .join(
                ' - '
            );

    };


    // =====================================================
    // LOAD PROJECTS
    // =====================================================

    const loadProjects = async (
        search = ''
    ) => {

        try {

            setLoadingProjects(
                true
            );


            const params = {

                page:
                    1,

                pageSize:
                    SEARCH_LIMIT,

                sort: [

                    '-id',

                ],

            };


            const keyword =
                String(
                    search || ''
                ).trim();


            if (
                keyword !== ''
            ) {

                params.filter =
                    JSON.stringify({

                        $or: [

                            {

                                Name: {

                                    $ilike:
                                        `%${keyword}%`,

                                },

                            },

                            {

                                Project_definition: {

                                    $ilike:
                                        `%${keyword}%`,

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
                Array.isArray(data)
                    ? data
                    : []
            );


        } catch (error) {

            console.error(
                'Load Projects error:',
                error
            );

            message.error(
                'Không thể tải danh sách dự án.'
            );


        } finally {

            setLoadingProjects(
                false
            );

        }

    };


    // =====================================================
    // LOAD TEAM LEADERS
    //
    // deletedAt empty
    // idPosition = 1
    // =====================================================

    const loadTeamLeaders = async (
        search = ''
    ) => {

        try {

            setLoadingTeamLeaders(
                true
            );


            const filter = {

                $and: [

                    {

                        $and: [

                            {

                                deletedAt: {

                                    $empty:
                                        true,

                                },

                            },

                        ],

                    },

                    {

                        $and: [

                            {

                                status: {

                                    $eq:
                                        'ACTIVE',

                                },

                            },

                        ],

                    },

                    {

                        $and: [

                            {

                                idPosition: {

                                    $in:
                                        [1, 2],

                                },

                            },

                        ],

                    },

                ],

            };


            const keyword =
                String(
                    search || ''
                ).trim();


            if (
                keyword !== ''
            ) {

                filter.$and.push({

                    $or: [

                        {

                            Employee_ID: {

                                $ilike:
                                    `%${keyword}%`,

                            },

                        },

                        {

                            fullName: {

                                $ilike:
                                    `%${keyword}%`,

                            },

                        },

                        {

                            name: {

                                $ilike:
                                    `%${keyword}%`,

                            },

                        },

                    ],

                });

            }


            const params = {

                filter:
                    JSON.stringify(
                        filter
                    ),

                append: [

                    'Position',

                    'skillLevel',

                ],

                page:
                    1,

                pageSize:
                    SEARCH_LIMIT,

                sort: [

                    '-id',

                ],

                tree:
                    false,

            };


            const response =
                await ctx.request({

                    url:
                        `${EMPLOYEE_COLLECTION}:list`,

                    method:
                        'get',

                    params,

                });


            const data =
                response?.data?.data ||
                [];


            setTeamLeaders(
                Array.isArray(data)
                    ? data
                    : []
            );


        } catch (error) {

            console.error(
                'Load Team Leaders error:',
                error
            );

            console.error(
                error?.response?.data
            );

            message.error(
                error?.response?.data?.message ||
                'Không thể tải danh sách đội trưởng.'
            );


        } finally {

            setLoadingTeamLeaders(
                false
            );

        }

    };


    // =====================================================
    // LOAD EMPLOYEES
    //
    // deletedAt empty
    // idPosition != 1
    // =====================================================

    const loadEmployees = async (
        search = ''
    ) => {

        try {

            setLoadingEmployees(
                true
            );


            const filter = {

                $and: [

                    {

                        $and: [

                            {

                                deletedAt: {

                                    $empty:
                                        true,

                                },

                            },

                            {

                                status: {

                                    $eq:
                                        'ACTIVE',

                                },

                            },

                            {

                                idPosition: {

                                    $notIn:
                                        [1, 2, 7, 8, 9],

                                },

                            },

                        ],

                    },

                ],

            };


            const keyword =
                String(
                    search || ''
                ).trim();


            if (
                keyword !== ''
            ) {

                filter.$and.push({

                    $or: [

                        {

                            Employee_ID: {

                                $ilike:
                                    `%${keyword}%`,

                            },

                        },

                        {

                            fullName: {

                                $ilike:
                                    `%${keyword}%`,

                            },

                        },

                        {

                            name: {

                                $ilike:
                                    `%${keyword}%`,

                            },

                        },

                    ],

                });

            }


            const params = {

                filter:
                    JSON.stringify(
                        filter
                    ),

                append: [

                    'Position',

                    'skillLevel',

                ],

                page:
                    1,

                pageSize:
                    SEARCH_LIMIT,

                sort: [

                    '-id',

                ],

                tree:
                    false,

            };


            const response =
                await ctx.request({

                    url:
                        `${EMPLOYEE_COLLECTION}:list`,

                    method:
                        'get',

                    params,

                });


            const data =
                response?.data?.data ||
                [];


            setEmployees(
                Array.isArray(data)
                    ? data
                    : []
            );


        } catch (error) {

            console.error(
                'Load Employees error:',
                error
            );

            console.error(
                error?.response?.data
            );

            message.error(
                error?.response?.data?.message ||
                'Không thể tải danh sách nhân viên.'
            );


        } finally {

            setLoadingEmployees(
                false
            );

        }

    };


    // =====================================================
    // INITIAL LOAD
    // =====================================================

    useEffect(() => {

        loadProjects();

        loadTeamLeaders();

        loadEmployees();


        return () => {

            if (
                projectSearchTimer.current
            ) {

                clearTimeout(
                    projectSearchTimer.current
                );

            }


            if (
                teamLeaderSearchTimer.current
            ) {

                clearTimeout(
                    teamLeaderSearchTimer.current
                );

            }


            if (
                employeeSearchTimer.current
            ) {

                clearTimeout(
                    employeeSearchTimer.current
                );

            }

        };

    }, []);


    // =====================================================
    // SEARCH PROJECT
    // =====================================================

    const handleProjectSearch = (
        value
    ) => {

        if (
            projectSearchTimer.current
        ) {

            clearTimeout(
                projectSearchTimer.current
            );

        }


        projectSearchTimer.current =
            setTimeout(() => {

                loadProjects(
                    value
                );

            }, SEARCH_DEBOUNCE);

    };


    // =====================================================
    // SEARCH TEAM LEADER
    // =====================================================

    const handleTeamLeaderSearch = (
        value
    ) => {

        if (
            teamLeaderSearchTimer.current
        ) {

            clearTimeout(
                teamLeaderSearchTimer.current
            );

        }


        teamLeaderSearchTimer.current =
            setTimeout(() => {

                loadTeamLeaders(
                    value
                );

            }, SEARCH_DEBOUNCE);

    };


    // =====================================================
    // SEARCH EMPLOYEE
    // =====================================================

    const handleEmployeeSearch = (
        value
    ) => {

        if (
            employeeSearchTimer.current
        ) {

            clearTimeout(
                employeeSearchTimer.current
            );

        }


        employeeSearchTimer.current =
            setTimeout(() => {

                loadEmployees(
                    value
                );

            }, SEARCH_DEBOUNCE);

    };


    // =====================================================
    // CHANGE PROJECT
    // =====================================================

    const handleProjectChange = (
        value
    ) => {

        setSelectedProject(
            value
        );


        setErrors(
            prev => {

                const next = {
                    ...prev,
                };

                delete next.idProject;

                return next;

            }
        );

    };


    // =====================================================
    // CHANGE TEAM LEADER
    // =====================================================

    const handleTeamLeaderChange = (
        value
    ) => {

        setSelectedTeamLeader(
            value
        );


        setSelectedEmployees(
            prev =>

                prev.filter(
                    employeeId =>

                        normalizeId(
                            employeeId
                        ) !==
                        normalizeId(
                            value
                        )

                )

        );


        setErrors(
            prev => {

                const next = {
                    ...prev,
                };

                delete next.idTeamLeader;

                return next;

            }
        );

    };


    // =====================================================
    // CHANGE EMPLOYEES
    // =====================================================

    const handleEmployeesChange = (
        values
    ) => {

        let nextValues =
            Array.isArray(values)
                ? values
                : [];


        // Remove duplicate

        nextValues =
            [

                ...new Map(

                    nextValues.map(
                        value => [

                            normalizeId(value),

                            value,

                        ]
                    )

                ).values(),

            ];


        // Không cho chọn đội trưởng

        nextValues =
            nextValues.filter(
                employeeId =>

                    normalizeId(
                        employeeId
                    ) !==
                    normalizeId(
                        selectedTeamLeader
                    )

            );


        // Max 4

        if (
            nextValues.length >
            MAX_EMPLOYEES_PER_TEAM
        ) {

            message.warning(
                `Chỉ được chọn tối đa ${MAX_EMPLOYEES_PER_TEAM} nhân viên.`
            );


            nextValues =
                nextValues.slice(
                    0,
                    MAX_EMPLOYEES_PER_TEAM
                );

        }


        setSelectedEmployees(
            nextValues
        );


        setErrors(
            prev => {

                const next = {
                    ...prev,
                };

                delete next.idEmployee;

                return next;

            }
        );

    };


    // =====================================================
    // VALIDATE
    // =====================================================

    const validate = () => {

        const newErrors =
            {};

        let valid =
            true;


        if (
            selectedProject === null ||
            selectedProject === undefined ||
            selectedProject === ''
        ) {

            newErrors.idProject =
                'Vui lòng chọn Dự án.';

            valid =
                false;

        }


        if (
            selectedTeamLeader === null ||
            selectedTeamLeader === undefined ||
            selectedTeamLeader === ''
        ) {

            newErrors.idTeamLeader =
                'Vui lòng chọn Đội trưởng.';

            valid =
                false;

        }


        if (
            !selectedEmployees ||
            selectedEmployees.length === 0
        ) {

            newErrors.idEmployee =
                'Vui lòng chọn ít nhất 1 nhân viên.';

            valid =
                false;

        }


        if (
            selectedEmployees.length >
            MAX_EMPLOYEES_PER_TEAM
        ) {

            newErrors.idEmployee =
                `Chỉ được chọn tối đa ${MAX_EMPLOYEES_PER_TEAM} nhân viên.`;

            valid =
                false;

        }


        setErrors(
            newErrors
        );


        return valid;

    };


    // =====================================================
    // LOAD EXISTING PROJECT RECORDS
    // =====================================================

    const loadExistingProjectRecords = async () => {

        const filter = {

            idProject: {

                $eq:
                    selectedProject,

            },

        };


        const params = {

            filter:
                JSON.stringify(
                    filter
                ),

            page:
                1,

            pageSize:
                1000,

            sort: [

                '-id',

            ],

            tree:
                false,

        };


        console.log(
            'Load Existing Records Params:',
            params
        );


        const response =
            await ctx.request({

                url:
                    `${TEAM_COLLECTION}:list`,

                method:
                    'get',

                params,

            });


        const data =
            response?.data?.data ||
            [];


        return Array.isArray(data)
            ? data
            : [];

    };


    // =====================================================
    // GET EMPLOYEE BY ID
    // =====================================================

    const getEmployeeById = (
        employeeId
    ) => {

        const id =
            normalizeId(
                employeeId
            );


        return (

            employees.find(
                item =>
                    normalizeId(
                        item.id
                    ) === id
            )

            ||

            teamLeaders.find(
                item =>
                    normalizeId(
                        item.id
                    ) === id
            )

            ||

            null

        );

    };


    // =====================================================
    // GET EMPLOYEE LABEL BY ID
    // =====================================================

    const getEmployeeLabelById = (
        employeeId
    ) => {

        const employee =
            getEmployeeById(
                employeeId
            );


        if (
            employee
        ) {

            return getEmployeeLabel(
                employee
            );

        }


        return `ID: ${employeeId}`;

    };


    // =====================================================
    // CHECK TEAM LEADER EXISTS
    //
    // Leader record:
    // idEmployee = selectedTeamLeader
    // idTeamLeader = null
    // isTeamLeader = true
    // =====================================================

    const isTeamLeaderExists = (
        existingRecords
    ) => {

        return existingRecords.some(
            record => {

                const recordEmployeeId =
                    getRelationId(
                        record.idEmployee
                    );


                const isLeader =
                    record.isTeamLeader === true ||
                    record.isTeamLeader === 1 ||
                    record.isTeamLeader === 'true';


                return (

                    normalizeId(
                        recordEmployeeId
                    ) ===
                    normalizeId(
                        selectedTeamLeader
                    )

                    &&

                    isLeader

                );

            }
        );

    };


    // =====================================================
    // CREATE EMPLOYEES FIRST
    // =====================================================

    const createEmployees = async (
        employeeIds
    ) => {

        for (
            const employeeId
            of employeeIds
        ) {

            const payload = {

                idProject:
                    selectedProject,

                idTeamLeader:
                    selectedTeamLeader,

                idEmployee:
                    employeeId,

                isTeamLeader:
                    false,

            };


            console.log(
                'Create Employee Payload:',
                payload
            );


            await ctx.request({

                url:
                    `${TEAM_COLLECTION}:create`,

                method:
                    'post',

                data:
                    payload,

            });

        }

    };


    // =====================================================
    // CREATE TEAM LEADER
    //
    // CHỈ TẠO SAU KHI TẠO NHÂN VIÊN THÀNH CÔNG
    // =====================================================

    const createTeamLeader = async () => {

        const payload = {

            idProject:
                selectedProject,

            idTeamLeader:
                null,

            idEmployee:
                selectedTeamLeader,

            isTeamLeader:
                true,

        };


        console.log(
            'Create Team Leader Payload:',
            payload
        );


        await ctx.request({

            url:
                `${TEAM_COLLECTION}:create`,

            method:
                'post',

            data:
                payload,

        });

    };


    // =====================================================
    // RESET
    // =====================================================

    const handleReset = () => {

        setSelectedProject(
            null
        );

        setSelectedTeamLeader(
            null
        );

        setSelectedEmployees(
            []
        );

        setErrors(
            {}
        );

    };


    // =====================================================
    // PROCESS SAVE
    //
    // CREATE EMPLOYEE
    // THEN CREATE TEAM LEADER
    // =====================================================

    const processSave = async (
        newEmployees,
        existingRecords
    ) => {

        // =================================================
        // CHECK CURRENT TEAM SIZE
        // =================================================

        const currentTeamRecords =
            existingRecords.filter(
                record =>

                    normalizeId(
                        getRelationId(
                            record.idTeamLeader
                        )
                    ) ===
                    normalizeId(
                        selectedTeamLeader
                    )

            );


        const currentTeamEmployeeIds =
            new Set();


        currentTeamRecords.forEach(
            record => {

                const employeeId =
                    getRelationId(
                        record.idEmployee
                    );


                if (
                    employeeId !== null
                ) {

                    currentTeamEmployeeIds.add(
                        normalizeId(
                            employeeId
                        )
                    );

                }

            }
        );


        const currentTeamSize =
            currentTeamEmployeeIds.size;


        // =================================================
        // CHECK MAX 4
        // =================================================

        if (
            currentTeamSize +
            newEmployees.length >
            MAX_EMPLOYEES_PER_TEAM
        ) {

            const available =
                MAX_EMPLOYEES_PER_TEAM -
                currentTeamSize;


            message.error(

                available <= 0

                    ? `Đội của đội trưởng này đã đủ ${MAX_EMPLOYEES_PER_TEAM} nhân viên.`

                    : `Đội hiện có ${currentTeamSize}/${MAX_EMPLOYEES_PER_TEAM} nhân viên. Chỉ có thể thêm tối đa ${available} nhân viên.`

            );


            return;

        }


        // =================================================
        // CREATE EMPLOYEES FIRST
        // =================================================

        await createEmployees(
            newEmployees
        );


        // =================================================
        // CHECK TEAM LEADER
        // =================================================

        const teamLeaderExists =
            isTeamLeaderExists(
                existingRecords
            );


        // =================================================
        // CREATE TEAM LEADER AFTER EMPLOYEES
        // =================================================

        if (
            !teamLeaderExists
        ) {

            await createTeamLeader();

        }


        // =================================================
        // SUCCESS
        // =================================================

        message.success(
            `Đã thêm ${newEmployees.length} nhân viên thành công.`
        );


        handleReset();


        ctx.view.close();

    };


    // =====================================================
    // SAVE
    // =====================================================

    const handleSave = async () => {

        if (
            !validate()
        ) {

            return;

        }


        try {

            setSaving(
                true
            );


            // =============================================
            // LOAD EXISTING RECORDS
            // =============================================

            const existingRecords =
                await loadExistingProjectRecords();


            console.log(
                'Existing Records:',
                existingRecords
            );


            // =============================================
            // ALL EMPLOYEES ALREADY IN PROJECT
            //
            // Bao gồm cả record đội trưởng
            // =============================================

            const projectEmployeeIds =
                new Set();


            existingRecords.forEach(
                record => {

                    const employeeId =
                        getRelationId(
                            record.idEmployee
                        );


                    if (
                        employeeId !== null
                    ) {

                        projectEmployeeIds.add(
                            normalizeId(
                                employeeId
                            )
                        );

                    }

                }
            );


            // =============================================
            // DUPLICATE EMPLOYEES
            // =============================================

            const duplicateEmployees =
                selectedEmployees.filter(
                    employeeId =>

                        projectEmployeeIds.has(
                            normalizeId(
                                employeeId
                            )
                        )

                );


            // =============================================
            // NEW EMPLOYEES
            // =============================================

            const newEmployees =
                selectedEmployees.filter(
                    employeeId =>

                        !projectEmployeeIds.has(
                            normalizeId(
                                employeeId
                            )
                        )

                );


            // =============================================
            // NO NEW EMPLOYEE
            // =============================================

            if (
                newEmployees.length === 0
            ) {

                if (
                    duplicateEmployees.length > 0
                ) {

                    const names =
                        duplicateEmployees.map(
                            employeeId =>
                                getEmployeeLabelById(
                                    employeeId
                                )
                        );


                    message.warning(
                        `Nhân viên ${names.join(', ')} đã tồn tại trong dự án.`
                    );

                }

                return;

            }


            // =============================================
            // DUPLICATE CONFIRM
            // =============================================

            if (
                duplicateEmployees.length > 0
            ) {

                const names =
                    duplicateEmployees.map(
                        employeeId =>
                            getEmployeeLabelById(
                                employeeId
                            )
                    );


                Modal.confirm({

                    title:
                        'Cảnh báo nhân viên đã tồn tại',

                    content:

                        <div>

                            <div
                                style={{

                                    marginBottom:
                                        8,

                                }}
                            >

                                Nhân viên{' '}

                                <strong>

                                    {
                                        names.join(
                                            ', '
                                        )
                                    }

                                </strong>

                                {' '}đã tồn tại trong dự án.

                            </div>


                            <div>

                                Bạn có muốn tiếp tục thêm các nhân viên khác không?

                            </div>

                        </div>,


                    okText:
                        'Confirm',

                    cancelText:
                        'Hủy',


                    onOk: async () => {

                        try {

                            await processSave(

                                newEmployees,

                                existingRecords

                            );


                        } catch (error) {

                            console.error(
                                'Confirm Save error:',
                                error
                            );


                            console.error(
                                'Response:',
                                error?.response?.data
                            );


                            message.error(
                                error?.response?.data?.message ||
                                'Lưu dữ liệu thất bại.'
                            );

                        }

                    },


                    onCancel: () => {

                        setSaving(
                            false
                        );

                    },

                });


                // Không chạy finally ngay vì Modal
                // sẽ tiếp tục xử lý sau khi Confirm/Cancel

                setSaving(
                    false
                );


                return;

            }


            // =============================================
            // NO DUPLICATE
            // =============================================

            await processSave(

                newEmployees,

                existingRecords

            );


        } catch (error) {

            console.error(
                'Save error:',
                error
            );


            console.error(
                'Response:',
                error?.response?.data
            );


            message.error(
                error?.response?.data?.message ||
                'Lưu dữ liệu thất bại.'
            );


        } finally {

            setSaving(
                false
            );

        }

    };


    // =====================================================
    // RENDER
    // =====================================================

    return (

        <div
            style={{

                width:
                    '100%',

                padding:
                    '4px 0',

                boxSizing:
                    'border-box',

            }}
        >


            {/* =============================================
                DỰ ÁN
            ============================================= */}

            <div
                style={{

                    marginBottom:
                        16,

                }}
            >

                <Typography.Text
                    strong
                    style={{

                        display:
                            'block',

                        marginBottom:
                            8,

                    }}
                >

                    <span
                        style={{

                            color:
                                '#ff4d4f',

                            marginRight:
                                4,

                        }}
                    >
                        *
                    </span>

                    Dự án

                </Typography.Text>


                <Select

                    style={{

                        width:
                            '100%',

                    }}

                    placeholder="Chọn Dự án"

                    showSearch

                    allowClear

                    filterOption={false}

                    loading={
                        loadingProjects
                    }

                    value={
                        selectedProject
                    }

                    status={
                        errors.idProject
                            ? 'error'
                            : undefined
                    }

                    onChange={
                        handleProjectChange
                    }

                    onSearch={
                        handleProjectSearch
                    }

                    options={
                        projects.map(
                            project => ({

                                value:
                                    project.id,

                                label:
                                    getProjectLabel(
                                        project
                                    ),

                            })
                        )
                    }

                />


                {errors.idProject && (

                    <Typography.Text
                        type="danger"
                        style={{

                            display:
                                'block',

                            marginTop:
                                4,

                            fontSize:
                                12,

                        }}
                    >

                        {errors.idProject}

                    </Typography.Text>

                )}

            </div>


            {/* =============================================
                ĐỘI TRƯỞNG
            ============================================= */}

            <div
                style={{

                    marginBottom:
                        16,

                }}
            >

                <Typography.Text
                    strong
                    style={{

                        display:
                            'block',

                        marginBottom:
                            8,

                    }}
                >

                    <span
                        style={{

                            color:
                                '#ff4d4f',

                            marginRight:
                                4,

                        }}
                    >
                        *
                    </span>

                    Đội trưởng

                </Typography.Text>


                <Select

                    style={{

                        width:
                            '100%',

                    }}

                    placeholder="Chọn Đội trưởng"

                    showSearch

                    allowClear

                    filterOption={false}

                    loading={
                        loadingTeamLeaders
                    }

                    value={
                        selectedTeamLeader
                    }

                    status={
                        errors.idTeamLeader
                            ? 'error'
                            : undefined
                    }

                    onChange={
                        handleTeamLeaderChange
                    }

                    onSearch={
                        handleTeamLeaderSearch
                    }

                    options={
                        teamLeaders.map(
                            employee => ({

                                value:
                                    employee.id,

                                label:
                                    getEmployeeLabel(
                                        employee
                                    ),

                            })
                        )
                    }

                />


                {errors.idTeamLeader && (

                    <Typography.Text
                        type="danger"
                        style={{

                            display:
                                'block',

                            marginTop:
                                4,

                            fontSize:
                                12,

                        }}
                    >

                        {errors.idTeamLeader}

                    </Typography.Text>

                )}

            </div>


            {/* =============================================
                NHÂN VIÊN
            ============================================= */}

            <div
                style={{

                    marginBottom:
                        24,

                }}
            >

                <Typography.Text
                    strong
                    style={{

                        display:
                            'block',

                        marginBottom:
                            8,

                    }}
                >

                    <span
                        style={{

                            color:
                                '#ff4d4f',

                            marginRight:
                                4,

                        }}
                    >
                        *
                    </span>

                    Nhân viên

                </Typography.Text>


                <Select

                    mode="multiple"

                    style={{

                        width:
                            '100%',

                    }}

                    placeholder="Chọn nhân viên"

                    showSearch

                    allowClear

                    filterOption={false}

                    maxTagCount="responsive"

                    loading={
                        loadingEmployees
                    }

                    value={
                        selectedEmployees
                    }

                    status={
                        errors.idEmployee
                            ? 'error'
                            : undefined
                    }

                    onChange={
                        handleEmployeesChange
                    }

                    onSearch={
                        handleEmployeeSearch
                    }

                    options={

                        employees

                            .filter(
                                employee =>

                                    normalizeId(
                                        employee.id
                                    ) !==
                                    normalizeId(
                                        selectedTeamLeader
                                    )

                            )

                            .map(
                                employee => ({

                                    value:
                                        employee.id,

                                    label:
                                        getEmployeeLabel(
                                            employee
                                        ),

                                })
                            )

                    }

                />


                <Typography.Text
                    type="secondary"
                    style={{

                        display:
                            'block',

                        marginTop:
                            4,

                        fontSize:
                            12,

                    }}
                >

                    Đã chọn:{' '}

                    {
                        selectedEmployees.length
                    }



                </Typography.Text>


                {errors.idEmployee && (

                    <Typography.Text
                        type="danger"
                        style={{

                            display:
                                'block',

                            marginTop:
                                4,

                            fontSize:
                                12,

                        }}
                    >

                        {errors.idEmployee}

                    </Typography.Text>

                )}

            </div>


            {/* =============================================
                FOOTER
            ============================================= */}

            <div
                style={{

                    display:
                        'flex',

                    justifyContent:
                        'flex-start',

                    paddingTop:
                        12,

                    borderTop:
                        '1px solid #f0f0f0',

                }}
            >

                <Button

                    type="primary"

                    icon={
                        <SaveOutlined />
                    }

                    loading={
                        saving
                    }

                    onClick={
                        handleSave
                    }

                >
                    Lưu

                </Button>

            </div>

        </div>

    );

};


// =========================================================
// RENDER
// =========================================================

ctx.render(
    <App />
);