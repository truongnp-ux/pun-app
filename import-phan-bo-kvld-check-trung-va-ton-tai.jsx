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
    Flex,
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
        String(value);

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

                    /* Master */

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

                    /* Area */

                    idArea:
                        null,

                    areaProjectId:
                        null,

                    areaProjectName:
                        null,

                    /* Group quantity */

                    groupTotalQuantity:
                        null,

                    groupExceededQuantity:
                        null,

                    /* Status */

                    status:
                        'PENDING',

                    message:
                        '',
                };
            }
        );
    };


/* =========================================================
 * RESOLVE MASTER DATA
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
 * QUAN TRỌNG:
 *
 * Một tên khu vực có thể tồn tại ở nhiều dự án.
 *
 * Ví dụ:
 *
 * Block 3 Tầng 3 Căn 301
 *
 * có thể tồn tại ở:
 *
 * 1. PASSENGER CABIN - TÀU KHÁCH SỐ 3...
 * 2. TÀU KHÁCH SỐ 3 (CREW PUBLIC)
 *
 * Vì vậy KHÔNG được Map:
 *
 *     areaName -> area
 *
 * vì sẽ chỉ giữ bản ghi đầu tiên.
 *
 * Phải:
 *
 *     areaName -> Area[]
 *
 * rồi chọn Area có:
 *
 *     area.f_IDProject === row.masterProjectId
 *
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

        /*
         * Không loại trừ khu vực đã từng
         * được mapping.
         */

        const areas =
            await listRecords(
                CONFIG.AREA_COLLECTION,
                {
                    fields: [
                        'id',
                        'fullName',
                        'f_IDProject',
                    ],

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

        /*
         * =====================================================
         * GROUP ALL AREAS BY NAME
         * =====================================================
         */

        const areasByName =
            new Map();

        areas.forEach(
            (area) => {

                const key =
                    normalizeKey(
                        area.fullName
                    );

                if (
                    !areasByName.has(
                        key
                    )
                ) {

                    areasByName.set(
                        key,
                        []
                    );
                }

                areasByName
                    .get(key)
                    .push(area);
            }
        );

        console.log(
            '[IMPORT] Area grouped by name:',
            areasByName
        );

        /*
         * =====================================================
         * RESOLVE TỪNG DÒNG
         * =====================================================
         */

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

                const candidates =
                    areasByName.get(
                        normalizeKey(
                            row.areaName
                        )
                    ) || [];

                console.log(
                    '[IMPORT] Area candidates:',
                    {
                        areaName:
                            row.areaName,

                        masterProjectId:
                            row.masterProjectId,

                        candidates,
                    }
                );

                /*
                 * Không tìm thấy khu vực
                 */

                if (
                    candidates.length === 0
                ) {

                    return {
                        ...row,

                        status:
                            'ERROR',

                        message:
                            'Không tìm thấy khu vực trong danh sách Khu vực.',
                    };
                }

                /*
                 * =================================================
                 * TÌM AREA CÙNG PROJECT VỚI MASTER
                 * =================================================
                 *
                 * Đây là phần sửa lỗi chính.
                 */

                const matchedArea =
                    candidates.find(
                        (area) => {

                            if (
                                area.f_IDProject ===
                                null ||
                                area.f_IDProject ===
                                undefined ||
                                area.f_IDProject ===
                                ''
                            ) {
                                return false;
                            }

                            return (
                                Number(
                                    area.f_IDProject
                                ) ===
                                Number(
                                    row.masterProjectId
                                )
                            );
                        }
                    );

                /*
                 * Nếu tìm thấy đúng project:
                 *
                 *     dùng matchedArea
                 *
                 * Nếu không:
                 *
                 *     lấy candidate đầu tiên
                 *
                 * để validateProject() vẫn có thể
                 * báo chính xác dự án đang bị lệch.
                 */

                const area =
                    matchedArea ||
                    candidates[0];

                console.log(
                    '[IMPORT] Area selected:',
                    {
                        areaName:
                            row.areaName,

                        masterProjectId:
                            row.masterProjectId,

                        matchedByProject:
                            Boolean(
                                matchedArea
                            ),

                        areaId:
                            area?.id,

                        areaProjectId:
                            area?.f_IDProject,
                    }
                );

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
                 * Project Name
                 */

                const areaProjectName =
                    area.Project?.Name ||
                    area.project?.Name ||
                    area.projectName ||
                    '';

                /*
                 * Khu vực chưa có project
                 */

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
                    undefined
                ) {

                    return {
                        ...row,

                        status:
                            'ERROR',

                        message:
                            'Không xác định được dự án của hạng mục.',
                    };
                }

                if (
                    areaProjectId ===
                    null ||
                    areaProjectId ===
                    undefined
                ) {

                    return {
                        ...row,

                        status:
                            'ERROR',

                        message:
                            'Không xác định được dự án của khu vực.',
                    };
                }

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
                            `Hạng mục "${row.itemName}" thuộc dự án "${masterProjectName}", nhưng khu vực thuộc dự án "${areaProjectName}". Không thể import.`,
                    };
                }

                return row;
            }
        );
    };


/* =========================================================
 * VALIDATE MASTER TOTAL QUANTITY
 * ========================================================= */

const validateMasterTotalQuantity =
    (rows) => {

        const grouped =
            new Map();

        rows.forEach(
            (row) => {

                if (
                    row.status !==
                    'NEW'
                ) {
                    return;
                }

                if (
                    row.idMasterDataApp ===
                    null ||
                    row.idMasterDataApp ===
                    undefined
                ) {
                    return;
                }

                const key =
                    String(
                        row.idMasterDataApp
                    );

                if (
                    !grouped.has(key)
                ) {

                    grouped.set(
                        key,
                        []
                    );
                }

                grouped
                    .get(key)
                    .push(row);
            }
        );

        grouped.forEach(
            (groupRows) => {

                if (
                    groupRows.length === 0
                ) {
                    return;
                }

                const firstRow =
                    groupRows[0];

                const remainingQuantity =
                    parseQuantity(
                        firstRow.remainingQuantity
                    );

                const totalQuantity =
                    groupRows.reduce(
                        (
                            sum,
                            row
                        ) =>
                            sum +
                            (
                                parseQuantity(
                                    row.quantity
                                ) || 0
                            ),
                        0
                    );

                groupRows.forEach(
                    (row) => {

                        row.groupTotalQuantity =
                            totalQuantity;

                        if (
                            remainingQuantity !==
                            null &&
                            totalQuantity >
                            remainingQuantity
                        ) {

                            row.groupExceededQuantity =
                                totalQuantity -
                                remainingQuantity;

                            row.status =
                                'ERROR';

                            row.message =
                                `Tổng số lượng import cho hạng mục "${row.itemName}" là ${totalQuantity}, vượt số lượng còn lại ${remainingQuantity}.`;
                        }
                    }
                );
            }
        );

        return rows;
    };


/* =========================================================
 * BASIC VALIDATE
 * ========================================================= */

const validateBasicRows =
    (rows) => {

        return rows.map(
            (row) => {

                if (
                    !row.itemName ||
                    !row.itemName.trim()
                ) {

                    return {
                        ...row,

                        status:
                            'ERROR',

                        message:
                            'Thiếu tên hạng mục.',
                    };
                }

                if (
                    !row.areaName ||
                    !row.areaName.trim()
                ) {

                    return {
                        ...row,

                        status:
                            'ERROR',

                        message:
                            'Thiếu tên khu vực.',
                    };
                }

                if (
                    row.quantity ===
                    null ||
                    row.quantity ===
                    undefined ||
                    !Number.isFinite(
                        Number(
                            row.quantity
                        )
                    )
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
                    Number(
                        row.quantity
                    ) <= 0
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
    };


/* =========================================================
 * DUPLICATE IN EXCEL
 * ========================================================= */

const markExcelDuplicates =
    (rows) => {

        const seen =
            new Map();

        return rows.map(
            (row) => {

                if (
                    row.status ===
                    'ERROR'
                ) {
                    return row;
                }

                const key =
                    [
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
                            `Trùng dữ liệu với dòng Excel ${seen.get(key)}.`,
                    };
                }

                seen.set(
                    key,
                    row.excelRow
                );

                return row;
            }
        );
    };


/* =========================================================
 * VALIDATE ALL
 * ========================================================= */

const validateRows =
    async (excelRows) => {

        let rows =
            prepareRows(
                excelRows
            );

        /*
         * Duplicate trong chính Excel
         */

        rows =
            markExcelDuplicates(
                rows
            );

        /*
         * Basic validation
         */

        rows =
            validateBasicRows(
                rows
            );

        /*
         * Resolve Master
         */

        rows =
            await resolveMasterData(
                rows
            );

        /*
         * Resolve Area
         *
         * Quan trọng:
         * Master đã được resolve trước Area.
         *
         * Vì vậy resolveAreas() có thể dùng:
         *
         *     row.masterProjectId
         *
         * để chọn Area đúng Project.
         */

        rows =
            await resolveAreas(
                rows
            );

        /*
         * Validate Project
         */

        rows =
            validateProject(
                rows
            );

        /*
         * Các dòng hợp lệ trở thành NEW
         */

        rows =
            rows.map(
                (row) => {

                    if (
                        row.status ===
                        'PENDING'
                    ) {

                        return {
                            ...row,

                            status:
                                'NEW',
                        };
                    }

                    return row;
                }
            );

        /*
         * Validate tổng quantity
         */

        rows =
            validateMasterTotalQuantity(
                rows
            );

        return rows;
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

            throw new Error(
                'Không có dòng hợp lệ để import.'
            );
        }

        let successCount =
            0;

        let errorCount =
            0;

        const errors = [];

        for (
            let index = 0;
            index < newRows.length;
            index++
        ) {

            const row =
                newRows[index];

            try {

                /*
                 * Safety check lần cuối
                 */

                if (
                    Number(
                        row.masterProjectId
                    ) !==
                    Number(
                        row.areaProjectId
                    )
                ) {

                    throw new Error(
                        `Hạng mục "${row.itemName}" thuộc dự án "${row.masterProjectName}", nhưng khu vực thuộc dự án "${row.areaProjectName}". Không thể import.`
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

                const quantity =
                    parseQuantity(
                        row.quantity
                    );

                if (
                    quantity ===
                    null ||
                    quantity <= 0
                ) {

                    throw new Error(
                        'Số lượng không hợp lệ.'
                    );
                }

                /*
                 * Create Mapping
                 */

                await createMapping({

                    idMasterDataApp:
                        row.idMasterDataApp,

                    idArea:
                        row.idArea,

                    quantity:
                        quantity,
                });

                successCount++;

            } catch (error) {

                errorCount++;

                errors.push({

                    excelRow:
                        row.excelRow,

                    itemName:
                        row.itemName,

                    areaName:
                        row.areaName,

                    message:
                        error?.message ||
                        'Import thất bại.',
                });
            }

            if (
                typeof onProgress ===
                'function'
            ) {

                onProgress(
                    Math.round(
                        (
                            (
                                index + 1
                            ) /
                            newRows.length
                        ) *
                        100
                    )
                );
            }
        }

        return {
            successCount,
            errorCount,
            errors,
        };
    };


/* =========================================================
 * APP
 * ========================================================= */

const App =
    () => {

        const {
            useState,
            useMemo,
        } = React;

        const [downloadingTemplate, setDownloadingTemplate] = useState(false);

        const handleDownloadTemplate = async () => {
            setDownloadingTemplate(true);
            try {
                const XLSX = await loadXLSX();
                const worksheet = XLSX.utils.aoa_to_sheet([CONFIG.EXCEL_HEADERS]);
                worksheet['!cols'] = [{ wch: 45 }, { wch: 45 }, { wch: 15 }];
                const workbook = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(workbook, worksheet, 'Phan bo hang muc - khu vuc');
                XLSX.writeFile(workbook, 'mau-phan-bo-hang-muc-khu-vuc.xlsx');
            } catch (error) {
                console.error('Download template error:', error);
                message.error('Không thể tải file mẫu. Vui lòng thử lại.');
            } finally {
                setDownloadingTemplate(false);
            }
        };

        const [
            fileList,
            setFileList,
        ] =
            useState([]);

        const [
            rows,
            setRows,
        ] =
            useState([]);

        const [
            loading,
            setLoading,
        ] =
            useState(false);

        const [
            importing,
            setImporting,
        ] =
            useState(false);

        const [
            progress,
            setProgress,
        ] =
            useState(0);

        const [
            previewOpen,
            setPreviewOpen,
        ] =
            useState(false);

        const [
            importResult,
            setImportResult,
        ] =
            useState(null);

        /*
         * =====================================================
         * COUNTS
         * =====================================================
         */

        const counts =
            useMemo(
                () => {

                    return {

                        total:
                            rows.length,

                        newCount:
                            rows.filter(
                                (row) =>
                                    row.status ===
                                    'NEW'
                            ).length,

                        errorCount:
                            rows.filter(
                                (row) =>
                                    row.status ===
                                    'ERROR'
                            ).length,

                        duplicateCount:
                            rows.filter(
                                (row) =>
                                    row.status ===
                                    'DUPLICATE'
                            ).length,
                    };
                },
                [rows]
            );


        /* =====================================================
         * UPLOAD
         * ===================================================== */

        const handleBeforeUpload =
            async (file) => {

                try {

                    setLoading(
                        true
                    );

                    setRows([]);

                    setImportResult(
                        null
                    );

                    const excelRows =
                        await readExcelFile(
                            file
                        );

                    validateExcelHeaders(
                        excelRows
                    );

                    const validatedRows =
                        await validateRows(
                            excelRows
                        );

                    setRows(
                        validatedRows
                    );

                    setFileList([
                        {
                            uid:
                                file.uid ||
                                String(
                                    Date.now()
                                ),

                            name:
                                file.name,

                            status:
                                'done',

                            originFileObj:
                                file,
                        },
                    ]);

                    setPreviewOpen(
                        true
                    );

                    const errorCount =
                        validatedRows.filter(
                            (row) =>
                                row.status ===
                                'ERROR'
                        ).length;

                    if (
                        errorCount > 0
                    ) {

                        message.warning(
                            `Đã đọc ${validatedRows.length} dòng, có ${errorCount} dòng lỗi.`
                        );

                    } else {

                        message.success(
                            `Đã kiểm tra ${validatedRows.length} dòng.`
                        );
                    }

                } catch (error) {

                    console.error(
                        '[IMPORT] Excel error:',
                        error
                    );

                    message.error(
                        error?.message ||
                        'Không thể đọc file Excel.'
                    );

                } finally {

                    setLoading(
                        false
                    );
                }

                return false;
            };


        /* =====================================================
         * CLEAR
         * ===================================================== */

        const handleClear =
            () => {

                setFileList([]);

                setRows([]);

                setProgress(
                    0
                );

                setImportResult(
                    null
                );
            };


        /* =====================================================
         * IMPORT
         * ===================================================== */

        const handleImport =
            async () => {

                if (
                    rows.length === 0
                ) {

                    message.warning(
                        'Chưa có dữ liệu để import.'
                    );

                    return;
                }

                const errorCount =
                    rows.filter(
                        (row) =>
                            row.status ===
                            'ERROR'
                    ).length;

                if (
                    errorCount > 0
                ) {

                    message.error(
                        `Không thể import vì còn ${errorCount} dòng lỗi.`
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
                        'Không có dòng hợp lệ để import.'
                    );

                    return;
                }

                Modal.confirm({

                    title:
                        'Xác nhận import',

                    content:
                        `Bạn có chắc muốn import ${newRows.length} dòng dữ liệu?`,

                    okText:
                        'Import',

                    cancelText:
                        'Hủy',

                    onOk:
                        async () => {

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
                                        (
                                            value
                                        ) => {

                                            setProgress(
                                                value
                                            );
                                        }
                                    );

                                setImportResult(
                                    result
                                );

                                if (
                                    result.errorCount ===
                                    0
                                ) {

                                    message.success(
                                        `Import thành công ${result.successCount} dòng.`
                                    );

                                } else {

                                    message.warning(
                                        `Import thành công ${result.successCount} dòng, lỗi ${result.errorCount} dòng.`
                                    );
                                }

                                /*
                                 * Refresh resource hiện tại
                                 */

                                try {

                                    await ctx.resource?.refresh?.();

                                } catch (
                                refreshError
                                ) {

                                    console.warn(
                                        '[IMPORT] Refresh error:',
                                        refreshError
                                    );
                                }

                            } catch (error) {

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
                        },
                });
            };


        /* =====================================================
         * TABLE DATA
         * ===================================================== */

        const tableData =
            useMemo(
                () => {

                    return rows.map(
                        (
                            row,
                            index
                        ) => ({

                            ...row,

                            key:
                                `${row.excelRow}-${index}`,
                        })
                    );
                },
                [rows]
            );


        /* =====================================================
         * STATUS RENDER
         * ===================================================== */

        const renderStatus =
            (status) => {

                if (
                    status ===
                    'NEW'
                ) {

                    return (
                        <Tag
                            icon={
                                <CheckCircleOutlined />
                            }
                            color="success"
                        >
                            Hợp lệ
                        </Tag>
                    );
                }

                if (
                    status ===
                    'ERROR'
                ) {

                    return (
                        <Tag
                            color="error"
                        >
                            Lỗi
                        </Tag>
                    );
                }

                if (
                    status ===
                    'DUPLICATE'
                ) {

                    return (
                        <Tag
                            color="warning"
                        >
                            Trùng
                        </Tag>
                    );
                }

                return (
                    <Tag>
                        {status}
                    </Tag>
                );
            };


        /* =====================================================
         * TABLE COLUMNS
         * ===================================================== */

        const columns = [

            {
                title:
                    'Dòng Excel',

                dataIndex:
                    'excelRow',

                width:
                    90,

                align:
                    'center',
            },

            {
                title:
                    'Tên hạng mục',

                dataIndex:
                    'itemName',

                width:
                    320,

                render:
                    (value) => (
                        <Text>
                            {value}
                        </Text>
                    ),
            },

            {
                title:
                    'Dự án hạng mục',

                dataIndex:
                    'masterProjectName',

                width:
                    280,

                render:
                    (value) =>
                        value || '-',
            },

            {
                title:
                    'Khu vực',

                dataIndex:
                    'areaName',

                width:
                    280,

                render:
                    (value) => (
                        <Text>
                            {value}
                        </Text>
                    ),
            },

            {
                title:
                    'Dự án khu vực',

                dataIndex:
                    'areaProjectName',

                width:
                    280,

                render:
                    (value) =>
                        value || '-',
            },

            {
                title:
                    'Số lượng',

                dataIndex:
                    'quantity',

                width:
                    110,

                align:
                    'right',

                render:
                    (value) =>
                        value ?? '-',
            },

            {
                title:
                    'Còn lại',

                dataIndex:
                    'remainingQuantity',

                width:
                    110,

                align:
                    'right',

                render:
                    (value) =>
                        value ?? '-',
            },

            {
                title:
                    'Trạng thái',

                dataIndex:
                    'status',

                width:
                    110,

                align:
                    'center',

                render:
                    renderStatus,
            },

            {
                title:
                    'Thông báo',

                dataIndex:
                    'message',

                width:
                    450,

                render:
                    (value) => {

                        if (
                            !value
                        ) {

                            return (
                                <Text type="secondary">
                                    -
                                </Text>
                            );
                        }

                        return (
                            <Text
                                type="danger"
                            >
                                {value}
                            </Text>
                        );
                    },
            },
        ];


        /* =====================================================
         * RENDER
         * ===================================================== */

        return (
            <div
                style={{
                    width:
                        '100%',

                }}
            >

                <Card
                    title={
                        <Space>
                            <FileExcelOutlined />

                            <span>
                                Import phân bổ hạng mục - khu vực
                            </span>
                        </Space>
                    }
                    extra={
                        <Button
                            icon={<DownloadOutlined />}
                            loading={downloadingTemplate}
                            onClick={handleDownloadTemplate}
                        >
                            Tải mẫu
                        </Button>
                    }
                >

                    <Space
                        direction="vertical"
                        size={16}
                        style={{
                            width:
                                '100%',
                        }}
                    >

                        <Alert
                            type="info"
                            showIcon
                            message="Định dạng Excel"
                            description={
                                <div>
                                    File Excel phải có đúng các cột:
                                    <br />

                                    <b>
                                        Master data app/Tên hạng mục
                                    </b>

                                    {' - '}

                                    <b>
                                        Khu vực/Tên đầy đủ
                                    </b>

                                    {' - '}

                                    <b>
                                        Số lượng
                                    </b>

                                    <br />
                                    <br />

                                    Nếu một tên khu vực tồn tại ở nhiều dự án,
                                    hệ thống sẽ tự động chọn khu vực thuộc
                                    cùng dự án với hạng mục.
                                </div>
                            }
                        />

                        <Dragger
                            accept=".xlsx,.xls"
                            multiple={false}
                            maxCount={1}
                            fileList={fileList}
                            beforeUpload={
                                handleBeforeUpload
                            }
                            onRemove={() => {

                                handleClear();

                                return true;
                            }}
                            disabled={
                                loading ||
                                importing
                            }
                            style={{
                                padding:
                                    '20px',
                            }}
                        >

                            <p
                                className="ant-upload-drag-icon"
                            >
                                <InboxOutlined />
                            </p>

                            <p
                                className="ant-upload-text"
                            >
                                Kéo thả file Excel vào đây
                                hoặc click để chọn file
                            </p>

                            <p
                                className="ant-upload-hint"
                            >
                                Hệ thống sẽ tự động kiểm tra
                                hạng mục, khu vực, dự án và số lượng.
                            </p>

                        </Dragger>


                        {
                            loading && (
                                <Alert
                                    type="info"
                                    showIcon
                                    message={
                                        'Đang đọc và kiểm tra file Excel...'
                                    }
                                />
                            )
                        }


                        {
                            rows.length > 0 && (
                                <Card
                                    size="small"
                                >

                                    <Space
                                        wrap
                                    >

                                        <Tag>
                                            Tổng: {
                                                counts.total
                                            }
                                        </Tag>

                                        <Tag
                                            color="success"
                                        >
                                            Hợp lệ: {
                                                counts.newCount
                                            }
                                        </Tag>

                                        <Tag
                                            color="error"
                                        >
                                            Lỗi: {
                                                counts.errorCount
                                            }
                                        </Tag>

                                        <Tag
                                            color="warning"
                                        >
                                            Trùng: {
                                                counts.duplicateCount
                                            }
                                        </Tag>

                                    </Space>

                                </Card>
                            )
                        }


                        {
                            importing && (
                                <Alert
                                    type="info"
                                    showIcon
                                    message={
                                        `Đang import... ${progress}%`
                                    }
                                />
                            )
                        }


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
                                icon={
                                    <DeleteOutlined />
                                }
                                onClick={
                                    handleClear
                                }
                                disabled={
                                    importing &&
                                    loading
                                }
                            >
                                Xóa dữ liệu
                            </Button>

                            <Button
                                type="primary"
                                icon={
                                    <UploadOutlined />
                                }
                                onClick={
                                    handleImport
                                }
                                loading={
                                    importing
                                }
                                disabled={
                                    rows.length === 0 ||
                                    counts.errorCount > 0 ||
                                    counts.newCount === 0
                                }
                            >
                                Import
                            </Button>

                        </Flex>

                    </Space>

                </Card>


                {
                    importResult && (
                        <Card
                            title="Kết quả import"
                            size="small"
                            style={{
                                marginTop:
                                    '16px',
                            }}
                        >

                            <Space
                                wrap
                            >

                                <Tag
                                    color="success"
                                >
                                    Thành công: {
                                        importResult.successCount
                                    }
                                </Tag>

                                <Tag
                                    color="error"
                                >
                                    Thất bại: {
                                        importResult.errorCount
                                    }
                                </Tag>

                            </Space>


                            {
                                importResult.errors?.length > 0 && (

                                    <Table
                                        style={{
                                            marginTop:
                                                '12px',
                                        }}

                                        size="small"

                                        bordered

                                        pagination={{
                                            pageSize:
                                                10,
                                        }}

                                        dataSource={
                                            importResult.errors.map(
                                                (
                                                    item,
                                                    index
                                                ) => ({
                                                    ...item,

                                                    key:
                                                        index,
                                                })
                                            )
                                        }

                                        columns={[
                                            {
                                                title:
                                                    'Dòng Excel',

                                                dataIndex:
                                                    'excelRow',

                                                width:
                                                    100,
                                            },

                                            {
                                                title:
                                                    'Hạng mục',

                                                dataIndex:
                                                    'itemName',

                                                width:
                                                    300,
                                            },

                                            {
                                                title:
                                                    'Khu vực',

                                                dataIndex:
                                                    'areaName',

                                                width:
                                                    300,
                                            },

                                            {
                                                title:
                                                    'Lỗi',

                                                dataIndex:
                                                    'message',

                                                render:
                                                    (value) => (
                                                        <Text
                                                            type="danger"
                                                        >
                                                            {value}
                                                        </Text>
                                                    ),
                                            },
                                        ]}
                                    />

                                )
                            }

                        </Card>
                    )
                }


                <Modal
                    open={
                        previewOpen
                    }

                    onCancel={() => {

                        setPreviewOpen(
                            false
                        );
                    }}

                    title={
                        <Space>
                            <FileExcelOutlined />

                            <span>
                                Preview dữ liệu import
                            </span>
                        </Space>
                    }

                    width={
                        '95vw'
                    }

                    footer={
                        <Space>

                            <Button
                                onClick={() => {

                                    setPreviewOpen(
                                        false
                                    );
                                }}
                            >
                                Đóng
                            </Button>

                            <Button
                                type="primary"
                                icon={
                                    <UploadOutlined />
                                }
                                loading={
                                    importing
                                }
                                disabled={
                                    counts.errorCount > 0 ||
                                    counts.newCount === 0
                                }
                                onClick={
                                    handleImport
                                }
                            >
                                Import {
                                    counts.newCount
                                } dòng
                            </Button>

                        </Space>
                    }
                >

                    <Table
                        rowKey="key"

                        dataSource={
                            tableData
                        }

                        columns={
                            columns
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
