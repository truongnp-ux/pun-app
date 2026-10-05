
const {
    React,
    antd,
    antdIcons,
} = ctx.libs;

const {
    Table,
    Button,
    Typography,
    Input,
    Form,
    message,
    Flex,
    Modal,
    Select,
    Card,
} = antd;

const {
    SearchOutlined,
} = antdIcons;

const {
    useState,
    useEffect,
    useRef,
} = React;


// =========================================================
// CONFIG
// =========================================================

const SEARCH_DEBOUNCE =
    1000;

const COLLECTION =
    'TD_ReportBOQ';

const PROJECT_COLLECTION =
    'MD_Project';

const PRODUCT_GROUP_COLLECTION =
    'PUN_Product_Groups';

const MASTER_DATA_COLLECTION =
    'PUN_Master_Data_App';

const PAGE_SIZE =
    50;

const workflowKey =
    '41x3xknk3wk';

// Số lượng bắt đầu hiển thị cảnh báo
const WARNING_SELECTION_COUNT =
    10;

// sourceType trong PUN_Master_Data_App
const SOURCE_TYPE =
    'TD_ReportBOQ';

// =========================================================
// BUILD BASE FILTER
//
// Các điều kiện này LUÔN LUÔN phải có.
// Không phụ thuộc:
// - Theo dự án
// - Input tìm kiếm
// =========================================================
const buildBaseFilter = () => {
    return {
        $and: [
            {
                lineType: {
                    $includes: 'NZ',
                },
            },
            {
                $or: [
                    {
                        categorize: {
                            $eq: 'TPFO',
                        },
                    },
                    {
                        categorize: {
                            $eq: 'MNVT',
                        },
                    },
                    {
                        $and: [
                            {
                                categorize: {
                                    $eq: 'NMSX',
                                },
                            },
                            {
                                message: {
                                    $empty: true,
                                },
                            },
                        ],
                    },
                ],
            },
        ],
    };
};

// =========================================================
// APP
// =========================================================

const App = () => {

    const projectSearchTimeoutRef =
        useRef(null);

    const tableSearchTimeoutRef =
        useRef(null);

    // =======================================================
    // FORM
    // =======================================================

    const [form] =
        Form.useForm();


    // =======================================================
    // STATE
    // =======================================================

    const [
        currentPage,
        setCurrentPage,
    ] =
        useState(1);


    const [
        total,
        setTotal,
    ] =
        useState(0);


    const [
        records,
        setRecords,
    ] =
        useState([]);


    // -------------------------------------------------------
    // Selected rows
    // -------------------------------------------------------

    const [
        selectedRowKeys,
        setSelectedRowKeys,
    ] =
        useState([]);


    // -------------------------------------------------------
    // Product Group Map
    //
    // {
    //     123: 1,
    //     456: 2
    // }
    //
    // key   = TD_ReportBOQ.id
    // value = PUN_Product_Groups.id
    // -------------------------------------------------------

    const [
        productGroupMap,
        setProductGroupMap,
    ] =
        useState({});


    const [
        productGroupOptions,
        setProductGroupOptions,
    ] =
        useState([]);


    const [
        productGroupLoading,
        setProductGroupLoading,
    ] =
        useState(false);


    // -------------------------------------------------------
    // Loading
    // -------------------------------------------------------

    const [
        loading,
        setLoading,
    ] =
        useState(false);


    // -------------------------------------------------------
    // Active filter
    // -------------------------------------------------------

    const [baseFilter, setBaseFilter] = useState({});
    const [activeFilter, setActiveFilter] = useState({});

    const [searchValues, setSearchValues] = useState({
        ID_Project_Definition: [],
        search: '',
    });

    // -------------------------------------------------------
    // Project
    // -------------------------------------------------------

    const [
        projectOptions,
        setProjectOptions,
    ] =
        useState([]);


    const [
        projectLoading,
        setProjectLoading,
    ] =
        useState(false);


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

            setProjectOptions([]);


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

                ],

            };


            // -------------------------------------------------
            // SEARCH PROJECT
            // -------------------------------------------------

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


            const options =
                data

                    .filter(
                        project =>
                            project?.Project_definition
                    )

                    .map(
                        project => ({

                            value:
                                project.Project_definition,

                            label:
                                `${project.Project_definition}` +
                                `${project.Name
                                    ? ` - ${project.Name}`
                                    : ''
                                }`,

                        })
                    );


            setProjectOptions(
                options
            );

        } catch (error) {

            console.error(
                'Load MD_Project error:',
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

    };


    // =======================================================
    // LOAD PRODUCT GROUPS
    //
    // Collection:
    // PUN_Product_Groups
    //
    // Fields:
    // id
    // name
    // =======================================================

    const loadProductGroups =
        async () => {

            try {

                setProductGroupLoading(
                    true
                );


                const response =
                    await ctx.request({

                        url:
                            `${PRODUCT_GROUP_COLLECTION}:list`,

                        method:
                            'get',

                        params: {

                            page:
                                1,

                            pageSize:
                                10000,

                            sort: [
                                'name',
                            ],

                            fields: [

                                'id',

                                'name',

                            ],

                        },

                    });


                const data =
                    response?.data?.data ||
                    [];


                const options =
                    data

                        .filter(
                            item =>
                                item?.id !== null &&
                                item?.id !== undefined &&
                                item?.name
                        )

                        .map(
                            item => ({

                                value:
                                    item.id,

                                label:
                                    item.name,

                            })
                        );


                setProductGroupOptions(
                    options
                );


                console.log(
                    'Product Groups:',
                    options
                );

            } catch (error) {

                console.error(
                    'Load PUN_Product_Groups error:',
                    error
                );

                message.error(
                    'Không thể tải danh sách nhóm sản phẩm.'
                );

            } finally {

                setProductGroupLoading(
                    false
                );

            }

        };


    // =======================================================
    // LOAD IMPORTED SOURCE IDS
    // =======================================================

    const loadImportedSourceIds =
        async () => {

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

                                'sourceId',

                            ],

                            filter:
                                JSON.stringify({

                                    sourceType: {

                                        $eq:
                                            SOURCE_TYPE,

                                    },

                                }),

                        },

                    });


                const data =
                    response?.data?.data ||
                    [];


                const sourceIds =
                    data

                        .map(
                            item =>
                                item.sourceId
                        )

                        .filter(
                            id =>
                                id !== null &&
                                id !== undefined &&
                                String(id).trim() !== ''
                        )

                        .map(
                            id =>
                                Number(id)
                        )

                        .filter(
                            id =>
                                !Number.isNaN(id)
                        );


                console.log(
                    'Imported TD_ReportBOQ sourceIds:',
                    sourceIds
                );


                return sourceIds;

            } catch (error) {

                console.error(
                    'Load imported source IDs error:',
                    error
                );

                return [];

            }

        };

    // =========================================================
    // BUILD SEARCH FILTER
    //
    // Gồm 2 điều kiện động:
    // 1. Theo dự án
    // 2. Input tìm kiếm
    //
    // Hai điều kiện này luôn được kết hợp với BASE FILTER.
    // =========================================================
    const buildSearchFilter = (
        projectIds = [],
        search = ''
    ) => {
        const conditions = [];

        // =======================================================
        // THEO DỰ ÁN
        // =======================================================
        if (
            Array.isArray(projectIds) &&
            projectIds.length > 0
        ) {
            conditions.push({
                ID_Project_Definition: {
                    $in: projectIds,
                },
            });
        }

        // =======================================================
        // INPUT TÌM KIẾM
        // =======================================================
        const keyword = (
            search || ''
        ).trim();

        if (keyword !== '') {
            conditions.push({
                $or: [
                    {
                        serviceNumber: {
                            $includes: keyword,
                        },
                    },
                    {
                        lineNumber: {
                            $includes: keyword,
                        },
                    },
                    {
                        serviceDescription: {
                            $includes: keyword,
                        },
                    },
                    {
                        subGroup: {
                            $includes: keyword,
                        },
                    },
                    {
                        ID_Project_Definition: {
                            $includes: keyword,
                        },
                    },
                    {
                        projectDescription: {
                            $includes: keyword,
                        },
                    },
                    {
                        categorize: {
                            $includes: keyword,
                        },
                    },
                ],
            });
        }

        return conditions;
    };

    // =========================================================
    // BUILD COMBINED FILTER
    //
    // BASE FILTER luôn luôn được giữ.
    // Search filter được thêm vào sau.
    // =========================================================
    const buildCombinedFilter = (
        projectIds = [],
        search = ''
    ) => {
        const baseFilter = buildBaseFilter();

        const searchConditions = buildSearchFilter(
            projectIds,
            search
        );

        return {
            $and: [
                ...baseFilter.$and,
                ...searchConditions,
            ],
        };
    };


    // =======================================================
    // BUILD FINAL FILTER
    // =======================================================

    const buildFinalFilter = (
        searchFilter,
        importedSourceIds
    ) => {

        const conditions = [];


        // ---------------------------------------------------
        // SEARCH FILTER
        // ---------------------------------------------------

        if (
            searchFilter &&
            Object.keys(
                searchFilter
            ).length > 0
        ) {

            conditions.push(
                searchFilter
            );

        }


        // ---------------------------------------------------
        // EXCLUDE IMPORTED
        // ---------------------------------------------------

        if (
            Array.isArray(
                importedSourceIds
            ) &&
            importedSourceIds.length > 0
        ) {

            conditions.push({

                id: {

                    $notIn:
                        importedSourceIds,

                },

            });

        }


        // ---------------------------------------------------
        // RETURN
        // ---------------------------------------------------

        if (
            conditions.length === 0
        ) {

            return {};

        }


        if (
            conditions.length === 1
        ) {

            return conditions[0];

        }


        return {

            $and:
                conditions,

        };

    };


    // =======================================================
    // LOAD DATA
    // =======================================================

    const loadData = async (
        page = 1,
        filter = activeFilter
    ) => {

        try {

            setLoading(
                true
            );


            // -------------------------------------------------
            // IMPORTED IDS
            // -------------------------------------------------

            const importedSourceIds =
                await loadImportedSourceIds();


            // -------------------------------------------------
            // FINAL FILTER
            // -------------------------------------------------

            const finalFilter =
                buildFinalFilter(
                    filter,
                    importedSourceIds
                );


            console.log(
                'Search Filter:',
                filter
            );


            console.log(
                'Imported Source IDs:',
                importedSourceIds
            );


            console.log(
                'Final TD_ReportBOQ Filter:',
                finalFilter
            );


            // -------------------------------------------------
            // PARAMS
            // -------------------------------------------------

            const params = {

                page,

                pageSize:
                    PAGE_SIZE,

                fields: [

                    'id',

                    'ID_Project_Definition',

                    'projectDescription',

                    'categorize',

                    'serviceNumber',

                    'lineNumber',

                    'lineType',

                    'subGroup',

                    'serviceDescription',

                    'baseUnitOfMeasure',

                    'quantity',

                    'costTenderPrice',

                    'currency',

                ],

            };


            // -------------------------------------------------
            // FILTER
            // -------------------------------------------------

            if (
                Object.keys(
                    finalFilter
                ).length > 0
            ) {

                params.filter =
                    JSON.stringify(
                        finalFilter
                    );

            }


            // -------------------------------------------------
            // REQUEST
            // -------------------------------------------------

            const response =
                await ctx.request({

                    url:
                        `${COLLECTION}:list`,

                    method:
                        'get',

                    params,

                });


            const data =
                response?.data?.data ||
                [];


            const count =
                response?.data?.meta?.count ||
                response?.data?.meta?.total ||
                0;


            setRecords(
                data
            );


            setTotal(
                count
            );


            setCurrentPage(
                page
            );

        } catch (error) {

            console.error(
                'Load TD_ReportBOQ error:',
                error
            );

            message.error(
                'Không thể tải dữ liệu.'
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
        const defaultFilter =
            buildBaseFilter();

        setBaseFilter(
            defaultFilter
        );

        setActiveFilter(
            defaultFilter
        );

        loadData(
            1,
            defaultFilter
        );

        loadProjects();
        loadProductGroups();

        return () => {
            if (
                projectSearchTimeoutRef.current
            ) {
                clearTimeout(
                    projectSearchTimeoutRef.current
                );
            }

            if (
                tableSearchTimeoutRef.current
            ) {
                clearTimeout(
                    tableSearchTimeoutRef.current
                );
            }
        };
    }, []);


    // =======================================================
    // SEARCH
    // =======================================================
    // =======================================================
    // SEARCH FORM
    // =======================================================
    const handleSearch = (values) => {
        const projectIds =
            Array.isArray(values.ID_Project_Definition)
                ? values.ID_Project_Definition
                : [];

        const search =
            searchValues.search || '';

        // Đồng bộ state
        setSearchValues({
            ID_Project_Definition: projectIds,
            search,
        });

        // BASE + PROJECT + SEARCH
        const newFilter = buildCombinedFilter(
            projectIds,
            search
        );

        console.log('=================================');
        console.log('FORM SEARCH');
        console.log('Project IDs:', projectIds);
        console.log('Table Search:', search);
        console.log('Combined Filter:', newFilter);
        console.log('=================================');

        setActiveFilter(newFilter);

        setSelectedRowKeys([]);

        setProductGroupMap({});

        loadData(
            1,
            newFilter
        );
    };

    // =======================================================
    // RESET FILTER
    // =======================================================
    // =======================================================
    // RESET FILTER
    // =======================================================
    const handleReset = () => {
        form.resetFields();

        const defaultFilter =
            buildBaseFilter();

        setSearchValues({
            ID_Project_Definition: [],
            search: '',
        });

        setBaseFilter(
            defaultFilter
        );

        setActiveFilter(
            defaultFilter
        );

        setSelectedRowKeys([]);
        setProductGroupMap({});

        loadData(
            1,
            defaultFilter
        );
    };


    // =======================================================
    // SEARCH TEXT
    // =======================================================

    const handleTableSearch = (value) => {
        const search = (value || '').trim();

        // Lấy project hiện tại trực tiếp từ Form
        // để luôn lấy giá trị mới nhất.
        const projectIds =
            form.getFieldValue('ID_Project_Definition') || [];

        // Đồng bộ state search
        setSearchValues({
            ID_Project_Definition: Array.isArray(projectIds)
                ? projectIds
                : [],
            search,
        });

        // BASE + PROJECT + SEARCH
        const finalFilter = buildCombinedFilter(
            Array.isArray(projectIds)
                ? projectIds
                : [],
            search
        );

        console.log('=================================');
        console.log('TABLE SEARCH');
        console.log('Project IDs:', projectIds);
        console.log('Search:', search);
        console.log('Combined Filter:', finalFilter);
        console.log('=================================');

        setActiveFilter(finalFilter);

        setSelectedRowKeys([]);

        setProductGroupMap({});

        loadData(
            1,
            finalFilter
        );
    };

    // =======================================================
    // PRODUCT GROUP CHANGE
    // =======================================================

    const handleProductGroupChange = (
        recordId,
        productGroupId
    ) => {

        setProductGroupMap(
            prev => ({

                ...prev,

                [recordId]:
                    productGroupId,

            })
        );

    };


    // =======================================================
    // ROW SELECTION
    // =======================================================

    const rowSelection = {

        selectedRowKeys,

        preserveSelectedRowKeys:
            true,

        onChange: (
            newSelectedRowKeys
        ) => {

            setSelectedRowKeys(
                newSelectedRowKeys
            );


            // -------------------------------------------------
            // XÓA PRODUCT GROUP CỦA ROW ĐÃ BỎ CHỌN
            // -------------------------------------------------

            setProductGroupMap(
                prev => {

                    const next = {
                        ...prev,
                    };


                    Object.keys(
                        next
                    ).forEach(
                        id => {

                            if (
                                !newSelectedRowKeys
                                    .map(
                                        key =>
                                            String(key)
                                    )
                                    .includes(
                                        String(id)
                                    )
                            ) {

                                delete next[id];

                            }

                        }
                    );


                    return next;

                }
            );

        },

    };


    // =======================================================
    // TABLE COLUMNS
    // =======================================================

    const columns = [

        // ---------------------------------------------------
        // PROJECT
        // ---------------------------------------------------

        {

            title:
                'Tên dự án',

            dataIndex:
                'projectDescription',

            key:
                'projectDescription',

            width:
                180,

            render:
                (
                    text,
                    record
                ) => (

                    <Typography.Text>

                        {text}

                        {' - '}

                        {record.ID_Project_Definition}

                    </Typography.Text>

                ),

        },


        // ---------------------------------------------------
        // HẠNG MỤC
        // ---------------------------------------------------

        {

            title:
                'Tên hạng mục',

            dataIndex:
                'serviceDescription',

            key:
                'serviceDescription',

            width:
                260,

            fixed:
                'left',

        },


        // ---------------------------------------------------
        // PHÂN LOẠI
        // ---------------------------------------------------

        {

            title:
                'Phân loại BOQ',

            dataIndex:
                'categorize',

            key:
                'categorize',

            width:
                120,

        },


        // ---------------------------------------------------
        // MÃ BOQ
        // ---------------------------------------------------

        {

            title:
                'Mã BOQ',

            dataIndex:
                'serviceNumber',

            key:
                'serviceNumber',

            width:
                150,

        },


        // ---------------------------------------------------
        // LINE BOQ
        // ---------------------------------------------------

        // {

        //     title:
        //         'Line BOQ',

        //     dataIndex:
        //         'lineNumber',

        //     key:
        //         'lineNumber',

        //     width:
        //         110,

        // },


        // ---------------------------------------------------
        // KHU VỰC
        // ---------------------------------------------------

        {

            title:
                'Khu vực',

            dataIndex:
                'subGroup',

            key:
                'subGroup',

            width:
                150,

        },


        // ---------------------------------------------------
        // LINE TYPE
        // ---------------------------------------------------

        {

            title:
                'Line Type',

            dataIndex:
                'lineType',

            key:
                'lineType',

            width:
                100,

        },


        // ---------------------------------------------------
        // ĐƠN VỊ
        // ---------------------------------------------------

        // {

        //     title:
        //         'Đơn vị',

        //     dataIndex:
        //         'baseUnitOfMeasure',

        //     key:
        //         'baseUnitOfMeasure',

        //     width:
        //         100,

        // },


        // ---------------------------------------------------
        // SỐ LƯỢNG
        // ---------------------------------------------------

        {

            title:
                'Số lượng',

            dataIndex:
                'quantity',

            key:
                'quantity',

            width:
                120,
            render: (_, record) => (
                <Typography.Text>
                    {record.quantity} {record.baseUnitOfMeasure}
                </Typography.Text>
            )
        },

        {
            title: 'Giá Cost',
            dataIndex: 'costTenderPrice',
            key: 'costTenderPrice',
            width: 120,
            render: (_, record) => (
                <Typography.Text>
                    {record.costTenderPrice} {record.currency}
                </Typography.Text>
            )
        },


        // ---------------------------------------------------
        // NHÓM SẢN PHẨM
        // ---------------------------------------------------

        {

            title: (

                <span>

                    Nhóm sản phẩm{' '}

                    <span
                        style={{
                            color:
                                '#ff4d4f',
                        }}
                    >
                        *
                    </span>

                </span>

            ),

            key:
                'productGroupId',

            width:
                220,

            fixed:
                'right',

            render:
                (
                    _,
                    record
                ) => {

                    const isSelected =
                        selectedRowKeys.some(
                            id =>
                                String(id) ===
                                String(record.id)
                        );


                    return (

                        <Select

                            style={{
                                width:
                                    '100%',
                            }}

                            placeholder={

                                isSelected
                                    ? 'Chọn nhóm sản phẩm'
                                    : 'Không bắt buộc'

                            }

                            value={

                                productGroupMap[
                                record.id
                                ] ??
                                undefined

                            }

                            options={
                                productGroupOptions
                            }

                            loading={
                                productGroupLoading
                            }

                            showSearch

                            optionFilterProp="label"

                            allowClear

                            disabled={
                                !isSelected
                            }

                            onChange={
                                value =>
                                    handleProductGroupChange(
                                        record.id,
                                        value
                                    )
                            }

                        />

                    );

                },

        },

    ];


    // =======================================================
    // SUBMIT IMPORT
    // =======================================================

    const submitImport =
        async () => {

            const selectedCount =
                selectedRowKeys.length;


            // -------------------------------------------------
            // CHECK PRODUCT GROUP
            // -------------------------------------------------

            const missingProductGroupIds =
                selectedRowKeys.filter(
                    id =>

                        productGroupMap[id] ===
                        undefined ||

                        productGroupMap[id] ===
                        null ||

                        productGroupMap[id] ===
                        ''

                );


            if (
                missingProductGroupIds.length > 0
            ) {

                message.warning(
                    'Vui lòng chọn Nhóm sản phẩm cho tất cả các hạng mục đã chọn.'
                );

                return;

            }


            // -------------------------------------------------
            // BUILD filterByTk[]
            // -------------------------------------------------

            const filterParams =
                selectedRowKeys

                    .map(
                        id =>
                            `filterByTk[]=${encodeURIComponent(
                                String(id)
                            )}`
                    )

                    .join('&');


            // -------------------------------------------------
            // REQUEST URL
            // -------------------------------------------------

            const url =
                `${COLLECTION}:trigger?` +
                `${filterParams}` +
                `&triggerWorkflows=` +
                `${encodeURIComponent(
                    workflowKey
                )}`;


            // -------------------------------------------------
            // PRODUCT GROUP DATA
            //
            // {
            //     "123": 1,
            //     "456": 2
            // }
            // -------------------------------------------------

            const productGroups = {};


            selectedRowKeys.forEach(
                id => {

                    productGroups[
                        String(id)
                    ] =
                        productGroupMap[id];

                }
            );


            console.log(
                'Selected TD_ReportBOQ IDs:',
                selectedRowKeys
            );


            console.log(
                'Product Group Map:',
                productGroups
            );


            console.log(
                'Import URL:',
                url
            );


            try {

                setLoading(
                    true
                );


                // -------------------------------------------------
                // SUBMIT
                // -------------------------------------------------

                await ctx.request({

                    url,

                    method:
                        'post',

                    data: {

                        productGroups,

                    },

                });


                // -------------------------------------------------
                // SUCCESS
                // -------------------------------------------------

                message.success(
                    `Import ${selectedCount} hạng mục thành công.`
                );


                // -------------------------------------------------
                // CLEAR
                // -------------------------------------------------

                setSelectedRowKeys(
                    []
                );


                setProductGroupMap(
                    {}
                );


                // -------------------------------------------------
                // CLOSE
                // -------------------------------------------------

                ctx.view.close();

            } catch (error) {

                console.error(
                    'Import error:',
                    error
                );


                console.error(
                    'Import error response:',
                    error?.response?.data
                );


                message.error(
                    'Import dữ liệu thất bại. Vui lòng thử lại.'
                );

            } finally {

                setLoading(
                    false
                );

            }

        };


    // =======================================================
    // HANDLE IMPORT
    // =======================================================

    const handleImport =
        () => {

            const selectedCount =
                selectedRowKeys.length;


            // -------------------------------------------------
            // KHÔNG CHỌN
            // -------------------------------------------------

            if (
                selectedCount === 0
            ) {

                message.warning(
                    'Vui lòng chọn ít nhất một dòng dữ liệu.'
                );

                return;

            }


            // -------------------------------------------------
            // CHECK PRODUCT GROUP
            // -------------------------------------------------

            const missingProductGroupIds =
                selectedRowKeys.filter(
                    id =>

                        productGroupMap[id] ===
                        undefined ||

                        productGroupMap[id] ===
                        null ||

                        productGroupMap[id] ===
                        ''

                );


            if (
                missingProductGroupIds.length > 0
            ) {

                message.warning(
                    'Vui lòng chọn Nhóm sản phẩm cho tất cả các hạng mục đã chọn.'
                );

                return;

            }


            // -------------------------------------------------
            // > 10
            // -------------------------------------------------

            if (
                selectedCount >
                WARNING_SELECTION_COUNT
            ) {

                Modal.confirm({

                    title:
                        'Cảnh báo',

                    content:
                        `Bạn đã chọn ${selectedCount} hạng mục. ` +
                        `Quá trình lưu dữ liệu sẽ tốn một khoảng thời gian. ` +
                        `Bạn có muốn tiếp tục?`,

                    okText:
                        'Tiếp tục',

                    cancelText:
                        'Huỷ',

                    centered:
                        true,

                    onOk:
                        async () => {

                            await submitImport();

                        },

                });

                return;

            }


            // -------------------------------------------------
            // <= 10
            // -------------------------------------------------

            Modal.confirm({

                title:
                    'Xác nhận Import',

                content:
                    `Bạn đã chọn ${selectedCount} hạng mục. ` +
                    `Hệ thống sẽ tự động tạo các hạng mục con theo các công đoạn thi công.`,

                okText:
                    'Xác nhận',

                cancelText:
                    'Hủy',

                centered:
                    true,

                onOk:
                    async () => {

                        await submitImport();

                    },

            });

        };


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

            {/* ===================================================
                FILTER
            =================================================== */}

            <div
                style={{

                    padding:
                        16,

                    marginBottom:
                        16,

                    border:
                        '1px solid #f0f0f0',

                    borderRadius:
                        6,

                    background:
                        '#fafafa',

                    width:
                        '100%',

                    boxSizing:
                        'border-box',

                }}
            >

                <Form

                    form={
                        form
                    }

                    layout="vertical"

                    onFinish={
                        handleSearch
                    }

                >

                    <div

                        style={{

                            display:
                                'grid',

                            gridTemplateColumns:
                                'repeat(auto-fit, minmax(220px, 1fr))',

                            gap:
                                '0 12px',

                            width:
                                '100%',

                        }}

                    >

                        {/* =================================================
                            DỰ ÁN
                        ================================================= */}

                        <Form.Item

                            label="Theo dự án"

                            name="ID_Project_Definition"

                            style={{
                                marginBottom:
                                    12,
                            }}

                        >

                            <Select

                                mode="multiple"

                                allowClear

                                showSearch

                                filterOption={
                                    false
                                }

                                loading={
                                    projectLoading
                                }

                                placeholder="Chọn dự án"

                                options={
                                    projectOptions
                                }

                                onSearch={
                                    keyword => {

                                        if (
                                            projectSearchTimeoutRef.current
                                        ) {

                                            clearTimeout(
                                                projectSearchTimeoutRef.current
                                            );

                                        }


                                        projectSearchTimeoutRef.current =
                                            setTimeout(
                                                () => {

                                                    const search =
                                                        (
                                                            keyword ||
                                                            ''
                                                        ).trim();


                                                    if (
                                                        search.length >= 3 ||
                                                        search.length === 0
                                                    ) {

                                                        loadProjects(
                                                            search
                                                        );

                                                    }

                                                },
                                                SEARCH_DEBOUNCE
                                            );

                                    }
                                }

                                onDeselect={() => {

                                    if (
                                        projectSearchTimeoutRef.current
                                    ) {

                                        clearTimeout(
                                            projectSearchTimeoutRef.current
                                        );

                                    }

                                    loadProjects('');

                                }}

                                onClear={() => {

                                    if (
                                        projectSearchTimeoutRef.current
                                    ) {

                                        clearTimeout(
                                            projectSearchTimeoutRef.current
                                        );

                                    }

                                    loadProjects('');

                                }}

                                onDropdownVisibleChange={
                                    open => {

                                        if (!open) {

                                            if (
                                                projectSearchTimeoutRef.current
                                            ) {

                                                clearTimeout(
                                                    projectSearchTimeoutRef.current
                                                );

                                            }

                                            loadProjects('');

                                        }

                                    }
                                }
                                onChange={
                                    () => {
                                        form.submit();
                                    }
                                }

                            />

                        </Form.Item>



                    </div>


                </Form>

            </div>


            {/* ===================================================
                TABLE CARD
            =================================================== */}

            <Card

                title="Danh sách BOQ"

                extra={

                    <Flex

                        justify="end"

                        align="center"

                        gap={12}

                        wrap="wrap"

                    >

                        <Typography.Title

                            level={5}

                            style={{
                                marginBottom:
                                    0,
                            }}

                        >

                            Đã chọn:{' '}

                            {
                                selectedRowKeys.length
                            }

                        </Typography.Title>


                        <Button

                            danger

                            disabled={
                                selectedRowKeys.length ===
                                0
                            }

                            onClick={() => {

                                setSelectedRowKeys(
                                    []
                                );

                                setProductGroupMap(
                                    {}
                                );

                            }}

                        >

                            Bỏ chọn

                        </Button>

                    </Flex>

                }

            >

                {/* =================================================
                    SEARCH
                ================================================= */}

                <Flex

                    justify="start"

                    align="center"

                    gap={12}

                    wrap="wrap"

                    style={{
                        marginBottom:
                            16,
                    }}

                >

                    <Input
                        value={searchValues.search}
                        placeholder="Tìm kiếm"
                        allowClear
                        prefix={
                            <SearchOutlined />
                        }
                        style={{
                            width: 300,
                        }}
                        onChange={(event) => {
                            const value = event.target.value;

                            // Cập nhật UI ngay lập tức
                            setSearchValues((prev) => ({
                                ...prev,
                                search: value,
                            }));

                            // Xóa debounce cũ
                            if (
                                tableSearchTimeoutRef.current
                            ) {
                                clearTimeout(
                                    tableSearchTimeoutRef.current
                                );
                            }

                            // Debounce search
                            tableSearchTimeoutRef.current =
                                setTimeout(() => {
                                    const search =
                                        (value || '').trim();

                                    if (
                                        search.length >= 3 ||
                                        search.length === 0
                                    ) {
                                        handleTableSearch(value);
                                    }
                                }, SEARCH_DEBOUNCE);
                        }}
                        onClear={() => {
                            if (
                                tableSearchTimeoutRef.current
                            ) {
                                clearTimeout(
                                    tableSearchTimeoutRef.current
                                );
                            }

                            handleTableSearch('');
                        }}
                    />

                </Flex>


                {/* =================================================
                    TABLE
                ================================================= */}

                <Table

                    rowKey="id"

                    rowSelection={
                        rowSelection
                    }

                    columns={
                        columns
                    }

                    dataSource={
                        records
                    }

                    loading={
                        loading
                    }

                    bordered

                    size="middle"

                    scroll={{
                        x:
                            'max-content',
                        y: 500,
                    }}

                    pagination={{

                        current:
                            currentPage,

                        pageSize:
                            PAGE_SIZE,

                        total:
                            total,

                        showSizeChanger:
                            false,

                        showTotal:
                            (
                                total,
                                range
                            ) =>
                                `${range[0]}-${range[1]} / ${total}`,

                        onChange:
                            page => {

                                loadData(
                                    page,
                                    activeFilter
                                );

                            },

                    }}

                />

            </Card>


            {/* ===================================================
                BOTTOM ACTION
            =================================================== */}

            <Flex

                justify="space-between"

                align="center"

                gap={12}

                wrap="wrap"

                style={{

                    marginTop:
                        16,

                    paddingBottom:
                        8,

                }}

            >

                <Typography.Text
                    type="secondary"
                >

                    Tổng số hạng mục đã chọn:{' '}

                    {
                        selectedRowKeys.length
                    }

                </Typography.Text>


                <Button

                    type="primary"

                    disabled={
                        selectedRowKeys.length ===
                        0
                    }

                    loading={
                        loading
                    }

                    onClick={
                        handleImport
                    }

                >

                    Import

                    {
                        selectedRowKeys.length > 0
                            ? ` (${selectedRowKeys.length})`
                            : ''
                    }

                </Button>

            </Flex>

        </div>

    );

};


// =========================================================
// RENDER
// =========================================================

ctx.render(
    <App />
);
