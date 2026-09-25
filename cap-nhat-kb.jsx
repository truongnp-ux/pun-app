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
    Input,
    InputNumber,
    Tooltip,
} = antd;

const PAYROLL_PERIOD_COLLECTION =
    'PUN_Payroll_Periods';

const DECLARATION_COLLECTION =
    'PUN_Construction_Declaration_Non_BOQ';

const DECLARATION_WORKER_COLLECTION =
    'PUN_Construction_Declaration_Non_BOQ_Workers';

const PROJECT_COLLECTION =
    'MD_Project';

const AREA_COLLECTION =
    'PUN_Areas';

const CONSTRUCTION_CODE_COLLECTION =
    'PUN_Construction_Codes';

const PROCESS_TYPE_COLLECTION =
    'PUN_Process_Types';

const PROJECT_EMPLOYEE_COLLECTION =
    'PUN_Employee_MDProjects';

const WORKING_HOURS_COLLECTION =
    'PUN_Working_Hours';

const MAX_EMPLOYEES_PER_PROCESS =
    100;

const {
    SaveOutlined,
    UserOutlined,
    PlusOutlined,
    DeleteOutlined,
    CopyOutlined,
    CloseOutlined,
    SearchOutlined,
} = antdIcons;

const {
    useState,
    useEffect,
    useMemo,
    useCallback,
    useRef,
} = React;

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
        return '0';
    }

    const [start, end] =
        `${value}`.split('.') || [];

    const v =
        `${start}`.replace(
            /\B(?=(\d{3})+(?!\d))/g,
            ','
        );

    return (
        end
            ? `${v}.${end}`
            : `${v}`
    );

};


// =========================================================
// FORMAT NUMBER
// =========================================================

const formatNumber = (
    value,
    maximumFractionDigits = 2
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
        'vi-VN',
        {
            maximumFractionDigits,
            minimumFractionDigits: 0,
        }
    );

};


// =========================================================
// TO NUMBER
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


// =========================================================
// GET RELATION ID / VALUE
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


// =========================================================
// GET EMPLOYEE UNIT PRICE
// =========================================================

const getEmployeeUnitPrice = (
    employee
) => {

    if (!employee) {
        return 0;
    }

    const value =
        employee.unitPrice;

    if (
        value === null ||
        value === undefined ||
        value === ''
    ) {
        return 0;
    }

    if (
        typeof value === 'object'
    ) {

        return toNumber(
            value.value ??
            value.amount ??
            value.price ??
            value.unitPrice ??
            value.id ??
            0
        );

    }

    return toNumber(value);

};


// =========================================================
// GET EMPLOYEE SALARY COEFFICIENT
// =========================================================
//
// Hệ số được lấy từ PUN_Working_Hours
//
// NORMAL  = 1
// WEEKEND = 1.5
// HOLIDAY = 3
//
// Nếu database không có hệ số thì mặc định = 1
//

const getEmployeeSalaryCoefficient = (
    employee
) => {

    if (!employee) {
        return 1;
    }

    const coefficient =
        toNumber(
            employee.salaryCoefficient
        );

    return coefficient > 0
        ? coefficient
        : 1;

};


// =========================================================
// GET DAY TYPE LABEL
// =========================================================

const getDayTypeLabel = (
    dayType
) => {

    if (
        dayType === 'HOLIDAY'
    ) {
        return 'Ngày lễ';

    }

    if (
        dayType === 'WEEKEND'
    ) {
        return 'Ngày cuối tuần';

    }

    return 'Ngày thường';

};


// =========================================================
// GET DAY TYPE COLOR
// =========================================================

const getDayTypeColor = (
    dayType
) => {

    if (
        dayType === 'HOLIDAY'
    ) {
        return 'red';

    }

    if (
        dayType === 'WEEKEND'
    ) {
        return 'orange';

    }

    return 'default';

};


// =========================================================
// CREATE EMPTY PROCESS ROW
// =========================================================

const createEmptyProcessRow = (
    key
) => ({

    key,

    idProcessType:
        null,

    idConstructionCode:
        null,

    itemName:
        '',

    unit:
        'CÔNG',

    workingDays:
        1,

    employeeIds:
        [],

});


// =========================================================
// CALCULATE PROCESS VALUES
// =========================================================
//
// TỔNG SỐ CÔNG
// = Số công user nhập
//
// SỐ CÔNG / NHÂN VIÊN
// = Tổng số công / Số nhân viên
//
// THÀNH TIỀN / NHÂN VIÊN
// = Đơn giá × Số công/người × Hệ số
//
// THÀNH TIỀN CÔNG ĐOẠN
// = Tổng thành tiền của tất cả nhân viên
//

const calculateProcessValues = (
    row,
    employeeList = []
) => {

    const totalWorkingDays =
        toNumber(
            row.workingDays
        );

    const employeeCount =
        Array.isArray(
            row.employeeIds
        )
            ? row.employeeIds.length
            : 0;

    const workingDaysPerEmployee =
        employeeCount > 0
            ? totalWorkingDays /
            employeeCount
            : 0;

    let totalAmount = 0;

    const employeeCalculations =
        (
            row.employeeIds || []
        )
            .map(
                employeeId => {

                    const employee =
                        employeeList.find(
                            item =>
                                Number(
                                    item.id
                                ) ===
                                Number(
                                    employeeId
                                )
                        );

                    if (!employee) {

                        return null;

                    }

                    const unitPrice =
                        getEmployeeUnitPrice(
                            employee
                        );

                    const salaryCoefficient =
                        getEmployeeSalaryCoefficient(
                            employee
                        );

                    // ==========================================
                    // THÀNH TIỀN
                    // ==========================================
                    //
                    // Đơn giá × Số công/người
                    //

                    const employeeAmount =
                        unitPrice *
                        workingDaysPerEmployee;

                    totalAmount +=
                        employeeAmount;

                    return {

                        employeeId:
                            Number(
                                employeeId
                            ),

                        employee,

                        unitPrice,

                        salaryCoefficient,

                        dayType:
                            employee.dayType ||
                            'NORMAL',

                        workingDays:
                            workingDaysPerEmployee,

                        totalAmount:
                            employeeAmount,

                    };

                }
            )
            .filter(Boolean);

    return {

        workingDays:
            totalWorkingDays,

        workingDaysPerEmployee,

        totalAmount,

        employeeCalculations,

    };

};


// =========================================================
// REQUIRED LABEL
// =========================================================

const RequiredLabel = (
    text
) => (

    <span>

        <span
            style={{
                color: '#ff4d4f',
                marginRight: 4,
            }}
        >
            *
        </span>

        {text}

    </span>

);


// =========================================================
// APP
// =========================================================

const App = () => {

    // =======================================================
    // FORM
    // =======================================================

    const [form] =
        Form.useForm();

    const [processTypeForm] =
        Form.useForm();


    // =======================================================
    // STATE
    // =======================================================

    const [
        constructionCodes,
        setConstructionCodes,
    ] =
        useState([]);

    const [
        projectIds,
        setProjectIds,
    ] = useState([]);


    const [
        constructionCodeLoading,
        setConstructionCodeLoading,
    ] =
        useState(false);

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

    // Trong component App:
    const [projectIdsLoaded, setProjectIdsLoaded] = useState(false);

    // Ref cho Debounce và hủy request trùng lặp
    const projectSearchTimerRef = useRef(null);
    const projectAbortControllerRef = useRef(null);

    const [
        selectedProject,
        setSelectedProject,
    ] =
        useState(null);

    const [
        areas,
        setAreas,
    ] =
        useState([]);

    const [
        areaLoading,
        setAreaLoading,
    ] =
        useState(false);

    const [
        processTypes,
        setProcessTypes,
    ] =
        useState([]);

    const [
        processTypeLoading,
        setProcessTypeLoading,
    ] =
        useState(false);

    const [
        employees,
        setEmployees,
    ] =
        useState([]);

    const [
        processRows,
        setProcessRows,
    ] =
        useState([
            createEmptyProcessRow(
                `process-${Date.now()}`
            ),
        ]);

    const currentUser = ctx.auth.user;
    const currentRoleName = ctx.auth.roleName;


    // =======================================================
    // EMPLOYEE MODAL
    // =======================================================

    const [
        employeeModalOpen,
        setEmployeeModalOpen,
    ] =
        useState(false);

    const [
        editingProcessKey,
        setEditingProcessKey,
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
    // CREATE SUB PROCESS MODAL
    // =======================================================

    const [
        createProcessModalOpen,
        setCreateProcessModalOpen,
    ] =
        useState(false);

    const [
        creatingProcess,
        setCreatingProcess,
    ] =
        useState(false);


    // =======================================================
    // DEFAULT DATE
    // =======================================================

    useEffect(() => {

        if (
            dayjs &&
            typeof dayjs === 'function'
        ) {

            form.setFieldsValue({
                declarationDate:
                    dayjs(),
            });

        }

    }, []);

    useEffect(() => {
        const loadProjectAllowed = async () => {
            try {
                const response = await ctx.request({
                    url: `${PROJECT_EMPLOYEE_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: 10000,
                        fields: ['idProject', 'idEmployee'],
                        appends: ['employee', 'project'],
                        filter: JSON.stringify({
                            $and: [{
                                $and: {
                                    'employee.phoneNumber': {
                                        $eq: currentUser.phone,
                                    }
                                }
                            }]
                        })
                    }
                });
                const data = response?.data?.data || [];
                setProjectIds(data.map(item => item.idProject));
            } catch (error) {
                console.error('Load project allowed error:', error);
            } finally {
                setProjectIdsLoaded(true); // Đã tải xong danh sách ID cho phép
            }
        };

        if (currentRoleName === 'pundtdp') {
            loadProjectAllowed();
        } else {
            setProjectIdsLoaded(true);
        }
    }, [currentRoleName, currentUser.phone]);

    // =======================================================
    // LOAD CONSTRUCTION CODES
    // =======================================================

    const loadConstructionCodes = async () => {

        try {

            setConstructionCodeLoading(true);

            const response =
                await ctx.request({

                    url:
                        `${CONSTRUCTION_CODE_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            10000,

                        sort: [
                            'code',
                        ],

                        fields: [
                            'id',
                            'code',
                        ],

                    },

                });

            const data =
                response?.data?.data ||
                [];

            setConstructionCodes(data);

        } catch (error) {

            console.error(
                'Load construction codes error:',
                error
            );

            message.error(
                'Không thể tải danh sách mã công trình.'
            );

        } finally {

            setConstructionCodeLoading(false);

        }

    };


    // =======================================================
    // LOAD PROJECTS
    // =======================================================

    // Hàm loadProjects nâng cấp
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

    // Hàm Debounce khi gõ tìm kiếm
    const handleProjectSearch = useCallback((keyword) => {
        console.log('handleProjectSearch', keyword);
        if (projectSearchTimerRef.current) {
            clearTimeout(projectSearchTimerRef.current);
        }

        projectSearchTimerRef.current = setTimeout(() => {
            loadProjects(keyword);
        }, 500);
    }, [loadProjects]);


    // =======================================================
    // LOAD AREAS BY PROJECT
    // =======================================================

    const loadAreas = async (
        projectId
    ) => {

        if (!projectId) {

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
                            10000,

                        sort: [
                            'fullName',
                        ],

                        fields: [
                            'id',
                            'fullName',
                            'f_IDProject',
                        ],

                        filter:
                            JSON.stringify({

                                f_IDProject: {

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

            setAreas(data);

        } catch (error) {

            console.error(
                'Load area error:',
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
    // LOAD PROCESS TYPES
    // =======================================================

    const loadProcessTypes = async () => {

        try {

            setProcessTypeLoading(true);

            const response =
                await ctx.request({

                    url:
                        `${PROCESS_TYPE_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            1000,

                        sort: [
                            'id',
                        ],

                        fields: [
                            'id',
                            'code',
                            'name',
                            'type',
                        ],

                    },

                });

            const data =
                response?.data?.data ||
                [];

            setProcessTypes(data);

        } catch (error) {

            console.error(
                'Load process type error:',
                error
            );

            message.error(
                'Không thể tải danh sách công đoạn.'
            );

        } finally {

            setProcessTypeLoading(false);

        }

    };


    // =======================================================
    // CREATE SUB PROCESS TYPE
    // =======================================================

    const handleCreateSubProcess = async (
        values
    ) => {

        const name =
            String(
                values.name || ''
            ).trim();

        if (!name) {

            message.warning(
                'Vui lòng nhập tên công đoạn.'
            );

            return;

        }

        const code = name?.normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/g, "d")
            .replace(/Đ/g, "D")
            .trim()
            .replace(/\s+/g, "_");;

        try {

            setCreatingProcess(true);

            await ctx.request({

                url:
                    `${PROCESS_TYPE_COLLECTION}:create`,

                method:
                    'post',

                data: {

                    code,

                    name,

                    type:
                        'sub',

                },

            });

            message.success(
                'Tạo công đoạn phụ thành công.'
            );

            processTypeForm.resetFields();

            setCreateProcessModalOpen(false);

            await loadProcessTypes();

        } catch (error) {

            console.error(
                'Create sub process error:',
                error
            );

            message.error(
                error?.message ||
                'Không thể tạo công đoạn phụ.'
            );

        } finally {

            setCreatingProcess(false);

        }

    };


    // =======================================================
    // LOAD PROJECT EMPLOYEES BY WORKING DATE
    // =======================================================
    //
    // Flow:
    //
    // Dự án + Ngày khai báo
    //       ↓
    // PUN_Working_Hours
    //       ↓
    // employeeIds
    //       ↓
    // PUN_Employee_MDProjects
    //       ↓
    // Nhân viên thuộc dự án
    //       ↓
    // salaryCoefficient
    //
    // Chỉ load:
    // - Nhân viên thuộc dự án
    // - Không phải Team Leader
    // - Đã chấm công đúng ngày khai báo
    //

    const loadProjectEmployees = async (
        projectId,
        declarationDate
    ) => {

        if (
            !projectId ||
            !declarationDate
        ) {

            setEmployees([]);

            return;

        }

        try {

            setLoading(true);


            // ===================================================
            // NORMALIZE DATE
            // ===================================================

            const workingDate =
                declarationDate &&
                    typeof declarationDate.format ===
                    'function'

                    ? declarationDate.format(
                        'YYYY-MM-DD'
                    )

                    : String(
                        declarationDate
                    );


            if (!workingDate) {

                setEmployees([]);

                return;

            }


            // ===================================================
            // 1. LOAD CHẤM CÔNG THEO NGÀY
            // ===================================================

            const workingHoursResponse =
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

                                workingDate: {

                                    $eq:
                                        workingDate,

                                },

                            }),

                    },

                });


            const workingHours =
                workingHoursResponse?.data?.data ||
                [];


            // ===================================================
            // 2. MAP CHẤM CÔNG THEO EMPLOYEE ID
            // ===================================================
            //
            // Mỗi nhân viên lấy:
            // - workingHours
            // - dayType
            // - salaryCoefficient
            //

            const workingHourMap =
                new Map();


            workingHours.forEach(
                item => {

                    const employeeId =
                        Number(
                            getRelationId(
                                item.idEmployee
                            )
                        );

                    if (
                        !Number.isFinite(
                            employeeId
                        ) ||
                        employeeId <= 0
                    ) {

                        return;

                    }


                    // Nếu đã có record thì giữ record đầu tiên.
                    // Thông thường một nhân viên chỉ có
                    // một bản ghi chấm công trong một ngày.

                    if (
                        !workingHourMap.has(
                            employeeId
                        )
                    ) {

                        workingHourMap.set(

                            employeeId,

                            {

                                workingHours:
                                    toNumber(
                                        item.workingHours
                                    ),

                                dayType:
                                    item.dayType ||
                                    'NORMAL',

                                salaryCoefficient:
                                    toNumber(
                                        item.salaryCoefficient
                                    ) > 0

                                        ? toNumber(
                                            item.salaryCoefficient
                                        )

                                        : 1,

                            }

                        );

                    }

                }
            );


            // ===================================================
            // 3. LẤY ID NHÂN VIÊN ĐÃ CHẤM CÔNG
            // ===================================================

            const employeeIds = [
                ...workingHourMap.keys(),
            ];


            // ===================================================
            // KHÔNG CÓ NHÂN VIÊN CHẤM CÔNG
            // ===================================================

            if (
                employeeIds.length === 0
            ) {

                setEmployees([]);

                return;

            }


            // ===================================================
            // 4. LOAD NHÂN VIÊN THUỘC DỰ ÁN
            //    + ĐÃ CHẤM CÔNG
            // ===================================================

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

                            'employee.unitPrice',

                        ],

                        filter:
                            JSON.stringify({

                                $and: [

                                    // ---------------------------
                                    // THUỘC DỰ ÁN
                                    // ---------------------------

                                    {

                                        idProject: {

                                            $eq:
                                                Number(
                                                    projectId
                                                ),

                                        },

                                    },


                                    // ---------------------------
                                    // KHÔNG PHẢI TEAM LEADER
                                    // ---------------------------

                                    {

                                        isTeamLeader: {

                                            $eq:
                                                false,

                                        },

                                    },


                                    // ---------------------------
                                    // ĐÃ CHẤM CÔNG
                                    // ---------------------------

                                    {

                                        idEmployee: {

                                            $in:
                                                employeeIds,

                                        },

                                    },

                                ],

                            }),

                    },

                });


            const projectEmployeeData =
                response?.data?.data ||
                [];


            // ===================================================
            // 5. LẤY OBJECT EMPLOYEE
            // + GẮN THÔNG TIN CHẤM CÔNG
            // ===================================================

            const employeeList =
                projectEmployeeData

                    .map(
                        item => {

                            const employee =
                                item.employee;

                            if (!employee) {

                                return null;

                            }

                            const employeeId =
                                Number(
                                    getRelationId(
                                        employee.id
                                    )
                                );

                            const attendance =
                                workingHourMap.get(
                                    employeeId
                                );

                            if (!attendance) {

                                return null;

                            }

                            return {

                                ...employee,

                                Position:
                                    employee.Position,

                                skillLevel:
                                    employee.skillLevel,

                                unitPrice:
                                    getEmployeeUnitPrice(
                                        employee
                                    ),

                                // ==============================
                                // THÔNG TIN CHẤM CÔNG
                                // ==============================

                                workingHours:
                                    attendance.workingHours,

                                dayType:
                                    attendance.dayType,

                                salaryCoefficient:
                                    attendance.salaryCoefficient,

                            };

                        }
                    )

                    .filter(Boolean);


            // ===================================================
            // 6. REMOVE DUPLICATE EMPLOYEE
            // ===================================================

            const uniqueEmployees = [

                ...new Map(

                    employeeList.map(
                        employee => [

                            Number(
                                employee.id
                            ),

                            employee,

                        ]
                    )

                ).values(),

            ];


            setEmployees(
                uniqueEmployees
            );


        } catch (error) {

            console.error(
                'Load project employees by working date error:',
                error
            );

            setEmployees([]);

            message.error(
                'Không thể tải danh sách nhân viên đã chấm công.'
            );

        } finally {

            setLoading(false);

        }

    };


    // =======================================================
    // INITIAL LOAD
    // =======================================================

    // 1. Cập nhật useEffect khởi tạo
    useEffect(() => {
        if (!projectIdsLoaded) return;

        loadProjects();
        loadProcessTypes();
        loadConstructionCodes();
    }, [projectIdsLoaded, loadProjects]);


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

            idArea:
                null,

        });

        setAreas([]);


        // Xóa nhân viên đã chọn
        setProcessRows(
            previous =>
                previous.map(
                    row => ({

                        ...row,

                        employeeIds:
                            [],

                    })
                )
        );


        if (!projectId) {

            setEmployees([]);

            return;

        }


        const declarationDate =
            form.getFieldValue(
                'declarationDate'
            );


        await Promise.all([

            loadAreas(
                projectId
            ),

            loadProjectEmployees(

                projectId,

                declarationDate

            ),

        ]);

    };


    // =======================================================
    // UPDATE PROCESS ROW
    // =======================================================

    const updateProcessRow = (
        processKey,
        field,
        value
    ) => {

        setProcessRows(
            previous =>
                previous.map(
                    row => {

                        if (
                            row.key !==
                            processKey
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
    // DUPLICATE PROCESS ROW
    // =======================================================

    const duplicateProcessRow = (
        processKey
    ) => {

        setProcessRows(
            previous => {

                const sourceIndex =
                    previous.findIndex(
                        row =>
                            row.key ===
                            processKey
                    );

                if (
                    sourceIndex === -1
                ) {

                    return previous;

                }

                const sourceRow =
                    previous[
                    sourceIndex
                    ];

                const duplicatedRow = {

                    ...sourceRow,

                    key:
                        `process-${Date.now()}-${sourceIndex}`,

                    idProcessType:
                        null,

                    employeeIds:
                        [
                            ...(sourceRow.employeeIds || []),
                        ],

                };

                return [

                    ...previous.slice(
                        0,
                        sourceIndex + 1
                    ),

                    duplicatedRow,

                    ...previous.slice(
                        sourceIndex + 1
                    ),

                ];

            }
        );

    };


    // =======================================================
    // ADD PROCESS ROW
    // =======================================================

    const addProcessRow = () => {

        setProcessRows(
            previous => [

                ...previous,

                createEmptyProcessRow(
                    `process-${Date.now()}-${previous.length}`
                ),

            ]
        );

    };


    // =======================================================
    // REMOVE PROCESS ROW
    // =======================================================

    const removeProcessRow = (
        processKey
    ) => {

        if (
            processRows.length <= 1
        ) {

            message.warning(
                'Phải có ít nhất một công đoạn khai báo.'
            );

            return;

        }

        setProcessRows(
            previous =>
                previous.filter(
                    row =>
                        row.key !==
                        processKey
                )
        );

    };


    // =======================================================
    // REMOVE EMPLOYEE FROM PROCESS
    // =======================================================

    const removeEmployeeFromProcess = (
        processKey,
        employeeId
    ) => {

        setProcessRows(
            previous =>
                previous.map(
                    row => {

                        if (
                            row.key !==
                            processKey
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
    // OPEN EMPLOYEE MODAL
    // =======================================================

    const openEmployeeModal = (
        record
    ) => {

        if (!selectedProject) {

            message.warning(
                'Vui lòng chọn dự án trước.'
            );

            return;

        }

        setEditingProcessKey(
            record.key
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
            !editingProcessKey
        ) {

            return;

        }

        if (
            selectedEmployeeIds.length === 0
        ) {

            message.warning(
                'Vui lòng chọn ít nhất một nhân viên.'
            );

            return;

        }

        updateProcessRow(

            editingProcessKey,

            'employeeIds',

            selectedEmployeeIds

        );

        setEmployeeModalOpen(false);

        setEditingProcessKey(null);

    };


    // =======================================================
    // GET EMPLOYEE
    // =======================================================

    const getEmployeeById = (
        employeeId
    ) => {

        return employees.find(
            employee =>
                Number(
                    employee.id
                ) ===
                Number(
                    employeeId
                )
        );

    };


    // =======================================================
    // VALIDATE PROCESS ROW
    // =======================================================

    const validateProcessRow = (
        row,
        index
    ) => {

        const processNumber =
            index + 1;


        // ===================================================
        // TÊN HẠNG MỤC
        // ===================================================

        if (
            !row.itemName ||
            !String(
                row.itemName
            ).trim()
        ) {

            throw new Error(
                `Công đoạn ${processNumber}: Vui lòng nhập tên hạng mục.`
            );

        }

        if (
            !row.idConstructionCode
        ) {

            throw new Error(
                `Công đoạn ${processNumber}: Vui lòng chọn phân loại công việc.`
            );

        }


        // ===================================================
        // SỐ CÔNG
        // ===================================================

        if (
            row.workingDays === null ||
            row.workingDays === undefined ||
            row.workingDays === ''
        ) {

            throw new Error(
                `Công đoạn ${processNumber}: Vui lòng nhập số công.`
            );

        }


        const workingDays =
            toNumber(
                row.workingDays
            );

        if (
            workingDays <= 0
        ) {

            throw new Error(
                `Công đoạn ${processNumber}: Tổng số công phải lớn hơn 0.`
            );

        }


        // ===================================================
        // NHÂN VIÊN
        // ===================================================

        if (
            !Array.isArray(
                row.employeeIds
            ) ||
            row.employeeIds.length === 0
        ) {

            throw new Error(
                `Công đoạn ${processNumber}: Vui lòng chọn nhân viên thi công.`
            );

        }


        if (
            row.employeeIds.length >
            MAX_EMPLOYEES_PER_PROCESS
        ) {

            throw new Error(
                `Công đoạn ${processNumber}: Chỉ được chọn tối đa ${MAX_EMPLOYEES_PER_PROCESS} nhân viên.`
            );

        }


        // ===================================================
        // KIỂM TRA ĐƠN GIÁ + HỆ SỐ
        // ===================================================

        row.employeeIds.forEach(
            employeeId => {

                const employee =
                    getEmployeeById(
                        employeeId
                    );

                if (!employee) {

                    throw new Error(
                        `Công đoạn ${processNumber}: Không tìm thấy nhân viên ID ${employeeId}.`
                    );

                }

                const unitPrice =
                    getEmployeeUnitPrice(
                        employee
                    );

                if (
                    unitPrice <= 0
                ) {

                    const employeeName =
                        employee.name ||
                        employee.fullName ||
                        employee.code ||
                        employeeId;

                    throw new Error(
                        `Công đoạn ${processNumber}: Nhân viên "${employeeName}" chưa có đơn giá hoặc đơn giá không hợp lệ.`
                    );

                }


                const salaryCoefficient =
                    getEmployeeSalaryCoefficient(
                        employee
                    );

                if (
                    salaryCoefficient <= 0
                ) {

                    const employeeName =
                        employee.name ||
                        employee.fullName ||
                        employee.code ||
                        employeeId;

                    throw new Error(
                        `Công đoạn ${processNumber}: Nhân viên "${employeeName}" có hệ số lương không hợp lệ.`
                    );

                }

            }
        );

    };


    // =======================================================
    // VALIDATE DUPLICATE PROCESS
    // =======================================================

    const validateDuplicateProcessRows = () => {

        const processMap =
            new Map();

        processRows.forEach(
            (
                row,
                index
            ) => {

                const processId =
                    row.idProcessType;

                if (!processId) {

                    return;

                }

                if (
                    processMap.has(
                        String(
                            processId
                        )
                    )
                ) {

                    const previousIndex =
                        processMap.get(
                            String(
                                processId
                            )
                        );

                    const process =
                        processTypes.find(
                            item =>
                                Number(
                                    item.id
                                ) ===
                                Number(
                                    processId
                                )
                        );

                    const processName =
                        process?.name ||
                        `ID ${processId}`;

                    throw new Error(

                        `Công đoạn "${processName}" bị trùng ở dòng ${previousIndex + 1} và dòng ${index + 1}.`

                    );

                }

                processMap.set(
                    String(
                        processId
                    ),
                    index
                );

            }
        );

    };


    // =======================================================
    // CHECK PAYROLL PERIOD STATUS
    // =======================================================

    const checkPayrollPeriodLocked = async (
        declarationDate
    ) => {

        if (!declarationDate) {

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

                idConstructionDeclarationNonBOQ:
                    Number(
                        declarationId
                    ),

                idEmployee:
                    Number(
                        employeeId
                    ),

                // Số công thực tế
                actualWorkHours:
                    toNumber(
                        actualWorkHours
                    ),

                // Thành tiền đã bao gồm hệ số
                actualTotalAmount:
                    toNumber(
                        actualTotalAmount
                    ),

            },

        });

    };


    // =======================================================
    // HANDLE CANCEL
    // =======================================================

    const handleCancel = () => {

        setEmployeeModalOpen(false);

        setSelectedEmployeeIds([]);

        setCreateProcessModalOpen(false);

        setCreatingProcess(false);

        ctx?.view?.close?.();

    };


    // =======================================================
    // SUBMIT
    // =======================================================

    const handleSubmit = async (
        values
    ) => {

        if (!selectedProject) {

            message.warning(
                'Vui lòng chọn dự án.'
            );

            return;

        }

        if (!values.declarationDate) {

            message.warning(
                'Vui lòng chọn ngày khai báo.'
            );

            return;

        }


        // ===================================================
        // VALIDATE
        // ===================================================

        try {

            processRows.forEach(
                (
                    row,
                    index
                ) => {

                    validateProcessRow(
                        row,
                        index
                    );

                }
            );

            // validateDuplicateProcessRows();

        } catch (error) {

            message.warning(
                error.message
            );

            return;

        }


        // ===================================================
        // CONFIRM
        // ===================================================

        Modal.confirm({

            title:
                'Xác nhận lưu',

            content:
                `Hệ thống sẽ tạo ${processRows.length} khai báo Non BOQ và tính số công, thành tiền theo đơn giá và hệ số lương của từng nhân viên.`,

            okText:
                'Xác nhận',

            cancelText:
                'Hủy',

            centered:
                true,

            onOk:
                async () => {

                    try {

                        setLoading(true);


                        // ======================================
                        // NGÀY KHAI BÁO
                        // ======================================

                        const declarationDate =
                            values.declarationDate &&
                                typeof values.declarationDate.format ===
                                'function'

                                ? values.declarationDate.format(
                                    'YYYY-MM-DD'
                                )

                                : null;


                        // ======================================
                        // CHECK PAYROLL PERIOD
                        // ======================================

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


                        // ======================================
                        // CREATE TỪNG CÔNG ĐOẠN
                        // ======================================

                        for (
                            const row of processRows
                        ) {

                            // ==================================
                            // TÍNH TOÁN
                            // ==================================

                            const {

                                workingDays,

                                workingDaysPerEmployee,

                                totalAmount,

                                employeeCalculations,

                            } =
                                calculateProcessValues(
                                    row,
                                    employees
                                );


                            // ==================================
                            // VALIDATE CALCULATION
                            // ==================================

                            if (
                                employeeCalculations.length === 0
                            ) {

                                throw new Error(
                                    `Công đoạn "${row.itemName}" chưa có nhân viên.`
                                );

                            }


                            // ==================================
                            // CREATE DECLARATION
                            // ==================================

                            const declaration =
                                await createDeclaration({

                                    idProcessType:
                                        row.idProcessType
                                            ? Number(
                                                row.idProcessType
                                            )
                                            : null,

                                    idConstructionCode:
                                        row.idConstructionCode
                                            ? Number(
                                                row.idConstructionCode
                                            )
                                            : null,

                                    idProject:
                                        Number(
                                            selectedProject
                                        ),

                                    idArea:
                                        Number(
                                            values.idArea
                                        ),

                                    itemName:
                                        String(
                                            row.itemName
                                        ).trim(),

                                    unit:
                                        'CÔNG',

                                    quantity:
                                        workingDays,

                                    completedQuantity:
                                        workingDays,

                                    consumptionRatePerUnit:
                                        0,

                                    weightRatio:
                                        100,

                                    actualConsumptionRate:
                                        workingDays,

                                    unitPrice:
                                        0,

                                    // Tổng thành tiền
                                    // đã bao gồm hệ số
                                    totalAmount:
                                        totalAmount,

                                    workingHours:
                                        workingDays,

                                    declarationDate,

                                });


                            const declarationId =
                                declaration?.id;


                            if (!declarationId) {

                                throw new Error(
                                    `Không thể tạo khai báo Non BOQ "${row.itemName}".`
                                );

                            }


                            // ==================================
                            // CREATE EMPLOYEE WORKERS
                            // ==================================

                            for (
                                const calculation of
                                employeeCalculations
                            ) {

                                const employee =
                                    calculation.employee;

                                if (!employee) {

                                    throw new Error(
                                        `Không tìm thấy thông tin nhân viên ID ${calculation.employeeId}.`
                                    );

                                }


                                // ==================================
                                // SỐ CÔNG THỰC TẾ
                                // ==================================

                                const employeeWorkingDays =
                                    calculation.workingDays;


                                // ==================================
                                // ĐƠN GIÁ
                                // ==================================

                                const employeeUnitPrice =
                                    calculation.unitPrice;


                                // ==================================
                                // HỆ SỐ
                                // ==================================

                                const salaryCoefficient =
                                    calculation.salaryCoefficient;


                                // ==================================
                                // THÀNH TIỀN
                                //
                                // = ĐƠN GIÁ
                                // × SỐ CÔNG
                                // ==================================

                                const employeeTotalAmount =
                                    employeeUnitPrice *
                                    employeeWorkingDays;


                                await createDeclarationWorker(

                                    declarationId,

                                    calculation.employeeId,

                                    employeeWorkingDays,

                                    employeeTotalAmount

                                );

                            }

                        }


                        // ======================================
                        // SUCCESS
                        // ======================================

                        message.success(
                            'Tạo khai báo Non BOQ thành công.'
                        );


                        setTimeout(
                            () => {

                                ctx?.view?.close?.();

                            },
                            500
                        );


                    } catch (error) {

                        console.error(
                            'Create Non BOQ declaration error:',
                            error
                        );

                        message.error(
                            error?.message ||
                            'Tạo khai báo Non BOQ thất bại.'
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

    const constructionCodeOptions =
        constructionCodes.map(
            item => ({

                value:
                    item.id,

                label:
                    item.code,

            })
        );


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


    const areaOptions =
        areas.map(
            area => ({

                value:
                    area.id,

                label:
                    area.fullName ||
                    `Khu vực ${area.id}`,

            })
        );


    const processTypeOptions =
        processTypes.map(
            item => ({

                value:
                    item.id,

                label:
                    item.name,

                data: {

                    type:
                        item.type,

                },

            })
        );


    // =======================================================
    // NORMALIZE TEXT
    // =======================================================

    const normalizeText = (
        str
    ) => {

        if (!str) {

            return '';

        }

        return str

            .toString()

            .normalize('NFD')

            .replace(
                /[\u0300-\u036f]/g,
                ''
            )

            .replace(
                /đ/g,
                'd'
            )

            .replace(
                /Đ/g,
                'D'
            )

            .toLowerCase();

    };


    // =======================================================
    // FILTER EMPLOYEES
    // =======================================================

    const filteredEmployees =
        useMemo(
            () => {

                if (
                    !employees ||
                    !Array.isArray(
                        employees
                    )
                ) {

                    return [];

                }

                const keyword =
                    searchEmployeeText.trim();

                if (!keyword) {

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
                100,

        },

        {

            title:
                'Tên nhân viên',

            key:
                'name',
            width: 200,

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
                140,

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

        // ===================================================
        // ĐƠN GIÁ
        // ===================================================

        // {

        //     title:
        //         'Đơn giá',

        //     key:
        //         'unitPrice',

        //     width:
        //         100,

        //     align:
        //         'right',

        //     render: (
        //         _,
        //         record
        //     ) => {

        //         const unitPrice =
        //             getEmployeeUnitPrice(
        //                 record
        //             );

        //         return (

        //             <Typography.Text>
        //                 {formatCurrency(
        //                     unitPrice
        //                 )}
        //             </Typography.Text>

        //         );

        //     },

        // },

        // ===================================================
        // HỆ SỐ
        // ===================================================

        // {

        //     title:
        //         'Hệ số',

        //     key:
        //         'salaryCoefficient',

        //     width:
        //         130,

        //     align:
        //         'center',

        //     render: (
        //         _,
        //         record
        //     ) => {

        //         const salaryCoefficient =
        //             getEmployeeSalaryCoefficient(
        //                 record
        //             );

        //         const dayType =
        //             record.dayType ||
        //             'NORMAL';

        //         return (

        //             <Tooltip
        //                 title={
        //                     getDayTypeLabel(
        //                         dayType
        //                     )
        //                 }
        //             >

        //                 <Tag
        //                     color={
        //                         getDayTypeColor(
        //                             dayType
        //                         )
        //                     }
        //                 >
        //                     ×{salaryCoefficient}
        //                 </Tag>

        //             </Tooltip>

        //         );

        //     },

        // },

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

        getCheckboxProps: (
            record
        ) => ({

            disabled:

                !selectedEmployeeIds.includes(
                    Number(
                        record.id
                    )
                )

                &&

                selectedEmployeeIds.length >=
                MAX_EMPLOYEES_PER_PROCESS,

        }),

    };


    // =======================================================
    // PROCESS COLUMNS
    // =======================================================

    const processColumns = [

        // ===================================================
        // TÊN HẠNG MỤC
        // ===================================================

        {

            title:
                RequiredLabel(
                    'Tên hạng mục'
                ),

            key:
                'itemName',

            width:
                240,

            fixed:
                'left',

            render: (
                _,
                record
            ) => (

                <Input
                    placeholder="Nhập tên hạng mục"
                    value={
                        record.itemName
                    }
                    onChange={
                        event =>
                            updateProcessRow(

                                record.key,

                                'itemName',

                                event.target.value

                            )
                    }
                />

            ),

        },


        // ===================================================
        // PHÂN LOẠI CÔNG VIỆC
        // ===================================================

        {

            title:
                RequiredLabel(
                    'Phân loại công việc'
                ),

            key:
                'idConstructionCode',

            width:
                180,

            render: (
                _,
                record
            ) => (

                <Select
                    showSearch
                    allowClear
                    optionFilterProp="label"
                    loading={
                        constructionCodeLoading
                    }
                    placeholder="Chọn phân loại"
                    style={{
                        width: '100%',
                    }}
                    value={
                        record.idConstructionCode ||
                        undefined
                    }
                    options={
                        constructionCodeOptions
                    }
                    onChange={
                        value =>
                            updateProcessRow(
                                record.key,
                                'idConstructionCode',
                                value || null
                            )
                    }
                />

            ),

        },


        // ===================================================
        // CÔNG ĐOẠN KHAI BÁO
        // ===================================================

        {

            title:
                'Công đoạn khai báo',

            key:
                'idProcessType',

            width:
                220,

            render: (
                _,
                record
            ) => (

                <Select
                    showSearch
                    allowClear
                    optionFilterProp="label"
                    loading={
                        processTypeLoading
                    }
                    placeholder="Chọn công đoạn (không bắt buộc)"
                    style={{
                        width: '100%',
                    }}
                    value={
                        record.idProcessType ||
                        undefined
                    }
                    options={
                        processTypeOptions
                    }
                    optionRender={
                        option => {

                            const item =
                                option.data;

                            const isMain =
                                item?.data?.type ===
                                'main';

                            return (

                                <Flex
                                    align="center"
                                    justify="space-between"
                                >

                                    <Typography.Text>
                                        {
                                            option.label
                                        }
                                    </Typography.Text>

                                    <Tag
                                        color={
                                            isMain
                                                ? 'blue'
                                                : 'default'
                                        }
                                    >
                                        {
                                            isMain
                                                ? 'Chính'
                                                : 'Phụ'
                                        }
                                    </Tag>

                                </Flex>

                            );

                        }
                    }
                    onChange={
                        value =>
                            updateProcessRow(

                                record.key,

                                'idProcessType',

                                value || null

                            )
                    }
                />

            ),

        },


        // ===================================================
        // TỔNG SỐ CÔNG
        // ===================================================

        {

            title:
                RequiredLabel(
                    'Tổng số công'
                ),

            key:
                'workingDays',

            width:
                150,

            render: (
                _,
                record
            ) => (

                <InputNumber
                    min={0}
                    step={0.01}
                    precision={2}
                    placeholder="Nhập số công"
                    style={{
                        width: '100%',
                    }}
                    suffix="CÔNG"
                    value={
                        record.workingDays
                    }
                    onChange={
                        value =>
                            updateProcessRow(

                                record.key,

                                'workingDays',

                                value

                            )
                    }
                />

            ),

        },


        // ===================================================
        // SỐ CÔNG / NHÂN VIÊN
        // ===================================================

        {

            title:
                'Số công / nhân viên',

            key:
                'workingDaysPerEmployee',

            width:
                170,

            align:
                'right',

            render: (
                _,
                record
            ) => {

                const {
                    workingDaysPerEmployee,
                } =
                    calculateProcessValues(
                        record,
                        employees
                    );

                return (

                    <InputNumber
                        readOnly
                        controls={false}
                        value={
                            workingDaysPerEmployee
                        }
                        precision={2}
                        style={{
                            width: '100%',
                            pointerEvents: 'none',
                        }}
                        formatter={
                            value =>
                                formatNumber(
                                    value,
                                    2
                                )
                        }
                    />

                );

            },

        },


        // ===================================================
        // THÀNH TIỀN
        //
        // = SỐ CÔNG / NV
        // × ĐƠN GIÁ
        // × HỆ SỐ
        // ===================================================

        {

            title:
                'Thành tiền (VNĐ)',

            key:
                'totalAmount',

            width:
                190,

            align:
                'right',

            render: (
                _,
                record
            ) => {

                const {
                    totalAmount,
                } =
                    calculateProcessValues(
                        record,
                        employees
                    );

                return (

                    <InputNumber
                        readOnly
                        controls={false}
                        value={
                            totalAmount
                        }
                        precision={2}
                        style={{
                            width: '100%',
                            pointerEvents: 'none',
                        }}
                        formatter={
                            formatCurrency
                        }
                    />

                );

            },

        },


        // ===================================================
        // NHÂN VIÊN
        // ===================================================

        {

            title:
                RequiredLabel(
                    'Nhân viên thi công'
                ),

            key:
                'employeeIds',

            width:
                500,

            render: (
                _,
                record
            ) => {

                const selectedEmployees =
                    (
                        record.employeeIds ||
                        []
                    )
                        .map(
                            employeeId =>
                                getEmployeeById(
                                    employeeId
                                )
                        )
                        .filter(Boolean);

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
                    >

                        {
                            selectedEmployees.map(
                                employee => {

                                    const unitPrice =
                                        getEmployeeUnitPrice(
                                            employee
                                        );

                                    const salaryCoefficient =
                                        getEmployeeSalaryCoefficient(
                                            employee
                                        );

                                    const dayType =
                                        employee.dayType ||
                                        'NORMAL';

                                    return (

                                        <Tag
                                            key={
                                                employee.id
                                            }
                                            closable
                                            closeIcon={
                                                <CloseOutlined
                                                    style={{
                                                        color:
                                                            'red',
                                                    }}
                                                />
                                            }
                                            onClose={
                                                event => {

                                                    event.preventDefault();

                                                    removeEmployeeFromProcess(

                                                        record.key,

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

                                    );

                                }
                            )
                        }

                    </Flex>

                );

            },

        },


        // ===================================================
        // THAO TÁC
        // ===================================================

        {

            title:
                'Thao tác',

            key:
                'action',

            width:
                150,

            fixed:
                'right',

            align:
                'center',

            render: (
                _,
                record
            ) => (

                <Flex
                    gap={4}
                    justify="center"
                    align="center"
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
                        title="Nhân bản công đoạn"
                    >

                        <Button
                            icon={
                                <CopyOutlined />
                            }
                            onClick={() =>
                                duplicateProcessRow(
                                    record.key
                                )
                            }
                        />

                    </Tooltip>


                    <Tooltip
                        title="Xóa công đoạn"
                    >

                        <Button
                            danger
                            icon={
                                <DeleteOutlined />
                            }
                            onClick={() =>
                                removeProcessRow(
                                    record.key
                                )
                            }
                        />

                    </Tooltip>

                </Flex>

            ),

        },

    ];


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
                >

                    {/* ========================================== */}
                    {/* THÔNG TIN CHUNG */}
                    {/* ========================================== */}

                    <div
                        style={{

                            display:
                                'grid',

                            gridTemplateColumns:
                                'repeat(3, minmax(0, 1fr))',

                            gap:
                                16,

                            marginBottom:
                                8,

                        }}
                    >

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
                        >

                            <Select
                                showSearch
                                allowClear
                                filterOption={false}
                                loading={projectLoading}
                                placeholder="Chọn dự án"
                                options={projectOptions}
                                onSearch={handleProjectSearch} // <- Gán hàm Debounce vào đây
                                onChange={handleProjectChange}
                            />

                        </Form.Item>


                        <Form.Item
                            label="Khu vực"
                            name="idArea"
                        >

                            <Select
                                showSearch
                                allowClear
                                optionFilterProp="label"
                                loading={
                                    areaLoading
                                }
                                placeholder="Chọn khu vực"
                                options={
                                    areaOptions
                                }
                                disabled={
                                    !form.getFieldValue(
                                        'idProject'
                                    )
                                }
                            />

                        </Form.Item>


                        <Form.Item
                            label="Ngày khai báo"
                            name="declarationDate"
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
                                style={{
                                    width:
                                        '100%',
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
                                    async date => {

                                        // ==================================
                                        // XÓA NHÂN VIÊN ĐÃ CHỌN
                                        // ==================================

                                        setProcessRows(
                                            previous =>
                                                previous.map(
                                                    row => ({

                                                        ...row,

                                                        employeeIds:
                                                            [],

                                                    })
                                                )
                                        );


                                        // ==================================
                                        // KHÔNG CÓ NGÀY
                                        // ==================================

                                        if (!date) {

                                            setEmployees([]);

                                            return;

                                        }


                                        // ==================================
                                        // CHƯA CHỌN DỰ ÁN
                                        // ==================================

                                        if (!selectedProject) {

                                            setEmployees([]);

                                            return;

                                        }


                                        // ==================================
                                        // LOAD NHÂN VIÊN THEO NGÀY
                                        // ==================================

                                        await loadProjectEmployees(

                                            selectedProject,

                                            date

                                        );

                                    }
                                }
                            />

                        </Form.Item>

                    </div>


                    {/* ========================================== */}
                    {/* DANH SÁCH CÔNG ĐOẠN */}
                    {/* ========================================== */}

                    <Flex
                        justify="space-between"
                        align="center"
                        style={{

                            marginTop:
                                12,

                            marginBottom:
                                12,

                        }}
                    >

                        <div>

                            <Typography.Title
                                level={5}
                                style={{
                                    margin:
                                        0,
                                }}
                            >
                                Danh sách hạng mục Non BOQ
                            </Typography.Title>

                        </div>


                        <Button
                            icon={
                                <PlusOutlined />
                            }
                            onClick={() => {

                                processTypeForm.resetFields();

                                setCreateProcessModalOpen(
                                    true
                                );

                            }}
                        >
                            Tạo công đoạn phụ
                        </Button>

                    </Flex>


                    <Table
                        rowKey="key"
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
                                900,
                        }}
                    />


                    {/* ========================================== */}
                    {/* THÊM CÔNG ĐOẠN */}
                    {/* ========================================== */}

                    <div
                        style={{

                            marginTop:
                                16,

                            display:
                                'flex',

                            justifyContent:
                                'flex-start',

                        }}
                    >

                        <Button
                            type="dashed"
                            icon={
                                <PlusOutlined />
                            }
                            onClick={
                                addProcessRow
                            }
                        >
                            Thêm công đoạn khai báo
                        </Button>

                    </div>


                    {/* ========================================== */}
                    {/* BUTTON SAVE */}
                    {/* ========================================== */}

                    <Flex
                        justify="end"
                        style={{
                            marginTop:
                                20,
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


                {/* ============================================== */}
                {/* EMPLOYEE MODAL */}
                {/* ============================================== */}

                <Modal
                    open={
                        employeeModalOpen
                    }
                    title="Chọn nhân viên thi công"
                    width={
                        900
                    }
                    centered
                    okText="Xác nhận"
                    cancelText="Hủy"
                    onCancel={() => {

                        setEmployeeModalOpen(
                            false
                        );

                        setEditingProcessKey(
                            null
                        );

                    }}
                    onOk={
                        saveEmployeeSelection
                    }
                >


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
                                width:
                                    320,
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
                {/* CREATE SUB PROCESS MODAL */}
                {/* ============================================== */}

                <Modal
                    open={
                        createProcessModalOpen
                    }
                    title="Tạo Công đoạn phụ"
                    centered
                    okText="Tạo"
                    cancelText="Hủy"
                    confirmLoading={
                        creatingProcess
                    }
                    onCancel={() => {

                        if (
                            creatingProcess
                        ) {

                            return;

                        }

                        processTypeForm.resetFields();

                        setCreateProcessModalOpen(
                            false
                        );

                    }}
                    onOk={() => {

                        processTypeForm
                            .validateFields()
                            .then(
                                handleCreateSubProcess
                            )
                            .catch(
                                () => { }
                            );

                    }}
                >

                    <Form
                        form={
                            processTypeForm
                        }
                        layout="vertical"
                    >

                        <Form.Item
                            label="Mã công đoạn"
                            name="code"
                            hidden
                        >

                            <Input
                                placeholder="Ví dụ: CD_PHU_01"
                            />

                        </Form.Item>


                        <Form.Item
                            label="Tên công đoạn"
                            name="name"
                            rules={[
                                {

                                    required:
                                        true,

                                    message:
                                        'Vui lòng nhập tên công đoạn.',

                                },

                            ]}
                        >

                            <Input
                                placeholder="Nhập tên công đoạn phụ"
                            />

                        </Form.Item>

                    </Form>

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