const {
    React,
    antd,
    antdIcons,
} = ctx.libs;

const {
    Alert,
    Button,
    Upload,
    Typography,
    Space,
    Card,
    Tag,
    Table,
    Modal,
    message,
} = antd;

const {
    InboxOutlined,
    DownloadOutlined,
    FileExcelOutlined,
    DeleteOutlined,
    UploadOutlined,
    CheckCircleOutlined,
} = antdIcons;

const { Dragger } = Upload;
const { Text } = Typography;


/* =========================================================
 * CONFIG
 * ========================================================= */

const CONFIG = {
    MASTER_COLLECTION:
        'PUN_Master_Data_App',

    AREA_COLLECTION:
        'PUN_Areas',

    MAPPING_COLLECTION:
        'PUN_BOQ_Area_Mapping',

    EXCEL_HEADERS: [
        'Master data app/Tên hạng mục',
        'Khu vực/Tên đầy đủ',
        'Số lượng',
    ],
};


/* =========================================================
 * HELPERS
 * ========================================================= */

const normalize = (value) => {
    return String(value ?? '');
};

const normalizeKey = (value) => {
    return normalize(value)
        .toLowerCase();
};


/* =========================================================
 * PARSE QUANTITY
 * ========================================================= */

const parseQuantity = (value) => {

    if (
        value === null ||
        value === undefined ||
        value === ''
    ) {
        return null;
    }

    if (
        typeof value === 'number'
    ) {
        return Number.isFinite(value)
            ? value
            : null;
    }

    let text =
        String(value)

    if (
        text.includes(',') &&
        text.includes('.')
    ) {

        if (
            text.lastIndexOf(',') >
            text.lastIndexOf('.')
        ) {

            text =
                text
                    .replace(/\./g, '')
                    .replace(',', '.');

        } else {

            text =
                text.replace(/,/g, '');
        }

    } else if (
        text.includes(',')
    ) {

        text =
            text.replace(',', '.');
    }

    const number =
        Number(text);

    return Number.isFinite(number)
        ? number
        : null;
};


/* =========================================================
 * BUILD $INCLUDES FILTER
 * ========================================================= */

const buildIncludesFilter = (
    field,
    values
) => {

    const uniqueValues = [
        ...new Set(
            values
                .filter(Boolean)
        ),
    ];

    if (
        uniqueValues.length === 0
    ) {
        return null;
    }

    if (
        uniqueValues.length === 1
    ) {

        return {
            $and: [
                {
                    [field]: {
                        $includes:
                            uniqueValues[0],
                    },
                },
            ],
        };
    }

    return {
        $or:
            uniqueValues.map(
                (value) => ({
                    $and: [
                        {
                            [field]: {
                                $includes:
                                    value,
                            },
                        },
                    ],
                })
            ),
    };
};


/* =========================================================
 * LOAD XLSX
 * ========================================================= */

const loadXLSX =
    async () => {

        const mod =
            await ctx.importAsync(
                'xlsx@0.18.5'
            );

        return (
            mod?.default ||
            mod
        );
    };


/* =========================================================
 * API - LIST
 * ========================================================= */

const listRecords = async (
    collection,
    params = {}
) => {

    const response =
        await ctx.request({

            url:
                `${collection}:list`,

            method:
                'get',

            params: {
                page: 1,
                pageSize: 1000,
                ...params,
            },
        });

    return (
        response?.data?.data ||
        []
    );
};


/* =========================================================
 * API - CREATE
 * ========================================================= */

const createMapping =
    async (data) => {

        const response =
            await ctx.request({

                url:
                    `${CONFIG.MAPPING_COLLECTION}:create`,

                method:
                    'post',

                data,
            });

        return (
            response?.data?.data ||
            response?.data
        );
    };


/* =========================================================
 * READ EXCEL
 * ========================================================= */

const readExcelFile =
    async (file) => {

        const XLSX =
            await loadXLSX();

        const arrayBuffer =
            await file.arrayBuffer();

        const data =
            new Uint8Array(
                arrayBuffer
            );

        const workbook =
            XLSX.read(
                data,
                {
                    type: 'array',
                }
            );

        if (
            !workbook.SheetNames ||
            workbook.SheetNames.length === 0
        ) {

            throw new Error(
                'File Excel không có Sheet.'
            );
        }

        const sheetName =
            workbook.SheetNames[0];

        const sheet =
            workbook.Sheets[
            sheetName
            ];

        if (!sheet) {

            throw new Error(
                'Không đọc được Sheet đầu tiên.'
            );
        }

        const rows =
            XLSX.utils.sheet_to_json(
                sheet,
                {
                    defval: '',
                    raw: true,
                }
            );

        return rows;
    };


/* =========================================================
 * VALIDATE EXCEL HEADERS
 * ========================================================= */

const validateExcelHeaders =
    (rows) => {

        if (
            !rows ||
            rows.length === 0
        ) {

            throw new Error(
                'File Excel không có dữ liệu.'
            );
        }

        const firstRow =
            rows[0];

        const actualHeaders =
            Object.keys(
                firstRow
            );

        const missingHeaders =
            CONFIG.EXCEL_HEADERS.filter(
                (header) =>
                    !actualHeaders.includes(
                        header
                    )
            );

        if (
            missingHeaders.length > 0
        ) {

            throw new Error(
                `File Excel thiếu cột: ${missingHeaders.join(', ')}`
            );
        }
    };


/* =========================================================
 * PREPARE ROWS
 * ========================================================= */

const prepareRows =
    (rows) => {

        return rows.map(
            (row, index) => {

                const itemName =
                    normalize(
                        row[
                        'Master data app/Tên hạng mục'
                        ]
                    );

                const areaName =
                    normalize(
                        row[
                        'Khu vực/Tên đầy đủ'
                        ]
                    );

                const quantity =
                    parseQuantity(
                        row['Số lượng']
                    );

                return {

                    excelRow:
                        index + 2,

                    itemName,

                    areaName,

                    quantity,

                    /*
                     * Master
                     */

                    idMasterDataApp:
                        null,

                    masterProjectId:
                        null,

                    masterProjectName:
                        null,

                    masterQuantity:
                        null,

                    allocatedQuantity:
                        null,

                    remainingQuantity:
                        null,

                    /*
                     * Area
                     */

                    idArea:
                        null,

                    areaProjectId:
                        null,

                    areaProjectName:
                        null,

                    /*
                     * Group quantity
                     */

                    groupTotalQuantity:
                        null,

                    groupExceededQuantity:
                        null,

                    /*
                     * Status
                     */

                    status:
                        'PENDING',

                    message:
                        '',
                };
            }
        );
    };


/* =========================================================
 * REMOVE DUPLICATE ROWS
 * ========================================================= */

const removeExcelDuplicate =
    (rows) => {

        const seen =
            new Set();

        return rows.map(
            (row) => {

                if (
                    !row.itemName ||
                    !row.areaName
                ) {
                    return row;
                }

                const key = [
                    normalizeKey(
                        row.itemName
                    ),
                    normalizeKey(
                        row.areaName
                    ),
                ].join('|');

                if (
                    seen.has(key)
                ) {

                    return {
                        ...row,

                        status:
                            'DUPLICATE',

                        message:
                            'Trùng hạng mục + khu vực trong file Excel.',
                    };
                }

                seen.add(key);

                return row;
            }
        );
    };


/* =========================================================
 * RESOLVE MASTER DATA
 *
 * Lấy:
 *
 * id
 * itemName
 * idProject
 * quantity
 * allocatedQuantity
 * remainingQuantity
 *
 * Đồng thời appends Project nếu có.
 *
 * Ưu tiên:
 *
 * master.projectName
 * master.Project.Name
 * master.project?.Name
 * ========================================================= */

const resolveMasterData =
    async (rows) => {

        const names = [
            ...new Set(
                rows
                    .filter(
                        (row) =>
                            row.status !==
                            'DUPLICATE'
                    )
                    .map(
                        (row) =>
                            row.itemName
                    )
                    .filter(Boolean)
            ),
        ];

        if (
            names.length === 0
        ) {
            return rows;
        }

        const textFilter =
            buildIncludesFilter(
                'itemName',
                names
            );

        const filter = {
            $and: [
                textFilter,
                {
                    parentId: {
                        $eq: null,
                    },
                },
            ],
        };

        console.log(
            '[IMPORT] Master Data filter:',
            filter
        );

        const masters =
            await listRecords(
                CONFIG.MASTER_COLLECTION,
                {
                    fields: [
                        'id',
                        'itemName',
                        'idProject',
                        'parentId',
                        'quantity',
                        'allocatedQuantity',
                        'remainingQuantity',
                        'sourceType',
                        'projectName',
                    ],

                    /*
                     * Load Project của Master
                     */

                    appends: [
                        'Project',
                    ],

                    filter:
                        JSON.stringify(
                            filter
                        ),
                }
            );

        console.log(
            '[IMPORT] Master Data result:',
            masters
        );

        const masterMap =
            new Map();

        masters.forEach(
            (item) => {

                const key =
                    normalizeKey(
                        item.itemName
                    );

                if (
                    item.parentId !== null &&
                    item.parentId !== undefined
                ) {
                    return;
                }

                if (
                    !masterMap.has(key)
                ) {

                    masterMap.set(
                        key,
                        item
                    );
                }
            }
        );

        return rows.map(
            (row) => {

                if (
                    row.status ===
                    'DUPLICATE'
                ) {
                    return row;
                }

                const master =
                    masterMap.get(
                        normalizeKey(
                            row.itemName
                        )
                    );

                if (!master) {

                    return {
                        ...row,

                        status:
                            'ERROR',

                        message:
                            'Không tìm thấy hạng mục cha trong Master Data (parentId = null).',
                    };
                }

                /*
                 * Project Name
                 *
                 * Ưu tiên master.projectName
                 */

                const masterProjectName =
                    master.projectName ||
                    master.Project?.Name ||
                    master.project?.Name ||
                    '';

                if (
                    master.idProject ===
                    null ||
                    master.idProject ===
                    undefined ||
                    master.idProject ===
                    ''
                ) {

                    return {
                        ...row,

                        idMasterDataApp:
                            master.id,

                        masterProjectId:
                            null,

                        masterProjectName:
                            masterProjectName,

                        masterQuantity:
                            parseQuantity(
                                master.quantity
                            ),

                        allocatedQuantity:
                            parseQuantity(
                                master.allocatedQuantity
                            ),

                        remainingQuantity:
                            parseQuantity(
                                master.remainingQuantity
                            ),

                        status:
                            'ERROR',

                        message:
                            'Hạng mục chưa được gán dự án (idProject).',
                    };
                }

                let masterQuantity =
                    parseQuantity(
                        master.quantity
                    );

                let allocatedQuantity =
                    parseQuantity(
                        master.allocatedQuantity
                    );

                let remainingQuantity =
                    parseQuantity(
                        master.remainingQuantity
                    );

                /*
                 * Nếu remainingQuantity chưa có
                 * thì tự tính.
                 */

                if (
                    remainingQuantity === null &&
                    masterQuantity !== null
                ) {

                    allocatedQuantity =
                        allocatedQuantity || 0;

                    remainingQuantity =
                        masterQuantity -
                        allocatedQuantity;
                }

                return {

                    ...row,

                    idMasterDataApp:
                        master.id,

                    masterProjectId:
                        Number(
                            master.idProject
                        ),

                    masterProjectName:
                        masterProjectName,

                    masterQuantity,

                    allocatedQuantity,

                    remainingQuantity,
                };
            }
        );
    };


/* =========================================================
 * RESOLVE AREA
 *
 * appends Project
 *
 * Hiển thị:
 *
 * area.Project.Name
 * ========================================================= */

const resolveAreas =
    async (rows) => {

        const names = [
            ...new Set(
                rows
                    .filter(
                        (row) =>
                            row.status !==
                            'DUPLICATE' &&
                            row.status !==
                            'ERROR'
                    )
                    .map(
                        (row) =>
                            row.areaName
                    )
                    .filter(Boolean)
            ),
        ];

        if (
            names.length === 0
        ) {
            return rows;
        }

        const filter =
            buildIncludesFilter(
                'fullName',
                names
            );

        console.log(
            '[IMPORT] Area filter:',
            filter
        );

        const areas =
            await listRecords(
                CONFIG.AREA_COLLECTION,
                {
                    fields: [
                        'id',
                        'fullName',
                        'f_IDProject',
                    ],

                    /*
                     * Load Project
                     */

                    appends: [
                        'Project',
                    ],

                    filter:
                        JSON.stringify(
                            filter
                        ),
                }
            );

        console.log(
            '[IMPORT] Area result:',
            areas
        );

        const areaMap =
            new Map();

        areas.forEach(
            (area) => {

                const key =
                    normalizeKey(
                        area.fullName
                    );

                if (
                    !areaMap.has(key)
                ) {

                    areaMap.set(
                        key,
                        area
                    );
                }
            }
        );

        return rows.map(
            (row) => {

                if (
                    row.status ===
                    'DUPLICATE' ||
                    row.status ===
                    'ERROR'
                ) {
                    return row;
                }

                const area =
                    areaMap.get(
                        normalizeKey(
                            row.areaName
                        )
                    );

                console.log('row.areaName', row.areaName);
                console.log('area', area);

                if (!area) {

                    return {
                        ...row,

                        status:
                            'ERROR',

                        message:
                            'Không tìm thấy khu vực trong danh sách Khu vực.',
                    };
                }

                /*
                 * Project Name từ relation Project
                 */

                const areaProjectName =
                    area.Project?.Name ||
                    area.project?.Name ||
                    area.projectName ||
                    '';

                if (
                    area.f_IDProject ===
                    null ||
                    area.f_IDProject ===
                    undefined ||
                    area.f_IDProject ===
                    ''
                ) {

                    return {
                        ...row,

                        idArea:
                            area.id,

                        areaProjectId:
                            null,

                        areaProjectName:
                            areaProjectName,

                        status:
                            'ERROR',

                        message:
                            'Khu vực chưa được gán dự án (f_IDProject).',
                    };
                }

                return {

                    ...row,

                    idArea:
                        area.id,

                    areaProjectId:
                        Number(
                            area.f_IDProject
                        ),

                    areaProjectName:
                        areaProjectName,
                };
            }
        );
    };


/* =========================================================
 * VALIDATE PROJECT
 *
 * Hiển thị TÊN PROJECT thay vì ID.
 * ========================================================= */

const validateProject =
    (rows) => {

        return rows.map(
            (row) => {

                if (
                    row.status ===
                    'DUPLICATE' ||
                    row.status ===
                    'ERROR'
                ) {
                    return row;
                }

                const masterProjectId =
                    row.masterProjectId;

                const areaProjectId =
                    row.areaProjectId;

                const masterProjectName =
                    row.masterProjectName ||
                    `Dự án ${masterProjectId}`;

                const areaProjectName =
                    row.areaProjectName ||
                    `Dự án ${areaProjectId}`;

                if (
                    masterProjectId ===
                    null ||
                    masterProjectId ===
                    undefined ||
                    masterProjectId ===
                    ''
                ) {

                    return {
                        ...row,

                        status:
                            'ERROR',

                        message:
                            `Hạng mục "${row.itemName}" chưa có dự án.`,
                    };
                }

                if (
                    areaProjectId ===
                    null ||
                    areaProjectId ===
                    undefined ||
                    areaProjectId ===
                    ''
                ) {

                    return {
                        ...row,

                        status:
                            'ERROR',

                        message:
                            `Khu vực "${row.areaName}" chưa có dự án.`,
                    };
                }

                /*
                 * SO SÁNH PROJECT
                 */

                if (
                    Number(
                        masterProjectId
                    ) !==
                    Number(
                        areaProjectId
                    )
                ) {

                    return {
                        ...row,

                        status:
                            'ERROR',

                        message:
                            `Hạng mục thuộc dự án "${masterProjectName}", nhưng khu vực thuộc dự án "${areaProjectName}". Không thể import.`,
                    };
                }

                return {
                    ...row,

                    status:
                        'PENDING',

                    message:
                        '',
                };
            }
        );
    };


/* =========================================================
 * CHECK EXISTING MAPPING
 *
 * appends masterDataApp
 * ========================================================= */

const checkExistingMappings =
    async (rows) => {

        const validRows =
            rows.filter(
                (row) => {

                    return (
                        row.status !==
                        'DUPLICATE' &&

                        row.status !==
                        'ERROR' &&

                        row.idMasterDataApp &&

                        row.idArea &&

                        row.masterProjectId !==
                        null &&

                        row.areaProjectId !==
                        null &&

                        Number(
                            row.masterProjectId
                        ) ===
                        Number(
                            row.areaProjectId
                        )
                    );
                }
            );

        if (
            validRows.length === 0
        ) {
            return rows;
        }

        const filters =
            validRows.map(
                (row) => ({
                    $and: [
                        {
                            idMasterDataApp: {
                                $eq:
                                    row.idMasterDataApp,
                            },
                        },
                        {
                            idArea: {
                                $eq:
                                    row.idArea,
                            },
                        },
                    ],
                })
            );

        const filter = {
            $or:
                filters,
        };

        console.log(
            '[IMPORT] Existing Mapping filter:',
            filter
        );

        const existing =
            await listRecords(
                CONFIG.MAPPING_COLLECTION,
                {
                    fields: [
                        'id',
                        'idMasterDataApp',
                        'idArea',
                        'quantity',
                    ],

                    appends: [
                        'masterDataApp',
                    ],

                    filter:
                        JSON.stringify(
                            filter
                        ),
                }
            );

        console.log(
            '[IMPORT] Existing Mapping:',
            existing
        );

        const existingSet =
            new Set();

        existing.forEach(
            (item) => {

                existingSet.add(
                    `${item.idMasterDataApp}|${item.idArea}`
                );
            }
        );

        return rows.map(
            (row) => {

                if (
                    row.status ===
                    'DUPLICATE' ||
                    row.status ===
                    'ERROR'
                ) {
                    return row;
                }

                if (
                    Number(
                        row.masterProjectId
                    ) !==
                    Number(
                        row.areaProjectId
                    )
                ) {

                    return {
                        ...row,

                        status:
                            'ERROR',

                        message:
                            `Hạng mục thuộc dự án "${row.masterProjectName || '-'}", nhưng khu vực thuộc dự án "${row.areaProjectName || '-'}". Không thể import.`,
                    };
                }

                const key =
                    `${row.idMasterDataApp}|${row.idArea}`;

                if (
                    existingSet.has(key)
                ) {

                    return {
                        ...row,

                        status:
                            'EXISTING',

                        message:
                            'Hạng mục và khu vực đã được phân bổ.',
                    };
                }

                return {
                    ...row,

                    status:
                        'NEW',

                    message:
                        '',
                };
            }
        );
    };


/* =========================================================
 * VALIDATE TOTAL QUANTITY BY MASTER
 * ========================================================= */

const validateMasterTotalQuantity =
    (rows) => {

        const validRows =
            rows.filter(
                (row) =>
                    row.status === 'NEW'
            );

        const groups =
            new Map();

        validRows.forEach(
            (row) => {

                const masterId =
                    row.idMasterDataApp;

                if (
                    !masterId
                ) {
                    return;
                }

                if (
                    !groups.has(
                        masterId
                    )
                ) {

                    groups.set(
                        masterId,
                        []
                    );
                }

                groups.get(
                    masterId
                ).push(row);
            }
        );

        const groupInfo =
            new Map();

        groups.forEach(
            (groupRows, masterId) => {

                const total =
                    groupRows.reduce(
                        (
                            sum,
                            row
                        ) => {

                            return (
                                sum +
                                (
                                    Number(
                                        row.quantity
                                    ) || 0
                                )
                            );

                        },
                        0
                    );

                const remaining =
                    Number(
                        groupRows[0]
                            .remainingQuantity
                    ) || 0;

                const exceeded =
                    total >
                    remaining;

                groupInfo.set(
                    masterId,
                    {
                        total,
                        remaining,

                        exceededBy:
                            exceeded
                                ? total - remaining
                                : 0,
                    }
                );
            }
        );

        return rows.map(
            (row) => {

                if (
                    row.status !== 'NEW'
                ) {
                    return row;
                }

                const info =
                    groupInfo.get(
                        row.idMasterDataApp
                    );

                if (
                    !info
                ) {
                    return row;
                }

                if (
                    !info.exceededBy ||
                    info.exceededBy <= 0
                ) {

                    return {
                        ...row,

                        groupTotalQuantity:
                            info.total,

                        groupExceededQuantity:
                            0,
                    };
                }

                return {
                    ...row,

                    status:
                        'ERROR',

                    groupTotalQuantity:
                        info.total,

                    groupExceededQuantity:
                        info.exceededBy,

                    message:
                        `Tổng số lượng hạng mục trong file là ${info.total}, vượt số lượng còn lại ${info.remaining} (vượt ${info.exceededBy}). Không thể import hạng mục này.`,
                };
            }
        );
    };


/* =========================================================
 * VALIDATE ROWS
 * ========================================================= */

const validateRows =
    async (rawRows) => {

        let result =
            prepareRows(
                rawRows
            );

        result =
            removeExcelDuplicate(
                result
            );

        result =
            result.map(
                (row) => {

                    if (
                        row.status ===
                        'DUPLICATE'
                    ) {
                        return row;
                    }

                    if (
                        !row.itemName
                    ) {

                        return {
                            ...row,

                            status:
                                'ERROR',

                            message:
                                'Thiếu Tên hạng mục.',
                        };
                    }

                    if (
                        !row.areaName
                    ) {

                        return {
                            ...row,

                            status:
                                'ERROR',

                            message:
                                'Thiếu Tên đầy đủ khu vực.',
                        };
                    }

                    if (
                        row.quantity ===
                        null ||
                        row.quantity ===
                        undefined
                    ) {

                        return {
                            ...row,

                            status:
                                'ERROR',

                            message:
                                'Số lượng không hợp lệ.',
                        };
                    }

                    if (
                        row.quantity <= 0
                    ) {

                        return {
                            ...row,

                            status:
                                'ERROR',

                            message:
                                'Số lượng phải lớn hơn 0.',
                        };
                    }

                    return row;
                }
            );

        result =
            await resolveMasterData(
                result
            );

        result =
            await resolveAreas(
                result
            );

        result =
            validateProject(
                result
            );

        result =
            await checkExistingMappings(
                result
            );

        result =
            validateMasterTotalQuantity(
                result
            );

        return result;
    };


/* =========================================================
 * DOWNLOAD TEMPLATE
 * ========================================================= */

const downloadTemplate =
    async () => {

        try {

            message.loading({
                content:
                    'Đang tạo file mẫu...',
                key:
                    'download-template',
            });

            const XLSX =
                await loadXLSX();

            const data = [

                CONFIG.EXCEL_HEADERS,

                [
                    'LEN CHÂN TƯỜNG GỖ 179_QDA_CT25-061',
                    'TẦNG 3 PHÒNG NGỦ 04',
                    21.39,
                ],
            ];

            const worksheet =
                XLSX.utils.aoa_to_sheet(
                    data
                );

            worksheet['!cols'] = [
                {
                    wch: 45,
                },
                {
                    wch: 45,
                },
                {
                    wch: 15,
                },
            ];

            const workbook =
                XLSX.utils.book_new();

            XLSX.utils.book_append_sheet(
                workbook,
                worksheet,
                'Mapping BOQ'
            );

            XLSX.writeFile(
                workbook,
                'Mau_Import_Phan_Bo_Khu_Vuc_Lap_Dat.xlsx'
            );

            message.success({
                content:
                    'Đã tải file mẫu.',
                key:
                    'download-template',
            });

        } catch (
        error
        ) {

            console.error(
                '[IMPORT] Download template error:',
                error
            );

            message.error({
                content:
                    error?.message ||
                    'Không thể tải file mẫu.',
                key:
                    'download-template',
            });
        }
    };


/* =========================================================
 * IMPORT ROWS
 * ========================================================= */

const importRows =
    async (
        rows,
        onProgress
    ) => {

        const newRows =
            rows.filter(
                (row) =>
                    row.status ===
                    'NEW'
            );

        if (
            newRows.length === 0
        ) {

            return {
                success:
                    0,

                failed:
                    0,
            };
        }

        let success =
            0;

        let failed =
            0;

        for (
            let i = 0;
            i < newRows.length;
            i++
        ) {

            const row =
                newRows[i];

            try {

                if (
                    Number(
                        row.masterProjectId
                    ) !==
                    Number(
                        row.areaProjectId
                    )
                ) {

                    throw new Error(
                        `Hạng mục thuộc dự án "${row.masterProjectName || '-'}", nhưng khu vực thuộc dự án "${row.areaProjectName || '-'}".`
                    );
                }

                if (
                    !row.idMasterDataApp
                ) {

                    throw new Error(
                        'Thiếu idMasterDataApp.'
                    );
                }

                if (
                    !row.idArea
                ) {

                    throw new Error(
                        'Thiếu idArea.'
                    );
                }

                if (
                    !row.quantity ||
                    row.quantity <= 0
                ) {

                    throw new Error(
                        'Số lượng phải lớn hơn 0.'
                    );
                }

                await createMapping({

                    idMasterDataApp:
                        Number(
                            row.idMasterDataApp
                        ),

                    idArea:
                        Number(
                            row.idArea
                        ),

                    quantity:
                        row.quantity,
                });

                row.status =
                    'IMPORTED';

                row.message =
                    'Import thành công.';

                success++;

            } catch (
            error
            ) {

                console.error(
                    '[IMPORT] Create mapping error:',
                    error
                );

                row.status =
                    'IMPORT_ERROR';

                row.message =
                    error?.message ||
                    'Không thể tạo mapping.';

                failed++;
            }

            if (
                onProgress
            ) {

                onProgress(
                    Math.round(
                        (
                            (i + 1) /
                            newRows.length
                        ) * 100
                    )
                );
            }
        }

        return {
            success,
            failed,
        };
    };


/* =========================================================
 * STATUS CONFIG
 * ========================================================= */

const statusConfig = {

    PENDING: {
        text:
            'Chờ xử lý',
        color:
            'default',
    },

    NEW: {
        text:
            'Sẽ import',
        color:
            'blue',
    },

    EXISTING: {
        text:
            'Đã tồn tại',
        color:
            'orange',
    },

    DUPLICATE: {
        text:
            'Trùng file',
        color:
            'gold',
    },

    ERROR: {
        text:
            'Lỗi',
        color:
            'red',
    },

    IMPORTED: {
        text:
            'Đã import',
        color:
            'green',
    },

    IMPORT_ERROR: {
        text:
            'Import lỗi',
        color:
            'red',
    },
};


/* =========================================================
 * APP
 * ========================================================= */

const App = () => {

    const [
        file,
        setFile,
    ] =
        React.useState(
            null
        );

    const [
        fileName,
        setFileName,
    ] =
        React.useState(
            ''
        );

    const [
        rows,
        setRows,
    ] =
        React.useState(
            []
        );

    const [
        reading,
        setReading,
    ] =
        React.useState(
            false
        );

    const [
        importing,
        setImporting,
    ] =
        React.useState(
            false
        );

    const [
        progress,
        setProgress,
    ] =
        React.useState(
            0
        );

    const [
        detailModalOpen,
        setDetailModalOpen,
    ] =
        React.useState(
            false
        );


    /* =======================================================
     * HANDLE FILE
     * ======================================================= */

    const handleFile =
        async (
            selectedFile
        ) => {

            if (
                !selectedFile
            ) {
                return;
            }

            const selectedFileName =
                selectedFile.name ||
                '';

            const lowerName =
                selectedFileName
                    .toLowerCase();

            if (
                !lowerName.endsWith(
                    '.xlsx'
                ) &&
                !lowerName.endsWith(
                    '.xls'
                )
            ) {

                message.error(
                    'Chỉ hỗ trợ file Excel .xlsx hoặc .xls'
                );

                return;
            }

            try {

                setReading(
                    true
                );

                setFile(
                    selectedFile
                );

                setFileName(
                    selectedFileName
                );

                setRows([]);

                setProgress(
                    0
                );

                const rawRows =
                    await readExcelFile(
                        selectedFile
                    );

                console.log(
                    '[IMPORT] Raw rows:',
                    rawRows
                );

                validateExcelHeaders(
                    rawRows
                );

                const checkedRows =
                    await validateRows(
                        rawRows
                    );

                setRows(
                    checkedRows
                );

                const newCount =
                    checkedRows.filter(
                        (x) =>
                            x.status ===
                            'NEW'
                    ).length;

                const existingCount =
                    checkedRows.filter(
                        (x) =>
                            x.status ===
                            'EXISTING'
                    ).length;

                const errorCount =
                    checkedRows.filter(
                        (x) =>
                            x.status ===
                            'ERROR'
                    ).length;

                const duplicateCount =
                    checkedRows.filter(
                        (x) =>
                            x.status ===
                            'DUPLICATE'
                    ).length;

                console.log(
                    '[IMPORT] Validation result:',
                    {
                        total:
                            checkedRows.length,

                        newCount,

                        existingCount,

                        errorCount,

                        duplicateCount,
                    }
                );

                if (
                    errorCount > 0
                ) {

                    message.warning(
                        `Đã kiểm tra file: ${newCount} dòng hợp lệ, ${errorCount} dòng lỗi.`
                    );

                } else {

                    message.success(
                        `Đã kiểm tra file: ${newCount} dòng sẽ import.`
                    );
                }

            } catch (
            error
            ) {

                console.error(
                    '[IMPORT] Excel error:',
                    error
                );

                message.error(
                    error?.message ||
                    'Không thể đọc file Excel.'
                );

                setFile(
                    null
                );

                setFileName(
                    ''
                );

                setRows([]);

            } finally {

                setReading(
                    false
                );
            }
        };


    /* =======================================================
     * REMOVE FILE
     * ======================================================= */

    const removeFile =
        () => {

            if (
                importing
            ) {
                return;
            }

            setFile(
                null
            );

            setFileName(
                ''
            );

            setRows(
                []
            );

            setProgress(
                0
            );
        };


    /* =======================================================
     * HANDLE IMPORT
     * ======================================================= */

    const handleImport =
        async () => {

            if (
                !file
            ) {

                message.warning(
                    'Vui lòng chọn file Excel.'
                );

                return;
            }

            /*
             * Có bất kỳ ERROR:
             * KHÔNG CHO IMPORT
             */

            const errorRows =
                rows.filter(
                    (row) =>
                        row.status ===
                        'ERROR'
                );

            if (
                errorRows.length > 0
            ) {

                message.error(
                    `Không thể import. File đang có ${errorRows.length} dòng lỗi. Vui lòng xem chi tiết trước khi import.`
                );

                return;
            }

            const newRows =
                rows.filter(
                    (row) =>
                        row.status ===
                        'NEW'
                );

            if (
                newRows.length === 0
            ) {

                message.warning(
                    'Không có dữ liệu mới để import.'
                );

                return;
            }

            try {

                setImporting(
                    true
                );

                setProgress(
                    0
                );

                const result =
                    await importRows(
                        rows,
                        (value) => {

                            setProgress(
                                value
                            );
                        }
                    );

                setRows([
                    ...rows,
                ]);

                if (
                    result.failed > 0
                ) {

                    message.warning(
                        `Import ${result.success} dòng thành công, ${result.failed} dòng lỗi.`
                    );

                } else {

                    message.success(
                        `Import thành công ${result.success} dòng.`
                    );
                }

                try {

                    ctx.resource
                        ?.refresh
                        ?.();

                    setTimeout(
                        () => {

                            ctx.view.close();

                        },
                        500
                    );
                } catch (
                error
                ) {

                    console.warn(
                        '[IMPORT] Refresh resource failed:',
                        error
                    );
                }

            } catch (
            error
            ) {

                console.error(
                    '[IMPORT] Import error:',
                    error
                );

                message.error(
                    error?.message ||
                    'Import thất bại.'
                );

            } finally {

                setImporting(
                    false
                );
            }
        };


    /* =======================================================
     * STATISTICS
     * ======================================================= */

    const total =
        rows.length;

    const newCount =
        rows.filter(
            (x) =>
                x.status ===
                'NEW'
        ).length;

    const existingCount =
        rows.filter(
            (x) =>
                x.status ===
                'EXISTING'
        ).length;

    const duplicateCount =
        rows.filter(
            (x) =>
                x.status ===
                'DUPLICATE'
        ).length;

    const errorCount =
        rows.filter(
            (x) =>
                x.status ===
                'ERROR' ||
                x.status ===
                'IMPORT_ERROR'
        ).length;


    /* =======================================================
     * DETAIL ROWS
     *
     * Hiển thị:
     *
     * EXISTING
     * DUPLICATE
     * ERROR
     * IMPORT_ERROR
     * ======================================================= */

    const detailRows =
        rows.filter(
            (row) =>
                row.status ===
                'EXISTING' ||
                row.status ===
                'DUPLICATE' ||
                row.status ===
                'ERROR' ||
                row.status ===
                'IMPORT_ERROR'
        );


    /* =======================================================
     * DETAIL TABLE COLUMNS
     * ======================================================= */

    const detailColumns = [

        {
            title:
                'Dòng Excel',

            dataIndex:
                'excelRow',

            key:
                'excelRow',

            width:
                90,

            align:
                'center',
        },

        {
            title:
                'Trạng thái',

            dataIndex:
                'status',

            key:
                'status',

            width:
                120,

            align:
                'center',

            render:
                (status) => {

                    const config =
                        statusConfig[
                        status
                        ] || {
                            text:
                                status,

                            color:
                                'default',
                        };

                    return (
                        <Tag
                            color={
                                config.color
                            }
                        >
                            {
                                config.text
                            }
                        </Tag>
                    );
                },
        },

        {
            title:
                'Hạng mục',

            dataIndex:
                'itemName',

            key:
                'itemName',

            width:
                150,

            render:
                (value) => (
                    <Text>
                        {value || '-'}
                    </Text>
                ),
        },

        {
            title:
                'Dự án hạng mục',

            dataIndex:
                'masterProjectName',

            key:
                'masterProjectName',

            width:
                150,

            render:
                (value) => (
                    <Text>
                        {value || '-'}
                    </Text>
                ),
        },

        {
            title:
                'Khu vực',

            dataIndex:
                'areaName',

            key:
                'areaName',

            width:
                150,

            render:
                (value) => (
                    <Text>
                        {value || '-'}
                    </Text>
                ),
        },

        {
            title:
                'Dự án khu vực',

            dataIndex:
                'areaProjectName',

            key:
                'areaProjectName',

            width:
                150,

            render:
                (value) => (
                    <Text>
                        {value || '-'}
                    </Text>
                ),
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

            align:
                'right',

            render:
                (value) =>
                    value === null ||
                        value === undefined
                        ? '-'
                        : Number(
                            value
                        ).toLocaleString(
                            'vi-VN',
                            {
                                maximumFractionDigits:
                                    6,
                            }
                        ),
        },

        {
            title:
                'SL còn lại',

            dataIndex:
                'remainingQuantity',

            key:
                'remainingQuantity',

            width:
                100,

            align:
                'right',

            render:
                (value) =>
                    value === null ||
                        value === undefined
                        ? '-'
                        : Number(
                            value
                        ).toLocaleString(
                            'vi-VN',
                            {
                                maximumFractionDigits:
                                    6,
                            }
                        ),
        },

        // {
        //     title:
        //         'Tổng SL trong file',

        //     dataIndex:
        //         'groupTotalQuantity',

        //     key:
        //         'groupTotalQuantity',

        //     width:
        //         140,

        //     align:
        //         'right',

        //     render:
        //         (value) =>
        //             value === null ||
        //                 value === undefined
        //                 ? '-'
        //                 : Number(
        //                     value
        //                 ).toLocaleString(
        //                     'vi-VN',
        //                     {
        //                         maximumFractionDigits:
        //                             6,
        //                     }
        //                 ),
        // },

        {
            title:
                'Chi tiết lỗi',

            dataIndex:
                'message',

            key:
                'message',

            width:
                180,

            fixed:
                'right',

            render:
                (value, record) => {

                    if (
                        record.status ===
                        'EXISTING'
                    ) {

                        return (
                            <Text type="warning">
                                Khu vực và Hạng mục đã được phân bổ.
                            </Text>
                        );
                    }

                    return (
                        <Text type="danger">
                            {value || '-'}
                        </Text>
                    );
                },
        },
    ];


    /* =======================================================
     * RENDER
     * ======================================================= */

    return (

        <div
            style={{
                width:
                    '100%',

                boxSizing:
                    'border-box',
            }}
        >

            {/* ======================================
             * HEADER / INSTRUCTION
             * ====================================== */}

            <Alert
                type="info"
                showIcon

                message={

                    <div
                        style={{
                            display:
                                'flex',

                            justifyContent:
                                'space-between',

                            alignItems:
                                'center',

                            gap:
                                16,
                        }}
                    >

                        <div>

                            <div
                                style={{
                                    fontWeight:
                                        600,

                                    marginBottom:
                                        4,
                                }}
                            >
                                Hướng dẫn import Phân bổ khu vực lắp đặt
                            </div>

                            <div
                                style={{
                                    fontSize:
                                        13,

                                    lineHeight:
                                        1.7,
                                }}
                            >

                                • File Excel gồm 3 cột:
                                <b>
                                    {' '}
                                    Tên hạng mục, Tên đầy đủ khu vực, Số lượng
                                </b>

                                <br />

                                • Tên hạng mục phải tồn tại trong Master Data.

                                <br />

                                • Tên khu vực phải tồn tại trong danh sách Khu vực.

                                <br />

                                • Hạng mục và khu vực phải thuộc
                                <b>
                                    {' '}
                                    cùng một dự án
                                </b>.

                                <br />

                                • Hạng mục và khu vực đã được phân bổ sẽ được
                                <b>
                                    {' '}
                                    bỏ qua
                                </b>.

                                <br />

                                • Tổng số lượng của cùng một hạng mục trong file
                                <b>
                                    {' '}
                                    không được vượt số lượng còn lại
                                </b>
                                {' '}của Hạng mục.

                            </div>

                        </div>

                        <Button
                            icon={
                                <DownloadOutlined />
                            }

                            onClick={
                                downloadTemplate
                            }

                            style={{
                                flexShrink:
                                    0,
                            }}
                        >
                            Tải mẫu
                        </Button>

                    </div>
                }

                style={{
                    marginBottom:
                        16,
                }}
            />


            {/* ======================================
             * UPLOAD
             * ====================================== */}

            <Dragger

                accept=".xlsx,.xls"

                multiple={
                    false
                }

                showUploadList={
                    false
                }

                disabled={
                    reading ||
                    importing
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

                    borderRadius:
                        8,
                }}
            >

                <p
                    style={{
                        marginBottom:
                            8,
                    }}
                >

                    <InboxOutlined
                        style={{
                            fontSize:
                                48,
                        }}
                    />

                </p>

                <p
                    style={{
                        fontSize:
                            16,

                        fontWeight:
                            500,

                        marginBottom:
                            6,
                    }}
                >

                    {reading
                        ? 'Đang đọc và kiểm tra file...'
                        : 'Kéo file Excel vào đây'
                    }

                </p>

                {!reading && (

                    <p
                        style={{
                            color:
                                '#666',

                            margin:
                                0,
                        }}
                    >

                        hoặc
                        {' '}

                        <b>
                            click để chọn file
                        </b>

                    </p>
                )}

                <p
                    style={{
                        color:
                            '#999',

                        fontSize:
                            12,

                        marginTop:
                            8,
                    }}
                >
                    Chỉ hỗ trợ định dạng .xlsx hoặc .xls
                </p>

            </Dragger>


            {/* ======================================
             * FILE SELECTED
             * ====================================== */}

            {file && (

                <Card
                    size="small"

                    style={{
                        marginTop:
                            16,
                    }}
                >

                    <div
                        style={{
                            display:
                                'flex',

                            alignItems:
                                'center',

                            justifyContent:
                                'space-between',

                            gap:
                                16,
                        }}
                    >

                        <Space>

                            <FileExcelOutlined
                                style={{
                                    fontSize:
                                        24,
                                }}
                            />

                            <div>

                                <div
                                    style={{
                                        fontWeight:
                                            500,
                                    }}
                                >
                                    {fileName}
                                </div>

                                <Text
                                    type="secondary"
                                    style={{
                                        fontSize:
                                            12,
                                    }}
                                >
                                    {(
                                        file.size /
                                        1024
                                    ).toFixed(1)}
                                    {' '}
                                    KB
                                </Text>

                            </div>

                        </Space>

                        {!importing && (

                            <Button
                                type="text"
                                danger

                                icon={
                                    <DeleteOutlined />
                                }

                                onClick={
                                    removeFile
                                }
                            >
                                Xóa file
                            </Button>

                        )}

                    </div>

                </Card>
            )}


            {/* ======================================
             * STATISTICS
             * ====================================== */}

            {rows.length > 0 && (

                <Card
                    size="small"

                    style={{
                        marginTop:
                            16,
                    }}
                >

                    <div
                        style={{
                            display:
                                'flex',

                            alignItems:
                                'center',

                            justifyContent:
                                'space-between',

                            gap:
                                16,

                            flexWrap:
                                'wrap',
                        }}
                    >

                        <Space wrap>

                            <Tag>
                                Tổng: {total}
                            </Tag>

                            <Tag color="blue">
                                Hợp lệ: {newCount}
                            </Tag>

                            <Tag color="orange">
                                Đã tồn tại: {existingCount}
                            </Tag>

                            <Tag color="gold">
                                Trùng: {duplicateCount}
                            </Tag>

                            <Tag color="red">
                                Lỗi: {errorCount}
                            </Tag>

                        </Space>


                        {/* ==================================
                         * VIEW DETAIL BUTTON
                         * ================================== */}

                        {detailRows.length > 0 && (

                            <Button
                                onClick={() =>
                                    setDetailModalOpen(
                                        true
                                    )
                                }
                            >
                                Xem chi tiết
                            </Button>

                        )}

                    </div>

                </Card>
            )}


            {/* ======================================
             * PROGRESS
             * ====================================== */}

            {importing && (

                <div
                    style={{
                        marginTop:
                            16,
                    }}
                >

                    <antd.Progress
                        percent={
                            progress
                        }

                        status={
                            progress >= 100
                                ? 'success'
                                : 'active'
                        }
                    />

                </div>
            )}


            {/* ======================================
             * IMPORT BUTTON
             * ====================================== */}

            <div
                style={{
                    display:
                        'flex',

                    justifyContent:
                        'flex-end',

                    marginTop:
                        20,
                }}
            >

                <Button

                    type="primary"

                    size="large"

                    icon={
                        importing
                            ? undefined
                            : <UploadOutlined />
                    }

                    loading={
                        importing
                    }

                    disabled={
                        !file ||
                        reading ||
                        newCount === 0 ||
                        errorCount > 0
                    }

                    onClick={
                        handleImport
                    }
                >

                    {importing
                        ? 'Đang import...'
                        : 'Bắt đầu import'
                    }

                </Button>

            </div>


            {/* ======================================
             * NO DATA
             * ====================================== */}

            {!importing &&
                rows.length > 0 &&
                newCount === 0 &&
                errorCount === 0 && (

                    <Alert
                        type="success"
                        showIcon

                        icon={
                            <CheckCircleOutlined />
                        }

                        message={
                            'Không có dữ liệu mới để import.'
                        }

                        style={{
                            marginTop:
                                16,
                        }}
                    />
                )}


            {/* ======================================
             * DETAIL MODAL
             * ====================================== */}

            <Modal

                title={
                    <div
                        style={{
                            display:
                                'flex',

                            alignItems:
                                'center',

                            gap:
                                10,
                        }}
                    >

                        <span>
                            Chi tiết dữ liệu không thể import
                        </span>

                        <Tag>
                            {detailRows.length} dòng
                        </Tag>

                    </div>
                }

                open={
                    detailModalOpen
                }

                onCancel={() =>
                    setDetailModalOpen(
                        false
                    )
                }

                footer={

                    <Button
                        onClick={() =>
                            setDetailModalOpen(
                                false
                            )
                        }
                    >
                        Đóng
                    </Button>
                }

                width={
                    1500
                }

                destroyOnClose
            >

                <div
                    style={{
                        marginBottom:
                            12,
                    }}
                >

                    <Space wrap>

                        {existingCount > 0 && (
                            <Tag color="orange">
                                Đã tồn tại: {existingCount}
                            </Tag>
                        )}

                        {duplicateCount > 0 && (
                            <Tag color="gold">
                                Trùng file: {duplicateCount}
                            </Tag>
                        )}

                        {errorCount > 0 && (
                            <Tag color="red">
                                Lỗi: {errorCount}
                            </Tag>
                        )}

                    </Space>

                </div>

                <Table

                    rowKey={
                        (record) =>
                            `detail-${record.excelRow}-${record.status}`
                    }

                    columns={
                        detailColumns
                    }

                    dataSource={
                        detailRows
                    }

                    size="small"

                    bordered

                    scroll={{
                        x:
                            1800,

                        y:
                            560,
                    }}

                    pagination={{
                        pageSize:
                            5,

                        showSizeChanger:
                            false,

                        showQuickJumper:
                            true,

                        showTotal:
                            (total) =>
                                `Tổng ${total} dòng`,
                    }}
                />

            </Modal>

        </div>
    );
};


/* =========================================================
 * RENDER
 * ========================================================= */

ctx.render(
    <App />
);