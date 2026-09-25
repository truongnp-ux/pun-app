const { React, antd } = ctx.libs;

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
} = antd;

const {
    useState,
    useEffect,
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

const MASTER_DATA_COLLECTION =
    'PUN_Master_Data_App';

const PAGE_SIZE =
    10;

const workflowKey =
    'ut15ygpv8cw';


// Hiển thị cảnh báo khi chọn trên số lượng này
const WARNING_SELECTION_COUNT =
    10;


// sourceType trong PUN_Master_Data_App
const SOURCE_TYPE =
    'TD_ReportBOQ';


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


    // Lưu toàn bộ ID đã chọn ở tất cả các trang
    const [
        selectedRowKeys,
        setSelectedRowKeys,
    ] =
        useState([]);


    const [
        loading,
        setLoading,
    ] =
        useState(false);


    const [
        activeFilter,
        setActiveFilter,
    ] =
        useState({});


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
    //
    // Collection:
    // MD_Project
    //
    // Project_definition = Mã dự án
    // Name        = Tên dự án
    //
    // Giá trị Select:
    // Project_definition
    //
    // Dùng để filter:
    // TD_ReportBOQ.ID_Project_Definition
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


            // ---------------------------------------------------
            // SEARCH PROJECT
            // ---------------------------------------------------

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
                data.map(
                    project => ({

                        value:
                            project.Project_definition,

                        label:
                            `${project.Project_definition} - ${project.Name}`,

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
    // LOAD IMPORTED SOURCE IDS
    //
    // PUN_Master_Data_App
    //
    // Filter:
    // sourceType = "TD_ReportBOQ"
    //
    // Lấy:
    // sourceId[]
    // =======================================================

    const loadImportedSourceIds = async () => {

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


    // =======================================================
    // BUILD FILTER
    //
    // Bao gồm:
    //
    // 1. Filter cố định
    // 2. Filter tìm kiếm từ Form
    // =======================================================

    const buildFilter = (
        values = {}
    ) => {

        const conditions = [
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
                            }
                        ]
                    }
                ]
            }
        ];


        // =====================================================
        // THEO DỰ ÁN
        //
        // Filter:
        // TD_ReportBOQ.ID_Project_Definition
        // =====================================================

        if (
            Array.isArray(
                values.ID_Project_Definition
            ) &&
            values.ID_Project_Definition.length > 0
        ) {

            conditions.push({

                ID_Project_Definition: {

                    $in:
                        values.ID_Project_Definition,

                },

            });

        }


        // =====================================================
        // MÃ BOQ
        // =====================================================

        if (
            values.serviceNumber &&
            values.serviceNumber.trim() !== ''
        ) {

            conditions.push({

                serviceNumber: {

                    $includes:
                        values.serviceNumber.trim(),

                },

            });

        }


        // =====================================================
        // LINE BOQ
        // =====================================================

        if (
            values.lineNumber &&
            values.lineNumber.trim() !== ''
        ) {

            conditions.push({

                lineNumber: {

                    $eq:
                        values.lineNumber.trim(),

                },

            });

        }


        // =====================================================
        // TÊN HẠNG MỤC
        //
        // Filter:
        // TD_ReportBOQ.serviceDescription
        // =====================================================
        if (
            values.serviceDescription &&
            values.serviceDescription.trim() !== ''
        ) {

            conditions.push({

                serviceDescription: {

                    $includes:
                        values.serviceDescription.trim(),

                },

            });

        }

        // =====================================================
        // SUBGROUP
        // =====================================================

        if (
            values.subGroup &&
            values.subGroup.trim() !== ''
        ) {

            conditions.push({

                subGroup: {

                    $eq:
                        values.subGroup.trim(),

                },

            });

        }


        if (
            values.classifyBoq &&
            values.classifyBoq.trim() !== ''
        ) {

            conditions.push({

                categorize: {

                    $eq:
                        values.classifyBoq.trim(),

                },

            });

        }


        // =====================================================
        // RETURN FILTER
        // =====================================================

        return {

            $and:
                conditions,

        };

    };


    // =======================================================
    // BUILD FINAL FILTER
    //
    // Kết hợp:
    //
    // 1. Filter cố định + tìm kiếm
    //
    // 2. Loại bỏ TD_ReportBOQ đã tồn tại
    //    trong PUN_Master_Data_App
    //
    // TD_ReportBOQ.id NOT IN sourceId[]
    // =======================================================

    const buildFinalFilter = (
        searchFilter,
        importedSourceIds
    ) => {

        const conditions =
            [];


        // ---------------------------------------------------
        // FILTER CỐ ĐỊNH + SEARCH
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
        // EXCLUDE IMPORTED TD_ReportBOQ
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
    //
    // Flow:
    //
    // PUN_Master_Data_App
    //       ↓
    // sourceType = TD_ReportBOQ
    //       ↓
    // lấy sourceId[]
    //       ↓
    // TD_ReportBOQ
    //       ↓
    // id NOT IN sourceId[]
    // =======================================================

    const loadData = async (
        page = 1,
        filter = activeFilter
    ) => {

        try {

            setLoading(
                true
            );


            // ---------------------------------------------------
            // LẤY DANH SÁCH TD_ReportBOQ ĐÃ IMPORT
            // ---------------------------------------------------

            const importedSourceIds =
                await loadImportedSourceIds();


            // ---------------------------------------------------
            // BUILD FINAL FILTER
            // ---------------------------------------------------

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


            // ---------------------------------------------------
            // REQUEST PARAMS
            // ---------------------------------------------------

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

                ],

            };


            // ---------------------------------------------------
            // ADD FILTER
            // ---------------------------------------------------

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


            console.log(
                'TD_ReportBOQ params:',
                params
            );


            // ---------------------------------------------------
            // REQUEST
            // ---------------------------------------------------

            const response =
                await ctx.request({

                    url:
                        `${COLLECTION}:list`,

                    method:
                        'get',

                    params,

                });


            console.log(
                'TD_ReportBOQ response:',
                response
            );


            // ---------------------------------------------------
            // DATA
            // ---------------------------------------------------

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
            buildFilter(
                {}
            );


        // Load dữ liệu với filter cố định
        loadData(
            1,
            defaultFilter
        );


        // Load danh sách dự án
        loadProjects();

    }, []);


    // =======================================================
    // SEARCH
    // =======================================================

    const handleSearch = (
        values
    ) => {

        const newFilter =
            buildFilter(
                values
            );


        console.log(
            'NocoBase Filter:',
            newFilter
        );


        setActiveFilter(
            newFilter
        );


        // Thay đổi điều kiện tìm kiếm
        // -> bỏ selection cũ

        setSelectedRowKeys(
            []
        );


        // Load lại từ page 1

        loadData(
            1,
            newFilter
        );

    };


    // =======================================================
    // RESET FILTER
    // =======================================================

    const handleReset = () => {

        // Reset Form
        form.resetFields();


        // Filter mặc định

        const defaultFilter =
            buildFilter(
                {}
            );


        setActiveFilter(
            defaultFilter
        );


        // Bỏ chọn

        setSelectedRowKeys(
            []
        );


        // Load lại từ page 1

        loadData(
            1,
            defaultFilter
        );

    };


    // =======================================================
    // TABLE COLUMNS
    // =======================================================

    const columns = [

        {

            title:
                'Mã dự án',

            dataIndex:
                'ID_Project_Definition',

            key:
                'ID_Project_Definition',

        },


        {

            title:
                'Tên dự án',

            dataIndex:
                'projectDescription',

            key:
                'projectDescription',

        },

        {

            title:
                'Tên hạng mục',

            dataIndex:
                'serviceDescription',

            key:
                'serviceDescription',

        },


        {

            title:
                'Phân loại BOQ',

            dataIndex:
                'categorize',

            key:
                'categorize',

        },


        {

            title:
                'Mã BOQ',

            dataIndex:
                'serviceNumber',

            key:
                'serviceNumber',

        },


        {

            title:
                'Line BOQ',

            dataIndex:
                'lineNumber',

            key:
                'lineNumber',

        },



        {

            title:
                'Khu vực',

            dataIndex:
                'subGroup',

            key:
                'subGroup',

        },


        {

            title:
                'Line Type',

            dataIndex:
                'lineType',

            key:
                'lineType',

        },


        {

            title:
                'Đơn vị',

            dataIndex:
                'baseUnitOfMeasure',

            key:
                'baseUnitOfMeasure',

        },


        {

            title:
                'Số lượng',

            dataIndex:
                'quantity',

            key:
                'quantity',

        },

    ];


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

            console.log(
                'Selected keys:',
                newSelectedRowKeys
            );


            setSelectedRowKeys(
                newSelectedRowKeys
            );

        },

    };


    // =======================================================
    // SUBMIT IMPORT
    // =======================================================

    const submitImport = async () => {

        const selectedCount =
            selectedRowKeys.length;


        // -----------------------------------------------------
        // BUILD filterByTk[]
        // -----------------------------------------------------

        const filterParams =
            selectedRowKeys

                .map(
                    id =>
                        `filterByTk[]=${encodeURIComponent(
                            String(id)
                        )}`
                )

                .join('&');


        // -----------------------------------------------------
        // REQUEST URL
        // -----------------------------------------------------

        const url =
            `${COLLECTION}:trigger?` +
            `${filterParams}` +
            `&triggerWorkflows=` +
            `${encodeURIComponent(
                workflowKey
            )}`;


        console.log(
            'Selected TD_ReportBOQ IDs:',
            selectedRowKeys
        );


        console.log(
            'Import URL:',
            url
        );


        try {

            setLoading(
                true
            );


            await ctx.request({

                url,

                method:
                    'post',

            });


            message.success(
                `Import ${selectedCount} hạng mục thành công.`
            );


            // ---------------------------------------------------
            // CLEAR SELECTION
            // ---------------------------------------------------

            setSelectedRowKeys(
                []
            );


            // ---------------------------------------------------
            // CLOSE POPUP
            // ---------------------------------------------------

            ctx.view.close();

        } catch (error) {

            console.error(
                'Import error:',
                error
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


        // -----------------------------------------------------
        // KHÔNG CHỌN
        // -----------------------------------------------------

        if (
            selectedCount === 0
        ) {

            message.warning(
                'Vui lòng chọn ít nhất một dòng dữ liệu.'
            );

            return;

        }


        // -----------------------------------------------------
        // CHỌN TRÊN 10 HẠNG MỤC
        // -----------------------------------------------------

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


        // -----------------------------------------------------
        // XÁC NHẬN IMPORT <= 10
        // -----------------------------------------------------

        Modal.confirm({

            title:
                'Xác nhận Import',

            content:
                `Bạn đã chọn ${selectedCount} hạng mục. ` +
                `Hệ thống sẽ tự động tạo các hạng mục con theo các công đoạn thi công.`,

            okText:
                'Xác nhận',

            cancelText:
                'Huỷ',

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
          SELECTION ACTION
      =================================================== */}

            <Flex

                justify="end"

                align="center"

                gap={12}

                wrap="wrap"

                style={{
                    marginBottom:
                        16,
                }}

            >

                <Typography.Title
                    level={4}
                    style={{
                        marginBottom: 0
                    }}
                >

                    Đã chọn: {
                        selectedRowKeys.length
                    }

                </Typography.Title>


                <Button

                    danger

                    disabled={
                        selectedRowKeys.length === 0
                    }

                    onClick={() => {

                        setSelectedRowKeys(
                            []
                        );

                    }}

                >

                    Bỏ chọn

                </Button>

            </Flex>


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


                    {/* ===============================================
              FILTER FIELDS
          =============================================== */}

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


                        {/* =============================================
                THEO DỰ ÁN
            ============================================== */}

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
                                    s => setTimeout(() => loadProjects(s), SEARCH_DEBOUNCE)
                                }

                                // Khi xóa 1 option đã chọn
                                onDeselect={() => {
                                    loadProjects('');
                                }}

                                // Khi xóa tất cả bằng nút clear
                                onClear={() => {
                                    loadProjects('');
                                }}

                                // Khi đóng dropdown
                                onDropdownVisibleChange={(open) => {
                                    if (!open) {
                                        loadProjects('');
                                    }
                                }}

                            />

                        </Form.Item>


                        <Form.Item
                            label="Tên hạng mục"
                            name="serviceDescription"
                            style={{
                                marginBottom:
                                    12,
                            }}
                        >
                            <Input
                                placeholder="Nhập tên hạng mục"
                                allowClear
                            />
                        </Form.Item>

                        <Form.Item
                            label="Khu vực"
                            name="subGroup"
                            style={{
                                marginBottom:
                                    12,
                            }}
                        >
                            <Input
                                placeholder="Nhập khu vực"
                                allowClear
                            />
                        </Form.Item>

                        <Form.Item
                            label="Phân loại BOQ"
                            name="classifyBoq"
                            style={{
                                marginBottom:
                                    12,
                            }}
                        >
                            <Select
                                options={[
                                    {
                                        label: "TPFO",
                                        value: "TPFO",
                                    },
                                    {
                                        label: "MNVT",
                                        value: "MNVT",
                                    },
                                    {
                                        label: "NMSX",
                                        value: "NMSX",
                                    },
                                ]}
                                allowClear
                                placeholder="Chọn phân loại BOQ"
                            />
                        </Form.Item>

                        {/* =============================================
                MÃ BOQ
            ============================================== */}

                        <Form.Item

                            label="Mã BOQ"

                            name="serviceNumber"

                            style={{
                                marginBottom:
                                    12,
                            }}

                        >

                            <Input

                                placeholder="Nhập mã BOQ"

                                allowClear

                            />

                        </Form.Item>

                        <Form.Item

                            label="Line BOQ"

                            name="lineNumber"

                            style={{
                                marginBottom:
                                    12,
                            }}

                        >

                            <Input

                                placeholder="Nhập line BOQ"

                                allowClear

                            />

                        </Form.Item>


                    </div>


                    {/* ===============================================
              FILTER BUTTONS
          =============================================== */}

                    <Flex

                        justify="end"

                        align="center"

                        gap={8}

                        wrap="wrap"

                        style={{
                            marginTop:
                                4,
                        }}

                    >

                        <Button

                            onClick={
                                handleReset
                            }

                        >

                            Đặt lại

                        </Button>


                        <Button

                            type="primary"

                            htmlType="submit"

                        >

                            Tìm kiếm

                        </Button>

                    </Flex>

                </Form>

            </div>


            {/* ===================================================
          TABLE
      =================================================== */}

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

                    Tổng số hạng mục đã chọn: {
                        selectedRowKeys.length
                    }

                </Typography.Text>


                <Button

                    type="primary"

                    disabled={
                        selectedRowKeys.length === 0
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