const {
    React,
    antd,
    antdIcons,
    dayjs: ctxDayjs,
} = ctx.libs;

const {
    Form,
    DatePicker,
    Table,
    Button,
    Typography,
    message,
    Modal,
    Spin,
    Flex,
    Input,
    InputNumber,
    Checkbox,
    Tooltip,
} = antd;

const {
    SaveOutlined,
    UserOutlined,
    PlusOutlined,
    DeleteOutlined,
    ReloadOutlined,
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

const EMPLOYEE_COLLECTION =
    'PUN_Employees';

const WORKING_HOURS_COLLECTION =
    'PUN_Working_Hours';

const SYSTEM_CONFIG_COLLECTION =
    'PUN_System_Configurations';


// =========================================================
// CONSTANT
// =========================================================

const DEFAULT_WORKING_HOURS =
    8;

const MIN_WORKING_HOURS =
    0.1;

const MAX_WORKING_HOURS =
    24;

const MAX_DISPLAY_EMPLOYEES =
    5;


// =========================================================
// DAY TYPE
// =========================================================

const DAY_TYPE = {

    NORMAL:
        'NORMAL',

    WEEKEND:
        'WEEKEND',

    HOLIDAY:
        'HOLIDAY',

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


const toNumber = (
    value,
    defaultValue = 0
) => {

    const number =
        Number(
            value
        );


    return Number.isNaN(
        number
    )
        ? defaultValue
        : number;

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
        loading,
        setLoading,
    ] =
        useState(false);


    const [
        employeeLoading,
        setEmployeeLoading,
    ] =
        useState(false);


    const [
        employees,
        setEmployees,
    ] =
        useState([]);


    // =======================================================
    // EMPLOYEE SEARCH
    // =======================================================

    const [
        employeeSearchKeyword,
        setEmployeeSearchKeyword,
    ] =
        useState('');


    // =======================================================
    // WORKING HOUR ROWS
    // =======================================================

    const [
        workingRows,
        setWorkingRows,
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
        selectedEmployeeIds,
        setSelectedEmployeeIds,
    ] =
        useState([]);


    // =======================================================
    // SYSTEM CONFIGURATION
    // =======================================================

    const [
        systemConfigurations,
        setSystemConfigurations,
    ] =
        useState({

            HOLIDAY:
                null,

            WEEKEND:
                null,

        });


    const [
        configurationLoading,
        setConfigurationLoading,
    ] =
        useState(true);


    // =======================================================
    // GET CONFIG VALUE
    // =======================================================

    const getConfigurationValue = (
        code
    ) => {

        const config =
            systemConfigurations?.[
            code
            ];


        if (
            !config
        ) {

            return null;

        }


        const value =
            Number(
                config.value
            );


        if (
            Number.isNaN(
                value
            )
        ) {

            return null;

        }


        return value;

    };


    // =======================================================
    // LOAD SYSTEM CONFIGURATIONS
    // =======================================================

    const loadSystemConfigurations =
        async () => {

            try {

                setConfigurationLoading(
                    true
                );


                const response =
                    await ctx.request({

                        url:
                            `${SYSTEM_CONFIG_COLLECTION}:list`,

                        method:
                            'get',

                        params: {

                            page:
                                1,

                            pageSize:
                                100,

                            fields: [

                                'id',

                                'code',

                                'title',

                                'value',

                            ],

                            filter:
                                JSON.stringify({

                                    code: {

                                        $in: [

                                            'HOLIDAY',

                                            'WEEKEND',

                                        ],

                                    },

                                }),

                        },

                    });


                const data =
                    response?.data?.data ||
                    [];


                const configurationMap = {

                    HOLIDAY:
                        null,

                    WEEKEND:
                        null,

                };


                data.forEach(
                    item => {

                        const code =
                            String(
                                item?.code ||
                                ''
                            )
                                .trim()
                                .toUpperCase();


                        if (
                            code ===
                            'HOLIDAY'
                        ) {

                            configurationMap.HOLIDAY =
                                item;

                        }


                        if (
                            code ===
                            'WEEKEND'
                        ) {

                            configurationMap.WEEKEND =
                                item;

                        }

                    }
                );


                setSystemConfigurations(
                    configurationMap
                );


                // =================================================
                // VALIDATE CONFIGURATION
                // =================================================

                const holidayValue =
                    Number(
                        configurationMap
                            .HOLIDAY
                            ?.value
                    );


                const weekendValue =
                    Number(
                        configurationMap
                            .WEEKEND
                            ?.value
                    );


                if (
                    !configurationMap.HOLIDAY
                ) {

                    console.warn(
                        'Không tìm thấy cấu hình HOLIDAY trong PUN_System_Configurations.'
                    );

                } else if (
                    Number.isNaN(
                        holidayValue
                    )
                ) {

                    console.warn(
                        'Cấu hình HOLIDAY có value không hợp lệ.'
                    );

                }


                if (
                    !configurationMap.WEEKEND
                ) {

                    console.warn(
                        'Không tìm thấy cấu hình WEEKEND trong PUN_System_Configurations.'
                    );

                } else if (
                    Number.isNaN(
                        weekendValue
                    )
                ) {

                    console.warn(
                        'Cấu hình WEEKEND có value không hợp lệ.'
                    );

                }

            } catch (error) {

                console.error(
                    'Load system configurations error:',
                    error
                );


                message.error(
                    'Không thể tải cấu hình hệ số lương.'
                );

            } finally {

                setConfigurationLoading(
                    false
                );

            }

        };


    // =======================================================
    // GET SALARY COEFFICIENT
    // =======================================================

    const getSalaryCoefficient = (
        dayType
    ) => {

        if (
            dayType ===
            DAY_TYPE.HOLIDAY
        ) {

            return getConfigurationValue(
                'HOLIDAY'
            );

        }


        if (
            dayType ===
            DAY_TYPE.WEEKEND
        ) {

            return getConfigurationValue(
                'WEEKEND'
            );

        }


        return 1;

    };


    // =======================================================
    // DAY TYPE STATE
    // =======================================================

    const [
        dayType,
        setDayType,
    ] =
        useState(
            DAY_TYPE.NORMAL
        );


    // =======================================================
    // CURRENT SALARY COEFFICIENT
    // =======================================================

    const salaryCoefficient =
        useMemo(
            () => {

                return getSalaryCoefficient(
                    dayType
                );

            },
            [
                dayType,
                systemConfigurations,
            ]
        );


    // =======================================================
    // HANDLE HOLIDAY CHECKBOX
    // =======================================================

    const handleHolidayChange = (
        checked
    ) => {

        if (
            checked
        ) {

            setDayType(
                DAY_TYPE.HOLIDAY
            );

        } else if (
            dayType ===
            DAY_TYPE.HOLIDAY
        ) {

            setDayType(
                DAY_TYPE.NORMAL
            );

        }

    };


    // =======================================================
    // HANDLE WEEKEND CHECKBOX
    // =======================================================

    const handleWeekendChange = (
        checked
    ) => {

        if (
            checked
        ) {

            setDayType(
                DAY_TYPE.WEEKEND
            );

        } else if (
            dayType ===
            DAY_TYPE.WEEKEND
        ) {

            setDayType(
                DAY_TYPE.NORMAL
            );

        }

    };


    // =======================================================
    // HANDLE WORKING DATE CHANGE (AUTO WEEKEND CHECK)
    // =======================================================

    const handleWorkingDateChange = (
        date
    ) => {

        if (
            !date
        ) {

            setDayType(
                DAY_TYPE.NORMAL
            );

            return;

        }


        let dayOfWeek;

        if (
            typeof date.day === 'function'
        ) {

            dayOfWeek =
                date.day();

        } else if (
            typeof date.getDay === 'function'
        ) {

            dayOfWeek =
                date.getDay();

        } else if (
            dayjs &&
            typeof dayjs === 'function'
        ) {

            dayOfWeek =
                dayjs(
                    date
                ).day();

        } else {

            dayOfWeek =
                new Date(
                    date
                ).getDay();

        }


        if (
            dayOfWeek === 0
        ) {

            setDayType(
                DAY_TYPE.WEEKEND
            );

        } else {

            setDayType(
                DAY_TYPE.NORMAL
            );

        }

    };


    // =======================================================
    // DEFAULT DATE
    // =======================================================

    useEffect(() => {

        if (
            dayjs &&
            typeof dayjs === 'function'
        ) {

            const initialDate =
                dayjs();


            form.setFieldsValue({

                workingDate:
                    initialDate,

            });


            handleWorkingDateChange(
                initialDate
            );

        }

    }, []);


    // =======================================================
    // INITIAL CONFIG LOAD
    // =======================================================

    useEffect(() => {

        loadSystemConfigurations();

    }, []);


    // =======================================================
    // LOAD EMPLOYEES
    // =======================================================

    const loadEmployees = async (
        keyword = ''
    ) => {

        try {

            setEmployeeLoading(
                true
            );


            const baseConditions = [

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

                        $notIn: [1, 2, 7, 8, 9],

                    },

                },

            ];


            // ===================================================
            // SEARCH CODE / NAME
            // ===================================================

            if (
                keyword &&
                keyword.trim() !== ''
            ) {

                baseConditions.push({

                    $or: [

                        {

                            code: {

                                $includes:
                                    keyword.trim(),

                            },

                        },

                        {

                            name: {

                                $includes:
                                    keyword.trim(),

                            },

                        },

                    ],

                });

            }


            const filter = {

                $and: [

                    {

                        $and:
                            baseConditions,

                    },

                ],

            };


            const response =
                await ctx.request({

                    url:
                        `${EMPLOYEE_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            100000,

                        sort: [

                            'code',

                            'name',

                        ],

                        fields: [

                            'id',

                            'code',

                            'name',

                            'idPosition',

                            'status',

                            'deletedAt',

                        ],

                        appends: [

                            'Position',

                            'skillLevel',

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


            setEmployees(
                data
            );

        } catch (error) {

            console.error(
                'Load employees error:',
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
    // INITIAL EMPLOYEE LOAD
    // =======================================================

    useEffect(() => {

        loadEmployees();

    }, []);


    // =======================================================
    // FILTER EMPLOYEES
    // =======================================================

    const filteredEmployees =
        useMemo(
            () => {

                const keyword =
                    String(
                        employeeSearchKeyword ||
                        ''
                    )
                        .trim()
                        .toLowerCase();


                if (
                    !keyword
                ) {

                    return employees;

                }


                return employees.filter(
                    employee => {

                        const code =
                            String(
                                employee?.code ||
                                ''
                            )
                                .toLowerCase();


                        const name =
                            String(
                                employee?.name ||
                                ''
                            )
                                .toLowerCase();


                        return (

                            code.includes(
                                keyword
                            ) ||

                            name.includes(
                                keyword
                            )

                        );

                    }
                );

            },
            [

                employees,

                employeeSearchKeyword,

            ]
        );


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
    // SELECTED EMPLOYEE IDS
    // =======================================================

    const workingRowEmployeeIds =
        useMemo(
            () =>

                workingRows.map(
                    row =>
                        Number(
                            row.idEmployee
                        )
                ),

            [

                workingRows,

            ]
        );


    // =======================================================
    // OPEN EMPLOYEE MODAL
    // =======================================================

    const openEmployeeModal = () => {

        setSelectedEmployeeIds(
            workingRowEmployeeIds
        );


        setEmployeeSearchKeyword(
            ''
        );


        setEmployeeModalOpen(
            true
        );

    };


    // =======================================================
    // SAVE EMPLOYEE SELECTION
    // =======================================================

    const saveEmployeeSelection = () => {

        const normalizedIds =
            selectedEmployeeIds.map(
                id =>
                    Number(
                        id
                    )
            );


        const newRows =
            normalizedIds.map(
                employeeId => {

                    const existingRow =
                        workingRows.find(
                            row =>
                                Number(
                                    row.idEmployee
                                ) ===
                                Number(
                                    employeeId
                                )
                        );


                    return {

                        key:
                            employeeId,

                        idEmployee:
                            employeeId,

                        workingHours:
                            existingRow
                                ? existingRow.workingHours
                                : DEFAULT_WORKING_HOURS,

                    };

                }
            );


        setWorkingRows(
            newRows
        );


        setEmployeeSearchKeyword(
            ''
        );


        setEmployeeModalOpen(
            false
        );

    };


    // =======================================================
    // UPDATE WORKING ROW
    // =======================================================

    const updateWorkingRow = (
        employeeId,
        field,
        value
    ) => {

        setWorkingRows(
            previous =>

                previous.map(
                    row => {

                        if (
                            Number(
                                row.idEmployee
                            ) !==
                            Number(
                                employeeId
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
    // REMOVE EMPLOYEE
    // =======================================================

    const removeEmployee = (
        employeeId
    ) => {

        setWorkingRows(
            previous =>

                previous.filter(
                    row =>
                        Number(
                            row.idEmployee
                        ) !==
                        Number(
                            employeeId
                        )
                )
        );

    };


    // =======================================================
    // SET ALL DEFAULT HOURS
    // =======================================================

    const setAllDefaultHours = () => {

        if (
            workingRows.length === 0
        ) {

            message.warning(
                'Chưa có nhân viên để cập nhật giờ công.'
            );

            return;

        }


        setWorkingRows(
            previous =>

                previous.map(
                    row => ({

                        ...row,

                        workingHours:
                            DEFAULT_WORKING_HOURS,

                    })
                )

        );


        message.success(
            `Đã cập nhật tất cả thành ${DEFAULT_WORKING_HOURS} giờ.`
        );

    };


    // =======================================================
    // CREATE WORKING HOURS
    // =======================================================

    const createWorkingHours = async (
        data
    ) => {

        const response =
            await ctx.request({

                url:
                    `${WORKING_HOURS_COLLECTION}:create`,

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
    // CHECK EXISTING WORKING HOURS
    // =======================================================

    const checkExistingWorkingHours = async (
        employeeIds,
        workingDate
    ) => {

        if (
            !Array.isArray(
                employeeIds
            ) ||
            employeeIds.length === 0 ||
            !workingDate
        ) {

            return [];

        }


        const normalizedEmployeeIds =
            employeeIds.map(
                id =>
                    Number(
                        id
                    )
            );


        try {

            const response =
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
                                                normalizedEmployeeIds,

                                        },

                                    },

                                    {

                                        workingDate: {

                                            $eq:
                                                workingDate,

                                        },

                                    },

                                ],

                            }),

                    },

                });


            return (
                response?.data?.data ||
                []
            );

        } catch (error) {

            console.error(
                'Check existing working hours error:',
                error
            );


            throw new Error(
                'Không thể kiểm tra dữ liệu chấm công hiện có.'
            );

        }

    };


    // =======================================================
    // CREATE WORKING HOURS FOR ROWS
    // =======================================================

    const createWorkingHoursForRows = async (
        rows,
        workingDate
    ) => {

        for (
            const row of rows
        ) {

            await createWorkingHours({

                idEmployee:
                    Number(
                        row.idEmployee
                    ),

                workingDate,

                workingHours:
                    Number(
                        row.workingHours
                    ),

                dayType:
                    dayType,

                salaryCoefficient:
                    Number(
                        salaryCoefficient
                    ),

            });

        }

    };


    // =======================================================
    // RESET FORM DATA
    // =======================================================

    const resetFormData = () => {

        setWorkingRows(
            []
        );


        setSelectedEmployeeIds(
            []
        );


        setEmployeeSearchKeyword(
            ''
        );


        if (
            dayjs &&
            typeof dayjs === 'function'
        ) {

            const initialDate =
                dayjs();


            form.setFieldsValue({

                workingDate:
                    initialDate,

            });


            handleWorkingDateChange(
                initialDate
            );

        } else {

            setDayType(
                DAY_TYPE.NORMAL
            );

        }

    };


    // =======================================================
    // VALIDATE DAY TYPE / CONFIG
    // =======================================================

    const validateDayTypeConfiguration = () => {

        if (
            dayType ===
            DAY_TYPE.NORMAL
        ) {

            return true;

        }


        const requiredCode =
            dayType ===
                DAY_TYPE.HOLIDAY
                ? 'HOLIDAY'
                : 'WEEKEND';


        const config =
            systemConfigurations?.[
            requiredCode
            ];


        if (
            !config
        ) {

            message.error(
                `Chưa cấu hình hệ số ${requiredCode}.`
            );

            return false;

        }


        const coefficient =
            Number(
                config.value
            );


        if (
            Number.isNaN(
                coefficient
            ) ||
            coefficient <= 0
        ) {

            message.error(
                `Giá trị cấu hình ${requiredCode} không hợp lệ.`
            );

            return false;

        }


        return true;

    };


    // =======================================================
    // SUBMIT WORKING HOURS
    // =======================================================

    const submitWorkingHours = async (
        rows,
        workingDate,
        displayDate
    ) => {

        if (
            !Array.isArray(
                rows
            ) ||
            rows.length === 0
        ) {

            message.warning(
                'Không có nhân viên cần tạo chấm công.'
            );

            return;

        }


        try {

            setLoading(
                true
            );


            await createWorkingHoursForRows(

                rows,

                workingDate

            );


            const dayTypeLabel =
                dayType ===
                    DAY_TYPE.HOLIDAY

                    ? 'Ngày lễ'

                    : dayType ===
                        DAY_TYPE.WEEKEND

                        ? 'Ngày cuối tuần'

                        : 'Ngày thường';


            message.success(
                `Đã tạo chấm công cho ${rows.length} nhân viên ngày ${displayDate} - ${dayTypeLabel} - hệ số ×${salaryCoefficient}.`
            );


            resetFormData();


            setTimeout(
                () => {

                    ctx.view.close();

                },
                500
            );

        } catch (error) {

            console.error(
                'Create working hours error:',
                error
            );


            message.error(
                error?.message ||
                'Tạo chấm công thất bại.'
            );

        } finally {

            setLoading(
                false
            );

        }

    };


    // =======================================================
    // VALIDATE WORKING ROWS
    // =======================================================

    const validateWorkingRows = () => {

        if (
            !Array.isArray(
                workingRows
            ) ||
            workingRows.length === 0
        ) {

            message.warning(
                'Vui lòng chọn ít nhất một nhân viên.'
            );

            return false;

        }


        const employeeIds =
            workingRows.map(
                row =>
                    Number(
                        row.idEmployee
                    )
            );


        const uniqueEmployeeIds =
            [
                ...new Set(
                    employeeIds
                ),
            ];


        if (
            employeeIds.length !==
            uniqueEmployeeIds.length
        ) {

            message.error(
                'Danh sách nhân viên có dữ liệu trùng.'
            );

            return false;

        }


        for (
            const row of workingRows
        ) {

            const employeeId =
                getRelationId(
                    row.idEmployee
                );


            const workingHours =
                toNumber(
                    row.workingHours,
                    null
                );


            if (
                !employeeId
            ) {

                message.error(
                    'Có nhân viên không hợp lệ trong danh sách.'
                );

                return false;

            }


            if (
                workingHours === null ||
                workingHours === undefined ||
                Number.isNaN(
                    Number(
                        workingHours
                    )
                )
            ) {

                message.error(
                    'Vui lòng nhập số giờ công cho tất cả nhân viên.'
                );

                return false;

            }


            if (
                workingHours <
                MIN_WORKING_HOURS
            ) {

                message.error(
                    `Số giờ công phải lớn hơn hoặc bằng ${MIN_WORKING_HOURS}.`
                );

                return false;

            }


            if (
                workingHours >
                MAX_WORKING_HOURS
            ) {

                message.error(
                    `Số giờ công không được lớn hơn ${MAX_WORKING_HOURS} giờ/ngày.`
                );

                return false;

            }

        }


        return true;

    };


    // =======================================================
    // SUBMIT
    // =======================================================

    const handleSubmit = async (
        values
    ) => {

        // ===================================================
        // VALIDATE DATE
        // ===================================================

        if (
            !values.workingDate
        ) {

            message.warning(
                'Vui lòng chọn ngày công.'
            );

            return;

        }


        // ===================================================
        // VALIDATE CONFIGURATION
        // ===================================================

        if (
            configurationLoading
        ) {

            message.warning(
                'Hệ thống đang tải cấu hình hệ số lương. Vui lòng thử lại.'
            );

            return;

        }


        const isDayTypeValid =
            validateDayTypeConfiguration();


        if (
            !isDayTypeValid
        ) {

            return;

        }


        // ===================================================
        // VALIDATE EMPLOYEES
        // ===================================================

        const isValid =
            validateWorkingRows();


        if (
            !isValid
        ) {

            return;

        }


        // ===================================================
        // FORMAT DATE
        // ===================================================

        const workingDate =
            values.workingDate &&
                typeof values.workingDate.format ===
                'function'

                ? values.workingDate.format(
                    'YYYY-MM-DD'
                )

                : null;


        if (
            !workingDate
        ) {

            message.error(
                'Ngày công không hợp lệ.'
            );

            return;

        }


        const displayDate =
            values.workingDate.format(
                'DD/MM/YYYY'
            );


        try {

            setLoading(
                true
            );


            // ===================================================
            // GET ALL EMPLOYEE IDS
            // ===================================================

            const employeeIds =
                workingRows.map(
                    row =>
                        Number(
                            row.idEmployee
                        )
                );


            // ===================================================
            // CHECK EXISTING WORKING HOURS
            // ===================================================

            const existingRecords =
                await checkExistingWorkingHours(

                    employeeIds,

                    workingDate

                );


            // ===================================================
            // GET EXISTING EMPLOYEE IDS
            // ===================================================

            const existingEmployeeIds =
                [

                    ...new Set(

                        existingRecords

                            .map(
                                record =>
                                    Number(
                                        getRelationId(
                                            record.idEmployee
                                        )
                                    )
                            )

                            .filter(
                                id =>
                                    !Number.isNaN(
                                        id
                                    )
                            )

                    ),

                ];


            // ===================================================
            // GET ROWS TO CREATE
            // ===================================================

            const rowsToCreate =
                workingRows.filter(
                    row =>
                        !existingEmployeeIds.includes(

                            Number(
                                row.idEmployee
                            )

                        )
                );


            // ===================================================
            // GET DUPLICATE EMPLOYEES
            // ===================================================

            const duplicateEmployees =
                workingRows

                    .filter(
                        row =>
                            existingEmployeeIds.includes(

                                Number(
                                    row.idEmployee
                                )

                            )
                    )

                    .map(
                        row =>
                            getEmployeeById(
                                row.idEmployee
                            )
                    )

                    .filter(
                        Boolean
                    );


            // ===================================================
            // ALL EMPLOYEES ALREADY HAVE WORKING HOURS
            // ===================================================

            if (
                rowsToCreate.length === 0
            ) {

                message.warning(
                    `Các nhân viên được chọn đã chấm công ngày ${displayDate}.`
                );

                return;

            }


            // ===================================================
            // FOUND DUPLICATE EMPLOYEES
            // ===================================================

            if (
                duplicateEmployees.length > 0
            ) {

                var employeeNames =
                    duplicateEmployees

                        .slice(
                            0,
                            MAX_DISPLAY_EMPLOYEES
                        )

                        .map(
                            employee =>
                                employee.name ||
                                employee.code ||
                                `ID ${employee.id}`
                        )

                        .join(
                            ', '
                        );


                if (
                    duplicateEmployees.length >
                    MAX_DISPLAY_EMPLOYEES
                ) {

                    employeeNames +=
                        ` và ${duplicateEmployees.length - MAX_DISPLAY_EMPLOYEES} nhân viên khác`;

                }


                Modal.confirm({

                    title:
                        'Nhân viên đã chấm công',

                    content:

                        <div>

                            <Typography.Paragraph>

                                Nhân viên{' '}

                                <Typography.Text
                                    strong
                                >

                                    {
                                        employeeNames
                                    }

                                </Typography.Text>{' '}

                                đã chấm công ngày{' '}

                                <Typography.Text
                                    strong
                                >

                                    {
                                        displayDate
                                    }

                                </Typography.Text>.

                            </Typography.Paragraph>


                            <Typography.Paragraph
                                type="secondary"
                                style={{
                                    marginBottom:
                                        0,
                                }}
                            >

                                Hệ thống sẽ bỏ qua các nhân viên này.
                                Bạn có muốn tiếp tục?

                            </Typography.Paragraph>

                        </div>,

                    okText:
                        'Tiếp tục',

                    cancelText:
                        'Hủy',

                    centered:
                        true,

                    onOk:
                        async () => {

                            await submitWorkingHours(

                                rowsToCreate,

                                workingDate,

                                displayDate

                            );

                        },

                });


                return;

            }


            // ===================================================
            // NO DUPLICATE
            // ===================================================

            Modal.confirm({

                title:
                    'Xác nhận lưu chấm công',

                content:

                    <div>

                        <Typography.Paragraph>

                            Bạn đang tạo chấm công cho{' '}

                            <Typography.Text strong>
                                {rowsToCreate.length}
                            </Typography.Text>{' '}

                            nhân viên ngày{' '}

                            <Typography.Text strong>
                                {displayDate}
                            </Typography.Text>.

                        </Typography.Paragraph>


                        <Typography.Paragraph
                            style={{
                                marginBottom:
                                    0,
                            }}
                        >

                            Loại ngày:{' '}

                            <Typography.Text strong>

                                {
                                    dayType ===
                                        DAY_TYPE.HOLIDAY

                                        ? 'Ngày lễ'

                                        : dayType ===
                                            DAY_TYPE.WEEKEND

                                            ? 'Ngày cuối tuần'

                                            : 'Ngày thường'
                                }

                            </Typography.Text>

                        </Typography.Paragraph>

                    </div>,

                okText:
                    'Lưu',

                cancelText:
                    'Hủy',

                centered:
                    true,

                onOk:
                    async () => {

                        await submitWorkingHours(

                            rowsToCreate,

                            workingDate,

                            displayDate

                        );

                    },

            });

        } catch (error) {

            console.error(
                'Submit working hours error:',
                error
            );


            message.error(
                error?.message ||
                'Không thể kiểm tra dữ liệu chấm công.'
            );

        } finally {

            setLoading(
                false
            );

        }

    };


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

            dataIndex:
                'name',

            key:
                'name',

            width:
                220,

        },


        {

            title:
                'Chức vụ',

            key:
                'position',

            width:
                180,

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
                180,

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


            setSelectedEmployeeIds(
                normalizedKeys
            );

        },

    };


    // =======================================================
    // WORKING HOURS COLUMNS
    // =======================================================

    const workingColumns = [

        {

            title:
                'STT',

            key:
                'index',

            width:
                50,

            align:
                'center',

            render: (
                _,
                __,
                index
            ) =>
                index + 1,

        },


        {

            title:
                'Mã nhân viên',

            key:
                'code',

            width:
                120,

            render: (
                _,
                record
            ) => {

                const employee =
                    getEmployeeById(
                        record.idEmployee
                    );


                return (

                    <Typography.Text>

                        {
                            employee?.code ||
                            '-'
                        }

                    </Typography.Text>

                );

            },

        },


        {

            title:
                'Nhân viên',

            width:
                180,

            key:
                'employee',

            render: (
                _,
                record
            ) => {

                const employee =
                    getEmployeeById(
                        record.idEmployee
                    );


                return (

                    <Typography.Text
                        strong
                    >

                        {
                            employee?.name ||
                            '-'
                        }

                    </Typography.Text>

                );

            },

        },


        {

            title:
                'Giờ công',

            key:
                'workingHours',

            width:
                100,

            render: (
                _,
                record
            ) => (

                <InputNumber
                    min={
                        MIN_WORKING_HOURS
                    }
                    max={
                        MAX_WORKING_HOURS
                    }
                    step={
                        0.5
                    }
                    precision={
                        2
                    }
                    style={{
                        width:
                            '100%',
                    }}
                    value={
                        record.workingHours
                    }
                    placeholder="Nhập số giờ"
                    addonAfter="giờ"
                    onChange={
                        value =>
                            updateWorkingRow(

                                record.idEmployee,

                                'workingHours',

                                value

                            )
                    }
                />

            ),

        },


        {

            title:
                '',

            key:
                'action',

            fixed:
                'right',

            width:
                50,

            align:
                'center',

            render: (
                _,
                record
            ) => (

                <Tooltip
                    title="Xóa nhân viên"
                >

                    <Button
                        danger
                        type="text"
                        icon={
                            <DeleteOutlined />
                        }
                        onClick={() =>
                            removeEmployee(
                                record.idEmployee
                            )
                        }
                    />

                </Tooltip>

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
                    loading ||
                    configurationLoading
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


                    {/* ============================================= */}
                    {/* WORKING DATE */}
                    {/* ============================================= */}

                    <Flex
                        gap={12}
                        align="end"
                        justify="start"
                        wrap="wrap"
                    >
                        <Form.Item
                            label="Ngày công"
                            name="workingDate"
                            rules={[

                                {

                                    required:
                                        true,

                                    message:
                                        'Vui lòng chọn ngày công.',

                                },

                            ]}
                        >

                            <DatePicker
                                style={{
                                    width:
                                        300,

                                    maxWidth:
                                        400,

                                }}
                                format="DD/MM/YYYY"
                                placeholder="Chọn ngày công"
                                allowClear={
                                    false
                                }
                                onChange={(date) => {

                                    handleWorkingDateChange(
                                        date
                                    );

                                }}
                                disabledDate={(current) => {

                                    if (
                                        !current ||
                                        !dayjs
                                    ) {

                                        return false;

                                    }


                                    return current.isAfter(
                                        dayjs(),
                                        'day'
                                    );

                                }}
                            />

                        </Form.Item>
                        <Flex
                            gap={24}
                            wrap="wrap"
                            align="center"
                            style={{
                                marginBottom:
                                    20,
                            }}
                        >

                            <Checkbox
                                checked={
                                    dayType ===
                                    DAY_TYPE.HOLIDAY
                                }
                                onChange={
                                    event =>
                                        handleHolidayChange(
                                            event.target.checked
                                        )
                                }
                            >

                                Ngày lễ

                            </Checkbox>


                            <Checkbox
                                checked={
                                    dayType ===
                                    DAY_TYPE.WEEKEND
                                }
                                onChange={
                                    event =>
                                        handleWeekendChange(
                                            event.target.checked
                                        )
                                }
                            >

                                Ngày cuối tuần

                            </Checkbox>

                        </Flex>
                    </Flex>


                    {/* ============================================= */}
                    {/* EMPLOYEE HEADER */}
                    {/* ============================================= */}

                    <Flex
                        justify="space-between"
                        align="center"
                        wrap="wrap"
                        gap={12}
                        style={{
                            marginTop:
                                8,

                            marginBottom:
                                12,

                        }}
                    >

                        <Flex
                            vertical
                            gap={2}
                        >

                            <Typography.Title
                                level={5}
                                style={{
                                    margin:
                                        0,
                                }}
                            >

                                Danh sách nhân viên

                            </Typography.Title>


                            <Typography.Text
                                type="secondary"
                            >

                                Mặc định số giờ công của nhân viên mới là {DEFAULT_WORKING_HOURS} giờ.

                            </Typography.Text>

                        </Flex>


                        <Flex
                            gap={8}
                            wrap="wrap"
                        >

                            <Button
                                icon={
                                    <ReloadOutlined />
                                }
                                disabled={
                                    workingRows.length === 0
                                }
                                onClick={
                                    setAllDefaultHours
                                }
                            >

                                Tất cả {DEFAULT_WORKING_HOURS} giờ

                            </Button>


                            <Button
                                type="primary"
                                icon={
                                    <PlusOutlined />
                                }
                                onClick={
                                    openEmployeeModal
                                }
                            >

                                Thêm nhân viên

                            </Button>

                        </Flex>

                    </Flex>


                    {/* ============================================= */}
                    {/* WORKING HOURS TABLE */}
                    {/* ============================================= */}

                    <Table
                        rowKey="key"
                        bordered
                        size="middle"
                        columns={
                            workingColumns
                        }
                        dataSource={
                            workingRows
                        }
                        pagination={
                            false
                        }
                        scroll={{
                            x:
                                400,
                        }}
                        locale={{

                            emptyText:

                                <Flex
                                    vertical
                                    align="center"
                                    gap={12}
                                    style={{
                                        padding:
                                            24,
                                    }}
                                >

                                    <Typography.Text
                                        type="secondary"
                                    >

                                        Chưa có nhân viên nào được chọn.

                                    </Typography.Text>


                                    <Button
                                        type="primary"
                                        icon={
                                            <PlusOutlined />
                                        }
                                        onClick={
                                            openEmployeeModal
                                        }
                                    >

                                        Thêm nhân viên

                                    </Button>

                                </Flex>,

                        }}
                    />


                    {/* ============================================= */}
                    {/* SAVE */}
                    {/* ============================================= */}

                    <Flex
                        justify="end"
                        style={{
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
                            disabled={
                                workingRows.length === 0 ||
                                configurationLoading
                            }
                        >

                            Lưu chấm công

                        </Button>

                    </Flex>

                </Form>


                {/* ============================================= */}
                {/* EMPLOYEE MODAL */}
                {/* ============================================= */}

                <Modal
                    open={
                        employeeModalOpen
                    }
                    title="Chọn nhân viên"
                    width={
                        850
                    }
                    centered
                    okText="Xác nhận"
                    cancelText="Hủy"
                    onCancel={() => {

                        setSelectedEmployeeIds(
                            workingRowEmployeeIds
                        );


                        setEmployeeSearchKeyword(
                            ''
                        );


                        setEmployeeModalOpen(
                            false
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

                        Có thể chọn nhiều nhân viên. Nhân viên đã được chọn sẽ giữ nguyên số giờ công hiện tại.

                    </Typography.Text>


                    {/* ============================================= */}
                    {/* SEARCH EMPLOYEE */}
                    {/* ============================================= */}

                    <Input
                        allowClear
                        prefix={
                            <UserOutlined />
                        }
                        placeholder="Tìm theo Mã nhân viên hoặc Tên nhân viên"
                        value={
                            employeeSearchKeyword
                        }
                        onChange={
                            event => {

                                setEmployeeSearchKeyword(
                                    event.target.value
                                );

                            }
                        }
                        style={{

                            width:
                                '100%',
                            marginBottom: 16

                        }}

                    />


                    {/* ============================================= */}
                    {/* EMPLOYEE TABLE */}
                    {/* ============================================= */}

                    <Table
                        rowKey="id"
                        bordered
                        size="middle"
                        loading={
                            employeeLoading
                        }
                        rowSelection={
                            employeeRowSelection
                        }
                        columns={
                            employeeModalColumns
                        }
                        dataSource={
                            filteredEmployees
                        }
                        scroll={{
                            x:
                                750,
                        }}
                        pagination={{

                            pageSize:
                                10,

                            showSizeChanger:
                                false,

                            showTotal:
                                total =>
                                    `Tổng ${total} nhân viên`,

                        }}
                        locale={{

                            emptyText:

                                employeeSearchKeyword &&
                                    employeeSearchKeyword.trim() !== ''

                                    ? 'Không tìm thấy nhân viên phù hợp.'

                                    : 'Không có nhân viên.',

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