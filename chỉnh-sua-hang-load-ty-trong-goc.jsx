const {
    React,
    antd,
    antdIcons,
} = ctx.libs;

const {
    Table,
    Input,
    Select,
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
    useRef,
} = React;


/* =========================================================
 * CONFIG
 * ========================================================= */

const MASTER_DATA_COLLECTION = 'PUN_Master_Data_App';
const PROCESS_TYPE_COLLECTION = 'PUN_Process_Types';
const PROJECT_COLLECTION = 'PUN_Projects';
const PROJECT_SEARCH_DELAY = 1000;

/**
 * Workflow Key thực tế
 */
const WORKFLOW_KEY = '3wdxukobbk8';


/* =========================================================
 * HELPERS
 * ========================================================= */

/**
 * Convert value to number safely.
 */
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


/**
 * Format number theo locale Việt Nam.
 */
const formatNumber = (value) => {

    const number = toNumber(value);

    return number.toLocaleString('vi-VN', {
        maximumFractionDigits: 2,
    });
};


/**
 * Lấy ID từ relation hoặc primitive value.
 */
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


/* =========================================================
 * MAIN COMPONENT
 * ========================================================= */

const BulkWeightRatioApp = () => {

    /* -----------------------------------------------------
     * Loading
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


    /* -----------------------------------------------------
     * Master Data
     * ----------------------------------------------------- */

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


    /* -----------------------------------------------------
     * Search
     *
     * searchInputFilters:
     * Giá trị đang nhập trên UI.
     *
     * appliedSearchFilters:
     * Giá trị thực tế đang áp dụng cho Backend.
     *
     * Tự áp dụng bộ lọc văn bản sau 1 giây ngừng nhập.
     * Dự án được áp dụng ngay khi chọn.
     * ----------------------------------------------------- */

    const [
        searchInputFilters,
        setSearchInputFilters,
    ] = useState({
        idProject: '',
        itemCode: '',
        itemName: '',
        boqCode: '',
    });

    const [
        appliedSearchFilters,
        setAppliedSearchFilters,
    ] = useState({});


    const [debouncedTextFilters, setDebouncedTextFilters] = useState({
        itemCode: '', itemName: '', boqCode: '',
    });
    const masterDataRequestRef = useRef(0);

    const [projects, setProjects] = useState([]);
    const [projectSearch, setProjectSearch] = useState('');
    const [loadingProjects, setLoadingProjects] = useState(false);
    const [selectedProjectOption, setSelectedProjectOption] = useState(null);

    useEffect(() => {
        let cancelled = false;
        const keyword = projectSearch.trim();
        setLoadingProjects(true);

        const timer = setTimeout(async () => {
            try {
                const response = await ctx.request({
                    url: `${PROJECT_COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page: 1,
                        pageSize: 200,
                        fields: ['id', 'Project_definition', 'Name'],
                        sort: ['Project_definition'],
                        filter: keyword ? JSON.stringify({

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
    
                        }) : {},
                    },
                });
                const rows = response?.data?.data || response?.data || [];
                if (!cancelled) setProjects(Array.isArray(rows) ? rows : []);
            } catch (error) {
                if (!cancelled) {
                    setProjects([]);
                    console.error('loadProjects error:', error);
                    message.error('Không thể tải danh sách dự án.');
                }
            } finally {
                if (!cancelled) setLoadingProjects(false);
            }
        }, keyword ? PROJECT_SEARCH_DELAY : 0);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [projectSearch]);

    const projectOptions = useMemo(() => {
        const options = projects.map(project => ({
            value: project.id,
            label: [project.Project_definition, project.Name].filter(Boolean).join(' - '),
        }));
        if (selectedProjectOption && !options.some(option => option.value === selectedProjectOption.value)) {
            options.unshift(selectedProjectOption);
        }
        return options;
    }, [projects, selectedProjectOption]);

    /* -----------------------------------------------------
     * Process Types
     * ----------------------------------------------------- */

    const [
        processTypes,
        setProcessTypes,
    ] = useState([]);


    /* -----------------------------------------------------
     * Selected Rows
     * ----------------------------------------------------- */

    const [
        selectedRowKeys,
        setSelectedRowKeys,
    ] = useState([]);


    /* -----------------------------------------------------
     * Weight Ratios
     * ----------------------------------------------------- */

    const [
        weightRatios,
        setWeightRatios,
    ] = useState({});


    /* =====================================================
     * SEARCH HELPERS
     * ===================================================== */

    /**
     * Các field được phép search.
     */
    const SEARCH_FIELDS = [
        'idProject',
        'itemCode',
        'itemName',
        'boqCode',
    ];


    /**
     * Build filter gửi lên Backend.
     *
     * Ví dụ:
     *
     * itemCode = 300000189892
     *
     * sẽ tạo:
     *
     * itemCode: {
     *     $includes: '300000189892'
     * }
     *
     * Các field có giá trị rỗng sẽ không được gửi.
     */
    const buildSearchFilter = (
        searchFilters
    ) => {

        const filter = {};

        SEARCH_FIELDS.forEach(
            (field) => {

                const value =
                    searchFilters?.[field];

                if (
                    value !== null &&
                    value !== undefined &&
                    String(value).trim() !== ''
                ) {

                    filter[field] = field === 'idProject'
                        ? { $eq: value }
                        : { $includes: String(value).trim() };

                }

            }
        );

        return filter;
    };


    /**
     * Cập nhật một field search.
     */
    const updateSearchField = (
        field,
        value
    ) => {

        setSearchInputFilters(
            (previous) => ({
                ...previous,

                [field]:
                    value ?? '',
            })
        );

    };


    /* =====================================================
     * LOAD MASTER DATA
     * ===================================================== */

    const loadMasterData = async (
        targetPage = page,
        targetPageSize = pageSize,
        targetSearchFilters = appliedSearchFilters
    ) => {

        const requestId = ++masterDataRequestRef.current;
        setLoadingMasterData(true);

        try {

            /**
             * Filter search Backend.
             */
            const searchFilter =
                buildSearchFilter(
                    targetSearchFilters
                );


            /**
             * Filter chính.
             *
             * parentId empty:
             * chỉ lấy Hạng mục cha.
             */
            const filter = {

                parentId: {
                    $empty: true,
                },

                ...searchFilter,

            };


            const response =
                await ctx.request({

                    url:
                        `${MASTER_DATA_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            targetPage,

                        pageSize:
                            targetPageSize,

                        filter,
                        appends: ['project'],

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


            /**
             * Normalize response.
             */
            const rows =
                response?.data?.data ||
                (
                    Array.isArray(
                        response?.data
                    )
                        ? response.data
                        : []
                );


            /**
             * Tổng số record.
             */
            const total =
                response?.data?.meta?.count ??
                response?.data?.meta?.totalCount ??
                response?.data?.count ??
                (
                    Array.isArray(rows)
                        ? rows.length
                        : 0
                );


            if (requestId !== masterDataRequestRef.current) return;

            setMasterData(
                Array.isArray(rows)
                    ? rows
                    : []
            );

            setTotalMasterData(
                total
            );

            setPage(
                targetPage
            );

            setPageSize(
                targetPageSize
            );

        } catch (error) {

            if (requestId !== masterDataRequestRef.current) return;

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

            if (requestId === masterDataRequestRef.current) setLoadingMasterData(false);

        }

    };


    /* =====================================================
     * AUTOMATIC SEARCH
     * ===================================================== */

    useEffect(() => {
        const timer = setTimeout(() => {
            const next = {
                itemCode: searchInputFilters.itemCode.trim(),
                itemName: searchInputFilters.itemName.trim(),
                boqCode: searchInputFilters.boqCode.trim(),
            };
            setDebouncedTextFilters(previous =>
                Object.keys(next).every(field => next[field] === previous[field]) ? previous : next
            );
        }, PROJECT_SEARCH_DELAY);
        return () => clearTimeout(timer);
    }, [searchInputFilters.itemCode, searchInputFilters.itemName, searchInputFilters.boqCode]);

    useEffect(() => {
        const nextSearchFilters = Object.fromEntries(
            Object.entries({
                ...debouncedTextFilters,
                idProject: searchInputFilters.idProject,
            }).filter(([, value]) => value !== '' && value != null)
        );
        setAppliedSearchFilters(nextSearchFilters);
        loadMasterData(1, pageSize, nextSearchFilters);
        return () => { masterDataRequestRef.current += 1; };
    }, [debouncedTextFilters, searchInputFilters.idProject]);

    const handleClearSearch = () => {
        setSearchInputFilters({ idProject: '', itemCode: '', itemName: '', boqCode: '' });
        setDebouncedTextFilters({ itemCode: '', itemName: '', boqCode: '' });
        setSelectedProjectOption(null);
        setProjectSearch('');
    };


    /* =====================================================
     * LOAD PROCESS TYPES
     * ===================================================== */

    const loadProcessTypes = async () => {

        setLoadingProcessTypes(true);

        try {

            const response =
                await ctx.request({

                    url:
                        `${PROCESS_TYPE_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        pageSize:
                            500,

                        paginate:
                            false,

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

                        },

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


            setProcessTypes(

                processRows.map(
                    (item) => ({

                        ...item,

                        weightRatio:
                            item.weightRatio * 100,

                    })
                )

            );


            /**
             * Khởi tạo tỷ trọng mặc định.
             */
            const initialRatios = {};


            processRows.forEach(
                (item) => {

                    initialRatios[item.id] =
                        toNumber(
                            item.weightRatio * 100
                        );

                }
            );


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


    /* =====================================================
     * INITIAL LOAD
     * ===================================================== */

    useEffect(() => {

        loadProcessTypes();

    }, []);


    /* =====================================================
     * SELECTED MASTER DATA
     * ===================================================== */

    const selectedMasterData = useMemo(() => {

        const selectedIds =
            new Set(

                selectedRowKeys.map(
                    (id) =>
                        String(id)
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


    /* =====================================================
     * TOTAL WEIGHT RATIO
     * ===================================================== */

    const totalWeightRatio = useMemo(() => {

        return processTypes.reduce(
            (
                total,
                item
            ) => {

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


    /* =====================================================
     * VALIDATE WEIGHT RATIO
     * ===================================================== */

    const isWeightRatioValid =
        useMemo(() => {

            return (
                Math.abs(
                    totalWeightRatio - 100
                ) < 0.000001
            );

        }, [
            totalWeightRatio,
        ]);


    /* =====================================================
     * UPDATE WEIGHT RATIO
     * ===================================================== */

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


        if (
            !Number.isFinite(
                nextValue
            )
        ) {

            nextValue = 0;

        }


        /**
         * Không cho âm.
         */
        if (
            nextValue < 0
        ) {

            nextValue = 0;

        }


        /**
         * Không cho > 100%.
         */
        if (
            nextValue > 100
        ) {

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


    /* =====================================================
     * MASTER DATA COLUMNS
     * ===================================================== */

    const masterDataColumns =
        useMemo(() => {

            return [
                {
                    title: 'Dự án',
                    key: 'project',
                    width: 300,
                    render: (_, record) => [record.project?.Name, record.project?.Project_definition]
                        .filter(Boolean).join(' - ') || '-',
                },
                {
                    title: 'Hạng mục',
                    key: 'item',
                    width: 340,
                    fixed: 'left',
                    render: (_, record) => (
                        <Typography.Text>
                            {[record.itemName, record.itemCode].filter(Boolean).join(' - ') || '-'}
                        </Typography.Text>
                    ),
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
                        (value) =>
                            value || '-',

                },

                {
                    title:
                        'Số lượng',

                    dataIndex:
                        'quantity',

                    key:
                        'quantity',

                    width:
                        100,

                    render:
                        (value, record) =>
                            formatNumber(value) + ' ' + record.unit || '-',

                },



                // {
                //     title:
                //         'Phân loại',

                //     dataIndex:
                //         'type',

                //     key:
                //         'type',

                //     width:
                //         100,

                //     render:
                //         (value) =>
                //             value || '-',

                // },

                // {
                //     title:
                //         'Mã nhà máy',

                //     dataIndex:
                //         'plantCode',

                //     key:
                //         'plantCode',

                //     width:
                //         140,

                //     render:
                //         (value) =>
                //             value || '-',

                // },

            ];

        }, []);


    /* =====================================================
     * PROCESS TYPE COLUMNS
     * ===================================================== */

    const processTypeColumns =
        useMemo(() => {

            return [

                {
                    title:
                        'Tên công đoạn',

                    dataIndex:
                        'name',

                    key:
                        'name',

                    width:
                        300,

                    render:
                        (value) =>
                            value || '-',

                },

                {
                    title:
                        'Tỷ trọng mặc định',

                    dataIndex:
                        'weightRatio',

                    key:
                        'defaultWeightRatio',

                    width:
                        180,

                    align:
                        'right',

                    render:
                        (value) => (

                            <Tag>

                                {
                                    formatNumber(
                                        value
                                    )
                                }%

                            </Tag>

                        ),

                },

                {
                    title:
                        'Tỷ trọng áp dụng',

                    key:
                        'weightRatioInput',

                    width:
                        220,

                    align:
                        'right',

                    render:
                        (
                            _,
                            record
                        ) => (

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

                                onChange={
                                    (value) => {

                                        updateWeightRatio(
                                            record.id,
                                            value
                                        );

                                    }
                                }

                            />

                        ),

                },

            ];

        }, [
            weightRatios,
        ]);


    /* =====================================================
     * ROW SELECTION
     * ===================================================== */

    const rowSelection = {

        selectedRowKeys,

        onChange:
            (
                keys
            ) => {

                setSelectedRowKeys(
                    keys
                );

            },

    };


    /* =====================================================
     * RESET
     * ===================================================== */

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


    /* =====================================================
     * RELOAD
     * ===================================================== */

    const handleReload = async () => {

        setSelectedRowKeys([]);


        await Promise.all([

            loadMasterData(
                1,
                pageSize,
                appliedSearchFilters
            ),

            loadProcessTypes(),

        ]);


        message.success(
            'Đã làm mới dữ liệu.'
        );

    };


    /* =====================================================
     * VALIDATE
     * ===================================================== */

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


        const invalidProcess =
            processTypes.find(
                (item) => {

                    const value =
                        toNumber(
                            weightRatios[
                                item.id
                            ]
                        );


                    return (
                        value < 0 ||
                        value > 100
                    );

                }
            );


        if (
            invalidProcess
        ) {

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
            WORKFLOW_KEY ===
                'YOUR_WORKFLOW_KEY'
        ) {

            message.error(
                'Chưa cấu hình Workflow Key.'
            );

            return false;

        }


        return true;

    };


    /* =====================================================
     * BUILD WORKFLOW PAYLOAD
     * ===================================================== */

    const buildWeightRatioPayload = () => {

        return processTypes.map(
            (processType) => ({

                idProcessType:
                    processType.id,

                code:
                    processType.code ||
                    null,

                name:
                    processType.name ||
                    null,

                type:
                    processType.type ||
                    null,

                weightRatio:
                    toNumber(
                        weightRatios[
                            processType.id
                        ]
                    ),

            })
        );

    };


    /* =====================================================
     * TRIGGER WORKFLOW
     * ===================================================== */

    const triggerWorkflowForMasterData =
        async (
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

                        id,

                        actionType:
                            'BULK_UPDATE_WEIGHT_RATIO',

                        masterDataId:
                            id,

                        totalWeightRatio:
                            100,

                        weightRatios:
                            ratios,

                    },

                    skipNotify:
                        true,

                });


            return response;

        };


    /* =====================================================
     * SUBMIT
     * ===================================================== */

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

                        {
                            selectedMasterData.length
                        }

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

                        {
                            ratios.map(
                                (item) => (

                                    <Tag
                                        key={
                                            item.idProcessType
                                        }
                                    >

                                        {
                                            item.name
                                        }

                                        :

                                        {' '}

                                        {
                                            formatNumber(
                                                item.weightRatio
                                            )
                                        }%

                                    </Tag>

                                )
                            )
                        }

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

                        {
                            formatNumber(
                                totalWeightRatio
                            )
                        }%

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

                        let successCount =
                            0;

                        const failedItems =
                            [];


                        /**
                         * Trigger tuần tự.
                         */
                        for (
                            const masterDataRecord
                            of selectedMasterData
                        ) {

                            try {

                                await
                                    triggerWorkflowForMasterData(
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


    /* =====================================================
     * SEARCH INPUT COMPONENT
     * ===================================================== */

    const renderSearchInput = (
        label,
        field,
        placeholder
    ) => {

        return (

            <div
                style={{
                    minWidth: 180,
                    flex: '1 1 180px',
                }}
            >

                <Typography.Text
                    type="secondary"
                    style={{
                        display: 'block',
                        marginBottom: 4,
                        fontSize: 12,
                    }}
                >

                    {label}

                </Typography.Text>


                <Input

                    allowClear

                    value={
                        searchInputFilters[
                            field
                        ]
                    }

                    placeholder={
                        placeholder
                    }

                    onChange={
                        (event) => {

                            updateSearchField(
                                field,
                                event.target.value
                            );

                        }
                    }


                />

            </div>

        );

    };


    /* =====================================================
     * RENDER
     * ===================================================== */

    return (

        <div>

            {/* =================================================
             * MASTER DATA
             * ================================================= */}

            <Card

                size="small"

                title={

                    <Flex
                        justify="space-between"
                        align="center"
                        wrap="wrap"
                        gap={8}
                        style={{
                            margin: '12px 0',
                        }}
                    >

                        <Typography.Text
                            strong
                        >
                            Chọn Hạng mục
                        </Typography.Text>


                        <Tag
                            color={
                                selectedRowKeys.length > 0
                                    ? 'blue'
                                    : undefined
                            }
                        >

                            Đã chọn:

                            {' '}

                            {
                                selectedRowKeys.length
                            }

                        </Tag>

                    </Flex>

                }

                style={{
                    marginBottom: 16,
                }}

            >

                {/* =================================================
                 * SEARCH AREA
                 * ================================================= */}

                <Card
                    size="small"
                    type="inner"
                    title={

                        <Flex
                            align="center"
                            gap={8}
                        >

                            <SearchOutlined />

                            <Typography.Text
                                strong
                            >
                                Tìm kiếm Hạng mục
                            </Typography.Text>

                        </Flex>

                    }

                    extra={
                        <Flex
                        justify="flex-end"
                        align="center"
                        gap={8}
                        wrap="wrap"
                        style={{
                            margin: '12px 0',
                        }}
                    >

                        <Button
                        danger
                        size="small"
                            icon={
                                <CloseOutlined />
                            }

                            onClick={
                                handleClearSearch
                            }

                            disabled={
                                loadingMasterData
                            }

                        >

                            Xóa bộ lọc

                        </Button>

                    </Flex>
                    }

                    style={{
                        marginBottom: 16,
                    }}

                >

                    <Flex
                        wrap="wrap"
                        gap={12}
                        align="flex-end"
                    >

                        <div style={{ minWidth: 240, flex: '1 1 240px' }}>
                            <Typography.Text
                                type="secondary"
                                style={{ display: 'block', marginBottom: 4, fontSize: 12 }}
                            >
                                Dự án
                            </Typography.Text>
                            <Select
                                style={{ width: '100%' }}
                                placeholder="Chọn dự án"
                                allowClear
                                showSearch
                                filterOption={false}
                                loading={loadingProjects}
                                value={searchInputFilters.idProject || undefined}
                                options={projectOptions}
                                onSearch={setProjectSearch}
                                onChange={(value, option) => {
                                    updateSearchField('idProject', value);
                                    setSelectedProjectOption(option || null);
                                    setProjectSearch('');
                                }}
                                notFoundContent={loadingProjects ? <Spin size="small" /> : 'Không có dự án'}
                            />
                        </div>

                        {
                            renderSearchInput(
                                'Mã hạng mục',
                                'itemCode',
                                'Nhập mã hạng mục'
                            )
                        }


                        {
                            renderSearchInput(
                                'Tên hạng mục',
                                'itemName',
                                'Nhập tên hạng mục'
                            )
                        }


                        {
                            renderSearchInput(
                                'Mã BOQ',
                                'boqCode',
                                'Nhập mã BOQ'
                            )
                        }



                    </Flex>

                </Card>


                {/* =================================================
                 * TABLE
                 * ================================================= */}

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
                        x: 1200,
                        y: 380,
                    }}

                    size="small"

                    bordered

                    pagination={{

                        current:
                            page,

                        pageSize:
                            pageSize,

                        total:
                            totalMasterData,

                        showSizeChanger:
                            true,

                        pageSizeOptions: [
                            10,
                            20,
                            50,
                            100,
                        ],

                        showTotal:
                            (total) =>
                                `Tổng ${total} Hạng mục`,

                        onChange:
                            (
                                newPage,
                                newPageSize
                            ) => {

                                /**
                                 * Khi chuyển page:
                                 *
                                 * vẫn giữ nguyên
                                 * appliedSearchFilters.
                                 */
                                loadMasterData(

                                    newPage,

                                    newPageSize,

                                    appliedSearchFilters

                                );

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
                                            Object.keys(
                                                appliedSearchFilters
                                            ).length > 0
                                                ? 'Không tìm thấy Hạng mục phù hợp'
                                                : 'Không có Hạng mục'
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
                        wrap="wrap"
                        gap={8}
                        style={{
                            margin: '12px 0',
                        }}
                    >

                        <Typography.Text
                            strong
                        >

                            Thiết lập tỷ trọng Công đoạn thi công

                        </Typography.Text>


                        <Tag
                            color={
                                isWeightRatioValid
                                    ? 'success'
                                    : 'error'
                            }
                        >

                            Tổng:

                            {' '}

                            {
                                formatNumber(
                                    totalWeightRatio
                                )
                            }%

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

                                            {
                                                selectedRowKeys.length
                                            }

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