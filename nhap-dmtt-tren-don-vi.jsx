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
    Select,
    Spin,
    Modal,
    Upload,
    Alert,
    Typography,
    message,
    Flex,
    Progress
} = antd;

const {
    Dragger,
} = Upload;

const {
    DownloadOutlined,
    UploadOutlined,
    SearchOutlined,
    ReloadOutlined,
    CheckCircleOutlined,
    CloseCircleOutlined,
    ExclamationCircleOutlined,
    EyeOutlined,
    PlusOutlined,
    InboxOutlined,
} = antdIcons;

const {
    useState,
    useRef,
    useEffect,
    useMemo,
} = React;


// =========================================================
// CONFIG
// =========================================================

const COLLECTION = 'PUN_Master_Data_App';
const PROJECT_COLLECTION = 'PUN_Projects';

const PAGE_SIZE = 20;

const SEARCH_DELAY = 1000;

// Số request UPDATE chạy đồng thời
const UPDATE_CONCURRENCY = 10;


// =========================================================
// HELPERS
// =========================================================

const normalizeText = (value) => {
    return String(value ?? '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
};

const isEmptyValue = (value) => {
    return (
        value === null ||
        value === undefined ||
        String(value).trim() === ''
    );
};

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


// =========================================================
// MAIN COMPONENT
// =========================================================

function ConsumptionRateImport() {

    // =======================================================
    // IMPORT STATE
    // =======================================================

    const [importLoading, setImportLoading] =
        useState(false);

    const [importRows, setImportRows] =
        useState([]);

    const [importFileName, setImportFileName] =
        useState('');

    const [importSummary, setImportSummary] =
        useState({
            total: 0,
            valid: 0,
            notFound: 0,
            declared: 0,
        });

    const [progress, setProgress] = useState(0);

    // Tiến trình UPDATE
    const [updateProgress, setUpdateProgress] =
        useState({
            current: 0,
            total: 0,
            success: 0,
            failed: 0,
        });


    // =======================================================
    // DETAIL MODAL
    // =======================================================

    const [detailModalOpen, setDetailModalOpen] =
        useState(false);


    // =======================================================
    // SELECT MASTER DATA MODAL
    // =======================================================

    const [selectModalOpen, setSelectModalOpen] =
        useState(false);

    const [masterData, setMasterData] =
        useState([]);

    const [masterLoading, setMasterLoading] =
        useState(false);

    const [masterPagination, setMasterPagination] =
        useState({
            current: 1,
            pageSize: PAGE_SIZE,
            total: 0,
        });

    const [masterKeyword, setMasterKeyword] =
        useState('');

    const [selectedRowKeys, setSelectedRowKeys] =
        useState([]);

    const searchTimeoutRef =
        useRef(null);

    const requestIdRef =
        useRef(0);

    const [masterProjectId, setMasterProjectId] = useState(null);
    const [projects, setProjects] = useState([]);
    const [projectSearch, setProjectSearch] = useState('');
    const [loadingProjects, setLoadingProjects] = useState(false);
    const [selectedProjectOption, setSelectedProjectOption] = useState(null);

    useEffect(() => {
        if (!selectModalOpen) return;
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
                        filter: JSON.stringify(keyword ? {
                            $or: [
                                { Project_definition: { $includes: keyword } },
                                { Name: { $includes: keyword } },
                            ],
                        } : {}),
                    },
                });
                const rows = response?.data?.data || response?.data || [];
                if (!cancelled) setProjects(Array.isArray(rows) ? rows : []);
            } catch (error) {
                if (!cancelled) {
                    setProjects([]);
                    console.error('Load projects error:', error);
                    message.error('Không thể tải danh sách dự án.');
                }
            } finally {
                if (!cancelled) setLoadingProjects(false);
            }
        }, keyword ? 500 : 0);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [selectModalOpen, projectSearch]);

    useEffect(() => () => clearTimeout(searchTimeoutRef.current), []);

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


    // =======================================================
    // BUILD MASTER DATA FILTER
    // =======================================================

    const buildMasterFilter = (
        searchKeyword = '',
        projectId = masterProjectId
    ) => {

        const filter = {
            $and: [

                // Chỉ lấy hạng mục gốc
                {
                    parentId: {
                        $empty: true,
                    },
                },

                // Giữ nguyên logic hiện tại
                // chỉ lấy hạng mục đã có định mức
                {
                    consumptionRatePerUnit: {
                        $empty: false,
                    },
                },
            ],
        };

        if (projectId != null && projectId !== '') {
            filter.$and.push({ idProject: { $eq: projectId } });
        }

        const search =
            String(searchKeyword || '').trim();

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
    // LOAD MASTER DATA
    // =======================================================

    const loadMasterData = async (
        page = 1,
        pageSize = PAGE_SIZE,
        searchKeyword = '',
        projectId = masterProjectId
    ) => {

        const requestId =
            ++requestIdRef.current;

        setMasterLoading(true);

        try {

            const filter =
                buildMasterFilter(
                    searchKeyword,
                    projectId
                );

            const response =
                await ctx.request({
                    url:
                        `${COLLECTION}:list`,
                    method: 'get',
                    params: {
                        page,
                        pageSize,
                        filter:
                            JSON.stringify(filter),
                        sort: ['-id'],
                        appends: ['project'],
                        fields: [
                            'id',
                            'itemName',
                            'itemCode',
                            'boqCode',
                            'parentId',
                            'consumptionRatePerUnit',
                            'unit',
                            'quantity',
                        ],
                    },
                });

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

            setMasterData(records);

            setMasterPagination({
                current: page,
                pageSize,
                total:
                    Number(total) || 0,
            });

        } catch (error) {

            console.error(
                'Load master data error:',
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
                setMasterLoading(false);
            }
        }
    };


    // =======================================================
    // OPEN SELECT MASTER DATA
    // =======================================================

    const openSelectModal = () => {

        clearTimeout(searchTimeoutRef.current);
        setSelectModalOpen(true);

        setMasterKeyword('');

        loadMasterData(
            1,
            PAGE_SIZE,
            ''
        );
    };


    // =======================================================
    // SEARCH MASTER DATA
    // =======================================================

    const handleMasterSearchChange = (
        event
    ) => {

        const value =
            event.target.value;

        setMasterKeyword(value);

        if (
            searchTimeoutRef.current
        ) {
            clearTimeout(
                searchTimeoutRef.current
            );
        }

        searchTimeoutRef.current =
            setTimeout(() => {

                loadMasterData(
                    1,
                    PAGE_SIZE,
                    value
                );

            }, SEARCH_DELAY);
    };


    // =======================================================
    // CLEAR MASTER SEARCH
    // =======================================================

    const handleMasterSearchClear = () => {

        if (
            searchTimeoutRef.current
        ) {
            clearTimeout(
                searchTimeoutRef.current
            );
        }

        setMasterKeyword('');

        searchTimeoutRef.current =
            setTimeout(() => {

                loadMasterData(
                    1,
                    PAGE_SIZE,
                    ''
                );

            }, SEARCH_DELAY);
    };


    // =======================================================
    // MASTER PAGINATION
    // =======================================================

    const handleMasterTableChange = (
        pagination
    ) => {

        const page =
            pagination.current || 1;

        loadMasterData(
            page,
            PAGE_SIZE,
            masterKeyword
        );
    };


    // =======================================================
    // MASTER ROW SELECTION
    // =======================================================

    const masterRowSelection = {

        selectedRowKeys,

        onChange: (
            newSelectedRowKeys
        ) => {

            setSelectedRowKeys(
                newSelectedRowKeys
            );
        },

        preserveSelectedRowKeys: true,
    };


    // =======================================================
    // GET SELECTED MASTER DATA
    // =======================================================

    const getSelectedMasterData = async () => {

        if (
            !selectedRowKeys.length
        ) {
            return [];
        }

        const result = [];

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
                                            $empty: true,
                                        },
                                    },
                                    {
                                        consumptionRatePerUnit: {
                                            $empty: false,
                                        },
                                    },
                                    {
                                        id: {
                                            $in: ids,
                                        },
                                    },
                                ],
                            }),

                        sort: ['-id'],

                        fields: [
                            'id',
                            'itemName',
                            'itemCode',
                            'boqCode',
                            'consumptionRatePerUnit',
                            'unit',
                            'quantity',
                        ],
                    },
                });

            result.push(
                ...(response?.data?.data || [])
            );
        }

        return result;
    };


    // =======================================================
    // EXPORT EXCEL
    // =======================================================

    const handleExportExcel = async () => {

        if (
            !selectedRowKeys.length
        ) {

            message.warning(
                'Vui lòng chọn ít nhất một hạng mục'
            );

            return;
        }

        try {

            const records =
                await getSelectedMasterData();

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

            const selectedRecords =
                selectedRowKeys
                    .map(
                        (id) =>
                            recordMap.get(
                                String(id)
                            )
                    )
                    .filter(Boolean);

            if (
                selectedRecords.length !==
                selectedRowKeys.length
            ) {

                message.error(
                    'Một số hạng mục không còn tồn tại. Vui lòng tải lại danh sách và chọn lại.'
                );

                return;
            }

            const XLSX =
                await ctx.importAsync(
                    'xlsx@0.18.5'
                );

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
                            record.quantity ?? '',
                        'Đơn vị':
                            record.unit ?? '',

                        'Định mức tiêu thụ/đơn vị':
                            '',
                    })
                );

            const worksheet =
                XLSX.utils.json_to_sheet(
                    excelData
                );

            worksheet['!cols'] = [
                { wch: 50 },
                { wch: 25 },
                { wch: 25 },
                { wch: 25 },
                { wch: 25 },
                { wch: 35 },
            ];

            const workbook =
                XLSX.utils.book_new();

            XLSX.utils.book_append_sheet(
                workbook,
                worksheet,
                'Danh sách hạng mục'
            );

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
                error?.message ||
                'Không thể xuất Excel'
            );
        }
    };


    // =======================================================
    // FIND MASTER DATA
    // =======================================================

    const findMasterData = async (
        itemName,
        boqCode
    ) => {

        const response =
            await ctx.request({
                url:
                    `${COLLECTION}:list`,
                method: 'get',

                params: {

                    page: 1,

                    pageSize: 10,

                    filter:
                        JSON.stringify({
                            $and: [

                                {
                                    parentId: {
                                        $eq: null,
                                    },
                                },

                                {
                                    itemName: {
                                        $eq: itemName,
                                    },
                                },
                                ...(boqCode ? [
                                    {
                                        boqCode: {
                                            $eq: boqCode,
                                        },
                                    },
                                ] : [{
                                    boqCode: {
                                        $empty: true,
                                    },
                                }])

                            ],
                        }),

                    fields: [
                        'id',
                        'itemName',
                        'itemCode',
                        'boqCode',
                        'parentId',
                        'consumptionRatePerUnit',
                    ],
                },
            });

        return (
            response?.data?.data ||
            []
        );
    };


    // =======================================================
    // PROCESS IMPORT FILE
    // =======================================================

    const processImportFile = async (
        file
    ) => {

        setImportLoading(true);

        setImportRows([]);

        setImportSummary({
            total: 0,
            valid: 0,
            notFound: 0,
            declared: 0,
        });

        setUpdateProgress({
            current: 0,
            total: 0,
            success: 0,
            failed: 0,
        });

        try {

            const XLSX =
                await ctx.importAsync(
                    'xlsx@0.18.5'
                );

            const arrayBuffer =
                await file.arrayBuffer();

            const workbook =
                XLSX.read(
                    arrayBuffer,
                    {
                        type: 'array',
                    }
                );

            const firstSheetName =
                workbook.SheetNames[0];

            const worksheet =
                workbook.Sheets[
                firstSheetName
                ];

            const rawRows =
                XLSX.utils.sheet_to_json(
                    worksheet,
                    {
                        defval: '',
                    }
                );

            if (
                !rawRows.length
            ) {

                message.warning(
                    'File Excel không có dữ liệu'
                );

                return;
            }

            const resultRows = [];

            for (
                let index = 0;
                index < rawRows.length;
                index++
            ) {

                const excelRow =
                    rawRows[index];

                const itemName =
                    String(
                        excelRow[
                        'Tên hạng mục'
                        ] ??
                        excelRow[
                        'Master data app/Tên hạng mục'
                        ] ??
                        ''
                    ).trim();

                const boqCode =
                    String(
                        excelRow[
                        'Mã BOQ'
                        ] ??
                        excelRow[
                        'BOQ'
                        ] ??
                        excelRow[
                        'Mã BOQ/BOQ'
                        ] ??
                        ''
                    ).trim();

                const consumptionRate =
                    excelRow[
                    'Định mức tiêu thụ/đơn vị'
                    ] ??
                    excelRow[
                    'consumptionRatePerUnit'
                    ] ??
                    '';

                const rowNumber =
                    index + 2;

                const result = {

                    rowNumber,

                    itemName,

                    boqCode,

                    consumptionRatePerUnit:
                        consumptionRate,

                    id:
                        null,

                    matchedItemName:
                        '',

                    matchedItemCode:
                        '',

                    matchedBoqCode:
                        '',

                    status:
                        'VALID',

                    statusLabel:
                        'Hợp lệ',

                    reason:
                        '',
                };


                // -------------------------------------------------
                // REQUIRED DATA
                // -------------------------------------------------

                if (
                    !itemName
                ) {

                    result.status =
                        'NOT_FOUND';

                    result.statusLabel =
                        'Hạng mục không tồn tại';

                    result.reason = 'Thiếu Tên hạng mục';

                    resultRows.push(
                        result
                    );

                    continue;
                }


                // -------------------------------------------------
                // CHECK CONSUMPTION RATE
                // -------------------------------------------------

                if (
                    isEmptyValue(
                        consumptionRate
                    )
                ) {

                    result.status =
                        'INVALID_RATE';

                    result.statusLabel =
                        'Thiếu định mức';

                    result.reason =
                        'Định mức tiêu thụ/đơn vị không được để trống';

                    resultRows.push(
                        result
                    );

                    continue;
                }

                const numericRate =
                    Number(
                        String(
                            consumptionRate
                        ).replace(
                            ',',
                            '.'
                        )
                    );

                if (
                    !Number.isFinite(
                        numericRate
                    )
                ) {

                    result.status =
                        'INVALID_RATE';

                    result.statusLabel =
                        'Định mức không hợp lệ';

                    result.reason =
                        'Định mức tiêu thụ/đơn vị phải là số';

                    resultRows.push(
                        result
                    );

                    continue;
                }

                result.consumptionRatePerUnit =
                    numericRate;


                // -------------------------------------------------
                // FIND MASTER
                // -------------------------------------------------

                try {

                    const matchedRecords =
                        await findMasterData(
                            itemName,
                            boqCode
                        );

                    if (
                        !matchedRecords.length
                    ) {

                        result.status =
                            'NOT_FOUND';

                        result.statusLabel =
                            'Hạng mục không tồn tại';

                        result.reason =
                            'Không tìm thấy hạng mục';

                        resultRows.push(
                            result
                        );

                        continue;
                    }


                    // -------------------------------------------------
                    // MATCH
                    // -------------------------------------------------

                    const master =
                        matchedRecords[0];

                    result.id =
                        master.id;

                    result.matchedItemName =
                        master.itemName ?? '';

                    result.matchedItemCode =
                        master.itemCode ?? '';

                    result.matchedBoqCode =
                        master.boqCode ?? '';


                    // -------------------------------------------------
                    // CHECK EXISTING RATE
                    // -------------------------------------------------

                    if (
                        !isEmptyValue(
                            master.consumptionRatePerUnit
                        )
                    ) {

                        result.status =
                            'DECLARED';

                        result.statusLabel =
                            'Đã khai báo định mức';

                        result.reason =
                            'Hạng mục đã có Định mức tiêu thụ/đơn vị';

                        resultRows.push(
                            result
                        );

                        continue;
                    }


                    // -------------------------------------------------
                    // VALID
                    // -------------------------------------------------

                    result.status =
                        'VALID';

                    result.statusLabel =
                        'Hợp lệ';

                    result.reason =
                        'Hạng mục tồn tại và chưa khai báo định mức';

                    resultRows.push(
                        result
                    );

                } catch (error) {

                    console.error(
                        `Find master data error at row ${rowNumber}:`,
                        error
                    );

                    result.status =
                        'ERROR';

                    result.statusLabel =
                        'Lỗi kiểm tra';

                    result.reason =
                        error?.response?.data?.errors?.[0]?.message ||
                        error?.message ||
                        'Không thể kiểm tra hạng mục';

                    resultRows.push(
                        result
                    );
                }
            }


            // ===================================================
            // SUMMARY
            // ===================================================

            const summary = {

                total:
                    resultRows.length,

                valid:
                    resultRows.filter(
                        (row) =>
                            row.status ===
                            'VALID'
                    ).length,

                notFound:
                    resultRows.filter(
                        (row) =>
                            row.status ===
                            'NOT_FOUND'
                    ).length,

                declared:
                    resultRows.filter(
                        (row) =>
                            row.status ===
                            'DECLARED'
                    ).length,
            };


            setImportRows(
                resultRows
            );

            setImportSummary(
                summary
            );


            if (
                summary.valid ===
                summary.total
            ) {

                message.success(
                    `Đã kiểm tra ${summary.total} dòng. Tất cả đều hợp lệ.`
                );

            } else {

                message.warning(
                    `Đã kiểm tra ${summary.total} dòng. Có ${resultRows.filter(row => row.status !== 'VALID').length} dòng chưa hợp lệ.`
                );
            }

        } catch (error) {

            console.error(
                'Import Excel error:',
                error
            );

            message.error(
                error?.response?.data?.errors?.[0]?.message ||
                error?.message ||
                'Không thể đọc file Excel'
            );

        } finally {

            setImportLoading(false);
        }
    };


    // =======================================================
    // HANDLE FILE
    // =======================================================

    const handleFile = (
        file
    ) => {

        if (!file) {
            return;
        }

        setImportFileName(
            file.name
        );

        processImportFile(
            file
        );
    };


    // =======================================================
    // UPDATE ONE RECORD
    // =======================================================

    const updateOneRecord = async (
        row
    ) => {

        const id =
            row.id;

        const rate =
            Number(
                row.consumptionRatePerUnit
            );

        if (
            !id ||
            !Number.isFinite(rate)
        ) {

            throw new Error(
                'ID hoặc định mức không hợp lệ'
            );
        }

        /*
         * QUAN TRỌNG:
         *
         * Đây là UPDATE thật lên Collection.
         *
         * Không gọi :trigger nữa.
         *
         * Sau khi UPDATE thành công:
         *
         * PUN_Master_Data_App
         *        ↓
         * consumptionRatePerUnit thay đổi
         *        ↓
         * Collection Event Workflow
         *        ↓
         * Workflow của bạn tự chạy
         */

        await ctx.request({

            url:
                `${COLLECTION}:update`,

            method:
                'post',

            params: {
                filterByTk:
                    id,
            },

            data: {
                consumptionRatePerUnit:
                    rate,
            },
        });
    };


    // =======================================================
    // SUBMIT IMPORT
    // =======================================================

    const handleSubmitImport = async () => {

        const validRows =
            importRows.filter(
                (row) =>
                    row.status ===
                    'VALID' &&
                    row.id &&
                    !isEmptyValue(
                        row.consumptionRatePerUnit
                    )
            );

        if (
            !validRows.length
        ) {

            message.warning(
                'Không có hạng mục hợp lệ để import'
            );

            return;
        }


        // -----------------------------------------------------
        // CHECK DUPLICATE ID
        // -----------------------------------------------------

        const uniqueRowsMap =
            new Map();

        validRows.forEach(
            (row) => {

                uniqueRowsMap.set(
                    String(row.id),
                    row
                );
            }
        );

        const uniqueRows =
            Array.from(
                uniqueRowsMap.values()
            );


        // -----------------------------------------------------
        // CONFIRM
        // -----------------------------------------------------

        Modal.confirm({

            title:
                'Xác nhận import định mức',

            icon:
                <ExclamationCircleOutlined />,

            content:
                `Hệ thống sẽ cập nhật ${uniqueRows.length} hạng mục.`,

            centered: true,

            okText:
                'Xác nhận',

            cancelText:
                'Hủy',

            onOk:
                () => {
                    executeImport(
                        uniqueRows
                    );

                    Modal.destroyAll();
                }
        });
    };


    // =======================================================
    // EXECUTE IMPORT
    // =======================================================

    const executeImport = async (
        rows
    ) => {

        const total =
            rows.length;

        setImportLoading(true);

        setProgress(0);

        setUpdateProgress({
            current: 0,
            total,
            success: 0,
            failed: 0,
        });


        let completed =
            0;

        let successCount =
            0;

        let failedCount =
            0;


        /*
         * Chạy tối đa UPDATE_CONCURRENCY
         * request cùng lúc.
         *
         * Ví dụ 700 dòng:
         *
         * 10 request
         * ↓
         * 10 request
         * ↓
         * ...
         *
         * Không tạo 700 request
         * cùng lúc.
         */

        let nextIndex = 0;


        const worker = async () => {

            while (true) {

                const currentIndex =
                    nextIndex++;

                if (
                    currentIndex >=
                    total
                ) {
                    return;
                }

                const row =
                    rows[currentIndex];

                try {

                    await updateOneRecord(
                        row
                    );

                    successCount++;

                } catch (error) {

                    failedCount++;

                    console.error(
                        `Update consumption rate failed - row ${row.rowNumber}, id ${row.id}:`,
                        error
                    );


                    /*
                     * Lưu lỗi trực tiếp vào row
                     * để hiển thị trong modal.
                     */

                    row.status =
                        'UPDATE_ERROR';

                    row.statusLabel =
                        'Lỗi cập nhật';

                    row.reason =
                        error?.response?.data?.errors?.[0]?.message ||
                        error?.message ||
                        'Không thể cập nhật định mức';
                }

                completed++;

                const currentProgress =
                    total > 0
                        ? Math.round(
                            (completed / total) * 100
                        )
                        : 0;

                setProgress(
                    currentProgress
                );

                setUpdateProgress({
                    current:
                        completed,

                    total,

                    success:
                        successCount,

                    failed:
                        failedCount,
                });

            }
        };


        try {

            const workerCount =
                Math.min(
                    UPDATE_CONCURRENCY,
                    total
                );

            const workers =
                Array.from(
                    {
                        length:
                            workerCount,
                    },
                    () =>
                        worker()
                );

            await Promise.all(
                workers
            );


            // Cập nhật lại danh sách để modal
            // có thể hiển thị các dòng lỗi update
            setImportRows(
                [...importRows]
            );


            if (
                failedCount === 0
            ) {

                message.success(
                    `Đã cập nhật thành công ${successCount}/${total} hạng mục.`
                );


                setImportRows([]);

                setImportFileName('');

                setImportSummary({
                    total: 0,
                    valid: 0,
                    notFound: 0,
                    declared: 0,
                });


                setUpdateProgress({
                    current: 0,
                    total: 0,
                    success: 0,
                    failed: 0,
                });


                if (
                    typeof ctx.resource?.refresh ===
                    'function'
                ) {

                    ctx.resource.refresh();
                }


                if (
                    typeof ctx.view?.close ===
                    'function'
                ) {

                    ctx.view.close();
                }

            } else {

                message.warning(
                    `Import hoàn tất: ${successCount} thành công, ${failedCount} lỗi trên tổng ${total} hạng mục.`
                );
            }

        } catch (error) {

            console.error(
                'Execute import error:',
                error
            );

            message.error(
                error?.response?.data?.errors?.[0]?.message ||
                error?.message ||
                'Không thể thực hiện import'
            );

        } finally {

            setImportLoading(false);
        }
    };


    // =======================================================
    // IMPORT TABLE COLUMNS
    // =======================================================

    const importColumns = [

        {
            title: 'Dòng Excel',
            dataIndex: 'rowNumber',
            key: 'rowNumber',
            width: 90,
            align: 'center',
        },

        {
            title: 'Tên hạng mục',
            dataIndex: 'itemName',
            key: 'itemName',
            width: 300,
            ellipsis: true,
        },

        {
            title: 'Mã BOQ',
            dataIndex: 'boqCode',
            key: 'boqCode',
            width: 180,
            ellipsis: true,
        },

        {
            title:
                'Định mức tiêu thụ/đơn vị',

            dataIndex:
                'consumptionRatePerUnit',

            key:
                'consumptionRatePerUnit',

            width: 220,
        },

        {
            title: 'Trạng thái',
            key: 'status',
            width: 230,

            render: (_, record) => {

                if (
                    record.status ===
                    'VALID'
                ) {

                    return (
                        <Tag
                            color="success"
                            icon={
                                <CheckCircleOutlined />
                            }
                        >
                            Hợp lệ
                        </Tag>
                    );
                }

                if (
                    record.status ===
                    'NOT_FOUND'
                ) {

                    return (
                        <Tag
                            color="error"
                            icon={
                                <CloseCircleOutlined />
                            }
                        >
                            Hạng mục không tồn tại
                        </Tag>
                    );
                }

                if (
                    record.status ===
                    'DECLARED'
                ) {

                    return (
                        <Tag
                            color="warning"
                            icon={
                                <ExclamationCircleOutlined />
                            }
                        >
                            Đã khai báo định mức
                        </Tag>
                    );
                }

                if (
                    record.status ===
                    'UPDATE_ERROR'
                ) {

                    return (
                        <Tag
                            color="error"
                            icon={
                                <CloseCircleOutlined />
                            }
                        >
                            Lỗi cập nhật
                        </Tag>
                    );
                }

                if (
                    record.status ===
                    'INVALID_RATE'
                ) {

                    return (
                        <Tag
                            color="error"
                            icon={
                                <CloseCircleOutlined />
                            }
                        >
                            Định mức không hợp lệ
                        </Tag>
                    );
                }

                return null;
            },
        },
    ];


    // =======================================================
    // MASTER DATA TABLE COLUMNS
    // =======================================================

    const masterColumns = [

        {
            title: 'Dự án',
            key: 'project',
            width: 260,
            render: (_, record) => (
                <Flex vertical>
                    <Typography.Text >{record.project?.Name || '-'}</Typography.Text>
                    <Typography.Text type="secondary">{record.project?.Project_definition || '-'}</Typography.Text>
                </Flex>
            ),
        },

        {
            title: 'Hạng mục',
            key: 'itemName',
            width: 320,
            render: (_, record) => (
                <Flex vertical>
                    <Typography.Text>{record.itemName || '-'}</Typography.Text>
                    <Typography.Text type="secondary">{record.itemCode || '-'}</Typography.Text>
                </Flex>
            ),
        },

        {
            title: 'Mã BOQ',
            dataIndex: 'boqCode',
            key: 'boqCode',
            width: 200,
            ellipsis: true,
        },

        {
            title: 'Số lượng',
            dataIndex: 'quantity',
            key: 'quantity',
            width: 100,
            ellipsis: true,
            render: (value, record) =>
                formatNumber(value) + ' ' + record.unit || '-',
        },

        {
            title:
                'Định mức tiêu thụ/đơn vị',

            dataIndex:
                'consumptionRatePerUnit',

            key:
                'consumptionRatePerUnit',

            width: 220,
        },
    ];


    // =======================================================
    // INVALID ROWS
    // =======================================================

    const invalidRows =
        importRows.filter(
            (row) =>
                row.status !==
                'VALID'
        );


    // =======================================================
    // RENDER
    // =======================================================

    return (

        <Card
            size="small"

            title="Chọn hạng mục và tải tệp để Import"

            extra={
                <Flex
                    justify="flex-end"
                    gap="10"
                    style={{
                        padding: '12px 0',
                    }}
                >
                    <Button
                        type="primary"
                        icon={
                            <PlusOutlined />
                        }
                        onClick={
                            openSelectModal
                        }
                    >
                        Chọn hạng mục
                    </Button>
                </Flex>
            }

            actions={[
                <Flex
                    justify="flex-end"
                    gap="10"
                    style={{
                        padding: '0 12px',
                    }}
                >

                    <Button
                        type="primary"
                        icon={
                            <UploadOutlined />
                        }
                        loading={
                            importLoading
                        }
                        disabled={
                            importLoading ||
                            !importSummary.total ||
                            importSummary.valid !==
                            importSummary.total
                        }
                        onClick={
                            handleSubmitImport
                        }
                    >
                        {importLoading ? 'Đang import' : 'Bắt đầu Import'}
                    </Button>

                </Flex>,
            ]}
        >

            {/* =================================================
                IMPORT EXCEL
            ================================================= */}

            <div>

                <Dragger
                    accept=".xlsx,.xls"
                    multiple={false}
                    showUploadList={false}
                    disabled={
                        importLoading
                    }
                    beforeUpload={(
                        selectedFile
                    ) => {

                        handleFile(
                            selectedFile
                        );

                        return false;
                    }}
                    style={{
                        padding:
                            '24px 16px',
                        borderRadius: 8,
                    }}
                >

                    <p
                        style={{
                            marginBottom: 8,
                        }}
                    >
                        <InboxOutlined
                            style={{
                                fontSize: 48,
                            }}
                        />
                    </p>

                    <p
                        style={{
                            fontSize: 16,
                            fontWeight: 500,
                            marginBottom: 6,
                        }}
                    >
                        {importLoading
                            ? 'Đang xử lý file...'
                            : 'Kéo file Excel vào đây'}
                    </p>

                    {!importLoading && (
                        <p
                            style={{
                                color: '#666',
                                margin: 0,
                            }}
                        >
                            hoặc{' '}
                            <b>
                                click để chọn file
                            </b>
                        </p>
                    )}

                    <p
                        style={{
                            color: '#999',
                            fontSize: 12,
                            marginTop: 8,
                        }}
                    >
                        Chỉ hỗ trợ định dạng
                        .xlsx hoặc .xls
                    </p>

                </Dragger>


                {/* =================================================
                    FILE RESULT
                ================================================= */}

                {importRows.length > 0 && (

                    <div
                        style={{
                            marginTop: 16,
                            padding: 12,
                            background:
                                '#fafafa',
                            border:
                                '1px solid #f0f0f0',
                            borderRadius: 8,
                        }}
                    >

                        <Flex
                            justify="space-between"
                            align="center"
                            gap={12}
                            wrap
                        >

                            <div>

                                <Typography.Text strong>
                                    Kết quả kiểm tra file
                                </Typography.Text>

                                {importFileName && (
                                    <div
                                        style={{
                                            marginTop: 4,
                                            color: '#666',
                                            fontSize: 13,
                                        }}
                                    >
                                        File:{' '}
                                        <b>
                                            {
                                                importFileName
                                            }
                                        </b>
                                    </div>
                                )}

                                <div
                                    style={{
                                        marginTop: 6,
                                        display:
                                            'flex',
                                        gap: 16,
                                        flexWrap:
                                            'wrap',
                                    }}
                                >

                                    <Typography.Text>
                                        Tổng số dòng:{' '}
                                        <b>
                                            {
                                                importRows.length
                                            }
                                        </b>
                                    </Typography.Text>

                                    <Typography.Text type="success">
                                        Hợp lệ:{' '}
                                        <b>
                                            {
                                                importRows.filter(
                                                    row =>
                                                        row.status ===
                                                        'VALID'
                                                ).length
                                            }
                                        </b>
                                    </Typography.Text>

                                    <Typography.Text type="danger">
                                        Lỗi:{' '}
                                        <b>
                                            {
                                                importRows.filter(
                                                    row =>
                                                        row.status !==
                                                        'VALID'
                                                ).length
                                            }
                                        </b>
                                    </Typography.Text>

                                </div>

                            </div>


                            {invalidRows.length > 0 && (

                                <Button
                                    icon={
                                        <EyeOutlined />
                                    }
                                    onClick={() =>
                                        setDetailModalOpen(
                                            true
                                        )
                                    }
                                >
                                    Xem chi tiết
                                </Button>

                            )}

                        </Flex>


                        {invalidRows.length > 0 && (

                            <Alert
                                type="warning"
                                showIcon
                                style={{
                                    marginTop: 12,
                                }}
                                message="File có dòng không hợp lệ"
                                description="Vui lòng xem chi tiết để kiểm tra các dòng chưa thể import."
                            />

                        )}


                        {importRows.length > 0 &&
                            invalidRows.length === 0 && (

                                <Alert
                                    type="success"
                                    showIcon
                                    style={{
                                        marginTop: 12,
                                    }}
                                    message="File hợp lệ"
                                    description="Tất cả các dòng đều hợp lệ và có thể thực hiện import."
                                />

                            )}

                    </div>
                )}

            </div>
            {importLoading &&
                updateProgress.total > 0 && (
                    <Flex
                        align="center"
                        gap={12}
                        style={{
                            minWidth: 420,
                        }}
                    >
                        <Progress
                            percent={progress}
                            status={
                                progress >= 100
                                    ? 'success'
                                    : 'active'
                            }
                            style={{
                                flex: 1,
                                margin: 0,
                            }}
                        />

                        <Typography.Text
                            type="secondary"
                            style={{
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {updateProgress.current}/
                            {updateProgress.total}
                        </Typography.Text>
                    </Flex>
                )}


            {/* =================================================
                DETAIL MODAL
            ================================================= */}

            <Modal

                title="Chi tiết dữ liệu import"

                open={
                    detailModalOpen
                }

                onCancel={() =>
                    setDetailModalOpen(
                        false
                    )
                }

                footer={[
                    <Button
                        key="close"
                        onClick={() =>
                            setDetailModalOpen(
                                false
                            )
                        }
                    >
                        Đóng
                    </Button>,
                ]}

                width={1200}

                destroyOnClose
            >

                <Table

                    rowKey="rowNumber"

                    size="small"

                    bordered

                    pagination={{
                        pageSize: 10,
                        showSizeChanger:
                            false,
                        showTotal:
                            total =>
                                `Tổng ${total} dòng`,
                    }}

                    dataSource={
                        invalidRows
                    }

                    scroll={{
                        x: 1100,
                        y: 500,
                    }}

                    columns={[

                        {
                            title: 'STT',
                            dataIndex:
                                'rowNumber',
                            key:
                                'rowNumber',
                            width: 70,
                            align:
                                'center',
                        },

                        {
                            title:
                                'Tên hạng mục',
                            dataIndex:
                                'itemName',
                            key:
                                'itemName',
                            width: 260,
                            ellipsis:
                                true,
                        },

                        {
                            title:
                                'Mã BOQ',
                            dataIndex:
                                'boqCode',
                            key:
                                'boqCode',
                            width: 140,
                        },

                        {
                            title:
                                'Định mức tiêu thụ/đơn vị',
                            dataIndex:
                                'consumptionRatePerUnit',
                            key:
                                'consumptionRatePerUnit',
                            width: 180,
                            align:
                                'right',
                            render:
                                value => {

                                    if (
                                        value === null ||
                                        value === undefined ||
                                        value === ''
                                    ) {
                                        return '-';
                                    }

                                    return String(
                                        value
                                    );
                                },
                        },

                        {
                            title:
                                'Kết quả',
                            dataIndex:
                                'status',
                            key:
                                'status',
                            width: 180,

                            render:
                                (_, record) => {

                                    if (
                                        record.status ===
                                        'NOT_FOUND'
                                    ) {

                                        return (
                                            <Typography.Text type="danger">
                                                Hạng mục không tồn tại
                                            </Typography.Text>
                                        );
                                    }

                                    if (
                                        record.status ===
                                        'DECLARED'
                                    ) {

                                        return (
                                            <Typography.Text type="warning">
                                                Đã khai báo định mức
                                            </Typography.Text>
                                        );
                                    }

                                    if (
                                        record.status ===
                                        'UPDATE_ERROR'
                                    ) {

                                        return (
                                            <Typography.Text type="danger">
                                                Lỗi cập nhật
                                            </Typography.Text>
                                        );
                                    }

                                    if (
                                        record.status ===
                                        'INVALID_RATE'
                                    ) {

                                        return (
                                            <Typography.Text type="danger">
                                                Định mức không hợp lệ
                                            </Typography.Text>
                                        );
                                    }

                                    return (
                                        <Typography.Text type="danger">
                                            {
                                                record.statusLabel ||
                                                'Không hợp lệ'
                                            }
                                        </Typography.Text>
                                    );
                                },
                        },

                        {
                            title:
                                'Chi tiết',
                            key:
                                'reason',
                            width: 320,

                            render:
                                (_, record) => (
                                    <Typography.Text
                                        type="danger"
                                    >
                                        {
                                            record.reason ||
                                            '-'
                                        }
                                    </Typography.Text>
                                ),
                        },

                    ]}
                />

            </Modal>


            {/* =================================================
                SELECT MASTER DATA MODAL
            ================================================= */}

            <Modal

                title="Chọn hạng mục"

                open={
                    selectModalOpen
                }

                width={1200}

                destroyOnClose={false}

                onCancel={() => {

                    setSelectModalOpen(
                        false
                    );
                }}

                footer={null}
            >

                <Card
                    size="small"

                    title="Danh sách hạng mục chưa khai báo định mức"

                    extra={
                        <Flex
                            justify="end"
                            gap="10"
                            align="center"
                            style={{
                                padding:
                                    '12px 0',
                            }}
                        >

                            <Button
                                type="primary"
                                icon={
                                    <DownloadOutlined />
                                }
                                disabled={
                                    !selectedRowKeys.length
                                }
                                onClick={
                                    handleExportExcel
                                }
                            >
                                Xuất Excel
                            </Button>

                        </Flex>
                    }
                >

                    {/* =============================================
                        SEARCH
                    ============================================= */}

                    <Flex align="center" justify="space-between" gap={10} style={{ marginBottom: 12 }}>
                        <Flex align="center" gap={10}>
                        <Select
                            showSearch
                            allowClear
                            placeholder="Tất cả dự án"
                            style={{ width: 300 }}
                            filterOption={false}
                            loading={loadingProjects}
                            value={masterProjectId ?? undefined}
                            options={projectOptions}
                            onSearch={setProjectSearch}
                            popupMatchSelectWidth={400}
                            onChange={(value, option) => {
                                clearTimeout(searchTimeoutRef.current);
                                const projectId = value ?? null;
                                setMasterProjectId(projectId);
                                setSelectedProjectOption(option || null);
                                setProjectSearch('');
                                setSelectedRowKeys([]);
                                loadMasterData(1, PAGE_SIZE, masterKeyword, projectId);
                            }}
                            notFoundContent={loadingProjects ? <Spin size="small" /> : 'Không có dự án'}
                        />
                        <Input
                            allowClear
                            style={{
                                width: 300,
                            }}
                            placeholder="Tìm tên hạng mục, mã hạng mục, mã BOQ..."
                            prefix={
                                <SearchOutlined />
                            }
                            value={
                                masterKeyword
                            }
                            onChange={
                                handleMasterSearchChange
                            }
                            onClear={
                                handleMasterSearchClear
                            }
                        />
                        </Flex>

                        <Space>

                            <Tag color="blue">
                                Đã chọn:{' '}
                                {
                                    selectedRowKeys.length
                                }
                            </Tag>

                            <Button
                                icon={
                                    <ReloadOutlined />
                                }
                                loading={
                                    masterLoading
                                }
                                onClick={() => {

                                    if (
                                        searchTimeoutRef.current
                                    ) {

                                        clearTimeout(
                                            searchTimeoutRef.current
                                        );
                                    }

                                    loadMasterData(
                                        1,
                                        PAGE_SIZE,
                                        masterKeyword
                                    );
                                }}
                            >
                                Tải lại
                            </Button>

                        </Space>

                    </Flex>


                    {/* =============================================
                        MASTER TABLE
                    ============================================= */}

                    <Table

                        rowKey="id"

                        bordered

                        size="small"

                        loading={
                            masterLoading
                        }

                        columns={
                            masterColumns
                        }

                        dataSource={
                            masterData
                        }

                        rowSelection={
                            masterRowSelection
                        }

                        pagination={{

                            current:
                                masterPagination.current,

                            pageSize:
                                PAGE_SIZE,

                            total:
                                masterPagination.total,

                            showSizeChanger:
                                false,

                            showTotal:
                                (
                                    total,
                                    range
                                ) =>
                                    `${range[0]}-${range[1]} / ${total} hạng mục`,
                        }}

                        onChange={
                            handleMasterTableChange
                        }

                        scroll={{
                            x: 1100,
                            y: 500,
                        }}
                    />

                </Card>

            </Modal>

        </Card>
    );
}


// =========================================================
// RENDER
// =========================================================

ctx.render(
    <ConsumptionRateImport />
);
