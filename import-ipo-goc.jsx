const { React, antd, antdIcons } = ctx.libs;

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


const { SearchOutlined } = antdIcons;

const {
    useState,
    useEffect,
    useRef
} = React;


// =========================================================
// CONFIG
// =========================================================

const SEARCH_DEBOUNCE = 1000;

const COLLECTION =
    'MD_IPO';

const PROJECT_COLLECTION =
    'MD_Project';

const PRODUCT_GROUP_COLLECTION =
    'PUN_Product_Groups';

const MASTER_DATA_COLLECTION =
    'PUN_Master_Data_App';

const PAGE_SIZE = 5;

const workflowKey =
    'l0gqf98xsr6';

// Số lượng bắt đầu hiển thị cảnh báo
const WARNING_SELECTION_COUNT =
    10;

// sourceType trong PUN_Master_Data_App
const SOURCE_TYPE =
    'MD_IPO';


// =========================================================
// APP
// =========================================================

const App = () => {

    const projectSearchTimeoutRef = useRef(null);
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
    ] = useState(1);


    const [
        total,
        setTotal,
    ] = useState(0);


    const [
        records,
        setRecords,
    ] = useState([]);


    // Lưu toàn bộ ID đã chọn ở tất cả các page
    const [
        selectedRowKeys,
        setSelectedRowKeys,
    ] = useState([]);


    // =======================================================
    // PRODUCT GROUP
    //
    // Mapping:
    //
    // {
    //     223289: 1,
    //     223290: 2
    // }
    //
    // key   = MD_IPO.id
    // value = PUN_Product_Groups.id
    // =======================================================

    const [
        productGroupMap,
        setProductGroupMap,
    ] = useState({});


    const [
        productGroupOptions,
        setProductGroupOptions,
    ] = useState([]);


    const [
        productGroupLoading,
        setProductGroupLoading,
    ] = useState(false);


    const [
        loading,
        setLoading,
    ] = useState(false);


    const [
        activeFilter,
        setActiveFilter,
    ] = useState({});

    const [searchValues, setSearchValues] = useState({
        ID_Project: [],
        search: '',
    });


    const [
        projectOptions,
        setProjectOptions,
    ] = useState([]);


    const [
        projectLoading,
        setProjectLoading,
    ] = useState(false);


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
                            project.Project_definition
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
    //
    // PUN_Product_Groups
    //
    // Fields:
    //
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
                    'Imported MD_IPO sourceIds:',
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


    // =======================================================
    // BUILD FILTER
    // =======================================================

    function buildFilter(values = {}) {
        const projectIds = Array.isArray(values.ID_Project)
            ? values.ID_Project.filter(Boolean)
            : [];

        const search = String(values.search || '').trim();

        // ==========================================
        // 1. Điều kiện tìm kiếm dạng $or
        // ==========================================
        const searchOrCondition = search
            ? {
                $or: [
                    {
                        ID_Factory_Order: {
                            $includes: search,
                        },
                    },
                    {
                        Area: {
                            $includes: search,
                        },
                    },
                    {
                        ID_Material: {
                            $includes: search,
                        },
                    },
                    {
                        Material_description: {
                            $includes: search,
                        },
                    },
                    {
                        BOQ: {
                            $includes: search,
                        },
                    },
                    {
                        lineNumber: {
                            $includes: search,
                        },
                    },
                ],
            }
            : null;

        // ==========================================
        // 2. Có lọc theo dự án
        // ==========================================
        const projectCondition =
            projectIds.length > 0
                ? {
                    ID_Project: {
                        $in: projectIds,
                    },
                }
                : null;

        // ==========================================
        // 3. Không có dự án + không có search
        // ==========================================
        if (!projectCondition && !searchOrCondition) {
            return {};
        }

        // ==========================================
        // 4. Chỉ có dự án
        // ==========================================
        if (projectCondition && !searchOrCondition) {
            return projectCondition;
        }

        // ==========================================
        // 5. Chỉ có search
        //    $or đứng độc lập
        // ==========================================
        if (!projectCondition && searchOrCondition) {
            return searchOrCondition;
        }

        // ==========================================
        // 6. Có cả dự án + search
        //    Project AND (Search1 OR Search2 OR ...)
        // ==========================================
        return {
            $and: [
                projectCondition,
                searchOrCondition,
            ],
        };
    }

    // =======================================================
    // BUILD FINAL FILTER
    // =======================================================

    const buildFinalFilter = (
        searchFilter,
        importedSourceIds
    ) => {

        const conditions =
            [];


        // ---------------------------------------------------
        // SOURCE = PS
        // ---------------------------------------------------

        conditions.push({

            Source: {

                $eq:
                    'PS',

            },

        });


        // ---------------------------------------------------
        // FILTER SEARCH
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
                'Final MD_IPO Filter:',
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

                    'ID_Project',

                    'Project_name',

                    'ID_Factory_Order',

                    'BOQ',

                    'lineNumber',

                    'BOQ_type',

                    'Base_Unit',

                    'Quantity_IPO',

                    'Pricing_Transfer',

                    'ID_Material',

                    'Material_description',

                    'Area',

                    'Source',
                    'currency'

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


            console.log(
                'MD_IPO response:',
                response
            );


            // -------------------------------------------------
            // DATA
            // -------------------------------------------------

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
                'Load MD_IPO error:',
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

        loadData(
            1,
            {}
        );

        loadProjects();

        loadProductGroups();

    }, []);


    // =======================================================
    // SEARCH
    // =======================================================

    const handleSearch = (values = {}) => {
        const nextValues = {
            ID_Project: Array.isArray(values.ID_Project)
                ? values.ID_Project
                : [],
            search: String(values.search || '').trim(),
        };

        // Lưu lại giá trị thực tế của 2 ô tìm kiếm
        setSearchValues(nextValues);

        // Chuyển giá trị UI thành NocoBase filter
        const newFilter = buildFilter(nextValues);

        setActiveFilter(newFilter);
        setCurrentPage(1);
        setSelectedRowKeys([]);
        setProductGroupMap({});

        loadData(1, newFilter);
    };


    // =======================================================
    // RESET FILTER
    // =======================================================

    const handleReset = () => {

        form.resetFields();


        setActiveFilter(
            {}
        );


        setSelectedRowKeys(
            []
        );


        setProductGroupMap(
            {}
        );


        loadData(
            1,
            {}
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
            // Xóa productGroup của những row đã bỏ chọn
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

        // {
        //     title:
        //         'Mã dự án',

        //     dataIndex:
        //         'ID_Project',

        //     key:
        //         'ID_Project',

        // },


        {
            title:
                'Tên dự án',

            dataIndex:
                'Project_name',

            key:
                'Project_name',

            width:
                150,

            render:
                (text, record) => {
                    return (
                        <Typography.Text>
                            {text} - {record.ID_Project}
                        </Typography.Text>
                    )
                }

        },


        // {
        //     title:
        //         'Mã nhà máy',

        //     dataIndex:
        //         'ID_Factory_Order',

        //     key:
        //         'ID_Factory_Order',

        // },


        // {
        //     title:
        //         'Mã thành phẩm',

        //     dataIndex:
        //         'ID_Material',

        //     key:
        //         'ID_Material',

        // },


        {
            title:
                'Tên thành phẩm',

            dataIndex:
                'Material_description',

            key:
                'Material_description',
            width:
                200,

            fixed: 'left',
            render: (text, record) => {
                return (
                    <Typography.Text>
                        {text} - {record.ID_Material}
                    </Typography.Text>
                )
            }

        },








        {
            title:
                'Khu vực',

            dataIndex:
                'Area',

            key:
                'Area',

        },


        {
            title:
                'Mã BOQ',

            dataIndex:
                'BOQ',

            key:
                'BOQ',

        },


        // {
        //     title:
        //         'Line BOQ',

        //     dataIndex:
        //         'lineNumber',

        //     key:
        //         'lineNumber',

        // },


        // {
        //     title:
        //         'Đơn vị',

        //     dataIndex:
        //         'Base_Unit',

        //     key:
        //         'Base_Unit',

        // },

        // ===================================================
        // GIÁ COST
        // ===================================================

        {
            title:
                'Giá Cost',

            dataIndex:
                'Pricing_Transfer',

            key:
                'Pricing_Transfer',

            align:
                'right',

            render: (
                value, record
            ) => {

                if (
                    value === null ||
                    value === undefined ||
                    value === ''
                ) {

                    return '';

                }


                const numberValue =
                    Number(value);


                if (
                    Number.isNaN(
                        numberValue
                    )
                ) {

                    return value;

                }


                return <Typography> {value.toLocaleString('vi-VN')} {record.currency}</Typography>;

            },

        },

        {
            title:
                'Số lượng',

            dataIndex:
                'Quantity_IPO',

            key:
                'Quantity_IPO',
            render: (value, record) => {
                return (
                    <Typography>
                        {value} {record.Base_Unit}
                    </Typography>
                )
            }

        },
        // ===================================================
        // NHÓM SẢN PHẨM
        // ===================================================

        {
            title: (
                <span>
                    Nhóm sản phẩm{' '}
                    <span
                        style={{
                            color: '#ff4d4f',
                        }}
                    >
                        *
                    </span>
                </span>
            ),

            key:
                'productGroupId',

            width:
                200,

            fixed: 'right',

            render: (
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
                            ] ?? undefined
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

    const submitImport = async () => {

        const selectedCount =
            selectedRowKeys.length;


        // ---------------------------------------------------
        // KIỂM TRA NHÓM SẢN PHẨM
        //
        // Chỉ row đã tick mới bắt buộc.
        // ---------------------------------------------------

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


        // ---------------------------------------------------
        // BUILD filterByTk[]
        // ---------------------------------------------------

        const filterParams =
            selectedRowKeys
                .map(
                    id =>
                        `filterByTk[]=${encodeURIComponent(
                            String(id)
                        )}`
                )
                .join('&');


        // ---------------------------------------------------
        // REQUEST URL
        // ---------------------------------------------------

        const url =
            `${COLLECTION}:trigger?` +
            `${filterParams}` +
            `&triggerWorkflows=` +
            `${encodeURIComponent(
                workflowKey
            )}`;


        // ---------------------------------------------------
        // PRODUCT GROUP DATA
        //
        // Ví dụ:
        //
        // {
        //     "223289": 1,
        //     "223290": 2
        // }
        // ---------------------------------------------------

        const productGroups =
            {};


        selectedRowKeys.forEach(
            id => {

                productGroups[
                    String(id)
                ] =
                    productGroupMap[id];

            }
        );


        console.log(
            'Selected MD_IPO IDs:',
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

    const handleImport = () => {

        const selectedCount =
            selectedRowKeys.length;


        // ---------------------------------------------------
        // KHÔNG CHỌN
        // ---------------------------------------------------

        if (
            selectedCount === 0
        ) {

            message.warning(
                'Vui lòng chọn ít nhất một dòng dữ liệu.'
            );

            return;

        }


        // ---------------------------------------------------
        // CHECK PRODUCT GROUP
        // ---------------------------------------------------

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


        // ---------------------------------------------------
        // > 10
        // ---------------------------------------------------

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


        // ---------------------------------------------------
        // <= 10
        // ---------------------------------------------------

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
                // onFinish={
                //     handleSearch
                // }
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
                        {/* =========================================
                            DỰ ÁN
                        ========================================= */}

                        <Form.Item
                            label="Tìm kiếm theo dự án"
                            name="ID_Project"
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

                                style={{
                                    width:
                                        '100%',
                                }}

                                onSearch={s => {
                                    if (projectSearchTimeoutRef.current) {
                                        clearTimeout(projectSearchTimeoutRef.current);
                                    }

                                    projectSearchTimeoutRef.current = setTimeout(() => {
                                        const sTr = (s || '').trim();

                                        if (sTr.length >= 3 || sTr.length === 0) {
                                            loadProjects(sTr);
                                        }
                                    }, SEARCH_DEBOUNCE);
                                }}

                                onDeselect={() => {
                                    if (projectSearchTimeoutRef.current) {
                                        clearTimeout(projectSearchTimeoutRef.current);
                                    }

                                    loadProjects('');
                                }}

                                onClear={() => {
                                    if (projectSearchTimeoutRef.current) {
                                        clearTimeout(projectSearchTimeoutRef.current);
                                    }

                                    loadProjects('');
                                }}

                                onDropdownVisibleChange={open => {
                                    if (!open) {
                                        if (projectSearchTimeoutRef.current) {
                                            clearTimeout(projectSearchTimeoutRef.current);
                                        }

                                        loadProjects('');
                                    }
                                }}

                                onChange={(projectValues) => {
                                    const nextValues = {
                                        ...searchValues,
                                        ID_Project: Array.isArray(projectValues)
                                            ? projectValues
                                            : [],
                                    };

                                    handleSearch(nextValues);
                                }}

                            />

                        </Form.Item>




                    </div>

                </Form>

            </div>
            <Card
                title="Danh sách IPO"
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
                <Flex
                    justify="start"
                    align="center"
                    gap={12}
                    wrap="wrap"
                    style={{
                        marginBottom: 16,
                    }}
                >
                    <Input
                        placeholder="Tìm kiếm"
                        allowClear
                        prefix={<SearchOutlined />}
                        style={{
                            width: 300,
                        }}
                        onChange={(e) => {
                            const nextValues = {
                                ...searchValues,
                                search: e.target.value,
                            };
                            setSearchValues(nextValues);
                            handleSearch(nextValues);
                        }}
                    />
                </Flex>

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

                        showTotal: (
                            total,
                            range
                        ) =>
                            `${range[0]}-${range[1]} / ${total}`,

                        onChange: (
                            page
                        ) => {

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