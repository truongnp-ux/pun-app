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
    'MD_IPO';

const PROJECT_COLLECTION =
    'MD_Project';

const MASTER_DATA_COLLECTION =
    'PUN_Master_Data_App';

const PAGE_SIZE =
    10;

const workflowKey =
    'hqb4z5q31r6';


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


    // Lưu toàn bộ ID đã chọn ở tất cả các page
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
    // Giá trị value:
    // Project_definition
    //
    // Dùng để filter:
    // MD_IPO.ID_Project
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
                data
                    .filter(
                        project =>
                            project.Project_definition
                    )
                    .map(
                        project => ({

                            // Giá trị dùng để filter
                            // MD_IPO.ID_Project
                            value:
                                project.Project_definition,


                            // Nội dung hiển thị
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
    // LOAD IMPORTED SOURCE IDS
    //
    // PUN_Master_Data_App
    //
    // Filter:
    // sourceType = "MD_IPO"
    //
    // Lấy danh sách:
    // sourceId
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


            // ---------------------------------------------------
            // LẤY DANH SÁCH SOURCE ID
            // ---------------------------------------------------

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


            // Không throw error để tránh
            // làm hỏng toàn bộ màn hình

            return [];

        }

    };


    // =======================================================
    // BUILD FILTER
    //
    // Filter từ Form tìm kiếm
    // =======================================================

    const buildFilter = (
        values
    ) => {

        const conditions =
            [];


        // -------------------------------------------------------
        // THEO DỰ ÁN
        //
        // Giá trị từ Select:
        // MD_Project.Project_definition
        //
        // Filter:
        // MD_IPO.ID_Project
        // -------------------------------------------------------

        if (
            Array.isArray(
                values.ID_Project
            ) &&
            values.ID_Project.length > 0
        ) {

            conditions.push({

                ID_Project: {

                    $in:
                        values.ID_Project,

                },

            });

        }


        // -------------------------------------------------------
        // MÃ NHÀ MÁY
        // -------------------------------------------------------

        if (
            values.ID_Factory_Order &&
            values.ID_Factory_Order.trim() !== ''
        ) {

            conditions.push({

                ID_Factory_Order: {

                    $includes:
                        values.ID_Factory_Order.trim(),

                },

            });

        }

        // =====================================================
        // KHU VỰC
        // =====================================================

        if (
            values.Area &&
            values.Area.trim() !== ''
        ) {

            conditions.push({

                Area: {

                    $includes:
                        values.Area.trim(),

                },

            });

        }


        // =====================================================
        // MÃ THÀNH PHẨM
        // =====================================================

        if (
            values.ID_Material &&
            values.ID_Material.trim() !== ''
        ) {

            conditions.push({

                ID_Material: {

                    $includes:
                        values.ID_Material.trim(),

                },

            });

        }


        // =====================================================
        // TÊN THÀNH PHẨM
        // =====================================================

        if (
            values.Material_description &&
            values.Material_description.trim() !== ''
        ) {

            conditions.push({

                Material_description: {

                    $includes:
                        values.Material_description.trim(),

                },

            });

        }


        // -------------------------------------------------------
        // MÃ BOQ
        // -------------------------------------------------------

        if (
            values.BOQ &&
            values.BOQ.trim() !== ''
        ) {

            conditions.push({

                BOQ: {

                    $includes:
                        values.BOQ.trim(),

                },

            });

        }


        // -------------------------------------------------------
        // LINE BOQ
        // -------------------------------------------------------

        if (
            values.lineNumber !== undefined &&
            values.lineNumber !== null &&
            String(
                values.lineNumber
            ).trim() !== ''
        ) {

            const lineNumber =
                Number(
                    values.lineNumber
                );


            if (
                !Number.isNaN(
                    lineNumber
                )
            ) {

                conditions.push({

                    lineNumber: {

                        $eq:
                            lineNumber,

                    },

                });

            }

        }

        // -------------------------------------------------------
        // KHÔNG CÓ FILTER
        // -------------------------------------------------------

        if (
            conditions.length === 0
        ) {

            return {};

        }


        // -------------------------------------------------------
        // ONE CONDITION
        // -------------------------------------------------------

        if (
            conditions.length === 1
        ) {

            return conditions[0];

        }


        // -------------------------------------------------------
        // MULTIPLE CONDITIONS
        // -------------------------------------------------------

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
    // 1. Filter tìm kiếm từ Form
    //
    // 2. Loại bỏ các MD_IPO đã tồn tại
    //    trong PUN_Master_Data_App
    //
    // Điều kiện:
    //
    // sourceType = "MD_IPO"
    //
    // MD_IPO.id NOT IN sourceId[]
    // =======================================================

    const buildFinalFilter = (
        searchFilter,
        importedSourceIds
    ) => {

        const conditions =
            [];

        // ---------------------------------------------------
        // FILTER MẶC ĐỊNH
        //
        // Chỉ lấy MD_IPO có Source = "PS"
        // ---------------------------------------------------

        conditions.push({
            Source: {
                $eq: 'PS',
            },
        });


        // ---------------------------------------------------
        // FILTER TỪ FORM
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
        // EXCLUDE IMPORTED MD_IPO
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
        // KHÔNG CÓ FILTER
        // ---------------------------------------------------

        if (
            conditions.length === 0
        ) {

            return {};

        }


        // ---------------------------------------------------
        // ONE CONDITION
        // ---------------------------------------------------

        if (
            conditions.length === 1
        ) {

            return conditions[0];

        }


        // ---------------------------------------------------
        // MULTIPLE CONDITIONS
        // ---------------------------------------------------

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
    //     ↓
    // sourceType = MD_IPO
    //     ↓
    // lấy sourceId[]
    //     ↓
    // MD_IPO
    //     ↓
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
            // LẤY DANH SÁCH MD_IPO ĐÃ IMPORT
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
                'Final MD_IPO Filter:',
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

                    'ID_Project',

                    'Project_name',

                    'ID_Factory_Order',

                    'BOQ',

                    'lineNumber',

                    'BOQ_type',

                    'Base_Unit',

                    'Quantity_IPO',
                    'ID_Material',
                    'Material_description',
                    'Area',
                    'Source'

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
                'MD_IPO params:',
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
                'MD_IPO response:',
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
            'NocoBase Search Filter:',
            newFilter
        );


        setActiveFilter(
            newFilter
        );


        // Khi thay đổi điều kiện tìm kiếm
        // bỏ toàn bộ lựa chọn cũ

        setSelectedRowKeys(
            []
        );


        loadData(
            1,
            newFilter
        );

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


        loadData(
            1,
            {}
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
                'ID_Project',

            key:
                'ID_Project',

        },


        {
            title:
                'Tên dự án',

            dataIndex:
                'Project_name',

            key:
                'Project_name',

        },


        {
            title:
                'Mã nhà máy',

            dataIndex:
                'ID_Factory_Order',

            key:
                'ID_Factory_Order',

        },

        {
            title: "Mã thành phẩm",
            dataIndex: "ID_Material",
            key: "ID_Material"
        },

        {
            title: "Tên thành phẩm",
            dataIndex: "Material_description",
            key: "Material_description"
        },

        {
            title:
                'Khu vực',
            dataIndex: 'Area',
            key: 'Area',
        },


        {
            title:
                'Mã BOQ',

            dataIndex:
                'BOQ',

            key:
                'BOQ',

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
                'Đơn vị',

            dataIndex:
                'Base_Unit',

            key:
                'Base_Unit',

        },


        {
            title:
                'Số lượng',

            dataIndex:
                'Quantity_IPO',

            key:
                'Quantity_IPO',

        },

    ];


    // =======================================================
    // ROW SELECTION
    //
    // selectedRowKeys được lưu ở state.
    //
    // preserveSelectedRowKeys giúp giữ lại
    // các row đã chọn khi chuyển trang.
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
            'Selected MD_IPO IDs:',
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


            // ---------------------------------------------------
            // SUBMIT
            // ---------------------------------------------------

            await ctx.request({

                url,

                method:
                    'post',

            });


            // ---------------------------------------------------
            // SUCCESS
            // ---------------------------------------------------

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
            // CLOSE DIALOG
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
        // CHỌN TRÊN 10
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

                            label="Dự án"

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


                        {/* =============================================
                MÃ NHÀ MÁY
            ============================================== */}

                        <Form.Item

                            label="Mã nhà máy"

                            name="ID_Factory_Order"

                            style={{
                                marginBottom:
                                    12,
                            }}

                        >

                            <Input

                                placeholder="Nhập mã nhà máy"

                                allowClear

                            />

                        </Form.Item>

                        {/* =============================================
                MÃ THÀNH PHẨM
            ============================================== */}

                        <Form.Item

                            label="Mã thành phẩm"

                            name="ID_Material"

                            style={{
                                marginBottom:
                                    12,
                            }}

                        >

                            <Input

                                placeholder="Nhập mã thành phẩm"

                                allowClear

                            />

                        </Form.Item>

                        {/* =============================================
                TÊN THÀNH PHẨM
            ============================================== */}

                        <Form.Item

                            label="Tên thành phẩm"

                            name="Material_description"

                            style={{
                                marginBottom:
                                    12,
                            }}

                        >

                            <Input

                                placeholder="Nhập tên thành phẩm"

                                allowClear

                            />

                        </Form.Item>


                        {/* =============================================
                KHU VỰC
            ============================================== */}

                        <Form.Item

                            label="Khu vực"

                            name="Area"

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



                        {/* =============================================
                MÃ BOQ
            ============================================== */}

                        <Form.Item

                            label="Mã BOQ"

                            name="BOQ"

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


                        {/* =============================================
                LINE BOQ
            ============================================== */}

                        <Form.Item

                            label="Line BOQ"

                            name="lineNumber"

                            style={{
                                marginBottom:
                                    12,
                            }}

                        >

                            <Input

                                placeholder="Nhập Line BOQ"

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