const {
    React,
    antd,
    antdIcons,
} = ctx.libs;

const {
    Table,
    Input,
    InputNumber,
    Button,
    Space,
    Card,
    Typography,
    Tag,
    Spin,
    Empty,
    Divider,
    Alert,
    Modal,
    message,
    Flex,
    Tooltip,
} = antd;

const {
    SearchOutlined,
    ReloadOutlined,
    SaveOutlined,
    CheckOutlined,
    CloseOutlined,
    EditOutlined,
} = antdIcons;

const {
    useState,
    useEffect,
    useMemo,
} = React;


/* =========================================================
 * CONFIG
 * ========================================================= */

const MASTER_DATA_COLLECTION = 'PUN_Master_Data_App';
const PROCESS_TYPE_COLLECTION = 'PUN_Process_Types';

/**
 * IMPORTANT:
 * Thay bằng Workflow Key thực tế.
 *
 * Ví dụ:
 * const WORKFLOW_KEY = 'abc123xyz';
 */
const WORKFLOW_KEY = '3wdxukobbk8';


/* =========================================================
 * HELPERS
 * ========================================================= */

const toNumber = (value) => {
    if (
        value === null ||
        value === undefined ||
        value === ''
    ) {
        return 0;
    }

    const number = Number(value);

    return Number.isFinite(number)
        ? number
        : 0;
};


const formatNumber = (value) => {
    const number = toNumber(value);

    return number.toLocaleString('vi-VN', {
        maximumFractionDigits: 2,
    });
};


const getRelationId = (value) => {
    if (
        value === null ||
        value === undefined
    ) {
        return null;
    }

    if (
        typeof value === 'object' &&
        value !== null
    ) {
        return value.id ?? null;
    }

    return value;
};


/**
 * Normalize text để tìm kiếm không phân biệt
 * dấu tiếng Việt.
 */
const normalizeText = (value) => {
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


/* =========================================================
 * MAIN COMPONENT
 * ========================================================= */

const BulkWeightRatioApp = () => {

    /* -----------------------------------------------------
     * State
     * ----------------------------------------------------- */

    const [
        loadingMasterData,
        setLoadingMasterData,
    ] = useState(false);

    const [
        loadingProcessTypes,
        setLoadingProcessTypes,
    ] = useState(false);

    const [
        submitting,
        setSubmitting,
    ] = useState(false);

    const [
        masterData,
        setMasterData,
    ] = useState([]);

    const [
        page,
        setPage,
    ] = useState(1);

    const [
        pageSize,
        setPageSize,
    ] = useState(10);

    const [
        totalMasterData,
        setTotalMasterData,
    ] = useState(0);

    const [
        processTypes,
        setProcessTypes,
    ] = useState([]);

    const [
        selectedRowKeys,
        setSelectedRowKeys,
    ] = useState([]);

    /**
     * weightRatios:
     *
     * {
     *   processTypeId: number,
     *   weightRatio: number
     * }
     */
    const [
        weightRatios,
        setWeightRatios,
    ] = useState({});


    /* -----------------------------------------------------
     * Load Master Data
     * ----------------------------------------------------- */

    const loadMasterData = async (
        targetPage = page,
        targetPageSize = pageSize
    ) => {

        setLoadingMasterData(true);

        try {

            const response = await ctx.request({
                url: `${MASTER_DATA_COLLECTION}:list`,
                method: 'get',

                params: {
                    page: targetPage,

                    pageSize: targetPageSize,

                    filter: {
                        parentId: {
                            $empty: true,
                        },
                    },

                    sort: [
                        'id',
                    ],

                    fields: [
                        'id',

                        'idProcessType',
                        'idSalaryRate',
                        'idProject',

                        'parentId',

                        'sourceType',

                        'plantCode',

                        'boqCode',
                        'boqLine',
                        'boqCategory',

                        'type',

                        'itemCode',
                        'itemName',

                        'unit',

                        'quantity',
                        'unitPrice',

                        'consumptionRatePerUnit',

                        'createdAt',
                        'updatedAt',
                    ],
                },
            });

            const rows =
                response?.data?.data ||
                (Array.isArray(response?.data) ? response?.data : []);

            const total =
                response?.data?.meta?.count ??
                response?.data?.meta?.totalCount ??
                response?.data?.count ??
                (Array.isArray(rows) ? rows.length : 0);

            setMasterData(
                Array.isArray(rows)
                    ? rows
                    : []
            );

            setTotalMasterData(total);

            setPage(targetPage);

            setPageSize(targetPageSize);

        } catch (error) {

            console.error(
                'loadMasterData error:',
                error
            );

            message.error(
                'Không thể tải danh sách Hạng mục.'
            );

            setMasterData([]);

            setTotalMasterData(0);

        } finally {

            setLoadingMasterData(false);

        }
    };


    /* -----------------------------------------------------
     * Load Process Types
     * ----------------------------------------------------- */

    const loadProcessTypes = async () => {

        setLoadingProcessTypes(true);

        try {

            const response = await ctx.request({
                url: `${PROCESS_TYPE_COLLECTION}:list`,
                method: 'get',

                params: {
                    pageSize: 500,

                    paginate: false,

                    sort: [
                        'id',
                    ],

                    fields: [
                        'id',
                        'code',
                        'name',
                        'type',
                        'weightRatio',
                    ],
                    filter: {
                        type: {
                            $eq: 'main',
                        },
                    }
                },
            });

            const rows =
                response?.data?.data ||
                response?.data ||
                [];

            const processRows =
                Array.isArray(rows)
                    ? rows
                    : [];

            setProcessTypes(processRows?.map(item => ({
                ...item,
                weightRatio: item.weightRatio * 100,
            })));

            /**
             * Khởi tạo tỷ trọng mặc định.
             *
             * Lấy từ PUN_Process_Types.weightRatio
             */
            const initialRatios = {};

            processRows.forEach((item) => {

                initialRatios[item.id] =
                    toNumber(item.weightRatio * 100);

            });

            setWeightRatios(
                initialRatios
            );

        } catch (error) {

            console.error(
                'loadProcessTypes error:',
                error
            );

            message.error(
                'Không thể tải danh sách Công đoạn thi công.'
            );

            setProcessTypes([]);

        } finally {

            setLoadingProcessTypes(false);

        }
    };


    /* -----------------------------------------------------
     * Initial Load
     * ----------------------------------------------------- */

    useEffect(() => {

        loadMasterData();

        loadProcessTypes();

    }, []);


    /* -----------------------------------------------------
     * Selected master data
     * ----------------------------------------------------- */

    const selectedMasterData = useMemo(() => {

        const selectedIds =
            new Set(
                selectedRowKeys.map(
                    (id) => String(id)
                )
            );

        return masterData.filter(
            (item) =>
                selectedIds.has(
                    String(item.id)
                )
        );

    }, [
        masterData,
        selectedRowKeys,
    ]);


    /* -----------------------------------------------------
     * Total Weight Ratio
     * ----------------------------------------------------- */

    const totalWeightRatio = useMemo(() => {

        return processTypes.reduce(
            (total, item) => {

                return (
                    total +
                    toNumber(
                        weightRatios[item.id]
                    )
                );

            },
            0
        );

    }, [
        processTypes,
        weightRatios,
    ]);


    const isWeightRatioValid = useMemo(() => {

        return (
            Math.abs(
                totalWeightRatio - 100
            ) < 0.000001
        );

    }, [
        totalWeightRatio,
    ]);


    /* -----------------------------------------------------
     * Update Ratio
     * ----------------------------------------------------- */

    const updateWeightRatio = (
        processTypeId,
        value
    ) => {

        let nextValue =
            value === null ||
                value === undefined ||
                value === ''
                ? 0
                : Number(value);

        if (!Number.isFinite(nextValue)) {
            nextValue = 0;
        }

        /**
         * Không cho âm.
         */
        if (nextValue < 0) {
            nextValue = 0;
        }

        /**
         * Không cho vượt 100%.
         */
        if (nextValue > 100) {
            nextValue = 100;
        }

        setWeightRatios(
            (previous) => ({
                ...previous,

                [processTypeId]:
                    nextValue,
            })
        );

    };


    /* -----------------------------------------------------
     * Search column
     * ----------------------------------------------------- */

    const getColumnSearchProps = (
        dataIndex,
        title
    ) => {

        return {

            filterDropdown: ({
                setSelectedKeys,
                selectedKeys,
                confirm,
                clearFilters,
            }) => {

                return (
                    <div
                        style={{
                            padding: 8,
                            width: 260,
                        }}
                        onKeyDown={(event) => {
                            event.stopPropagation();
                        }}
                    >

                        <Input
                            autoFocus
                            placeholder={`Tìm ${title}`}
                            value={
                                selectedKeys[0]
                            }
                            onChange={(event) => {

                                setSelectedKeys(
                                    event.target.value
                                        ? [event.target.value]
                                        : []
                                );

                            }}
                            onPressEnter={() => {
                                confirm();
                            }}
                            style={{
                                marginBottom: 8,
                            }}
                        />

                        <Space>

                            <Button
                                type="primary"
                                size="small"
                                icon={
                                    <SearchOutlined />
                                }
                                onClick={() => {
                                    confirm();
                                }}
                            >
                                Tìm
                            </Button>

                            <Button
                                size="small"
                                onClick={() => {

                                    clearFilters?.();

                                    confirm({
                                        closeDropdown:
                                            true,
                                    });

                                }}
                            >
                                Xóa
                            </Button>

                        </Space>

                    </div>
                );

            },

            filterIcon: (filtered) => (
                <SearchOutlined
                    style={{
                        color: filtered
                            ? '#1677ff'
                            : undefined,
                    }}
                />
            ),

            onFilter: (
                value,
                record
            ) => {

                return normalizeText(
                    record?.[dataIndex]
                ).includes(
                    normalizeText(value)
                );

            },

        };

    };


    /* -----------------------------------------------------
     * Master Data Columns
     * ----------------------------------------------------- */

    const masterDataColumns = useMemo(() => {

        return [

            {
                title: 'Mã hạng mục',
                dataIndex: 'itemCode',
                key: 'itemCode',
                width: 140,

                ...getColumnSearchProps(
                    'itemCode',
                    'Mã hạng mục'
                ),

                render: (value) => (
                    <Typography.Text
                        strong
                    >
                        {value || '-'}
                    </Typography.Text>
                ),
            },

            {
                title: 'Tên hạng mục',
                dataIndex: 'itemName',
                key: 'itemName',
                width: 200,
                fixed: 'left',

                ...getColumnSearchProps(
                    'itemName',
                    'Tên hạng mục'
                ),

                render: (value) => (
                    <Tooltip
                        title={value}
                    >
                        <Typography.Text>
                            {value || '-'}
                        </Typography.Text>
                    </Tooltip>
                ),
            },

            {
                title: 'Mã BOQ',
                dataIndex: 'boqCode',
                key: 'boqCode',
                width: 140,

                ...getColumnSearchProps(
                    'boqCode',
                    'Mã BOQ'
                ),

                render: (value) =>
                    value || '-',
            },

            {
                title: 'Line BOQ',
                dataIndex: 'boqLine',
                key: 'boqLine',
                width: 100,

                ...getColumnSearchProps(
                    'boqLine',
                    'Line BOQ'
                ),

                render: (value) =>
                    value || '-',
            },

            {
                title: 'Loại BOQ',
                dataIndex: 'boqCategory',
                key: 'boqCategory',
                width: 180,

                ...getColumnSearchProps(
                    'boqCategory',
                    'Loại BOQ'
                ),

                render: (value) =>
                    value || '-',
            },

            {
                title: 'Phân loại',
                dataIndex: 'type',
                key: 'type',
                width: 100,

                ...getColumnSearchProps(
                    'type',
                    'Phân loại IPO SAP'
                ),

                render: (value) =>
                    value || '-',
            },

            {
                title: 'Mã nhà máy',
                dataIndex: 'plantCode',
                key: 'plantCode',
                width: 140,

                ...getColumnSearchProps(
                    'plantCode',
                    'Mã nhà máy'
                ),

                render: (value) =>
                    value || '-',
            },

        ];

    }, []);


    /* -----------------------------------------------------
     * Process Type Columns
     * ----------------------------------------------------- */

    const processTypeColumns = useMemo(() => {

        return [

            {
                title: 'Tên công đoạn',
                dataIndex: 'name',
                key: 'name',
                width: 300,

                render: (value) =>
                    value || '-',
            },

            {
                title: 'Tỷ trọng mặc định',
                dataIndex: 'weightRatio',
                key: 'defaultWeightRatio',
                width: 180,

                align: 'right',

                render: (value) => (
                    <Tag>
                        {formatNumber(value)}%
                    </Tag>
                ),
            },

            {
                title: 'Tỷ trọng áp dụng',
                key: 'weightRatioInput',
                width: 220,

                align: 'right',

                render: (_, record) => (

                    <InputNumber
                        min={0}
                        max={100}
                        value={
                            weightRatios[
                            record.id
                            ] ?? 0
                        }
                        addonAfter="%"
                        style={{
                            width: 160,
                        }}
                        onChange={(value) => {

                            updateWeightRatio(
                                record.id,
                                value
                            );

                        }}
                    />

                ),
            },

        ];

    }, [
        weightRatios,
    ]);


    /* -----------------------------------------------------
     * Row Selection
     * ----------------------------------------------------- */

    const rowSelection = {

        selectedRowKeys,

        onChange: (
            keys
        ) => {

            setSelectedRowKeys(
                keys
            );

        },

    };


    /* -----------------------------------------------------
     * Reset
     * ----------------------------------------------------- */

    const handleReset = () => {

        setSelectedRowKeys([]);

        const resetRatios = {};

        processTypes.forEach(
            (item) => {

                resetRatios[item.id] =
                    toNumber(
                        item.weightRatio
                    );

            }
        );

        setWeightRatios(
            resetRatios
        );

    };


    /* -----------------------------------------------------
     * Reload
     * ----------------------------------------------------- */

    const handleReload = async () => {

        setSelectedRowKeys([]);

        await Promise.all([
            loadMasterData(1, pageSize),
            loadProcessTypes(),
        ]);

        message.success(
            'Đã làm mới dữ liệu.'
        );

    };


    /* -----------------------------------------------------
     * Validate
     * ----------------------------------------------------- */

    const validateBeforeSubmit = () => {

        if (
            selectedRowKeys.length === 0
        ) {

            message.warning(
                'Vui lòng chọn ít nhất một Hạng mục.'
            );

            return false;
        }

        if (
            processTypes.length === 0
        ) {

            message.error(
                'Không có Công đoạn thi công để cập nhật.'
            );

            return false;
        }

        const invalidProcess = processTypes.find(
            (item) => {

                const value =
                    toNumber(
                        weightRatios[item.id]
                    );

                return (
                    value < 0 ||
                    value > 100
                );

            }
        );

        if (invalidProcess) {

            message.error(
                `Tỷ trọng công đoạn "${invalidProcess.name}" phải nằm trong khoảng 0% - 100%.`
            );

            return false;
        }

        if (
            !isWeightRatioValid
        ) {

            message.error(
                `Tổng tỷ trọng hiện tại là ${formatNumber(totalWeightRatio)}%. Tổng tỷ trọng phải bằng 100%.`
            );

            return false;
        }

        if (
            !WORKFLOW_KEY ||
            WORKFLOW_KEY === 'YOUR_WORKFLOW_KEY'
        ) {

            message.error(
                'Chưa cấu hình Workflow Key.'
            );

            return false;
        }

        return true;
    };


    /* -----------------------------------------------------
     * Build Workflow Payload
     * ----------------------------------------------------- */

    const buildWeightRatioPayload = () => {

        return processTypes.map(
            (processType) => ({

                idProcessType:
                    processType.id,

                code:
                    processType.code || null,

                name:
                    processType.name || null,

                type:
                    processType.type || null,

                weightRatio:
                    toNumber(
                        weightRatios[
                        processType.id
                        ]
                    ),

            })
        );

    };


    /* -----------------------------------------------------
     * Trigger Workflow
     * ----------------------------------------------------- */

    const triggerWorkflowForMasterData = async (
        masterDataRecord,
        ratios
    ) => {

        const id =
            masterDataRecord.id;

        const response =
            await ctx.request({

                url:
                    `${MASTER_DATA_COLLECTION}:trigger/${id}`,

                method:
                    'post',

                params: {
                    triggerWorkflows:
                        WORKFLOW_KEY,
                },

                data: {

                    /**
                     * Record ID
                     */
                    id,

                    /**
                     * Loại action.
                     * Workflow có thể dùng field này
                     * để kiểm tra nghiệp vụ.
                     */
                    actionType:
                        'BULK_UPDATE_WEIGHT_RATIO',

                    /**
                     * Hạng mục đang được xử lý.
                     */
                    masterDataId:
                        id,

                    /**
                     * Tổng tỷ trọng.
                     */
                    totalWeightRatio:
                        100,

                    /**
                     * Bộ tỷ trọng người dùng nhập.
                     */
                    weightRatios:
                        ratios,

                },

                skipNotify:
                    true,

            });

        return response;
    };


    /* -----------------------------------------------------
     * Submit
     * ----------------------------------------------------- */

    const handleSubmit = async () => {

        if (
            !validateBeforeSubmit()
        ) {
            return;
        }

        const ratios =
            buildWeightRatioPayload();

        Modal.confirm({

            title:
                'Xác nhận chỉnh sửa tỷ trọng',

            width:
                650,

            content: (

                <div>

                    <Typography.Paragraph>

                        Bạn đang áp dụng tỷ trọng cho:

                    </Typography.Paragraph>

                    <Typography.Text
                        strong
                    >
                        {selectedMasterData.length}
                        {' '}
                        Hạng mục
                    </Typography.Text>

                    <Divider
                        style={{
                            margin:
                                '12px 0',
                        }}
                    />

                    <Space
                        wrap
                    >

                        {ratios.map(
                            (item) => (

                                <Tag
                                    key={
                                        item.idProcessType
                                    }
                                >
                                    {item.name}
                                    :
                                    {' '}
                                    {
                                        formatNumber(
                                            item.weightRatio
                                        )
                                    }%
                                </Tag>

                            )
                        )}

                    </Space>

                    <Divider
                        style={{
                            margin:
                                '12px 0',
                        }}
                    />

                    <Typography.Text
                        type="warning"
                    >
                        Tổng tỷ trọng:
                        {' '}
                        {formatNumber(
                            totalWeightRatio
                        )}
                        %
                    </Typography.Text>

                </div>

            ),

            okText:
                'Xác nhận cập nhật',

            cancelText:
                'Hủy',

            onOk:
                async () => {

                    setSubmitting(true);

                    try {

                        let successCount = 0;

                        const failedItems = [];

                        /**
                         * Trigger tuần tự.
                         *
                         * Lý do:
                         * - tránh gửi quá nhiều request
                         *   đồng thời
                         * - dễ xác định Hạng mục lỗi
                         */
                        for (
                            const masterDataRecord
                            of selectedMasterData
                        ) {

                            try {

                                await triggerWorkflowForMasterData(
                                    masterDataRecord,
                                    ratios
                                );

                                successCount++;

                            } catch (error) {

                                console.error(
                                    'Trigger workflow error:',
                                    masterDataRecord,
                                    error
                                );

                                failedItems.push(
                                    masterDataRecord
                                );

                            }

                        }

                        if (
                            failedItems.length === 0
                        ) {

                            message.success(
                                `Đã cập nhật tỷ trọng thành công cho ${successCount} Hạng mục.`
                            );

                            setSelectedRowKeys([]);
                            ctx.view.close();

                            return;

                        }

                        if (
                            successCount > 0
                        ) {

                            message.warning(
                                `Đã cập nhật thành công tỷ trọng cho ${successCount} Hạng mục, ${failedItems.length} Hạng mục lỗi.`
                            );

                        } else {

                            message.error(
                                'Không có Hạng mục nào cập nhật tỷ trọng thành công.'
                            );

                        }

                    } finally {

                        setSubmitting(false);

                    }

                },

        });

    };


    /* -----------------------------------------------------
     * Render
     * ----------------------------------------------------- */

    return (

        <div
        >

            {/* =================================================
             * HEADER
             * ================================================= */}

            {/* <Card
                size="small"
                style={{
                    marginBottom: 16,
                }}
            >

                <Flex
                    justify="space-between"
                    align="center"
                    wrap="wrap"
                    gap={12}
                >

                    <div>

                        <Typography.Title
                            level={4}
                            style={{
                                margin: 0,
                            }}
                        >
                            Chọn các Hạng mục và áp dụng
                            tỷ trọng Công đoạn thi công.
                        </Typography.Title>

                    </div>

                    <Space>

                        <Button
                            icon={
                                <ReloadOutlined />
                            }
                            onClick={
                                handleReload
                            }
                            disabled={
                                submitting
                            }
                        >
                            Làm mới
                        </Button>

                        <Button
                            icon={
                                <CloseOutlined />
                            }
                            onClick={
                                handleReset
                            }
                            disabled={
                                submitting
                            }
                        >
                            Bỏ chọn / Khôi phục
                        </Button>

                    </Space>

                </Flex>

            </Card> */}


            {/* =================================================
             * MASTER DATA
             * ================================================= */}

            <Card
                size="small"
                title={

                    <Flex
                        justify="space-between"
                        align="center"
                    >

                        <Space>

                            <Typography.Text
                                strong
                            >
                                Chọn Hạng mục
                            </Typography.Text>



                        </Space>

                        <Tag
                            color={
                                selectedRowKeys.length > 0
                                    ? 'blue'
                                    : undefined
                            }
                        >
                            Đã chọn:
                            {' '}
                            {selectedRowKeys.length}
                        </Tag>

                    </Flex>

                }
                style={{
                    marginBottom: 16,
                }}
            >

                <Table

                    rowKey="id"

                    rowSelection={
                        rowSelection
                    }

                    columns={
                        masterDataColumns
                    }

                    dataSource={
                        masterData
                    }

                    loading={
                        loadingMasterData
                    }

                    scroll={{
                        x: 900,
                        y: 380,
                    }}

                    size="small"

                    bordered

                    pagination={{
                        current: page,

                        pageSize: pageSize,

                        total: totalMasterData,

                        showSizeChanger: true,

                        pageSizeOptions: [
                            10,
                            20,
                            50,
                            100,
                        ],

                        showTotal:
                            (total) =>
                                `Tổng ${total} Hạng mục`,

                        onChange: (newPage, newPageSize) => {
                            loadMasterData(newPage, newPageSize);
                        },
                    }}

                    locale={{
                        emptyText:
                            loadingMasterData
                                ? (
                                    <Spin />
                                )
                                : (
                                    <Empty
                                        description={
                                            'Không có Hạng mục'
                                        }
                                    />
                                ),
                    }}

                />

            </Card>


            {/* =================================================
             * PROCESS TYPES
             * ================================================= */}

            <Card
                size="small"
                title={

                    <Flex
                        justify="space-between"
                        align="center"
                    >

                        <Space>

                            <Typography.Text
                                strong
                            >
                                Thiết lập tỷ trọng Công đoạn thi công
                            </Typography.Text>



                        </Space>

                        <Tag
                            color={
                                isWeightRatioValid
                                    ? 'success'
                                    : 'error'
                            }
                        >
                            Tổng:
                            {' '}
                            {formatNumber(
                                totalWeightRatio
                            )}
                            %
                        </Tag>

                    </Flex>

                }
            >

                {
                    !isWeightRatioValid
                        ? (

                            <Alert

                                type="error"

                                showIcon

                                message={
                                    'Tổng tỷ trọng phải bằng 100%'
                                }

                                description={
                                    `Hiện tại tổng tỷ trọng là ${formatNumber(totalWeightRatio)}%. Vui lòng điều chỉnh lại trước khi cập nhật.`
                                }

                                style={{
                                    marginBottom: 16,
                                }}

                            />

                        )
                        : (

                            <Alert

                                type="success"

                                showIcon

                                message={
                                    'Tỷ trọng hợp lệ'
                                }

                                description={
                                    'Tổng tỷ trọng các Công đoạn thi công hiện tại bằng 100%.'
                                }

                                style={{
                                    marginBottom: 16,
                                }}

                            />

                        )
                }


                <Table

                    rowKey="id"

                    columns={
                        processTypeColumns
                    }

                    dataSource={
                        processTypes
                    }

                    loading={
                        loadingProcessTypes
                    }

                    size="small"

                    bordered

                    pagination={false}

                    locale={{
                        emptyText:
                            loadingProcessTypes
                                ? (
                                    <Spin />
                                )
                                : (
                                    <Empty
                                        description={
                                            'Không có Công đoạn thi công'
                                        }
                                    />
                                ),
                    }}

                // summary={() => (

                //     <Table.Summary.Row>

                //         <Table.Summary.Cell
                //             index={0}
                //             colSpan={2}
                //         >

                //             <Typography.Text
                //                 strong
                //             >
                //                 Tổng tỷ trọng
                //             </Typography.Text>

                //         </Table.Summary.Cell>

                //         <Table.Summary.Cell
                //             index={2}
                //             align="right"
                //         >

                //             <Typography.Text
                //                 strong
                //                 type={
                //                     isWeightRatioValid
                //                         ? undefined
                //                         : 'danger'
                //                 }
                //             >
                //                 {formatNumber(
                //                     totalWeightRatio
                //                 )}
                //                 %
                //             </Typography.Text>

                //         </Table.Summary.Cell>

                //     </Table.Summary.Row>

                // )}

                />


                <Divider />


                {/* =================================================
                 * FOOTER
                 * ================================================= */}

                <Flex
                    justify="space-between"
                    align="center"
                    wrap="wrap"
                    gap={12}
                >

                    <div>

                        {
                            selectedRowKeys.length === 0
                                ? (

                                    <Typography.Text
                                        type="warning"
                                    >
                                        Vui lòng chọn Hạng mục
                                        ở bảng phía trên.
                                    </Typography.Text>

                                )
                                : (

                                    <Typography.Text>

                                        Sẽ áp dụng cho
                                        {' '}
                                        <Typography.Text
                                            strong
                                        >
                                            {selectedRowKeys.length}
                                        </Typography.Text>
                                        {' '}
                                        Hạng mục.

                                    </Typography.Text>

                                )
                        }

                    </div>


                    <Button

                        type="primary"

                        size="large"

                        icon={
                            <SaveOutlined />
                        }

                        loading={
                            submitting
                        }

                        disabled={
                            selectedRowKeys.length === 0 ||
                            !isWeightRatioValid ||
                            processTypes.length === 0
                        }

                        onClick={
                            handleSubmit
                        }

                    >
                        Cập nhật
                    </Button>

                </Flex>

            </Card>

        </div>

    );
};


/* =========================================================
 * RENDER
 * ========================================================= */

ctx.render(
    <BulkWeightRatioApp />
);