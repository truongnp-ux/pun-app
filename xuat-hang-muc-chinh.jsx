const {
    React,
    antd,
    antdIcons,
} = ctx.libs;

const {
    Table,
    Button,
    Card,
    Space,
    Tag,
    Input,
    message,
    Flex,
    Typography
} = antd;

const {
    DownloadOutlined,
    ReloadOutlined,
    SearchOutlined,
    CloseOutlined
} = antdIcons;

const {
    useState,
    useEffect,
    useRef,
} = React;


// =========================================================
// CONFIG
// =========================================================

const COLLECTION = 'PUN_Master_Data_App';

const PAGE_SIZE = 10;

const SEARCH_DELAY = 1000;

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
// MAIN COMPONENT
// =========================================================

function MasterDataList() {

    // -------------------------------------------------------
    // STATE
    // -------------------------------------------------------

    const [dataSource, setDataSource] = useState([]);

    const [loading, setLoading] = useState(false);

    const [exporting, setExporting] = useState(false);

    const [keyword, setKeyword] = useState('');

    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: PAGE_SIZE,
        total: 0,
    });

    const [selectedRowKeys, setSelectedRowKeys] =
        useState([]);


    // -------------------------------------------------------
    // REFS
    // -------------------------------------------------------

    // Debounce search
    const searchTimeoutRef = useRef(null);

    // Tránh response cũ ghi đè response mới
    const requestIdRef = useRef(0);


    // =======================================================
    // BUILD FILTER
    // =======================================================

    const buildFilter = (
        searchKeyword = ''
    ) => {

        const filter = {
            $and: [
                {
                    parentId: {
                        $eq: null,
                    },
                },
            ],
        };


        const search =
            String(searchKeyword || '').trim();


        // -----------------------------------------------------
        // SEARCH FILTER
        // -----------------------------------------------------

        if (search) {

            filter.$and.push({
                $or: [

                    {
                        itemName: {
                            $ilike: `%${search}%`,
                        },
                    },

                    {
                        itemCode: {
                            $ilike: `%${search}%`,
                        },
                    },

                    {
                        boqCode: {
                            $ilike: `%${search}%`,
                        },
                    },

                ],
            });
        }


        return filter;
    };


    // =======================================================
    // LOAD DATA
    // =======================================================

    const loadData = async (
        page = 1,
        pageSize = PAGE_SIZE,
        searchKeyword = ''
    ) => {

        const requestId =
            ++requestIdRef.current;

        setLoading(true);

        try {

            const filter =
                buildFilter(searchKeyword);


            const response = await ctx.request({

                url:
                    `${COLLECTION}:list`,

                method: 'get',

                params: {

                    page,

                    pageSize,

                    filter:
                        JSON.stringify(filter),

                    // Sort mặc định
                    sort: ['-id'],

                    fields: [
                        'id',
                        'itemName',
                        'itemCode',
                        'boqCode',
                        'parentId',
                        'unit',
                        'quantity',
                        'allocatedQuantity',
                        'remainingQuantity',
                    ],

                },

            });


            // ---------------------------------------------------
            // Ignore old request
            // ---------------------------------------------------

            if (
                requestId !==
                requestIdRef.current
            ) {
                return;
            }


            const records =
                response?.data?.data || [];


            const total =
                response?.data?.meta?.count ??
                response?.data?.meta?.total ??
                response?.data?.total ??
                records.length;


            setDataSource(records);


            setPagination({
                current: page,
                pageSize,
                total:
                    Number(total) || 0,
            });

        } catch (error) {

            console.error(
                'Load PUN_Master_Data_App error:',
                error
            );


            message.error(
                error?.response?.data?.errors?.[0]?.message ||
                error?.message ||
                'Không thể tải danh sách hạng mục'
            );

        } finally {

            if (
                requestId ===
                requestIdRef.current
            ) {
                setLoading(false);
            }

        }
    };


    // =======================================================
    // INITIAL LOAD
    // =======================================================

    useEffect(() => {

        loadData(
            1,
            PAGE_SIZE,
            ''
        );


        // Cleanup debounce khi unmount
        return () => {

            if (
                searchTimeoutRef.current
            ) {

                clearTimeout(
                    searchTimeoutRef.current
                );

            }

        };

    }, []);


    // =======================================================
    // SEARCH - DEBOUNCE 1000ms
    // =======================================================

    const handleSearchChange = (
        event
    ) => {

        const value =
            event.target.value;


        setKeyword(value);


        // Hủy timer cũ
        if (
            searchTimeoutRef.current
        ) {

            clearTimeout(
                searchTimeoutRef.current
            );

        }


        // Tạo timer mới
        searchTimeoutRef.current =
            setTimeout(() => {

                loadData(
                    1,
                    PAGE_SIZE,
                    value
                );

            }, SEARCH_DELAY);
    };


    // =======================================================
    // CLEAR SEARCH
    // =======================================================

    const handleClearSearch = () => {

        // Hủy debounce đang chờ
        if (
            searchTimeoutRef.current
        ) {

            clearTimeout(
                searchTimeoutRef.current
            );

        }


        setKeyword('');


        // Search lại sau 1000ms
        searchTimeoutRef.current =
            setTimeout(() => {

                loadData(
                    1,
                    PAGE_SIZE,
                    ''
                );

            }, SEARCH_DELAY);
    };


    // =======================================================
    // TABLE PAGINATION
    // =======================================================

    const handleTableChange = (
        newPagination
    ) => {

        const page =
            newPagination.current || 1;


        loadData(
            page,
            PAGE_SIZE,
            keyword
        );
    };


    // =======================================================
    // ROW SELECTION
    // =======================================================

    const rowSelection = {

        selectedRowKeys,

        onChange: (
            newSelectedRowKeys
        ) => {

            setSelectedRowKeys(
                newSelectedRowKeys
            );

        },

        // Giữ selection khi chuyển trang
        preserveSelectedRowKeys: true,
    };


    // =======================================================
    // GET SELECTED RECORDS
    // =======================================================

    const getSelectedRecords = async () => {

        if (
            !selectedRowKeys.length
        ) {
            return [];
        }


        const selectedRecords = [];

        const chunkSize = 500;


        for (
            let i = 0;
            i < selectedRowKeys.length;
            i += chunkSize
        ) {

            const ids =
                selectedRowKeys.slice(
                    i,
                    i + chunkSize
                );


            const response =
                await ctx.request({

                    url:
                        `${COLLECTION}:list`,

                    method: 'get',

                    params: {

                        page: 1,

                        pageSize:
                            ids.length,

                        filter:
                            JSON.stringify({

                                $and: [

                                    {
                                        parentId: {
                                            $eq: null,
                                        },
                                    },

                                    {
                                        id: {
                                            $in: ids,
                                        },
                                    },

                                ],

                            }),

                        // Sort mặc định -id
                        sort: ['-id'],

                        fields: [
                            'id',
                            'itemName',
                            'itemCode',
                            'boqCode',
                            'parentId',
                            'allocatedQuantity',
                            'quantity',
                            'unit',
                            'remainingQuantity',
                        ],

                    },

                });


            const records =
                response?.data?.data || [];


            selectedRecords.push(
                ...records
            );
        }


        return selectedRecords;
    };


    // =======================================================
    // EXPORT EXCEL
    // =======================================================

    const handleExportExcel = async () => {

        if (
            !selectedRowKeys.length
        ) {

            message.warning(
                'Vui lòng chọn ít nhất một hạng mục để tải Excel'
            );

            return;
        }


        setExporting(true);


        try {

            // ---------------------------------------------------
            // Load selected records
            // ---------------------------------------------------

            const records =
                await getSelectedRecords();


            // ---------------------------------------------------
            // Map by ID
            // ---------------------------------------------------

            const recordMap =
                new Map();


            records.forEach(
                (record) => {

                    recordMap.set(
                        String(record.id),
                        record
                    );

                }
            );


            // ---------------------------------------------------
            // Giữ thứ tự selection
            // ---------------------------------------------------

            const selectedRecords =
                selectedRowKeys
                    .map(
                        (id) =>
                            recordMap.get(
                                String(id)
                            )
                    )
                    .filter(Boolean);


            // ---------------------------------------------------
            // Validate
            // ---------------------------------------------------

            if (
                selectedRecords.length !==
                selectedRowKeys.length
            ) {

                message.error(
                    'Một số hạng mục đã không còn tồn tại hoặc không hợp lệ. Vui lòng tải lại danh sách và chọn lại.'
                );

                return;
            }


            // ---------------------------------------------------
            // Load XLSX
            // ---------------------------------------------------

            const XLSX =
                await ctx.importAsync(
                    'xlsx@0.18.5'
                );


            // ---------------------------------------------------
            // Excel data
            // ---------------------------------------------------

            const excelData =
                selectedRecords.map(
                    (record) => ({

                        'Tên hạng mục':
                            record.itemName ?? '',

                        'Mã hạng mục':
                            record.itemCode ?? '',

                        'Mã BOQ':
                            record.boqCode ?? '',

                        'Số lượng':
                            `${formatNumber(record.quantity, 0)} ${record.unit}`,

                        'Số lượng đã phân bổ':
                            `${formatNumber(record.allocatedQuantity, 0)} ${record.unit}`,

                        'Số lượng còn lại':
                            `${formatNumber(record.remainingQuantity, 0)} ${record.unit}`,

                    })
                );


            // ---------------------------------------------------
            // Worksheet
            // ---------------------------------------------------

            const worksheet =
                XLSX.utils.json_to_sheet(
                    excelData
                );


            worksheet['!cols'] = [

                {
                    wch: 50,
                },

                {
                    wch: 25,
                },

                {
                    wch: 25,
                },

                {
                    wch: 25,
                },

                {
                    wch: 25,
                },

                {
                    wch: 25,
                },

            ];


            // ---------------------------------------------------
            // Workbook
            // ---------------------------------------------------

            const workbook =
                XLSX.utils.book_new();


            XLSX.utils.book_append_sheet(
                workbook,
                worksheet,
                'Danh sách hạng mục'
            );


            // ---------------------------------------------------
            // Download
            // ---------------------------------------------------

            XLSX.writeFile(
                workbook,
                'Danh_sach_hang_muc.xlsx'
            );


            message.success(
                `Đã tải ${selectedRecords.length} hạng mục`
            );

        } catch (error) {

            console.error(
                'Export Excel error:',
                error
            );


            message.error(
                error?.response?.data?.errors?.[0]?.message ||
                error?.message ||
                'Không thể tải file Excel'
            );

        } finally {

            setExporting(false);
        }
    };


    // =======================================================
    // TABLE COLUMNS
    // =======================================================

    const columns = [

        {
            title: 'Hạng mục',

            dataIndex: 'itemName',

            key: 'itemName',

            width: 220,

            render: (value, record) => <Typography.Text>{value}{`(${record.itemCode})`}</Typography.Text>
        },


        {
            title: 'Số lượng',

            dataIndex: 'quantity',

            key: 'quantity',

            width: 100,

            render: (value, record) => <Typography.Text>{`${formatNumber(value, 0)} ${record.unit}`}</Typography.Text>
        },

        {
            title: 'SL đã phân bổ',

            dataIndex: 'allocatedQuantity',

            key: 'allocatedQuantity',

            width: 100,

            render: (value, record) => <Typography.Text>{`${formatNumber(value, 0)} ${record.unit}`}</Typography.Text>
        },
        {
            title: 'SL còn lại',

            dataIndex: 'remainingQuantity',

            key: 'remainingQuantity',

            width: 100,

            render: (value, record) => <Typography.Text>{`${formatNumber(value, 0)} ${record.unit}`}</Typography.Text>
        },


        {
            title: 'Mã BOQ',

            dataIndex: 'boqCode',

            key: 'boqCode',

            width: 150,

        },

    ];


    // =======================================================
    // RENDER
    // =======================================================

    return (
        <Card
            size="small"

            title="Danh sách hạng mục"

            extra={
                <Space style={{ padding: '12px 0px' }}>
                    <Button
                        type="primary"

                        icon={
                            <DownloadOutlined />
                        }

                        onClick={
                            handleExportExcel
                        }

                        loading={exporting}

                        disabled={
                            !selectedRowKeys.length
                        }
                    >
                        Xuất Excel
                    </Button>

                </Space>
            }
        >

            {/* ===================================================
          SEARCH
      =================================================== */}

            <Flex
                justify="space-between"

                gap={20}

                align="center"

                style={{
                    marginBottom: 12,
                }}
            >

                <Input
                    allowClear

                    style={{
                        width: 500,
                    }}

                    placeholder="Tìm tên hạng mục, mã hạng mục, mã BOQ..."

                    prefix={
                        <SearchOutlined />
                    }

                    value={keyword}

                    onChange={
                        handleSearchChange
                    }

                    onClear={
                        handleClearSearch
                    }
                />

                <Flex gap={8} align="center">
                    <Tag color="blue">
                        Đã chọn: {selectedRowKeys.length}
                    </Tag>

                    <Button
                        icon={
                            <CloseOutlined />
                        }

                        disabled={
                            !selectedRowKeys.length
                        }

                        danger

                        onClick={() => {
                            setSelectedRowKeys([]);
                        }}

                        loading={loading}
                    >
                        Bỏ chọn tất cả
                    </Button>
                    <Button
                        icon={
                            <ReloadOutlined />
                        }

                        onClick={() => {

                            // Hủy debounce search
                            if (
                                searchTimeoutRef.current
                            ) {

                                clearTimeout(
                                    searchTimeoutRef.current
                                );

                            }


                            loadData(
                                1,
                                PAGE_SIZE,
                                keyword
                            );

                        }}

                        loading={loading}
                    >
                        Tải lại
                    </Button>
                </Flex>

            </Flex>


            {/* ===================================================
          TABLE
      =================================================== */}

            <Table
                rowKey="id"

                bordered

                size="small"

                loading={loading}

                columns={columns}

                dataSource={dataSource}

                rowSelection={rowSelection}

                pagination={{

                    current:
                        pagination.current,

                    pageSize:
                        PAGE_SIZE,

                    total:
                        pagination.total,

                    showSizeChanger: false,

                    showTotal:
                        (total, range) =>
                            `${range[0]}-${range[1]} / ${total} hạng mục`,
                }}

                onChange={
                    handleTableChange
                }

                scroll={{
                    x: 800,
                }}
            />

        </Card>
    );
}


// =========================================================
// RENDER
// =========================================================

ctx.render(
    <MasterDataList />
);