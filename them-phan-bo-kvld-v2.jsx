
const {
    React,
    antd,
    antdIcons,
} = ctx.libs;


const {
    Form,
    Button,
    Typography,
    Input,
    InputNumber,
    Select,
    message,
    Modal,
    Tag,
    Table,
    Card,
    Flex,
} = antd;


const {
    DeleteOutlined,
    SaveOutlined,
    EditOutlined,
    CopyOutlined,
} = antdIcons;


const {
    useState,
    useEffect,
    useRef,
} = React;


// =========================================================
// CONFIG
// =========================================================

const PROJECT_COLLECTION =
    'MD_Project';

const MASTER_DATA_COLLECTION =
    'PUN_Master_Data_App';

const AREA_COLLECTION =
    'PUN_Areas';

const MAPPING_COLLECTION =
    'PUN_BOQ_Area_Mapping';


// =========================================================
// CONFIG LOAD
// =========================================================

const SEARCH_LIMIT =
    500;

const SEARCH_DEBOUNCE =
    300;


// =========================================================
// APP
// =========================================================

const App = () => {

    const [form] = Form.useForm();


    // =====================================================
    // PROJECTS
    // =====================================================

    const [
        projects,
        setProjects,
    ] = useState([]);


    // =====================================================
    // MASTER DATA
    // =====================================================

    const [
        masterData,
        setMasterData,
    ] = useState([]);


    // =====================================================
    // AREAS
    // =====================================================

    const [
        areas,
        setAreas,
    ] = useState([]);


    // =====================================================
    // SELECTED PROJECT
    // =====================================================

    const [
        selectedProjectId,
        setSelectedProjectId,
    ] = useState(null);


    // =====================================================
    // PROJECT CODE
    // =====================================================

    const [
        selectedProjectCode,
        setSelectedProjectCode,
    ] = useState(null);


    // =====================================================
    // SELECTED MASTER DATA
    // =====================================================

    const [
        selectedMasterData,
        setSelectedMasterData,
    ] = useState(null);


    // =====================================================
    // TEMP MASTER DATA
    // =====================================================

    const [
        tempSelectedMasterData,
        setTempSelectedMasterData,
    ] = useState(null);


    // =====================================================
    // MASTER DATA MODAL
    // =====================================================

    const [
        masterDataModalOpen,
        setMasterDataModalOpen,
    ] = useState(false);


    const [
        masterDataModalError,
        setMasterDataModalError,
    ] = useState('');


    // =====================================================
    // ROWS
    // =====================================================

    const createEmptyRow = (
        quantityMD = 1
    ) => {

        return {

            key:
                `${Date.now()}-${Math.random()}`,

            idArea:
                null,

            quantity:
                quantityMD,

        };

    };


    const [
        rows,
        setRows,
    ] = useState([
        createEmptyRow(),
    ]);

    useEffect(() => {
        form.setFieldsValue({
            rows: Object.fromEntries(rows.map((row) => [row.key, {
                idArea: row.idArea,
                quantity: row.quantity,
            }])),
        });
    }, [form, rows]);


    // =====================================================
    // LOADING
    // =====================================================

    const [
        loadingProjects,
        setLoadingProjects,
    ] = useState(false);


    const [
        loadingMasterData,
        setLoadingMasterData,
    ] = useState(false);


    const [
        loadingAreas,
        setLoadingAreas,
    ] = useState(false);


    const [
        saving,
        setSaving,
    ] = useState(false);


    // =====================================================
    // VALIDATION ERRORS
    // =====================================================

    const [
        errors,
        setErrors,
    ] = useState({});


    // =====================================================
    // SEARCH TIMERS
    // =====================================================

    const projectSearchTimer =
        useRef(null);


    const masterDataSearchTimer =
        useRef(null);


    const areaSearchTimer =
        useRef(null);


    // =====================================================
    // LOAD PROJECTS
    // =====================================================

    const loadProjects = async (
        search = ''
    ) => {

        try {

            setLoadingProjects(
                true
            );


            const params = {

                page:
                    1,

                pageSize:
                    SEARCH_LIMIT,

                fields: [

                    'id',

                    'Project_definition',

                    'Name',

                ],

                sort: [
                    '-id',
                ],

            };


            const keyword =
                String(
                    search || ''
                ).trim();


            if (
                keyword !== ''
            ) {

                params.filter =
                    JSON.stringify({

                        $or: [

                            {

                                Project_definition: {

                                    $ilike:
                                        `%${keyword}%`,

                                },

                            },

                            {

                                Name: {

                                    $ilike:
                                        `%${keyword}%`,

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


            setProjects(

                Array.isArray(
                    data
                )
                    ? data
                    : []

            );


        } catch (error) {

            console.error(
                'Load Projects error:',
                error
            );


            message.error(
                error?.response?.data?.message ||
                'Không thể tải danh sách Dự án.'
            );

        } finally {

            setLoadingProjects(
                false
            );

        }

    };


    // =====================================================
    // LOAD MASTER DATA
    //
    // Lấy Hạng mục theo:
    //
    // parentId = null
    // projectCode = Project_definition
    // =====================================================

    const loadMasterData = async (
        projectCode,
        search = ''
    ) => {

        if (
            !projectCode
        ) {

            setMasterData([]);

            return;

        }


        try {

            setLoadingMasterData(
                true
            );


            const filter = {

                $and: [

                    {

                        parentId: {

                            $eq:
                                null,

                        },

                    },

                    {

                        projectCode: {

                            $eq:
                                projectCode,

                        },

                    },

                    { totalQuantityV2: { $gt: 0 } },
                    { remainingQuantityV2: { $gt: 0 } }

                ],

            };


            const keyword =
                String(
                    search || ''
                ).trim();


            if (
                keyword !== ''
            ) {

                filter.$and.push({

                    title: {

                        $ilike:
                            `%${keyword}%`,

                    },

                });

            }


            const params = {

                page:
                    1,

                pageSize:
                    SEARCH_LIMIT,

                fields: [

                    'id',

                    'title',

                    'sourceType',

                    'itemCode',

                    'itemName',

                    'plantCode',

                    'boqCode',

                    'parentId',

                    'projectCode',

                    'quantity',

                    'totalQuantityV2',

                    'installedQuantityV2',

                    'remainingQuantityV2',

                    'boqLine',

                    'boqCategory',

                    'area',

                    'unit',
                    'idProductGroupIPO'

                ],
                appends: [
                    'prodGroup',
                    'productGroupIPO'
                ],

                filter:
                    JSON.stringify(
                        filter
                    ),

            };


            const response =
                await ctx.request({

                    url:
                        `${MASTER_DATA_COLLECTION}:list`,

                    method:
                        'get',

                    params,

                });


            const data =
                response?.data?.data ||
                [];


            setMasterData(

                Array.isArray(
                    data
                )
                    ? data
                    : []

            );


        } catch (error) {

            console.error(
                'Load Master Data error:',
                error
            );


            message.error(
                error?.response?.data?.message ||
                'Không thể tải danh sách Hạng mục.'
            );

        } finally {

            setLoadingMasterData(
                false
            );

        }

    };


    // =====================================================
    // LOAD AREAS
    //
    // Chỉ load các Khu vực chưa được khai báo
    // với Hạng mục đang chọn
    // =====================================================

    const loadAreas = async (
        projectId,
        search = '',
        masterDataId = selectedMasterData
    ) => {

        if (
            projectId === null ||
            projectId === undefined ||
            projectId === ''
        ) {

            setAreas([]);

            return;

        }


        try {

            setLoadingAreas(
                true
            );


            // =============================================
            // LOAD AREAS THEO PROJECT
            // =============================================

            const areaFilter = {

                $and: [

                    {

                        f_IDProject: {

                            $includes:
                                String(
                                    projectId
                                ),

                        },

                    },

                ],

            };


            const keyword =
                String(
                    search || ''
                ).trim();


            if (
                keyword !== ''
            ) {

                areaFilter.$and.push({

                    fullName: {

                        $ilike:
                            `%${keyword}%`,

                    },

                });

            }


            const areaResponse =
                await ctx.request({

                    url:
                        `${AREA_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            SEARCH_LIMIT,

                        fields: [

                            'id',

                            'fullName',

                            'f_IDProject',

                        ],

                        filter:
                            JSON.stringify(
                                areaFilter
                            ),

                    },

                });


            const areaData =
                areaResponse?.data?.data ||
                [];

            setAreas(
                Array.isArray(
                    areaData
                )
                    ? areaData
                    : []
            );

        } catch (error) {

            console.error(
                'Load Areas error:',
                error
            );


            message.error(
                error?.response?.data?.message ||
                'Không thể tải danh sách Khu vực.'
            );

        } finally {

            setLoadingAreas(
                false
            );

        }

    };


    // =====================================================
    // INITIAL LOAD
    // =====================================================

    useEffect(() => {

        loadProjects();


        return () => {

            if (
                projectSearchTimer.current
            ) {

                clearTimeout(
                    projectSearchTimer.current
                );

            }


            if (
                masterDataSearchTimer.current
            ) {

                clearTimeout(
                    masterDataSearchTimer.current
                );

            }


            if (
                areaSearchTimer.current
            ) {

                clearTimeout(
                    areaSearchTimer.current
                );

            }

        };

    }, []);


    // =====================================================
    // PROJECT SEARCH
    // =====================================================

    const handleProjectSearch = (
        value
    ) => {

        if (
            projectSearchTimer.current
        ) {

            clearTimeout(
                projectSearchTimer.current
            );

        }


        projectSearchTimer.current =
            setTimeout(() => {

                loadProjects(
                    value
                );

            }, SEARCH_DEBOUNCE);

    };


    // =====================================================
    // MASTER DATA SEARCH
    // =====================================================

    const handleMasterDataSearch = (
        value
    ) => {

        if (
            masterDataSearchTimer.current
        ) {

            clearTimeout(
                masterDataSearchTimer.current
            );

        }


        masterDataSearchTimer.current =
            setTimeout(() => {

                loadMasterData(
                    selectedProjectCode,
                    value
                );

            }, SEARCH_DEBOUNCE);

    };


    // =====================================================
    // AREA SEARCH
    // =====================================================

    const handleAreaSearch = (
        value
    ) => {

        if (
            areaSearchTimer.current
        ) {

            clearTimeout(
                areaSearchTimer.current
            );

        }


        areaSearchTimer.current =
            setTimeout(() => {

                loadAreas(
                    selectedProjectId,
                    value,
                    selectedMasterData
                );

            }, SEARCH_DEBOUNCE);

    };


    // =====================================================
    // CHANGE PROJECT
    // =====================================================

    const handleProjectChange = async (
        value
    ) => {

        form.setFieldsValue({ masterDataId: null, rows: {} });

        setSelectedProjectId(
            value
        );


        setSelectedProjectCode(
            null
        );


        setSelectedMasterData(
            null
        );


        setTempSelectedMasterData(
            null
        );


        setMasterData([]);

        setAreas([]);


        setRows([
            createEmptyRow(),
        ]);


        setErrors({});


        setMasterDataModalError(
            ''
        );


        if (
            value === null ||
            value === undefined ||
            value === ''
        ) {

            setMasterDataModalOpen(
                false
            );

            return;

        }


        const project =
            projects.find(
                item =>
                    String(
                        item.id
                    ) ===
                    String(
                        value
                    )
            );


        if (
            !project
        ) {

            message.error(
                'Không tìm thấy thông tin Dự án.'
            );

            return;

        }


        const projectCode =
            project.Project_definition;


        if (
            !projectCode
        ) {

            message.warning(
                'Dự án chưa có Mã dự án.'
            );

            return;

        }


        setSelectedProjectCode(
            projectCode
        );


        await Promise.all([

            loadMasterData(
                projectCode
            ),

            loadAreas(
                value
            ),

        ]);


        setMasterDataModalOpen(
            true
        );

    };


    // =====================================================
    // OPEN MASTER DATA MODAL
    // =====================================================

    const handleOpenMasterDataModal = () => {

        if (
            !selectedProjectId ||
            !selectedProjectCode
        ) {

            message.warning(
                'Vui lòng chọn Dự án trước.'
            );

            return;

        }


        setTempSelectedMasterData(
            selectedMasterData
        );


        setMasterDataModalError(
            ''
        );


        setMasterDataModalOpen(
            true
        );


        loadMasterData(
            selectedProjectCode
        );

    };


    // =====================================================
    // CLOSE MASTER DATA MODAL
    // =====================================================

    const handleCloseMasterDataModal = () => {

        setTempSelectedMasterData(
            selectedMasterData
        );


        setMasterDataModalError(
            ''
        );


        setMasterDataModalOpen(
            false
        );

    };


    // =====================================================
    // CONFIRM MASTER DATA
    // =====================================================

    const handleConfirmMasterData = () => {

        if (
            tempSelectedMasterData === null ||
            tempSelectedMasterData === undefined
        ) {

            setMasterDataModalError(
                'Vui lòng chọn Hạng mục.'
            );

            return;

        }


        const hasChanged =
            String(
                selectedMasterData
            ) !==
            String(
                tempSelectedMasterData
            );


        setSelectedMasterData(
            tempSelectedMasterData
        );

        form.setFieldsValue({ masterDataId: tempSelectedMasterData });


        setMasterDataModalError(
            ''
        );


        setMasterDataModalOpen(
            false
        );


        setErrors(
            prev => {

                const next = {
                    ...prev,
                };


                delete next.masterData;


                return next;

            }
        );


        if (
            hasChanged
        ) {

            const selectedItem =
                masterData.find(
                    item =>
                        String(
                            item.id
                        ) ===
                        String(
                            tempSelectedMasterData
                        )
                );


            const remaining =
                Number(
                    selectedItem?.remainingQuantityV2
                ) || 0;


            setRows([

                createEmptyRow(
                    remaining > 0
                        ? remaining
                        : 1
                ),

            ]);


            loadAreas(
                selectedProjectId,
                '',
                tempSelectedMasterData
            );

        }

    };


    // =====================================================
    // ADD ROW
    // =====================================================

    const handleAddRow = (
        quantityMD = 1
    ) => {

        setRows(
            prev => [

                ...prev,

                createEmptyRow(
                    quantityMD
                ),

            ]
        );

    };


    // =====================================================
    // DELETE ROW
    // =====================================================

    const handleDeleteRow = (
        key
    ) => {

        if (
            rows.length <= 1
        ) {

            message.warning(
                'Phải có ít nhất một dòng.'
            );

            return;

        }


        setRows(
            prev =>

                prev.filter(
                    row =>
                        row.key !== key
                )

        );


        setErrors(
            prev => {

                const next = {
                    ...prev,
                };


                delete next[
                    key
                ];


                return next;

            }
        );

    };


    // =====================================================
    // DUPLICATE ROW
    // =====================================================

    const handleDuplicateRow = (key) => {

        const sourceRow = rows.find((row) => row.key === key);
        if (!sourceRow) return;

        setRows((prev) => {
            const sourceIndex = prev.findIndex((row) => row.key === key);
            if (sourceIndex < 0) return prev;

            const duplicate = {
                ...sourceRow,
                key: `${Date.now()}-${Math.random()}`,
            };
            const next = [...prev];
            next.splice(sourceIndex + 1, 0, duplicate);
            return next;
        });

        setErrors((prev) => {
            const next = { ...prev };
            delete next[key];
            delete next.totalQuantity;
            return next;
        });
    };


    // =====================================================
    // UPDATE ROW
    // =====================================================

    const updateRow = (
        key,
        field,
        value
    ) => {

        setRows(
            prev =>

                prev.map(
                    row => {

                        if (
                            row.key !== key
                        ) {

                            return row;

                        }


                        return {

                            ...row,

                            [field]:
                                value,

                        };

                    }
                )

        );


        setErrors(
            prev => {

                const next = {
                    ...prev,
                };


                if (
                    next[key]
                ) {

                    delete next[
                        key
                    ];

                }


                delete next.totalQuantity;


                return next;

            }
        );

    };


    // =====================================================
    // SELECTED MASTER DATA
    // =====================================================

    const getSelectedMasterData = () => {

        if (
            selectedMasterData === null ||
            selectedMasterData === undefined
        ) {

            return null;

        }


        return (
            masterData.find(
                record =>
                    String(
                        record.id
                    ) ===
                    String(
                        selectedMasterData
                    )
            ) || null
        );

    };


    const selectedMasterDataRecord =
        getSelectedMasterData();


    const plantCode =
        selectedMasterDataRecord?.plantCode ||
        '-';


    const boqCode =
        selectedMasterDataRecord?.boqCode ||
        '-';


    const sourceType =
        selectedMasterDataRecord?.sourceType;


    const quantityMD =
        Number(
            selectedMasterDataRecord?.totalQuantityV2
        ) || 0;


    const installedQuantityV2 =
        Number(
            selectedMasterDataRecord?.installedQuantityV2
        ) || 0;


    const remainingQuantityV2 =
        Math.max(
            0,
            Number(
                selectedMasterDataRecord?.remainingQuantityV2
            ) || 0
        );


    // =====================================================
    // CURRENT FORM TOTAL
    //
    // Tổng số lượng đang nhập trong Modal
    // =====================================================

    const currentFormTotalQuantity =
        rows.reduce(
            (
                total,
                row
            ) => {

                return (
                    total +
                    (
                        Number(
                            row.quantity
                        ) || 0
                    )
                );

            },
            0
        );


    const currentFormRemainingQuantity =
        Math.max(
            0,
            remainingQuantityV2 -
            currentFormTotalQuantity
        );


    // =====================================================
    // GET PROJECT LABEL
    // =====================================================

    const getProjectLabel = (
        project
    ) => {

        const code =
            project?.Project_definition ||
            '';


        const name =
            project?.Name ||
            '';


        if (
            code &&
            name
        ) {

            return (
                `${code} - ${name}`
            );

        }


        return (
            code ||
            name ||
            String(
                project?.id || ''
            )
        );

    };


    // =====================================================
    // GET MASTER DATA LABEL
    // =====================================================

    const getMasterDataLabel = () => {

        if (
            selectedMasterData === null ||
            selectedMasterData === undefined
        ) {

            return '';

        }


        const item =
            masterData.find(
                record =>
                    String(
                        record.id
                    ) ===
                    String(
                        selectedMasterData
                    )
            );


        if (!item) {

            return '';

        }


        return (
            `${item?.itemName || item?.title || ''}${item?.itemCode ? ` (${item.itemCode})` : ''}`
        );

    };


    // =====================================================
    // VALIDATE
    // =====================================================

    const validateForm = () => {

        const newErrors = {};

        let valid = true;


        // =================================================
        // PROJECT REQUIRED
        // =================================================

        if (
            selectedProjectId === null ||
            selectedProjectId === undefined ||
            selectedProjectId === ''
        ) {

            newErrors.project =
                'Vui lòng chọn Dự án.';

            valid = false;

        }


        // =================================================
        // MASTER DATA REQUIRED
        // =================================================

        if (
            selectedMasterData === null ||
            selectedMasterData === undefined ||
            selectedMasterData === ''
        ) {

            newErrors.masterData =
                'Vui lòng chọn Hạng mục.';

            valid = false;

        }


        // =================================================
        // REMAINING QUANTITY
        // =================================================

        if (
            selectedMasterDataRecord &&
            remainingQuantityV2 <= 0
        ) {

            newErrors.totalQuantity =
                'Hạng mục đã được phân bổ đủ số lượng.';

            valid = false;

        }


        // =================================================
        // TOTAL QUANTITY
        //
        // Chỉ được phân bổ trong phần còn lại
        // =================================================

        const totalQuantity =
            rows.reduce(
                (
                    acc,
                    row
                ) => {

                    return (
                        acc +
                        (
                            Number(
                                row.quantity
                            ) || 0
                        )
                    );

                },
                0
            );


        if (
            totalQuantity >
            remainingQuantityV2
        ) {

            newErrors.totalQuantity =
                `Tổng số lượng phân bổ (${totalQuantity}) không được vượt quá số lượng còn lại (${remainingQuantityV2}).`;

            valid = false;

        }


        // =================================================
        // DUPLICATE AREA
        // =================================================

        const selectedAreas =
            {};


        rows.forEach(
            row => {

                const rowErrors =
                    {};


                // =========================================
                // AREA REQUIRED
                // =========================================

                if (
                    row.idArea === null ||
                    row.idArea === undefined ||
                    row.idArea === ''
                ) {

                    rowErrors.idArea =
                        'Vui lòng chọn Khu vực.';

                    valid = false;

                } else {

                    const areaId =
                        String(
                            row.idArea
                        );


                    if (
                        selectedAreas[
                        areaId
                        ]
                    ) {

                        rowErrors.idArea =
                            'Khu vực này đã được chọn.';

                        valid = false;


                        const previousRowKey =
                            selectedAreas[
                            areaId
                            ];


                        newErrors[
                            previousRowKey
                        ] = {

                            ...(
                                newErrors[
                                previousRowKey
                                ] || {}
                            ),

                            idArea:
                                'Khu vực này đã được chọn.',

                        };

                    } else {

                        selectedAreas[
                            areaId
                        ] =
                            row.key;

                    }

                }


                // =========================================
                // QUANTITY REQUIRED
                // =========================================

                if (
                    row.quantity === null ||
                    row.quantity === undefined ||
                    row.quantity === ''
                ) {

                    rowErrors.quantity =
                        'Vui lòng nhập Số lượng.';

                    valid = false;

                } else {

                    const quantity =
                        Number(
                            row.quantity
                        );


                    if (
                        Number.isNaN(
                            quantity
                        )
                    ) {

                        rowErrors.quantity =
                            'Số lượng phải là số.';

                        valid = false;

                    } else if (
                        quantity <= 0
                    ) {

                        rowErrors.quantity =
                            'Số lượng phải lớn hơn 0.';

                        valid = false;

                    } else if (
                        quantity >
                        remainingQuantityV2
                    ) {

                        rowErrors.quantity =
                            `Số lượng không được vượt quá số lượng còn lại (${remainingQuantityV2}).`;

                        valid = false;

                    }

                }


                if (
                    Object.keys(
                        rowErrors
                    ).length > 0
                ) {

                    newErrors[
                        row.key
                    ] = {

                        ...(
                            newErrors[
                            row.key
                            ] || {}
                        ),

                        ...rowErrors,

                    };

                }

            }
        );


        setErrors(
            newErrors
        );


        return valid;

    };


    // =====================================================
    // CHECK MAPPING EXISTS
    // =====================================================

    const checkMappingExists = async (
        idMasterDataApp,
        idArea
    ) => {

        const filter = {

            $and: [

                {

                    idMasterDataApp: {

                        $eq:
                            idMasterDataApp,

                    },

                },

                {

                    idArea: {

                        $eq:
                            idArea,

                    },

                },

            ],

        };


        const response =
            await ctx.request({

                url:
                    `${MAPPING_COLLECTION}:list`,

                method:
                    'get',

                params: {

                    page:
                        1,

                    pageSize:
                        1,

                    fields: [

                        'id',

                    ],

                    filter:
                        JSON.stringify(
                            filter
                        ),

                },

            });


        const data =
            response?.data?.data ||
            [];


        return (
            Array.isArray(
                data
            ) &&
            data.length > 0
        );

    };


    // =====================================================
    // CHECK EXISTING MAPPINGS
    // =====================================================

    const checkExistingMappings =
        async () => {

            const duplicateErrors =
                {};

            let hasDuplicate =
                false;


            for (
                const row of rows
            ) {

                const exists =
                    await checkMappingExists(
                        selectedMasterData,
                        row.idArea
                    );


                if (
                    exists
                ) {

                    hasDuplicate =
                        true;


                    duplicateErrors[
                        row.key
                    ] = {

                        idArea:
                            'Hạng mục và Khu vực này đã tồn tại.',

                    };

                }

            }


            if (
                hasDuplicate
            ) {

                setErrors(
                    prev => ({

                        ...prev,

                        ...duplicateErrors,

                    })
                );

            }


            return !hasDuplicate;

        };

    // =====================================================
    // SAVE
    // =====================================================

    const handleSave = async () => {

        const valid =
            validateForm();


        if (
            !valid
        ) {

            message.warning(
                'Vui lòng kiểm tra các trường bắt buộc.'
            );

            return;

        }


        if (
            !selectedMasterDataRecord
        ) {

            message.error(
                'Không tìm thấy thông tin Hạng mục.'
            );

            return;

        }


        try {

            setSaving(
                true
            );


            // =================================================
            // CHECK EXISTING
            // =================================================

            // const noDuplicate =
            //     await checkExistingMappings();


            // if (
            //     !noDuplicate
            // ) {

            //     message.warning(
            //         'Một số Hạng mục và Khu vực đã tồn tại.'
            //     );

            //     return;

            // }


            // =================================================
            // TÍNH TỔNG PHÂN BỔ MỚI
            // =================================================

            const totalNewQuantity =
                rows.reduce(
                    (
                        total,
                        row
                    ) => {

                        return (
                            total +
                            Number(
                                row.quantity
                            )
                        );

                    },
                    0
                );


            // =================================================
            // KIỂM TRA LẠI REMAINING
            // =================================================

            const currentRemainingQuantity =
                Number(
                    selectedMasterDataRecord?.remainingQuantityV2
                ) || 0;


            if (
                totalNewQuantity >
                currentRemainingQuantity
            ) {

                message.error(
                    `Số lượng phân bổ (${totalNewQuantity}) vượt quá số lượng còn lại (${currentRemainingQuantity}).`
                );

                return;

            }


            // =================================================
            // KIỂM TRA MASTER
            // =================================================

            const currentAllocatedQuantity =
                Number(
                    selectedMasterDataRecord?.installedQuantityV2
                ) || 0;


            const masterQuantity =
                Number(
                    selectedMasterDataRecord?.totalQuantityV2
                ) || 0;


            const newAllocatedQuantity =
                currentAllocatedQuantity +
                totalNewQuantity;


            const newRemainingQuantity =
                masterQuantity -
                newAllocatedQuantity;


            if (
                newAllocatedQuantity >
                masterQuantity
            ) {

                message.error(
                    'Tổng số lượng phân bổ không được vượt quá số lượng của Hạng mục.'
                );

                return;

            }


            // =================================================
            // CREATE MAPPING RECORDS
            // =================================================

            for (
                const row of rows
            ) {

                await ctx.request({

                    url:
                        `${MAPPING_COLLECTION}:create`,

                    method:
                        'post',

                    data: {

                        idMasterDataApp:
                            selectedMasterData,

                        idArea:
                            row.idArea,

                        quantity:
                            Number(
                                row.quantity
                            ),

                    },

                });

            }

            // =================================================
            // SUCCESS
            // =================================================

            message.success(
                `Đã phân bổ thành công ${totalNewQuantity} ${selectedMasterDataRecord?.unit || ''}.`
            );


            setRows([
                createEmptyRow(
                    Math.max(
                        1,
                        Math.max(
                            0,
                            newRemainingQuantity
                        )
                    )
                ),
            ]);


            setErrors({});


            ctx.view.close();


        } catch (error) {

            console.error(
                'Save error:',
                error
            );


            message.error(
                error?.response?.data?.message ||
                error?.message ||
                'Lưu dữ liệu thất bại.'
            );

        } finally {

            setSaving(
                false
            );

        }

    };


    // =====================================================
    // MASTER DATA TABLE COLUMNS
    // =====================================================

    const masterDataColumns = [

        {

            title:
                'STT',

            key:
                'index',

            width:
                70,

            align:
                'center',

            fixed:
                'left',

            render: (
                value,
                record,
                index
            ) => {

                return (
                    index + 1
                );

            },

        },

        {

            title:
                'Tên hạng mục',

            dataIndex:
                'itemName',

            key:
                'itemName',

            width:
                300,

            fixed:
                'left',

            render: (
                value
            ) => {

                if (!value) {

                    return '-';

                }

                return (

                    <Typography.Text
                        strong
                    >

                        {
                            value
                        }

                    </Typography.Text>

                );

            },

        },

        {

            title:
                'Loại BOQ',

            dataIndex:
                'boqCategory',

            key:
                'boqCategory',

            width:
                140,

            ellipsis:
                true,

            render: (
                value
            ) => {

                return (
                    value || '-'
                );

            },

        },

        {

            title:
                'Nhóm sản phẩm',

            dataIndex:
                'prodGroup',

            key:
                'prodGroup',

            width:
                160,

            render: (
                value,
                record
            ) => {
                const productGroupName = record?.sourceType === 'MD_IPO' && !!record?.idProductGroupIPO ? record?.productGroupIPO?.name : value?.name;

                return (
                    productGroupName
                );

            },

        },
        {

            title:
                'Số lượng gốc',

            dataIndex:
                'quantity',

            key:
                'quantity',

            width:
                100,

            align:
                'right',

            render: (
                value,
                record
            ) => {

                if (
                    value === null ||
                    value === undefined
                ) {

                    return '-';

                }

                return <Typography.Text>{`${Number(
                    value
                ).toFixed(2)} ${record.unit}`} </Typography.Text>;

            },

        },
        {

            title:
                'Số lượng vật tư',

            dataIndex:
                'totalQuantityV2',

            key:
                'totalQuantityV2',

            width:
                120,

            align:
                'right',

            render: (
                value,
                record
            ) => {

                if (
                    value === null ||
                    value === undefined
                ) {

                    return 0;

                }

                return <Typography.Text>{`${Number(
                    value
                ).toFixed(2)} ${record.unit}`} </Typography.Text>;

            },

        },

        {

            title:
                'Đã phân bổ',

            dataIndex:
                'installedQuantityV2',

            key:
                'installedQuantityV2',

            width:
                110,

            align:
                'right',

            render: (
                value, record
            ) => {

                return <Typography.Text>{`${Number(
                    value || 0
                ).toFixed(2)} ${record.unit}`} </Typography.Text>;

            },

        },

        {

            title:
                'Còn lại',

            dataIndex:
                'remainingQuantityV2',

            key:
                'remainingQuantityV2',

            width:
                110,

            align:
                'right',

            render: (
                value, record
            ) => {

                const quantity =
                    Number(
                        value || 0
                    );


                return (

                    <Typography.Text
                        strong
                        type={
                            quantity <= 0
                                ? 'success'
                                : undefined
                        }
                    >

                        {`${Number(
                            value
                        ).toFixed(2)} ${record.unit}`} </Typography.Text>

                );

            },

        },

        // {

        //     title:
        //         'Nguồn dữ liệu',

        //     dataIndex:
        //         'sourceType',

        //     key:
        //         'sourceType',

        //     width:
        //         140,

        //     ellipsis:
        //         true,

        //     render: (
        //         value
        //     ) => {

        //         const isIPO =
        //             value === 'MD_IPO';


        //         return (

        //             <Tag
        //                 color={
        //                     isIPO
        //                         ? 'green'
        //                         : 'blue'
        //                 }
        //             >

        //                 {
        //                     isIPO
        //                         ? 'IPO'
        //                         : 'Report BOQ'
        //                 }

        //             </Tag>

        //         );

        //     },

        // },

    ];


    // =====================================================
    // RENDER
    // =====================================================

    return (

        <Form form={form} layout="vertical" onFinish={handleSave}>

            <Form.Item name="masterDataId" hidden>
                <Input />
            </Form.Item>


            {/* =================================================
                DỰ ÁN
            ================================================= */}

            <div>

                <Typography.Text
                    strong
                >

                    <span
                        style={{
                            color:
                                '#ff4d4f',
                        }}
                    >
                        *
                    </span>

                    {' '}

                    Dự án

                </Typography.Text>


                <Form.Item
                    name="projectId"
                    rules={[{ required: true, message: 'Vui lòng chọn Dự án.' }]}
                    style={{ marginBottom: 0 }}
                >
                    <Select

                        style={{

                            width:
                                '100%',

                            marginTop:
                                8,

                        }}

                        placeholder=
                        "Chọn Dự án"

                        showSearch

                        allowClear

                        filterOption={
                            false
                        }

                        loading={
                            loadingProjects
                        }

                        status={
                            errors.project
                                ? 'error'
                                : undefined
                        }

                        onSearch={
                            handleProjectSearch
                        }

                        onChange={
                            handleProjectChange
                        }

                        options={

                            projects.map(
                                project => ({

                                    value:
                                        project.id,

                                    label:
                                        getProjectLabel(
                                            project
                                        ),

                                })
                            )

                        }

                    />
                </Form.Item>


                {errors.project && (

                    <Typography.Text
                        type="danger"
                    >

                        {
                            errors.project
                        }

                    </Typography.Text>

                )}

            </div>


            {/* =================================================
                HẠNG MỤC
            ================================================= */}

            <div
                style={{

                    marginTop:
                        16,

                }}
            >

                <Typography.Text
                    strong
                >

                    <span
                        style={{
                            color:
                                '#ff4d4f',
                        }}
                    >
                        *
                    </span>

                    {' '}

                    Hạng mục

                </Typography.Text>


                <div
                    style={{

                        display:
                            'flex',

                        gap:
                            8,

                        marginTop:
                            8,

                    }}
                >

                    <Input

                        readOnly

                        value={
                            getMasterDataLabel()
                        }

                        placeholder=
                        "Chọn Hạng mục"

                        status={
                            errors.masterData
                                ? 'error'
                                : undefined
                        }

                        onClick={
                            handleOpenMasterDataModal
                        }

                        style={{
                            cursor:
                                'pointer',
                        }}

                    />


                    <Button

                        icon={
                            <EditOutlined />
                        }

                        disabled={
                            !selectedProjectId
                        }

                        onClick={
                            handleOpenMasterDataModal
                        }

                    >

                        Chọn

                    </Button>

                </div>


                {errors.masterData && (

                    <Typography.Text
                        type="danger"
                    >

                        {
                            errors.masterData
                        }

                    </Typography.Text>

                )}

            </div>


            {/* =================================================
                THÔNG TIN HẠNG MỤC
            ================================================= */}

            {selectedMasterDataRecord && (

                <Card

                    size="small"

                    style={{

                        marginTop:
                            12,

                        backgroundColor:
                            '#f7f7f7',

                    }}

                >

                    <Flex

                        align="center"

                        justify="space-between"

                        gap={
                            48
                        }

                        wrap

                    >


                        {/* SỐ LƯỢNG GỐC */}

                        <Flex
                            vertical
                            gap={2}
                        >

                            <Typography.Text
                                type="secondary"
                            >

                                Số lượng(hạng mục)

                            </Typography.Text>


                            <Typography.Text
                                strong
                            >

                                {
                                    `${quantityMD} ${selectedMasterDataRecord?.unit || ''}`
                                }

                            </Typography.Text>

                        </Flex>


                        {/* ĐÃ PHÂN BỔ */}

                        <Flex
                            vertical
                            gap={2}
                        >

                            <Typography.Text
                                type="secondary"
                            >

                                Đã phân bổ

                            </Typography.Text>


                            <Typography.Text
                                strong
                            >

                                {
                                    `${installedQuantityV2} ${selectedMasterDataRecord?.unit || ''}`
                                }

                            </Typography.Text>

                        </Flex>


                        {/* CÒN LẠI */}

                        <Flex
                            vertical
                            gap={2}
                        >

                            <Typography.Text
                                type="secondary"
                            >

                                Còn lại

                            </Typography.Text>


                            <Typography.Text
                                strong
                                type={
                                    remainingQuantityV2 <= 0
                                        ? 'success'
                                        : undefined
                                }
                            >

                                {
                                    `${remainingQuantityV2} ${selectedMasterDataRecord?.unit || ''}`
                                }

                            </Typography.Text>

                        </Flex>

                    </Flex>

                </Card>

            )}


            {/* =================================================
                KHU VỰC
            ================================================= */}

            {selectedMasterData && (

                <div
                    style={{

                        marginTop:
                            24,

                    }}
                >

                    <Card
                        size="small"
                    >

                        {/* =====================================
                            SUMMARY
                        ===================================== */}

                        <div
                            style={{

                                display:
                                    'flex',

                                justifyContent:
                                    'space-between',

                                alignItems:
                                    'center',

                                marginBottom:
                                    16,

                                padding:
                                    '10px 12px',

                                background:
                                    '#fafafa',

                                border:
                                    '1px solid #f0f0f0',

                                borderRadius:
                                    6,

                            }}
                        >

                            <Typography.Text
                                type="secondary"
                            >

                                Đang phân bổ:

                                {' '}

                                {
                                    currentFormTotalQuantity
                                }

                            </Typography.Text>


                            <Typography.Text
                                type={
                                    currentFormRemainingQuantity <= 0
                                        ? 'success'
                                        : undefined
                                }
                            >

                                Còn sau khi nhập:

                                {' '}

                                {
                                    currentFormRemainingQuantity
                                }

                            </Typography.Text>

                        </div>


                        <Table
                            size="small"
                            bordered
                            rowKey="key"
                            dataSource={rows}
                            pagination={false}
                            columns={[
                                {
                                    title: 'STT',
                                    key: 'index',
                                    width: 70,
                                    align: 'center',
                                    render: (_, __, index) => index + 1,
                                },
                                {
                                    title: <><Typography.Text type="danger">*</Typography.Text> Khu vực</>,
                                    key: 'idArea',
                                    render: (_, row) => {
                                        const rowError = errors[row.key] || {};
                                        return (
                                            <>
                                                <Form.Item
                                                    name={['rows', row.key, 'idArea']}
                                                    style={{ marginBottom: 0 }}
                                                >
                                                    <Select
                                                        style={{ width: '100%' }}
                                                        placeholder="Chọn Khu vực"
                                                        showSearch
                                                        allowClear
                                                        filterOption={false}
                                                        loading={loadingAreas}
                                                        value={row.idArea}
                                                        status={rowError.idArea ? 'error' : undefined}
                                                        onSearch={handleAreaSearch}
                                                        onChange={(value) => updateRow(row.key, 'idArea', value)}
                                                        options={areas.map((area) => ({ value: area.id, label: area.fullName }))}
                                                    />
                                                </Form.Item>
                                                {rowError.idArea && <Typography.Text type="danger">{rowError.idArea}</Typography.Text>}
                                            </>
                                        );
                                    },
                                },
                                {
                                    title: <><Typography.Text type="danger">*</Typography.Text> Số lượng</>,
                                    key: 'quantity',
                                    width: 220,
                                    render: (_, row) => {
                                        const rowError = errors[row.key] || {};
                                        return (
                                            <>
                                                <Form.Item
                                                    name={['rows', row.key, 'quantity']}
                                                    style={{ marginBottom: 0 }}
                                                >
                                                    <InputNumber
                                                        style={{ width: '100%' }}
                                                        min={1}
                                                        placeholder="Nhập số lượng"
                                                        value={row.quantity}
                                                        status={rowError.quantity ? 'error' : undefined}
                                                        onChange={(value) => updateRow(row.key, 'quantity', value)}
                                                    />
                                                </Form.Item>
                                                {rowError.quantity && <Typography.Text type="danger">{rowError.quantity}</Typography.Text>}
                                            </>
                                        );
                                    },
                                },
                                {
                                    title: 'Thao tác',
                                    key: 'actions',
                                    width: 90,
                                    align: 'center',
                                    render: (_, row) => (
                                        <Flex gap={2} justify="center">
                                            <Button
                                                danger
                                                type="text"
                                                icon={<DeleteOutlined />}
                                                title="Xoá dòng"
                                                onClick={() => handleDeleteRow(row.key)}
                                            />
                                            <Button
                                                type="text"
                                                icon={<CopyOutlined />}
                                                title="Nhân bản dòng"
                                                onClick={() => handleDuplicateRow(row.key)}
                                            />
                                        </Flex>
                                    ),
                                },
                            ]}
                        />

                        {errors.totalQuantity && (

                            <Typography.Text
                                type="danger"
                                style={{
                                    display:
                                        'block',
                                    marginTop:
                                        8,
                                }}
                            >

                                {
                                    errors.totalQuantity
                                }

                            </Typography.Text>

                        )}


                        {/* =====================================
                            ADD ROW
                        ===================================== */}

                        <div
                            style={{
                                marginTop:
                                    16,
                            }}
                        >

                            <Button

                                type="dashed"

                                block

                                disabled={
                                    currentFormRemainingQuantity <= 0
                                }

                                onClick={
                                    () => {

                                        if (
                                            currentFormRemainingQuantity <= 0
                                        ) {

                                            message.error(
                                                'Đã đủ số lượng phân bổ.'
                                            );

                                            return;

                                        }


                                        handleAddRow(
                                            currentFormRemainingQuantity
                                        );

                                    }
                                }

                            >

                                + Thêm Khu vực

                            </Button>

                        </div>

                    </Card>


                    {/* =========================================
                        SAVE
                    ========================================= */}

                    <div
                        style={{

                            marginTop:
                                24,

                            display:
                                'flex',

                            justifyContent:
                                'flex-end',

                        }}
                    >

                        <Button

                            type="primary"

                            htmlType="submit"

                            icon={
                                <SaveOutlined />
                            }

                            loading={
                                saving
                            }

                            disabled={
                                remainingQuantityV2 <= 0
                            }

                        >

                            Lưu

                        </Button>

                    </div>

                </div>

            )}


            {/* =================================================
                MODAL CHỌN HẠNG MỤC
            ================================================= */}

            <Modal

                title=
                "Chọn Hạng mục"

                open={
                    masterDataModalOpen
                }

                width={
                    1200
                }

                maskClosable={
                    false
                }

                onCancel={
                    handleCloseMasterDataModal
                }

                footer={[

                    <Button

                        key="cancel"

                        onClick={
                            handleCloseMasterDataModal
                        }

                    >

                        Hủy

                    </Button>,


                    <Button

                        key="confirm"

                        type="primary"

                        onClick={
                            handleConfirmMasterData
                        }

                    >

                        Xác nhận

                    </Button>,

                ]}

            >

                <Input.Search

                    placeholder=
                    "Tìm kiếm Hạng mục"

                    allowClear

                    style={{

                        marginBottom:
                            16,

                    }}

                    onChange={
                        event => {

                            handleMasterDataSearch(
                                event.target.value
                            );

                        }
                    }

                />


                <Table

                    rowKey={
                        record =>
                            record.id
                    }

                    loading={
                        loadingMasterData
                    }

                    columns={
                        masterDataColumns
                    }

                    dataSource={
                        masterData
                    }

                    pagination={
                        false
                    }

                    scroll={{

                        y:
                            400,

                    }}

                    rowSelection={{

                        type:
                            'radio',

                        selectedRowKeys:

                            tempSelectedMasterData !== null &&
                                tempSelectedMasterData !== undefined

                                ? [

                                    tempSelectedMasterData,

                                ]

                                : [],

                        onChange: (
                            selectedRowKeys
                        ) => {

                            setTempSelectedMasterData(

                                selectedRowKeys?.[0] ??
                                null

                            );


                            setMasterDataModalError(
                                ''
                            );

                        },

                    }}

                    onRow={
                        record => ({

                            onClick: () => {

                                setTempSelectedMasterData(
                                    record.id
                                );


                                setMasterDataModalError(
                                    ''
                                );

                            },

                            style: {

                                cursor:
                                    'pointer',

                            },

                        })
                    }

                />


                {masterDataModalError && (

                    <Typography.Text

                        type="danger"

                        style={{

                            display:
                                'block',

                            marginTop:
                                8,

                        }}

                    >

                        {
                            masterDataModalError
                        }

                    </Typography.Text>

                )}


                {!loadingMasterData &&
                    masterData.length === 0 && (

                        <div
                            style={{

                                textAlign:
                                    'center',

                                padding:
                                    32,

                            }}
                        >

                            <Typography.Text
                                type="secondary"
                            >

                                Không tìm thấy Hạng mục phù hợp.

                            </Typography.Text>

                        </div>

                    )}

            </Modal>

        </Form>

    );

};


// =========================================================
// RENDER
// =========================================================

ctx.render(
    <App />
);
