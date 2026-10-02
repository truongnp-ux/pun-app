const {
    React,
    antd,
    antdIcons,
    dayjs: ctxDayjs,
} = ctx.libs;

const {
    Table,
    Typography,
    message,
    Spin,
    Flex,
    Pagination,
    Empty,
    Button,
    Select,
} = antd;

const {
    ReloadOutlined,
} = antdIcons;

const {
    useState,
    useEffect,
    useMemo,
} = React;


// =========================================================
// COLLECTIONS
// =========================================================

const PROJECTS_COLLECTION =
    'PUN_Projects';

const ALLOCATED_AREAS_COLLECTION =
    'PUN_Allocated_Areas';

const MASTER_DATA_TYPES_COLLECTION =
    'PUN_Master_Data_Types';

const MASTER_DATA_PRODUCT_GROUPS_COLLECTION =
    'PUN_Master_Data_Product_Groups';


// =========================================================
// MASTER DATA PROGRESS COLLECTIONS
// =========================================================

// Master Data Đã Phân Bổ
const ALLOCATED_MASTER_DATA_COLLECTION =
    'PUN_Allocated_Master_Data_V2';

// Master Data Khai Đã Báo Thi Công
const CONSTRUCTION_DECLARATION_COLLECTION =
    'PUN_Master_Data_Construction_Declaration';


// =========================================================
// CONSTANTS
// =========================================================

const DEFAULT_PAGE_SIZE = 5;


// =========================================================
// HELPER
// =========================================================

const normalizeId = (
    value
) => {

    if (
        value === null ||
        value === undefined ||
        value === ''
    ) {
        return null;
    }

    return String(value);
};


// =========================================================
// APP
// =========================================================

const App = () => {

    // =====================================================
    // STATES
    // =====================================================

    const [
        expandedRowKeys,
        setExpandedRowKeys,
    ] = useState([]);

    const [
        projects,
        setProjects,
    ] = useState([]);

    const [
        loading,
        setLoading,
    ] = useState(false);

    const [
        currentPage,
        setCurrentPage,
    ] = useState(1);

    const [
        pageSize,
        setPageSize,
    ] = useState(
        DEFAULT_PAGE_SIZE
    );

    const [
        total,
        setTotal,
    ] = useState(0);


    // =====================================================
    // PROJECT SELECT
    // =====================================================

    const [
        selectedProjectId,
        setSelectedProjectId,
    ] = useState(null);

    const [
        projectOptions,
        setProjectOptions,
    ] = useState([]);

    const [
        projectSelectLoading,
        setProjectSelectLoading,
    ] = useState(false);


    // =====================================================
    // LOAD PROJECT OPTIONS
    //
    // Dùng riêng cho Select.
    //
    // Load toàn bộ project để Search.
    // =====================================================

    const loadProjectOptions = async () => {

        try {

            setProjectSelectLoading(true);

            const response =
                await ctx.request({
                    url:
                        `${PROJECTS_COLLECTION}:list`,
                    method:
                        'get',
                    params: {
                        page: 1,
                        pageSize: 10000,
                        sort: [
                            'id',
                        ],
                        fields: [
                            'id',
                            'Project_definition',
                            'Name',
                        ],
                    },
                });

            const data =
                Array.isArray(
                    response?.data?.data
                )
                    ? response.data.data
                    : [];

            setProjectOptions(
                data
            );

        } catch (error) {

            console.error(
                'Load project options error:',
                error
            );

            message.error(
                'Không thể tải danh sách dự án.'
            );

        } finally {

            setProjectSelectLoading(
                false
            );
        }
    };


    // =====================================================
    // PROJECT SELECT OPTIONS
    // =====================================================

    const projectSelectOptions =
        useMemo(
            () => {

                return [
                    {
                        value:
                            null,
                        label:
                            'Tất cả dự án',
                    },

                    ...projectOptions.map(
                        project => ({
                            value:
                                normalizeId(
                                    project?.id
                                ),

                            label:
                                `${project?.Project_definition || '-'} - ${project?.Name || '-'}`,

                            projectCode:
                                project?.Project_definition || '',

                            projectName:
                                project?.Name || '',
                        })
                    ),
                ];

            },
            [
                projectOptions,
            ]
        );


    // =====================================================
    // LOAD PROJECTS
    // =====================================================

    const loadProjects = async (
        page,
        limit,
        projectId = selectedProjectId
    ) => {

        const filter = {};

        // -------------------------------------------------
        // Nếu chọn một project
        // -------------------------------------------------

        if (
            projectId !== null &&
            projectId !== undefined &&
            projectId !== ''
        ) {

            filter.id =
                Number(projectId);
        }


        const response =
            await ctx.request({
                url:
                    `${PROJECTS_COLLECTION}:list`,
                method:
                    'get',
                params: {
                    page,
                    pageSize:
                        limit,
                    sort: [
                        'id',
                    ],
                    fields: [
                        'id',
                        'Project_definition',
                        'Name',
                    ],

                    ...(Object.keys(filter).length > 0
                        ? {
                            filter:
                                JSON.stringify(
                                    filter
                                ),
                        }
                        : {}),
                },
            });


        const responseData =
            response?.data || {};

        const data =
            Array.isArray(
                responseData?.data
            )
                ? responseData.data
                : [];

        const meta =
            responseData?.meta || {};

        const totalCount =
            Number(
                meta?.count ??
                meta?.total ??
                data.length
            );

        setTotal(
            Number.isNaN(totalCount)
                ? data.length
                : totalCount
        );

        return data;
    };


    // =====================================================
    // AUTO EXPAND PROJECT
    // =====================================================

    useEffect(
        () => {

            setExpandedRowKeys(
                projects.map(
                    project =>
                        project.id
                )
            );

        },
        [
            projects,
        ]
    );


    // =====================================================
    // LOAD ALLOCATED AREAS
    // =====================================================

    const loadAllocatedAreas = async (
        projectIds
    ) => {

        if (
            !projectIds ||
            projectIds.length === 0
        ) {
            return [];
        }

        const response =
            await ctx.request({
                url:
                    `${ALLOCATED_AREAS_COLLECTION}:list`,
                method:
                    'get',
                params: {
                    page: 1,
                    pageSize: 10000,
                    sort: [
                        'id',
                    ],
                    fields: [
                        'id',
                        'idArea',
                        'fullName',
                        'idMasterDataApp',
                        'idProject',
                    ],
                    filter:
                        JSON.stringify({
                            idProject: {
                                $in:
                                    projectIds,
                            },
                        }),
                },
            });

        const data =
            Array.isArray(
                response?.data?.data
            )
                ? response.data.data
                : [];

        return data;
    };


    // =====================================================
    // LOAD MASTER DATA TYPES
    // =====================================================

    const loadMasterDataTypes = async (
        projectIds
    ) => {

        if (
            !projectIds ||
            projectIds.length === 0
        ) {
            return [];
        }

        const response =
            await ctx.request({
                url:
                    `${MASTER_DATA_TYPES_COLLECTION}:list`,
                method:
                    'get',
                params: {
                    page: 1,
                    pageSize: 10000,
                    sort: [
                        'id',
                    ],
                    fields: [
                        'id',
                        'title',
                        'idProject',
                    ],
                    filter:
                        JSON.stringify({
                            idProject: {
                                $in:
                                    projectIds,
                            },
                        }),
                },
            });

        const data =
            Array.isArray(
                response?.data?.data
            )
                ? response.data.data
                : [];

        console.log(
            '[MASTER DATA TYPES]',
            data
        );

        return data;
    };


    // =====================================================
    // LOAD PRODUCT GROUPS THEO TỪNG TYPE
    // =====================================================

    const loadProductGroupsForType = async (
        typeId
    ) => {

        console.log(
            '[MASTER DATA PRODUCT GROUPS] typeId:',
            typeId
        );

        if (
            typeId === null ||
            typeId === undefined ||
            typeId === ''
        ) {
            return [];
        }

        try {

            const response =
                await ctx.request({
                    url:
                        `${MASTER_DATA_PRODUCT_GROUPS_COLLECTION}:list`,
                    method:
                        'get',
                    params: {
                        page: 1,
                        pageSize: 10000,
                        sort: [
                            'id',
                        ],
                        fields: [
                            'id',
                            'masterDataType',
                            'masterDataTypeId',
                            'masterDataProductGroup',
                            'masterDataProductGroupId',
                        ],
                        filter:
                            JSON.stringify({
                                masterDataTypeId:
                                    typeId,
                            }),
                    },
                });

            const data =
                Array.isArray(
                    response?.data?.data
                )
                    ? response.data.data
                    : [];

            console.log(
                `[PRODUCT GROUPS] Type ${typeId}:`,
                data
            );

            return data;

        } catch (error) {

            console.error(
                `Load Product Groups error - Type ${typeId}:`,
                error
            );

            return [];
        }
    };


    // =====================================================
    // REMOVE DUPLICATE PRODUCT GROUP
    // =====================================================

    const removeDuplicateProductGroups = (
        productGroups
    ) => {

        const result = [];

        const usedKeys =
            new Set();

        productGroups.forEach(
            productGroup => {

                const groupId =
                    productGroup
                        ?.masterDataProductGroupId;

                const groupName =
                    String(
                        productGroup
                            ?.masterDataProductGroup ||
                        ''
                    )
                        .trim();

                let key;

                if (
                    groupId !== null &&
                    groupId !== undefined &&
                    groupId !== ''
                ) {

                    key =
                        `id:${groupId}`;

                } else {

                    key =
                        `name:${groupName.toLowerCase()}`;
                }

                if (
                    usedKeys.has(key)
                ) {
                    return;
                }

                usedKeys.add(
                    key
                );

                result.push(
                    productGroup
                );
            }
        );

        return result;
    };


    // =====================================================
    // LOAD PRODUCT GROUPS CHO TOÀN BỘ TYPES
    // =====================================================

    const loadProductGroupsForTypes =
        async (
            types
        ) => {

            if (
                !types ||
                types.length === 0
            ) {
                return [];
            }

            const results =
                await Promise.all(
                    types.map(
                        async type => {

                            const typeId =
                                type?.id;

                            console.log(
                                '[TYPE ID]',
                                typeId
                            );

                            const productGroups =
                                await loadProductGroupsForType(
                                    typeId
                                );

                            const uniqueGroups =
                                removeDuplicateProductGroups(
                                    productGroups
                                );

                            return {
                                ...type,
                                productGroups:
                                    uniqueGroups,
                            };
                        }
                    )
                );

            return results;
        };


    // =====================================================
    // LOAD ALLOCATED MASTER DATA
    // =====================================================

    const loadAllocatedMasterData =
        async (
            projectIds
        ) => {

            if (
                !projectIds ||
                projectIds.length === 0
            ) {
                return [];
            }

            try {

                const response =
                    await ctx.request({
                        url:
                            `${ALLOCATED_MASTER_DATA_COLLECTION}:list`,
                        method:
                            'get',
                        params: {
                            page: 1,
                            pageSize: 10000,
                            sort: [
                                'ID',
                            ],
                            fields: [
                                'ID',
                                'idProject',
                                'masterDataType',
                                'idArea',
                                'masterDataTypeId',
                                'masterDataProductGroup',
                                'masterDataProductGroupId',
                            ],
                            filter:
                                JSON.stringify({
                                    idProject: {
                                        $in:
                                            projectIds,
                                    },
                                }),
                        },
                    });

                const data =
                    Array.isArray(
                        response?.data?.data
                    )
                        ? response.data.data
                        : [];

                console.log(
                    '[ALLOCATED MASTER DATA]',
                    data
                );

                return data;

            } catch (error) {

                console.error(
                    'Load Allocated Master Data error:',
                    error
                );

                return [];
            }
        };


    // =====================================================
    // LOAD CONSTRUCTION DECLARATION
    // =====================================================

    const loadConstructionDeclarations =
        async (
            projectIds
        ) => {

            if (
                !projectIds ||
                projectIds.length === 0
            ) {
                return [];
            }

            try {

                const response =
                    await ctx.request({
                        url:
                            `${CONSTRUCTION_DECLARATION_COLLECTION}:list`,
                        method:
                            'get',
                        params: {
                            page: 1,
                            pageSize: 10000,
                            sort: [
                                'id',
                            ],
                            fields: [
                                'id',
                                'idProject',
                                'idMasterData',
                                'masterDataType',
                                'idArea',
                                'masterDataTypeId',
                                'masterDataProductGroup',
                                'masterDataProductGroupId',
                            ],
                            filter:
                                JSON.stringify({
                                    idProject: {
                                        $in:
                                            projectIds,
                                    },
                                }),
                        },
                    });

                const data =
                    Array.isArray(
                        response?.data?.data
                    )
                        ? response.data.data
                        : [];

                console.log(
                    '[CONSTRUCTION DECLARATIONS]',
                    data
                );

                return data;

            } catch (error) {

                console.error(
                    'Load Construction Declaration error:',
                    error
                );

                return [];
            }
        };


    // =====================================================
    // BUILD PROGRESS MAP
    // =====================================================

    const buildProgressMap = (
        allocatedMasterData,
        constructionDeclarations
    ) => {

        const map = {};

        allocatedMasterData.forEach(
            record => {

                const projectId =
                    normalizeId(
                        record?.idProject
                    );

                const areaId =
                    normalizeId(
                        record?.idArea
                    );

                const typeId =
                    normalizeId(
                        record?.masterDataTypeId
                    );

                const productGroupId =
                    normalizeId(
                        record?.masterDataProductGroupId
                    );

                const masterDataId =
                    normalizeId(
                        record?.ID
                    );

                if (
                    !projectId ||
                    !areaId ||
                    !typeId ||
                    !productGroupId ||
                    !masterDataId
                ) {
                    return;
                }

                const key =
                    [
                        projectId,
                        areaId,
                        typeId,
                        productGroupId,
                    ].join('|');

                if (
                    !map[key]
                ) {
                    map[key] = {
                        allocatedIds:
                            new Set(),
                        declaredIds:
                            new Set(),
                    };
                }

                map[key]
                    .allocatedIds
                    .add(
                        masterDataId
                    );
            }
        );


        constructionDeclarations.forEach(
            record => {

                const projectId =
                    normalizeId(
                        record?.idProject
                    );

                const areaId =
                    normalizeId(
                        record?.idArea
                    );

                const typeId =
                    normalizeId(
                        record?.masterDataTypeId
                    );

                const productGroupId =
                    normalizeId(
                        record?.masterDataProductGroupId
                    );

                const masterDataId =
                    normalizeId(
                        record?.idMasterData
                    );

                if (
                    !projectId ||
                    !areaId ||
                    !typeId ||
                    !productGroupId ||
                    !masterDataId
                ) {
                    return;
                }

                const key =
                    [
                        projectId,
                        areaId,
                        typeId,
                        productGroupId,
                    ].join('|');

                if (
                    !map[key]
                ) {
                    map[key] = {
                        allocatedIds:
                            new Set(),
                        declaredIds:
                            new Set(),
                    };
                }

                map[key]
                    .declaredIds
                    .add(
                        masterDataId
                    );
            }
        );

        return map;
    };


    // =====================================================
    // GET PROGRESS PERCENTAGE
    // =====================================================

    const getProgressPercentage = (
        progressMap,
        projectId,
        areaId,
        typeId,
        productGroupId
    ) => {

        const normalizedProjectId =
            normalizeId(
                projectId
            );

        const normalizedAreaId =
            normalizeId(
                areaId
            );

        const normalizedTypeId =
            normalizeId(
                typeId
            );

        const normalizedProductGroupId =
            normalizeId(
                productGroupId
            );

        if (
            !normalizedProjectId ||
            !normalizedAreaId ||
            !normalizedTypeId ||
            !normalizedProductGroupId
        ) {
            return 0;
        }

        const key =
            [
                normalizedProjectId,
                normalizedAreaId,
                normalizedTypeId,
                normalizedProductGroupId,
            ].join('|');

        const item =
            progressMap[key];

        if (!item) {
            return 0;
        }

        const allocated =
            item
                ?.allocatedIds
                ?.size ||
            0;

        const declared =
            item
                ?.declaredIds
                ?.size ||
            0;

        if (
            allocated <= 0
        ) {
            return 0;
        }

        const percentage =
            (
                declared /
                allocated
            ) * 100;

        return Math.min(
            100,
            Math.max(
                0,
                percentage
            )
        );
    };


    // =========================================================
    // GET TYPE TOTAL PERCENTAGE
    //
    // Tổng của một Master Data Type tại một Khu vực
    // = trung bình tiến độ của các Product Group thuộc Type
    // =========================================================

    const getTypeTotalPercentage = (
        progressMap,
        projectId,
        areaId,
        typeId,
        productGroups
    ) => {
        const normalizedProjectId =
            normalizeId(projectId);

        const normalizedAreaId =
            normalizeId(areaId);

        const normalizedTypeId =
            normalizeId(typeId);

        if (
            !normalizedProjectId ||
            !normalizedAreaId ||
            !normalizedTypeId
        ) {
            return 0;
        }

        const groups = Array.isArray(productGroups)
            ? productGroups
            : [];

        if (groups.length === 0) {
            return 0;
        }

        let totalPercentage = 0;
        let validGroupCount = 0;

        groups.forEach(
            productGroup => {

                const groupId =
                    productGroup?.masterDataProductGroupId ||
                    productGroup?.id;

                const normalizedProductGroupId =
                    normalizeId(groupId);

                if (!normalizedProductGroupId) {
                    return;
                }

                const key = [
                    normalizedProjectId,
                    normalizedAreaId,
                    normalizedTypeId,
                    normalizedProductGroupId,
                ].join('|');

                const item =
                    progressMap[key];

                // -------------------------------------------------
                // Không có dữ liệu phân bổ
                // => Product Group vẫn được tính 0%
                // -------------------------------------------------
                if (!item) {
                    totalPercentage += 0;
                    validGroupCount += 1;
                    return;
                }

                const allocated =
                    item?.allocatedIds?.size || 0;

                const declared =
                    item?.declaredIds?.size || 0;

                let percentage = 0;

                if (allocated > 0) {
                    percentage =
                        (declared / allocated) * 100;
                }

                percentage = Math.min(
                    100,
                    Math.max(
                        0,
                        percentage
                    )
                );

                totalPercentage += percentage;
                validGroupCount += 1;
            }
        );

        if (validGroupCount === 0) {
            return 0;
        }

        // -------------------------------------------------------
        // Trung bình cộng của các Product Group
        // -------------------------------------------------------

        const percentage =
            totalPercentage /
            validGroupCount;

        return Math.min(
            100,
            Math.max(
                0,
                percentage
            )
        );
    };


    // =====================================================
    // FORMAT PERCENTAGE
    // =====================================================

    const formatPercentage = (
        value
    ) => {

        const number =
            Number(value) || 0;

        if (
            number === 0
        ) {
            return '0%';
        }

        if (
            number >= 100
        ) {
            return '100%';
        }

        if (
            Number.isInteger(number)
        ) {
            return `${number}%`;
        }

        return `${number.toFixed(2)}%`;
    };


    // =====================================================
    // LOAD ALL DATA
    // =====================================================

    const loadData = async (
        page = currentPage,
        limit = pageSize,
        projectId = selectedProjectId
    ) => {

        try {

            setLoading(true);


            // =================================================
            // 1. LOAD PROJECTS
            // =================================================

            const projectList =
                await loadProjects(
                    page,
                    limit,
                    projectId
                );


            if (
                projectList.length === 0
            ) {

                setProjects([]);

                return;
            }


            // =================================================
            // PROJECT IDS
            // =================================================

            const projectIds =
                projectList
                    .map(
                        project =>
                            Number(
                                project?.id
                            )
                    )
                    .filter(
                        id =>
                            !Number.isNaN(id)
                    );


            // =================================================
            // 2. LOAD DATA SONG SONG
            // =================================================

            const [
                allocatedAreas,
                types,
                allocatedMasterData,
                constructionDeclarations,
            ] = await Promise.all([

                loadAllocatedAreas(
                    projectIds
                ),

                loadMasterDataTypes(
                    projectIds
                ),

                loadAllocatedMasterData(
                    projectIds
                ),

                loadConstructionDeclarations(
                    projectIds
                ),
            ]);


            // =================================================
            // 3. LOAD PRODUCT GROUP
            // =================================================

            const typesWithProductGroups =
                await loadProductGroupsForTypes(
                    types
                );


            // =================================================
            // 4. BUILD PROGRESS MAP
            // =================================================

            const progressMap =
                buildProgressMap(
                    allocatedMasterData,
                    constructionDeclarations
                );


            // =================================================
            // 5. GROUP AREAS BY PROJECT
            // =================================================

            const areasByProject =
                {};

            allocatedAreas.forEach(
                area => {

                    const projectId =
                        normalizeId(
                            area?.idProject
                        );

                    if (!projectId) {
                        return;
                    }

                    if (
                        !areasByProject[
                        projectId
                        ]
                    ) {

                        areasByProject[
                            projectId
                        ] = [];
                    }

                    areasByProject[
                        projectId
                    ].push(
                        area
                    );
                }
            );


            // =================================================
            // 6. GROUP TYPES BY PROJECT
            // =================================================

            const typesByProject =
                {};

            typesWithProductGroups.forEach(
                type => {

                    const projectId =
                        normalizeId(
                            type?.idProject
                        );

                    if (!projectId) {
                        return;
                    }

                    if (
                        !typesByProject[
                        projectId
                        ]
                    ) {

                        typesByProject[
                            projectId
                        ] = [];
                    }

                    typesByProject[
                        projectId
                    ].push(
                        type
                    );
                }
            );


            // =================================================
            // 7. MERGE PROJECT
            // =================================================

            const mergedProjects =
                projectList.map(
                    project => {

                        const projectId =
                            normalizeId(
                                project?.id
                            );

                        return {

                            ...project,

                            allocatedAreas:
                                areasByProject[
                                projectId
                                ] || [],

                            masterDataTypes:
                                typesByProject[
                                projectId
                                ] || [],

                            progressMap,

                        };
                    }
                );


            setProjects(
                mergedProjects
            );

        } catch (error) {

            console.error(
                'Load data error:',
                error
            );

            message.error(
                'Không thể tải dữ liệu.'
            );

            setProjects([]);

        } finally {

            setLoading(false);
        }
    };


    // =====================================================
    // INITIAL LOAD
    // =====================================================

    useEffect(
        () => {

            loadProjectOptions();

            loadData(
                1,
                DEFAULT_PAGE_SIZE,
                null
            );

        },
        []
    );


    // =====================================================
    // HANDLE PROJECT SELECT
    // =====================================================

    const handleProjectChange = async (
        value
    ) => {

        const normalizedValue =
            value === null ||
                value === undefined ||
                value === ''
                ? null
                : normalizeId(value);

        setSelectedProjectId(
            normalizedValue
        );

        setCurrentPage(1);

        setExpandedRowKeys([]);

        await loadData(
            1,
            pageSize,
            normalizedValue
        );
    };


    // =====================================================
    // RELOAD
    // =====================================================

    const handleReload =
        async () => {

            await loadProjectOptions();

            await loadData(
                currentPage,
                pageSize,
                selectedProjectId
            );
        };


    // =====================================================
    // PAGINATION
    // =====================================================

    const handlePaginationChange =
        async (
            page,
            newPageSize
        ) => {

            let nextPage =
                page;

            if (
                newPageSize !==
                pageSize
            ) {

                nextPage = 1;
            }

            setCurrentPage(
                nextPage
            );

            setPageSize(
                newPageSize
            );

            await loadData(
                nextPage,
                newPageSize,
                selectedProjectId
            );
        };


    // =========================================================
    // BUILD CHILD COLUMNS
    // =========================================================

    const buildChildColumns = (
        projectRecord
    ) => {

        const columns = [

            // =================================================
            // KHU VỰC
            // =================================================

            {
                title:
                    'Khu Vực',

                dataIndex:
                    'fullName',

                key:
                    'fullName',

                width:
                    300,

                onCell:
                    () => ({
                        style: {
                            minWidth:
                                300,

                            maxWidth:
                                300,
                        },
                    }),

                fixed:
                    'left',

                render:
                    (value, areaRecord) => {

                        // =================================================
                        // DÒNG TỔNG
                        // =================================================
                        if (
                            areaRecord?.isTotalRow
                        ) {

                            const areas =
                                Array.isArray(
                                    projectRecord?.allocatedAreas
                                )
                                    ? projectRecord.allocatedAreas
                                    : [];

                            const projectTypes =
                                Array.isArray(
                                    projectRecord?.masterDataTypes
                                )
                                    ? projectRecord.masterDataTypes
                                    : [];

                            if (
                                areas.length === 0 ||
                                projectTypes.length === 0
                            ) {
                                return (
                                    <Typography.Text
                                        strong
                                    >
                                        Tổng: 0%
                                    </Typography.Text>
                                );
                            }

                            let totalPercentage = 0;
                            let typeCount = 0;

                            // ---------------------------------------------
                            // Tính Tổng của từng Master Data Type
                            // sau đó lấy trung bình các Type
                            // ---------------------------------------------

                            projectTypes.forEach(
                                type => {

                                    const typeId =
                                        normalizeId(
                                            type?.id
                                        );

                                    if (!typeId) {
                                        return;
                                    }

                                    const productGroups =
                                        Array.isArray(
                                            type?.productGroups
                                        )
                                            ? type.productGroups
                                            : [];

                                    let typePercentage = 0;

                                    // -----------------------------------------
                                    // Tổng của Type =
                                    // trung bình Tổng của tất cả Khu vực
                                    // -----------------------------------------

                                    areas.forEach(
                                        area => {

                                            typePercentage +=
                                                getTypeTotalPercentage(
                                                    progressMap,
                                                    projectRecord?.id,
                                                    area?.idArea,
                                                    typeId,
                                                    productGroups
                                                );
                                        }
                                    );

                                    typePercentage =
                                        typePercentage /
                                        areas.length;

                                    totalPercentage +=
                                        typePercentage;

                                    typeCount += 1;
                                }
                            );

                            // ---------------------------------------------
                            // Trung bình Tổng của các Master Data Type
                            // ---------------------------------------------

                            const averageTotal =
                                typeCount > 0
                                    ? totalPercentage /
                                    typeCount
                                    : 0;

                            return (
                                <Typography.Text
                                    strong
                                    style={{
                                        color: '#01e759ff',
                                    }}
                                >
                                    {
                                        `Tổng: ${formatPercentage(
                                            averageTotal
                                        )}`
                                    }
                                </Typography.Text>
                            );
                        }

                        // =================================================
                        // DÒNG KHU VỰC
                        // =================================================

                        return (
                            <Typography.Text
                                strong
                            >
                                {
                                    value ||
                                    '-'
                                }
                            </Typography.Text>
                        );
                    },
            },
        ];

        const projectTypes =
            Array.isArray(
                projectRecord?.masterDataTypes
            )
                ? projectRecord.masterDataTypes
                : [];

        const progressMap =
            projectRecord?.progressMap ||
            {};

        // =====================================================
        // MASTER DATA TYPES
        // =====================================================

        projectTypes.forEach(
            type => {

                const typeId =
                    normalizeId(
                        type?.id
                    );

                if (!typeId) {
                    return;
                }

                const productGroups =
                    Array.isArray(
                        type?.productGroups
                    )
                        ? type.productGroups
                        : [];



                // =================================================
                // PUSH MASTER DATA TYPE COLUMN
                // =================================================

                columns.push({

                    title:
                        type?.title ||
                        `Type #${typeId}`,

                    key:
                        `master_data_type_${typeId}`,

                    align:
                        'center',

                    render:
                        (
                            _,
                            areaRecord
                        ) => {

                            // =============================================
                            // DÒNG TỔNG CUỐI BẢNG
                            //
                            // = Trung bình cộng cột Tổng
                            //   của tất cả Khu vực
                            // =============================================

                            if (
                                areaRecord?.isTotalRow
                            ) {

                                const areas =
                                    Array.isArray(
                                        projectRecord?.allocatedAreas
                                    )
                                        ? projectRecord.allocatedAreas
                                        : [];

                                if (
                                    areas.length === 0
                                ) {
                                    return (
                                        <Typography.Text
                                            strong
                                            style={{
                                                color: '#2759c3ff',
                                            }}
                                        >
                                            0%
                                        </Typography.Text>
                                    );
                                }

                                let totalPercentage = 0;

                                areas.forEach(
                                    area => {

                                        totalPercentage +=
                                            getTypeTotalPercentage(
                                                progressMap,
                                                projectRecord?.id,
                                                area?.idArea,
                                                typeId,
                                                productGroups
                                            );
                                    }
                                );

                                // -----------------------------------------
                                // TRUNG BÌNH CỘNG CỦA CÁC KHU VỰC
                                // -----------------------------------------

                                const averagePercentage =
                                    totalPercentage /
                                    areas.length;

                                return (
                                    <Typography.Text
                                        strong
                                        style={{
                                            color: averagePercentage >= 100 ? '#01e759ff' : '#2759c3ff',
                                        }}
                                    >
                                        {
                                            formatPercentage(
                                                averagePercentage
                                            )
                                        }
                                    </Typography.Text>
                                );
                            }

                            // =============================================
                            // DÒNG KHU VỰC
                            // =============================================

                            const percentage =
                                getTypeTotalPercentage(
                                    progressMap,
                                    projectRecord?.id,
                                    areaRecord?.idArea,
                                    typeId,
                                    productGroups
                                );

                            return (
                                <Typography.Text
                                    strong={
                                        percentage >= 100
                                    }
                                    style={{
                                        color: percentage >= 100 ? '#01e759ff' : '#2759c3ff',
                                    }}
                                >
                                    {
                                        formatPercentage(
                                            percentage
                                        )
                                    }
                                </Typography.Text>
                            );
                        },
                });
            }
        );



        projectTypes.forEach(
            type => {

                const typeId =
                    normalizeId(
                        type?.id
                    );

                if (!typeId) {
                    return;
                }

                const productGroups =
                    Array.isArray(
                        type?.productGroups
                    )
                        ? type.productGroups
                        : [];

                // =================================================
                // PRODUCT GROUP COLUMNS
                // =================================================

                const children =
                    productGroups.map(
                        productGroup => {

                            const groupId =
                                normalizeId(
                                    productGroup
                                        ?.masterDataProductGroupId ||
                                    productGroup
                                        ?.id
                                );

                            const groupName =
                                String(
                                    productGroup
                                        ?.masterDataProductGroup ||
                                    ''
                                )
                                    .trim();

                            return {

                                title:
                                    groupName ||
                                    `Product Group #${groupId}`,

                                key:
                                    `product_group_${typeId}_${groupId}`,

                                align:
                                    'center',

                                render:
                                    (
                                        _,
                                        areaRecord
                                    ) => {

                                        // -----------------------------------------
                                        // DÒNG TỔNG
                                        //
                                        // Product Group không hiển thị giá trị
                                        // ở dòng Tổng.
                                        // -----------------------------------------

                                        if (
                                            areaRecord?.isTotalRow
                                        ) {
                                            return null;
                                        }

                                        // -----------------------------------------
                                        // DÒNG KHU VỰC
                                        // -----------------------------------------

                                        const percentage =
                                            getProgressPercentage(
                                                progressMap,
                                                projectRecord?.id,
                                                areaRecord?.idArea,
                                                typeId,
                                                groupId
                                            );

                                        return (
                                            <Typography.Text
                                                strong={
                                                    percentage >= 100
                                                }
                                            >
                                                {
                                                    formatPercentage(
                                                        percentage
                                                    )
                                                }
                                            </Typography.Text>
                                        );
                                    },
                            };
                        }
                    );


                // =================================================
                // PUSH MASTER DATA TYPE COLUMN
                // =================================================

                columns.push({

                    title:
                        type?.title ||
                        `Type #${typeId}`,

                    key:
                        `master_data_type_${typeId}`,

                    align:
                        'center',

                    children: children,
                });
            }
        );

        return columns;
    };


    // =====================================================
    // CALCULATE CHILD TABLE WIDTH
    // =====================================================

    const getChildTableWidth = (
        projectRecord
    ) => {

        const projectTypes =
            Array.isArray(
                projectRecord?.masterDataTypes
            )
                ? projectRecord.masterDataTypes
                : [];

        const AREA_COLUMN_WIDTH =
            300;

        const PRODUCT_GROUP_WIDTH =
            180;

        const TOTAL_COLUMN_WIDTH =
            180;

        let width =
            AREA_COLUMN_WIDTH;


        projectTypes.forEach(
            type => {

                const productGroups =
                    Array.isArray(
                        type?.productGroups
                    )
                        ? type.productGroups
                        : [];

                if (
                    productGroups.length > 0
                ) {

                    width +=
                        productGroups.length *
                        PRODUCT_GROUP_WIDTH;

                    width +=
                        TOTAL_COLUMN_WIDTH;

                } else {

                    width +=
                        TOTAL_COLUMN_WIDTH;
                }

            }
        );


        return width;
    };


    // =====================================================
    // PARENT TABLE COLUMNS
    // =====================================================

    const parentColumns =
        useMemo(
            () => [

                {
                    title:
                        'Mã dự án',

                    dataIndex:
                        'Project_definition',

                    key:
                        'Project_definition',

                    width:
                        100,

                    fixed:
                        'left',

                    render:
                        value => (
                            <Typography.Text
                                strong
                            >
                                {
                                    value ||
                                    '-'
                                }
                            </Typography.Text>
                        ),
                },


                {
                    title:
                        'Tên dự án',

                    dataIndex:
                        'Name',

                    key:
                        'Name',

                    width:
                        700,

                    fixed:
                        'left',

                    render:
                        value => (
                            <Typography.Text
                                strong
                            >
                                {
                                    value ||
                                    '-'
                                }
                            </Typography.Text>
                        ),
                },

            ],
            []
        );


    // =====================================================
    // RENDER
    // =====================================================

    return (

        <div
            style={{
                width:
                    '100%',
            }}
        >

            {/* ================================================= */}
            {/* HEADER */}
            {/* ================================================= */}

            <Flex
                justify="space-between"
                align="center"
                style={{
                    marginBottom:
                        16,
                }}
            >

                <div>

                    <Typography.Title
                        level={4}
                        style={{
                            margin:
                                0,
                        }}
                    >
                        Khối lượng công việc theo dự án
                    </Typography.Title>

                </div>


                {/* ================================================= */}
                {/* RIGHT HEADER */}
                {/* ================================================= */}

                <Flex
                    gap={8}
                    align="center"
                >

                    {/* ============================================= */}
                    {/* SELECT PROJECT */}
                    {/* ============================================= */}

                    <Select
                        value={
                            selectedProjectId
                        }

                        options={
                            projectSelectOptions
                        }

                        loading={
                            projectSelectLoading
                        }

                        showSearch

                        allowClear

                        placeholder="Chọn dự án"

                        style={{
                            width:
                                420,
                        }}

                        optionFilterProp="label"

                        filterOption={
                            (
                                input,
                                option
                            ) => {

                                const search =
                                    String(
                                        input || ''
                                    )
                                        .toLowerCase()
                                        .trim();

                                if (!search) {
                                    return true;
                                }

                                const projectCode =
                                    String(
                                        option?.projectCode ||
                                        ''
                                    )
                                        .toLowerCase();

                                const projectName =
                                    String(
                                        option?.projectName ||
                                        ''
                                    )
                                        .toLowerCase();

                                const label =
                                    String(
                                        option?.label ||
                                        ''
                                    )
                                        .toLowerCase();

                                return (
                                    projectCode.includes(
                                        search
                                    ) ||
                                    projectName.includes(
                                        search
                                    ) ||
                                    label.includes(
                                        search
                                    )
                                );
                            }
                        }

                        onChange={
                            handleProjectChange
                        }

                        notFoundContent={
                            projectSelectLoading
                                ? (
                                    <Spin
                                        size="small"
                                    />
                                )
                                : (
                                    'Không tìm thấy dự án'
                                )
                        }
                    />


                    {/* ============================================= */}
                    {/* RELOAD */}
                    {/* ============================================= */}

                    <Button
                        icon={
                            <ReloadOutlined />
                        }

                        loading={
                            loading
                        }

                        onClick={
                            handleReload
                        }
                    >
                        Làm mới trang
                    </Button>

                </Flex>

            </Flex>


            {/* ================================================= */}
            {/* TABLE CHA */}
            {/* ================================================= */}

            <Table
                rowKey="id"

                bordered

                size="middle"

                loading={
                    loading
                }

                columns={
                    parentColumns
                }

                dataSource={
                    projects
                }

                pagination={
                    false
                }


                // =================================================
                // EXPANDABLE
                // =================================================

                expandable={{

                    expandedRowKeys:
                        expandedRowKeys,

                    onExpandedRowsChange:
                        keys => {

                            setExpandedRowKeys(
                                keys
                            );

                        },

                    rowExpandable:
                        () => true,


                    // ---------------------------------------------
                    // TABLE CON
                    // ---------------------------------------------

                    expandedRowRender:
                        record => {

                            const areas =
                                Array.isArray(
                                    record?.allocatedAreas
                                )
                                    ? record.allocatedAreas
                                    : [];


                            if (
                                areas.length === 0
                            ) {

                                return (

                                    <Empty
                                        image={
                                            Empty.PRESENTED_IMAGE_SIMPLE
                                        }

                                        description={
                                            'Dự án chưa có khu vực được phân bổ.'
                                        }

                                        style={{
                                            margin:
                                                '12px 0',
                                        }}
                                    />

                                );
                            }


                            const childColumns =
                                buildChildColumns(
                                    record
                                );

                            // =================================================
                            // TOTAL ROW
                            // =================================================

                            const totalRow = {
                                id:
                                    `total_${record?.id}`,

                                isTotalRow:
                                    true,
                            };
                            return (

                                <Table
                                    rowKey="id"

                                    columns={
                                        childColumns
                                    }

                                    dataSource={[
                                        ...areas,
                                        totalRow,
                                    ]}

                                    pagination={
                                        false
                                    }

                                    size="small"

                                    bordered

                                    tableLayout="fixed"

                                    scroll={{
                                        x:
                                            getChildTableWidth(
                                                record
                                            ),
                                    }}
                                />

                            );
                        },

                }}


                scroll={{
                    x:
                        320,
                }}

            />


            {/* ================================================= */}
            {/* PAGINATION */}
            {/* ================================================= */}

            {
                total > 0 && (

                    <Flex
                        justify="end"
                        style={{
                            marginTop:
                                16,
                        }}
                    >

                        <Pagination
                            current={
                                currentPage
                            }

                            pageSize={
                                pageSize
                            }

                            total={
                                total
                            }

                            showSizeChanger

                            pageSizeOptions={[
                                10,
                                20,
                                50,
                                100,
                            ]}

                            showTotal={
                                total =>
                                    `Tổng ${total} dự án`
                            }

                            onChange={
                                handlePaginationChange
                            }

                        />

                    </Flex>

                )
            }

        </div>

    );
};


// =========================================================
// RENDER
// =========================================================

ctx.render(
    <App />
);
