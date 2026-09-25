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
    // DEFAULT DATE
    // =======================================================

    useEffect(() => {

        if (
            dayjs &&
            typeof dayjs === 'function'
        ) {

            form.setFieldsValue({

                workingDate:
                    dayjs(),

            });

        }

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

                        $ne:
                            1,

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
                            10000,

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
    // INITIAL LOAD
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


                // =============================================
                // KHÔNG CÓ TỪ KHÓA
                // =============================================

                if (
                    !keyword
                ) {

                    return employees;

                }


                // =============================================
                // FILTER THEO MÃ / TÊN
                // =============================================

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


        // Reset search khi mở Modal
        setEmployeeSearchKeyword('');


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


        // Reset search sau khi xác nhận
        setEmployeeSearchKeyword('');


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

            form.setFieldsValue({

                workingDate:
                    dayjs(),

            });

        }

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


            message.success(
                `Đã tạo chấm công cho ${rows.length} nhân viên ngày ${displayDate}.`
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

        // ===================================================
        // CHECK EMPTY
        // ===================================================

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


        // ===================================================
        // CHECK DUPLICATE EMPLOYEE
        // ===================================================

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


        // ===================================================
        // CHECK EACH ROW
        // ===================================================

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
                    `Bạn đang tạo chấm công cho ${rowsToCreate.length} nhân viên ngày ${displayDate}.`,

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

            // ===================================================
            // CHỈ KẾT THÚC LOADING SAU KHI KIỂM TRA
            // ===================================================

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
                70,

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
                180,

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

                    <Flex
                        gap={8}
                        align="center"
                    >

                        <UserOutlined />


                        <Typography.Text
                            strong
                        >

                            {
                                employee?.name ||
                                '-'
                            }

                        </Typography.Text>

                    </Flex>

                );

            },

        },


        {

            title:
                'Số giờ công',

            key:
                'workingHours',

            width:
                220,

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
                'Thao tác',

            key:
                'action',

            width:
                100,

            align:
                'center',

            render: (
                _,
                record
            ) => (

                <Button
                    danger
                    type="text"
                    icon={
                        <DeleteOutlined />
                    }
                    title="Xóa nhân viên"
                    onClick={() =>
                        removeEmployee(
                            record.idEmployee
                        )
                    }
                />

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

                    {/* ============================================= */}
                    {/* HEADER */}
                    {/* ============================================= */}

                    <Flex
                        vertical
                        gap={4}
                        style={{
                            marginBottom:
                                20,
                        }}
                    >

                        <Typography.Title
                            level={4}
                            style={{
                                margin:
                                    0,
                            }}
                        >

                            Chấm công

                        </Typography.Title>


                        <Typography.Text
                            type="secondary"
                        >

                            Chọn ngày công và nhân viên, sau đó nhập số giờ làm việc tương ứng.

                        </Typography.Text>

                    </Flex>


                    {/* ============================================= */}
                    {/* WORKING DATE */}
                    {/* ============================================= */}

                    <div
                        style={{

                            display:
                                'grid',

                            gridTemplateColumns:
                                'minmax(280px, 1fr)',

                            gap:
                                16,

                            marginBottom:
                                8,

                        }}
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
                                        '100%',

                                    maxWidth:
                                        400,

                                }}
                                format="DD/MM/YYYY"
                                placeholder="Chọn ngày công"
                                allowClear={
                                    false
                                }
                                disabledDate={(current) => {
                                    if (!current || !dayjs) {
                                        return false;
                                    }

                                    return current.isAfter(
                                        dayjs(),
                                        'day'
                                    );
                                }}
                            />

                        </Form.Item>

                    </div>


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
                                800,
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
                    {/* TOTAL */}
                    {/* ============================================= */}

                    {
                        workingRows.length > 0 &&
                        (
                            <Flex
                                justify="space-between"
                                align="center"
                                wrap="wrap"
                                gap={12}
                                style={{

                                    marginTop:
                                        16,

                                    padding:
                                        16,

                                    border:
                                        '1px solid #f0f0f0',

                                    borderRadius:
                                        8,

                                    background:
                                        '#fafafa',

                                }}
                            >

                                <Flex
                                    gap={24}
                                    wrap="wrap"
                                >

                                    <div>

                                        <Typography.Text
                                            type="secondary"
                                        >

                                            Số nhân viên

                                        </Typography.Text>


                                        <div>

                                            <Typography.Text
                                                strong
                                            >

                                                {
                                                    workingRows.length
                                                }

                                            </Typography.Text>

                                        </div>

                                    </div>


                                    <div>

                                        <Typography.Text
                                            type="secondary"
                                        >

                                            Tổng giờ công

                                        </Typography.Text>


                                        <div>

                                            <Typography.Text
                                                strong
                                            >

                                                {
                                                    workingRows

                                                        .reduce(

                                                            (
                                                                total,
                                                                row
                                                            ) =>

                                                                total +
                                                                toNumber(
                                                                    row.workingHours
                                                                ),

                                                            0

                                                        )

                                                        .toLocaleString(
                                                            'vi-VN',
                                                            {

                                                                maximumFractionDigits:
                                                                    2,

                                                            }
                                                        )
                                                } giờ

                                            </Typography.Text>

                                        </div>

                                    </div>

                                </Flex>

                            </Flex>
                        )
                    }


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
                                workingRows.length === 0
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

                        // Khôi phục selection trước khi mở Modal
                        setSelectedEmployeeIds(
                            workingRowEmployeeIds
                        );


                        // Reset search
                        setEmployeeSearchKeyword('');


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

                            marginBottom:
                                16,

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