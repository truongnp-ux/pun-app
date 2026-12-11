const {
    React,
    antd,
    antdIcons,
} = ctx.libs;

const {
    Button,
    Typography,
    Input,
    Select,
    message,
    Card,
    Tag,
    Flex,
} = antd;

const {
    SaveOutlined,
} = antdIcons;

const {
    useState,
    useEffect,
    useRef,
} = React;


// =========================================================
// CONFIG
// =========================================================

const MASTER_DATA_COLLECTION =
    'PUN_Master_Data_App';

const PROJECT_COLLECTION =
    'MD_Project';

const AREA_COLLECTION =
    'PUN_Areas';

const MAPPING_COLLECTION =
    'PUN_BOQ_Area_Mapping';

const CONSTRUCTION_DECLARATION_COLLECTION =
    'PUN_Construction_Declaration';


// =========================================================
// LOAD CONFIG
// =========================================================

const SEARCH_LIMIT = 500;
const SEARCH_DEBOUNCE = 300;


// =========================================================
// APP
// =========================================================

const App = () => {

    // =======================================================
    // STATE
    // =======================================================

    const [recordId, setRecordId] =
        useState(null);

    const [masterData, setMasterData] =
        useState([]);

    const [areas, setAreas] =
        useState([]);

    // ID Hạng mục
    const [selectedMasterData, setSelectedMasterData] =
        useState(null);

    // Toàn bộ thông tin Hạng mục
    // Lấy từ association masterDataApp
    const [
        selectedMasterDataRecord,
        setSelectedMasterDataRecord,
    ] = useState(null);

    // Mã dự án
    const [selectedProjectCode, setSelectedProjectCode] =
        useState(null);

    // ID dự án
    const [selectedProjectId, setSelectedProjectId] =
        useState(null);

    // Thông tin dự án
    const [selectedProject, setSelectedProject] =
        useState(null);

    // Khu vực
    const [idArea, setIdArea] =
        useState(null);

    // Số lượng
    const [quantity, setQuantity] =
        useState(null);


    // =======================================================
    // LOADING
    // =======================================================

    const [loadingRecord, setLoadingRecord] =
        useState(true);

    const [loadingMasterData, setLoadingMasterData] =
        useState(false);

    const [loadingProject, setLoadingProject] =
        useState(false);

    const [loadingAreas, setLoadingAreas] =
        useState(false);

    const [saving, setSaving] =
        useState(false);

    const [errors, setErrors] =
        useState({});


    // =======================================================
    // SEARCH TIMER
    // =======================================================

    const masterDataSearchTimer =
        useRef(null);

    const areaSearchTimer =
        useRef(null);


    // =======================================================
    // GET RECORD ID FROM URL
    // =======================================================

    const getRecordIdFromUrl = () => {

        try {

            const pathname =
                window.location.pathname;

            console.log(
                'Current pathname:',
                pathname
            );

            const match =
                pathname.match(
                    /\/filterbytk\/([^/]+)/
                );

            if (!match) {
                return null;
            }

            return match[1];

        } catch (error) {

            console.error(
                'Get record ID from URL error:',
                error
            );

            return null;
        }
    };


    // =======================================================
    // GET ASSOCIATION ID
    // =======================================================

    const getAssociationId = (
        value
    ) => {

        if (
            value === null ||
            value === undefined ||
            value === ''
        ) {
            return null;
        }

        if (
            typeof value === 'object'
        ) {

            return (
                value.id ??
                value.value ??
                null
            );
        }

        return value;
    };


    // =======================================================
    // GET PROJECT CODE FROM MASTER DATA
    // =======================================================

    const getProjectCodeFromMasterData = (
        record
    ) => {

        if (!record) {
            return null;
        }

        return (
            record.projectCode ??
            record.ProjectCode ??
            record.project_code ??
            null
        );
    };


    // =======================================================
    // GET MASTER DATA QUANTITY
    // =======================================================

    const getMasterDataQuantity = (
        record
    ) => {

        if (!record) {
            return null;
        }

        const value =
            record.quantity ??
            record.Quantity ??
            null;

        if (
            value === null ||
            value === undefined ||
            value === ''
        ) {
            return null;
        }

        const numberValue =
            Number(value);

        if (
            Number.isNaN(
                numberValue
            )
        ) {
            return null;
        }

        return numberValue;
    };


    // =======================================================
    // GET MASTER DATA ALLOCATED QUANTITY
    // =======================================================

    const getMasterDataAllocatedQuantity = (
        record
    ) => {

        if (!record) {
            return 0;
        }

        const value =
            record.allocatedQuantity ??
            record.AllocatedQuantity ??
            0;

        const numberValue =
            Number(value);

        if (
            Number.isNaN(
                numberValue
            )
        ) {
            return 0;
        }

        return numberValue;
    };


    // =======================================================
    // GET MASTER DATA REMAINING QUANTITY
    // =======================================================

    const getMasterDataRemainingQuantity = (
        record
    ) => {

        if (!record) {
            return 0;
        }

        const value =
            record.remainingQuantity ??
            record.RemainingQuantity ??
            0;

        const numberValue =
            Number(value);

        if (
            Number.isNaN(
                numberValue
            )
        ) {
            return 0;
        }

        return Math.max(
            0,
            numberValue
        );
    };


    // =======================================================
    // FORMAT NUMBER
    // =======================================================

    const formatNumber = (
        value
    ) => {

        const numberValue =
            Number(value);

        if (
            Number.isNaN(
                numberValue
            )
        ) {
            return '0';
        }

        return numberValue.toLocaleString(
            'vi-VN',
            {
                maximumFractionDigits: 10,
            }
        );
    };


    // =======================================================
    // FORMAT PROJECT LABEL
    // =======================================================

    const getProjectLabel = (
        project
    ) => {

        if (!project) {
            return '';
        }

        const projectCode =
            project.Project_definition ??
            project.project_definition ??
            project.projectCode ??
            '';

        const projectName =
            project.Name ??
            project.description ??
            '';

        if (
            projectCode &&
            projectName
        ) {
            return `${projectCode} - ${projectName}`;
        }

        return (
            projectCode ||
            projectName ||
            ''
        );
    };


    // =======================================================
    // LOAD PROJECT BY CODE
    // =======================================================

    const loadProjectByCode = async (
        projectCode
    ) => {

        if (
            projectCode === null ||
            projectCode === undefined ||
            String(projectCode).trim() === ''
        ) {
            return null;
        }

        try {

            setLoadingProject(true);

            const response =
                await ctx.request({
                    url:
                        `${PROJECT_COLLECTION}:list`,
                    method:
                        'get',
                    params: {

                        page:
                            1,

                        pageSize:
                            1,

                        fields: [
                            'id',
                            'Project_definition',
                            'Name',
                        ],

                        filter:
                            JSON.stringify({
                                Project_definition: {
                                    $eq:
                                        projectCode,
                                },
                            }),
                    },
                });

            const data =
                response?.data?.data ||
                [];

            if (
                Array.isArray(data) &&
                data.length > 0
            ) {

                return data[0];
            }

            return null;

        } catch (error) {

            console.error(
                'Load Project by Code error:',
                error
            );

            message.error(
                'Không thể tải thông tin Dự án.'
            );

            return null;

        } finally {

            setLoadingProject(false);
        }
    };


    // =======================================================
    // LOAD HẠNG MỤC
    // =======================================================

    const loadMasterData = async (
        projectCode = null,
        search = ''
    ) => {

        try {

            setLoadingMasterData(true);

            const params = {

                page:
                    1,

                pageSize:
                    SEARCH_LIMIT,

                fields: [
                    'id',
                    'title',
                    'itemName',
                    'itemCode',
                    'parentId',
                    'projectCode',
                    'sourceType',
                    'quantity',
                    'allocatedQuantity',
                    'remainingQuantity',
                    'unit',
                ],
            };

            const filter = {

                $and: [

                    {
                        parentId: {
                            $eq:
                                null,
                        },
                    },

                ],
            };


            // =================================================
            // FILTER PROJECT
            // =================================================

            if (
                projectCode !== null &&
                projectCode !== undefined &&
                String(projectCode).trim() !== ''
            ) {

                filter.$and.push({

                    projectCode: {
                        $eq:
                            projectCode,
                    },

                });
            }


            // =================================================
            // SEARCH
            // =================================================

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


            params.filter =
                JSON.stringify(
                    filter
                );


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

            const result =
                Array.isArray(data)
                    ? data
                    : [];

            setMasterData(
                result
            );

            return result;

        } catch (error) {

            console.error(
                'Load Hạng mục error:',
                error
            );

            message.error(
                'Không thể tải danh sách Hạng mục.'
            );

            setMasterData([]);

            return [];

        } finally {

            setLoadingMasterData(false);
        }
    };


    // =======================================================
    // LOAD KHU VỰC
    // =======================================================

    const loadAreas = async (
        projectId,
        search = ''
    ) => {

        if (
            projectId === null ||
            projectId === undefined ||
            projectId === ''
        ) {

            setAreas([]);

            return [];
        }

        try {

            setLoadingAreas(true);

            const params = {

                page:
                    1,

                pageSize:
                    SEARCH_LIMIT,

                fields: [
                    'id',
                    'fullName',
                    'f_IDProject',
                ],
            };

            const filter = {

                $and: [

                    {
                        f_IDProject: {
                            $includes:
                                String(projectId),
                        },
                    },

                ],
            };


            // =================================================
            // SEARCH
            // =================================================

            const keyword =
                String(
                    search || ''
                ).trim();

            if (
                keyword !== ''
            ) {

                filter.$and.push({

                    fullName: {
                        $ilike:
                            `%${keyword}%`,
                    },

                });
            }


            params.filter =
                JSON.stringify(
                    filter
                );


            const response =
                await ctx.request({

                    url:
                        `${AREA_COLLECTION}:list`,

                    method:
                        'get',

                    params,
                });


            const data =
                response?.data?.data ||
                [];

            const result =
                Array.isArray(data)
                    ? data
                    : [];

            setAreas(
                result
            );

            return result;

        } catch (error) {

            console.error(
                'Load Areas error:',
                error
            );

            message.error(
                error?.response?.data?.message ||
                'Không thể tải danh sách Khu vực.'
            );

            setAreas([]);

            return [];

        } finally {

            setLoadingAreas(false);
        }
    };


    // =======================================================
    // LOAD MASTER DATA BY ID
    // =======================================================

    const loadMasterDataById = async (
        id
    ) => {

        if (
            id === null ||
            id === undefined ||
            id === ''
        ) {
            return null;
        }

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
                            1,

                        fields: [
                            'id',
                            'title',
                            'itemName',
                            'itemCode',
                            'parentId',
                            'projectCode',
                            'sourceType',
                            'quantity',
                            'allocatedQuantity',
                            'remainingQuantity',
                            'unit',
                        ],

                        filter:
                            JSON.stringify({
                                id: {
                                    $eq:
                                        id,
                                },
                            }),
                    },
                });

            const data =
                response?.data?.data ||
                [];

            return (
                Array.isArray(data) &&
                    data.length > 0
                    ? data[0]
                    : null
            );

        } catch (error) {

            console.error(
                'Load Hạng mục by ID error:',
                error
            );

            return null;
        }
    };


    // =======================================================
    // LOAD AREA BY ID
    // =======================================================

    const loadAreaById = async (
        id
    ) => {

        if (
            id === null ||
            id === undefined ||
            id === ''
        ) {
            return null;
        }

        try {

            const response =
                await ctx.request({

                    url:
                        `${AREA_COLLECTION}:list`,

                    method:
                        'get',

                    params: {

                        page:
                            1,

                        pageSize:
                            1,

                        fields: [
                            'id',
                            'fullName',
                            'f_IDProject',
                        ],

                        filter:
                            JSON.stringify({
                                id: {
                                    $eq:
                                        id,
                                },
                            }),
                    },
                });

            const data =
                response?.data?.data ||
                [];

            return (
                Array.isArray(data) &&
                    data.length > 0
                    ? data[0]
                    : null
            );

        } catch (error) {

            console.error(
                'Load Khu vực by ID error:',
                error
            );

            return null;
        }
    };


    // =======================================================
    // ENSURE MASTER DATA OPTION
    // =======================================================

    const ensureMasterDataOption = async (
        id,
        record = null
    ) => {

        if (
            id === null ||
            id === undefined ||
            id === ''
        ) {
            return;
        }

        let masterRecord =
            record;

        if (!masterRecord) {

            masterRecord =
                await loadMasterDataById(
                    id
                );
        }

        if (!masterRecord) {
            return;
        }

        setMasterData(
            prev => {

                const exists =
                    prev.some(
                        item =>
                            String(item.id) ===
                            String(masterRecord.id)
                    );

                if (exists) {
                    return prev;
                }

                return [
                    masterRecord,
                    ...prev,
                ];
            }
        );
    };


    // =======================================================
    // ENSURE AREA OPTION
    // =======================================================

    const ensureAreaOption = async (
        id,
        record = null
    ) => {

        if (
            id === null ||
            id === undefined ||
            id === ''
        ) {
            return;
        }

        let areaRecord =
            record;

        if (!areaRecord) {

            areaRecord =
                await loadAreaById(
                    id
                );
        }

        if (!areaRecord) {
            return;
        }

        setAreas(
            prev => {

                const exists =
                    prev.some(
                        item =>
                            String(item.id) ===
                            String(areaRecord.id)
                    );

                if (exists) {
                    return prev;
                }

                return [
                    areaRecord,
                    ...prev,
                ];
            }
        );
    };


    // =======================================================
    // LOAD CURRENT RECORD
    //
    // Load Mapping + masterDataApp
    // =======================================================

    const loadCurrentRecord = async () => {

        try {

            setLoadingRecord(true);

            const idFromUrl =
                getRecordIdFromUrl();

            if (!idFromUrl) {

                message.error(
                    'Không tìm thấy ID record trong URL.'
                );

                return;
            }

            const currentRecordId =
                Number(
                    idFromUrl
                );

            if (
                Number.isNaN(
                    currentRecordId
                )
            ) {

                message.error(
                    'ID record không hợp lệ.'
                );

                return;
            }

            setRecordId(
                currentRecordId
            );


            // =================================================
            // LOAD MAPPING
            //
            // Lấy luôn masterDataApp
            // =================================================

            const response =
                await ctx.request({

                    url:
                        `${MAPPING_COLLECTION}:get`,

                    method:
                        'get',

                    params: {

                        filterByTk:
                            currentRecordId,

                        appends: [
                            'masterDataApp',
                            'idArea',
                        ],

                    },

                });


            const record =
                response?.data?.data ||
                response?.data ||
                null;


            if (!record) {

                message.error(
                    'Không tìm thấy dữ liệu cần cập nhật.'
                );

                return;
            }


            console.log(
                'Current Mapping:',
                record
            );


            // =================================================
            // GET MASTER DATA FROM APPEND
            // =================================================

            let masterRecord =
                record.masterDataApp;


            // Một số response có thể trả association
            // dưới dạng array
            if (
                Array.isArray(
                    masterRecord
                )
            ) {

                masterRecord =
                    masterRecord[0] ||
                    null;
            }


            const masterDataId =
                getAssociationId(
                    record.idMasterDataApp
                ) ||
                getAssociationId(
                    masterRecord
                );


            if (!masterRecord && masterDataId) {

                masterRecord =
                    await loadMasterDataById(
                        masterDataId
                    );
            }


            if (!masterRecord) {

                message.error(
                    'Không thể tải thông tin Hạng mục.'
                );

                return;
            }


            // =================================================
            // GET AREA
            // =================================================

            let areaRecord =
                record.idArea;


            if (
                Array.isArray(
                    areaRecord
                )
            ) {

                areaRecord =
                    areaRecord[0] ||
                    null;
            }


            const areaId =
                getAssociationId(
                    record.idArea
                );


            // =================================================
            // GET PROJECT CODE
            // =================================================

            const projectCode =
                getProjectCodeFromMasterData(
                    masterRecord
                );


            if (
                !projectCode
            ) {

                message.error(
                    'Hạng mục chưa có Project Code.'
                );

                return;
            }


            // =================================================
            // LOAD PROJECT
            // =================================================

            const project =
                await loadProjectByCode(
                    projectCode
                );


            if (!project) {

                message.error(
                    `Không tìm thấy Dự án có mã: ${projectCode}`
                );

                return;
            }


            const projectId =
                project.id;


            // =================================================
            // SET PROJECT
            // =================================================

            setSelectedProjectCode(
                projectCode
            );

            setSelectedProjectId(
                projectId
            );

            setSelectedProject(
                project
            );


            // =================================================
            // SET HẠNG MỤC
            // =================================================

            setSelectedMasterData(
                masterDataId
            );

            setSelectedMasterDataRecord(
                masterRecord
            );


            // =================================================
            // SET KHU VỰC + SỐ LƯỢNG
            // =================================================

            setIdArea(
                areaId
            );

            setQuantity(
                record.quantity ??
                null
            );


            // =================================================
            // LOAD HẠNG MỤC
            //
            // Chỉ phục vụ Select option
            // Summary dùng masterDataApp từ mapping
            // =================================================

            await loadMasterData(
                projectCode
            );

            await ensureMasterDataOption(
                masterDataId,
                masterRecord
            );


            // =================================================
            // LOAD KHU VỰC
            // =================================================

            await loadAreas(
                projectId
            );

            await ensureAreaOption(
                areaId,
                areaRecord
            );


            console.log(
                'Load update form success:',
                {
                    recordId:
                        currentRecordId,

                    projectCode,

                    projectId,

                    masterDataId,

                    masterDataApp:
                        masterRecord,

                    areaId,

                    quantity:
                        record.quantity,
                }
            );

        } catch (error) {

            console.error(
                'Load current record error:',
                error
            );

            console.error(
                'Response:',
                error?.response?.data
            );

            message.error(
                error?.response?.data?.message ||
                'Không thể tải dữ liệu cần cập nhật.'
            );

        } finally {

            setLoadingRecord(false);
        }
    };


    // =======================================================
    // INITIAL LOAD
    // =======================================================

    useEffect(() => {

        loadCurrentRecord();

        return () => {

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


    // =======================================================
    // SEARCH HẠNG MỤC
    // =======================================================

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


    // =======================================================
    // SEARCH KHU VỰC
    // =======================================================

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
                    value
                );

            }, SEARCH_DEBOUNCE);
    };


    // =======================================================
    // CHANGE HẠNG MỤC
    // =======================================================

    const handleMasterDataChange = async (
        value
    ) => {

        setSelectedMasterData(
            value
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
            value === null ||
            value === undefined ||
            value === ''
        ) {

            setSelectedMasterDataRecord(
                null
            );

            return;
        }


        let selected =
            masterData.find(
                item =>
                    String(item.id) ===
                    String(value)
            );


        if (!selected) {

            selected =
                await loadMasterDataById(
                    value
                );
        }


        if (!selected) {

            setSelectedMasterData(
                null
            );

            setSelectedMasterDataRecord(
                null
            );

            message.warning(
                'Không tìm thấy thông tin Hạng mục.'
            );

            return;
        }


        const masterProjectCode =
            getProjectCodeFromMasterData(
                selected
            );


        if (
            String(masterProjectCode) !==
            String(selectedProjectCode)
        ) {

            setSelectedMasterData(
                null
            );

            setSelectedMasterDataRecord(
                null
            );

            setErrors(
                prev => ({
                    ...prev,
                    masterData:
                        'Hạng mục không thuộc Dự án hiện tại.',
                })
            );

            message.error(
                'Hạng mục không thuộc Dự án hiện tại.'
            );

            return;
        }


        setSelectedMasterDataRecord(
            selected
        );
    };


    // =======================================================
    // CHANGE KHU VỰC
    // =======================================================

    const handleAreaChange = (
        value
    ) => {

        setIdArea(
            value
        );

        setErrors(
            prev => {

                const next = {
                    ...prev,
                };

                delete next.idArea;

                return next;
            }
        );
    };


    // =======================================================
    // GET AVAILABLE QUANTITY
    //
    // Ưu tiên remainingQuantity của Master Data.
    //
    // remainingQuantity = maxValue của field Số lượng.
    // =======================================================

    const getAvailableQuantity = (
        masterRecord = null
    ) => {

        const targetMaster =
            masterRecord ||
            selectedMasterDataRecord;

        if (!targetMaster) {
            return null;
        }

        return getMasterDataRemainingQuantity(
            targetMaster
        );
    };


    // =======================================================
    // CHANGE QUANTITY
    // =======================================================

    const handleQuantityChange = (
        event
    ) => {

        const value =
            event.target.value;

        setQuantity(
            value
        );

        setErrors(
            prev => {

                const next = {
                    ...prev,
                };

                delete next.quantity;

                return next;
            }
        );


        if (
            value === '' ||
            value === null ||
            value === undefined
        ) {
            return;
        }


        const numberQuantity =
            Number(value);


        if (
            Number.isNaN(
                numberQuantity
            )
        ) {

            setErrors(
                prev => ({
                    ...prev,
                    quantity:
                        'Số lượng phải là số.',
                })
            );

            return;
        }


        if (
            numberQuantity <= 0
        ) {

            setErrors(
                prev => ({
                    ...prev,
                    quantity:
                        'Số lượng phải lớn hơn 0.',
                })
            );

            return;
        }


        if (
            !selectedMasterDataRecord
        ) {
            return;
        }


        const maxQuantity =
            getAvailableQuantity(
                selectedMasterDataRecord
            );


        if (
            maxQuantity !== null &&
            numberQuantity >
            maxQuantity
        ) {

            setErrors(
                prev => ({
                    ...prev,
                    quantity:
                        `Số lượng không được lớn hơn số lượng còn lại là ${formatNumber(maxQuantity)}.`,
                })
            );
        }
    };


    // =======================================================
    // VALIDATE
    // =======================================================

    const validate = async () => {

        const newErrors = {};

        let valid = true;


        if (
            recordId === null ||
            recordId === undefined
        ) {

            message.error(
                'Không xác định được record cần cập nhật.'
            );

            return false;
        }


        if (
            selectedProjectId === null ||
            selectedProjectId === undefined
        ) {

            message.error(
                'Không xác định được Dự án.'
            );

            return false;
        }


        if (
            selectedMasterData === null ||
            selectedMasterData === undefined ||
            selectedMasterData === ''
        ) {

            newErrors.masterData =
                'Vui lòng chọn Hạng mục.';

            valid = false;
        }


        if (
            idArea === null ||
            idArea === undefined ||
            idArea === ''
        ) {

            newErrors.idArea =
                'Vui lòng chọn Khu vực.';

            valid = false;
        }


        if (
            quantity === null ||
            quantity === undefined ||
            quantity === ''
        ) {

            newErrors.quantity =
                'Vui lòng nhập số lượng.';

            valid = false;

        } else {

            const numberQuantity =
                Number(
                    quantity
                );

            if (
                Number.isNaN(
                    numberQuantity
                )
            ) {

                newErrors.quantity =
                    'Số lượng phải là số.';

                valid = false;

            } else if (
                numberQuantity <= 0
            ) {

                newErrors.quantity =
                    'Số lượng phải lớn hơn 0.';

                valid = false;

            } else {

                // =============================================
                // MAX = REMAINING QUANTITY
                // =============================================

                const maxQuantity =
                    getAvailableQuantity(
                        selectedMasterDataRecord
                    );

                if (
                    maxQuantity !== null &&
                    numberQuantity >
                    maxQuantity
                ) {

                    newErrors.quantity =
                        `Số lượng không được lớn hơn số lượng còn lại là ${formatNumber(maxQuantity)}.`;

                    valid = false;
                }
            }
        }


        setErrors(
            newErrors
        );


        if (!valid) {
            return false;
        }


        return true;
    };


    // =======================================================
    // CHECK DUPLICATE
    // =======================================================

    const checkDuplicate = async () => {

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
                        JSON.stringify({

                            $and: [

                                {
                                    idMasterDataApp: {
                                        $eq:
                                            selectedMasterData,
                                    },
                                },

                                {
                                    idArea: {
                                        $eq:
                                            idArea,
                                    },
                                },

                                {
                                    id: {
                                        $ne:
                                            recordId,
                                    },
                                },

                            ],

                        }),

                },

            });


        const data =
            response?.data?.data ||
            [];


        return (
            Array.isArray(data) &&
            data.length > 0
        );
    };


    // =======================================================
    // CHECK ALREADY DECLARED
    // =======================================================

    const checkAlreadyDeclared = async () => {

        const response =
            await ctx.request({

                url:
                    `${CONSTRUCTION_DECLARATION_COLLECTION}:list`,

                method:
                    'get',

                params: {

                    page:
                        1,

                    pageSize:
                        1,

                    fields: [
                        'id',
                        'idBoqAreaMapping',
                    ],

                    filter:
                        JSON.stringify({

                            idBoqAreaMapping: {
                                $eq:
                                    recordId,
                            },

                        }),

                },

            });


        const data =
            response?.data?.data ||
            [];


        return (
            Array.isArray(data) &&
            data.length > 0
        );
    };


    // =======================================================
    // GET TOTAL QUANTITY
    // =======================================================

    const getOtherRecordsTotalQuantity =
        async () => {

            try {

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
                                SEARCH_LIMIT,

                            fields: [
                                'id',
                                'quantity',
                                'idMasterDataApp',
                            ],

                            filter:
                                JSON.stringify({

                                    $and: [

                                        {
                                            idMasterDataApp: {
                                                $eq:
                                                    selectedMasterData,
                                            },
                                        },

                                        {
                                            id: {
                                                $ne:
                                                    recordId,
                                            },
                                        }
                                    ],

                                }),

                        },

                    });


                const data =
                    response?.data?.data ||
                    [];


                if (
                    !Array.isArray(data)
                ) {
                    return 0;
                }


                return data.reduce(

                    (
                        total,
                        item
                    ) => {

                        const itemQuantity =
                            Number(
                                item.quantity
                            );

                        if (
                            Number.isNaN(
                                itemQuantity
                            )
                        ) {
                            return total;
                        }

                        return (
                            total +
                            itemQuantity
                        );

                    },

                    0
                );

            } catch (error) {

                console.error(
                    'Get total quantity error:',
                    error
                );

                throw error;
            }
        };


    // =======================================================
    // VALIDATE TOTAL QUANTITY
    // =======================================================

    const validateTotalQuantity =
        async (
            masterRecord
        ) => {

            const masterQuantity =
                getMasterDataQuantity(
                    masterRecord
                );


            if (
                masterQuantity === null
            ) {

                return {
                    valid:
                        true,
                };
            }


            const otherTotalQuantity =
                await getOtherRecordsTotalQuantity();


            const currentQuantity =
                Number(
                    quantity
                );


            const totalQuantity =
                otherTotalQuantity +
                currentQuantity;


            if (
                totalQuantity >
                masterQuantity
            ) {

                const remainingQuantity =
                    masterQuantity -
                    otherTotalQuantity;

                return {

                    valid:
                        false,

                    masterQuantity,

                    otherTotalQuantity,

                    currentQuantity,

                    remainingQuantity,

                };
            }


            return {

                valid:
                    true,

            };
        };


    // =======================================================
    // UPDATE MASTER SUMMARY
    // =======================================================

    const updateMasterSummary = async (
        masterId
    ) => {

        if (
            masterId === null ||
            masterId === undefined ||
            masterId === ''
        ) {
            return;
        }


        const masterRecord =
            await loadMasterDataById(
                masterId
            );


        if (!masterRecord) {
            return;
        }


        const masterQuantity =
            getMasterDataQuantity(
                masterRecord
            );


        if (
            masterQuantity === null
        ) {
            return;
        }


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
                        SEARCH_LIMIT,

                    fields: [
                        'id',
                        'quantity',
                        'idMasterDataApp',
                    ],

                    filter:
                        JSON.stringify({

                            idMasterDataApp: {
                                $eq:
                                    masterId,
                            },

                        }),

                },

            });


        const data =
            response?.data?.data ||
            [];


        const allocatedQuantity =
            Array.isArray(data)
                ? data.reduce(
                    (
                        total,
                        item
                    ) => {

                        const itemQuantity =
                            Number(
                                item?.quantity
                            );

                        if (
                            Number.isNaN(
                                itemQuantity
                            )
                        ) {
                            return total;
                        }

                        return (
                            total +
                            itemQuantity
                        );

                    },
                    0
                )
                : 0;


        const remainingQuantity =
            Math.max(
                0,
                masterQuantity -
                allocatedQuantity
            );


        await ctx.request({

            url:
                `${MASTER_DATA_COLLECTION}:update`,

            method:
                'post',

            params: {

                filterByTk:
                    masterId,

            },

            data: {

                allocatedQuantity:
                    allocatedQuantity,

                remainingQuantity:
                    remainingQuantity,

            },

        });
    };


    // =======================================================
    // SAVE / UPDATE
    // =======================================================

    const handleSave = async () => {

        const valid =
            await validate();


        if (!valid) {
            return;
        }


        try {

            setSaving(true);


            // =================================================
            // LOAD FRESH MASTER DATA
            // =================================================

            const freshMaster =
                await loadMasterDataById(
                    selectedMasterData
                );


            const selectedMaster =
                freshMaster ||
                selectedMasterDataRecord ||
                masterData.find(
                    item =>
                        String(item.id) ===
                        String(selectedMasterData)
                );


            if (!selectedMaster) {

                setErrors(
                    prev => ({
                        ...prev,
                        masterData:
                            'Không tìm thấy thông tin Hạng mục.',
                    })
                );

                message.error(
                    'Không tìm thấy thông tin Hạng mục.'
                );

                return;
            }


            // =================================================
            // UPDATE LOCAL MASTER RECORD
            // =================================================

            setSelectedMasterDataRecord(
                selectedMaster
            );


            // =================================================
            // VALIDATE PROJECT
            // =================================================

            const masterProjectCode =
                getProjectCodeFromMasterData(
                    selectedMaster
                );


            if (
                String(masterProjectCode) !==
                String(selectedProjectCode)
            ) {

                setErrors(
                    prev => ({
                        ...prev,
                        masterData:
                            'Hạng mục không thuộc Dự án hiện tại.',
                    })
                );

                message.error(
                    'Hạng mục không thuộc Dự án hiện tại.'
                );

                return;
            }


            // =================================================
            // VALIDATE REMAINING QUANTITY
            //
            // remainingQuantity = maxValue
            // =================================================

            const maxQuantity =
                getMasterDataRemainingQuantity(
                    selectedMaster
                );


            const inputQuantity =
                Number(
                    quantity
                );


            if (
                inputQuantity >
                maxQuantity
            ) {

                const errorMessage =
                    `Số lượng không được lớn hơn số lượng còn lại là ${formatNumber(maxQuantity)}.`;


                setErrors(
                    prev => ({
                        ...prev,
                        quantity:
                            errorMessage,
                    })
                );


                message.warning(
                    errorMessage
                );


                return;
            }


            // =================================================
            // VALIDATE AREA
            // =================================================

            const selectedArea =
                areas.find(
                    item =>
                        String(item.id) ===
                        String(idArea)
                ) ||

                await loadAreaById(
                    idArea
                );


            if (!selectedArea) {

                setErrors(
                    prev => ({
                        ...prev,
                        idArea:
                            'Không tìm thấy thông tin Khu vực.',
                    })
                );

                message.error(
                    'Không tìm thấy thông tin Khu vực.'
                );

                return;
            }


            // =================================================
            // VALIDATE AREA BELONGS TO PROJECT
            // =================================================

            const areaProjectValue =
                selectedArea.f_IDProject;


            const areaBelongsToProject =
                Array.isArray(
                    areaProjectValue
                )

                    ? areaProjectValue.some(
                        item =>
                            String(
                                getAssociationId(item)
                            ) ===
                            String(selectedProjectId)
                    )

                    : String(
                        getAssociationId(
                            areaProjectValue
                        )
                    ) ===
                    String(selectedProjectId);


            if (
                !areaBelongsToProject
            ) {

                setErrors(
                    prev => ({
                        ...prev,
                        idArea:
                            'Khu vực không thuộc Dự án hiện tại.',
                    })
                );

                message.error(
                    'Khu vực không thuộc Dự án hiện tại.'
                );

                return;
            }


            // =================================================
            // CHECK ĐÃ KHAI BÁO
            // =================================================

            const alreadyDeclared =
                await checkAlreadyDeclared();


            if (alreadyDeclared) {

                const errorMessage =
                    'Khu vực phân bổ này đã được khai báo';


                setErrors(
                    prev => ({
                        ...prev,
                        idArea:
                            errorMessage,
                    })
                );


                message.error(
                    errorMessage
                );


                return;
            }


            // =================================================
            // CHECK DUPLICATE
            // =================================================

            // const duplicate =
            //     await checkDuplicate();


            // if (duplicate) {

            //     setErrors(
            //         prev => ({
            //             ...prev,
            //             idArea:
            //                 'Hạng mục và khu vực này đã được khai báo.',
            //         })
            //     );

            //     message.warning(
            //         'Hạng mục và khu vực này đã được khai báo.'
            //     );

            //     return;
            // }


            // =================================================
            // CHECK TOTAL QUANTITY
            // =================================================

            const quantityValidation =
                await validateTotalQuantity(
                    selectedMaster
                );


            if (
                !quantityValidation.valid
            ) {

                const remaining =
                    Math.max(
                        0,
                        quantityValidation.remainingQuantity
                    );


                const errorMessage =
                    `Số lượng không được lớn hơn số lượng còn lại có thể phân bổ là ${formatNumber(remaining)}.`;


                setErrors(
                    prev => ({
                        ...prev,
                        quantity:
                            errorMessage,
                    })
                );


                message.warning(
                    errorMessage
                );


                return;
            }


            // =================================================
            // PAYLOAD
            // =================================================

            const payload = {

                idMasterDataApp:
                    selectedMasterData,

                idArea:
                    idArea,

                quantity:
                    inputQuantity,

            };


            console.log(
                'UPDATE PUN_BOQ_Area_Mapping:',
                {
                    recordId,

                    projectId:
                        selectedProjectId,

                    projectCode:
                        selectedProjectCode,

                    payload,
                }
            );


            // =================================================
            // SAVE OLD MASTER ID
            // =================================================

            const oldMasterId =
                selectedMasterDataRecord?.id;


            // =================================================
            // UPDATE MAPPING
            // =================================================

            await ctx.request({

                url:
                    `${MAPPING_COLLECTION}:update`,

                method:
                    'post',

                params: {

                    filterByTk:
                        recordId,

                },

                data:
                    payload,

            });


            // =================================================
            // UPDATE MASTER SUMMARY
            // =================================================

            if (
                oldMasterId &&
                String(oldMasterId) !==
                String(selectedMasterData)
            ) {

                await updateMasterSummary(
                    oldMasterId
                );
            }


            await updateMasterSummary(
                selectedMasterData
            );


            // =================================================
            // SUCCESS
            // =================================================

            message.success(
                'Cập nhật thành công.'
            );


            // =================================================
            // REFRESH
            // =================================================

            try {

                if (
                    ctx.resource?.refresh
                ) {

                    await ctx.resource.refresh();
                }

            } catch (refreshError) {

                console.warn(
                    'Refresh error:',
                    refreshError
                );
            }


            // =================================================
            // CLOSE
            // =================================================

            setTimeout(() => {

                try {

                    if (
                        ctx.view?.close
                    ) {

                        ctx.view.close();

                        return;
                    }


                    if (
                        ctx.popup?.close
                    ) {

                        ctx.popup.close();
                    }

                } catch (closeError) {

                    console.warn(
                        'Close view error:',
                        closeError
                    );
                }

            }, 300);


        } catch (error) {

            console.error(
                'Update Mapping error:',
                error
            );

            console.error(
                'Response:',
                error?.response?.data
            );

            message.error(
                error?.response?.data?.message ||
                'Cập nhật dữ liệu thất bại.'
            );

        } finally {

            setSaving(false);
        }
    };


    // =======================================================
    // PROJECT DISPLAY VALUE
    // =======================================================

    const projectDisplayValue =
        getProjectLabel(
            selectedProject
        );


    // =======================================================
    // SUMMARY VALUES
    // =======================================================

    const masterQuantity =
        getMasterDataQuantity(
            selectedMasterDataRecord
        );

    const allocatedQuantity =
        getMasterDataAllocatedQuantity(
            selectedMasterDataRecord
        );

    const remainingQuantity =
        getMasterDataRemainingQuantity(
            selectedMasterDataRecord
        );


    // =======================================================
    // RENDER
    // =======================================================

    return (

        <div
            style={{
                width:
                    '100%',
                padding:
                    '4px 0',
                boxSizing:
                    'border-box',
            }}
        >

            <div style={{
                display:
                    'flex',
                gap:
                    16,
                width:
                    '100%',
                marginBottom:
                    20,
            }}>
                {/* =================================================
              DỰ ÁN
            ================================================= */}

                <div
                    style={{
                        flex:
                            1,
                        minWidth:
                            0,
                    }}
                >

                    <Typography.Text
                        strong
                        style={{
                            display:
                                'block',
                            marginBottom:
                                8,
                        }}
                    >
                        Dự án
                    </Typography.Text>


                    <Input
                        value={
                            projectDisplayValue
                        }
                        placeholder={
                            loadingRecord ||
                                loadingProject
                                ? 'Đang tải Dự án...'
                                : 'Không xác định được Dự án'
                        }
                        disabled
                    />

                </div>


                {/* =================================================
              HẠNG MỤC
            ================================================= */}

                <div
                    style={{
                        flex:
                            1,
                        minWidth:
                            0,
                    }}
                >

                    <Typography.Text
                        strong
                        style={{
                            display:
                                'block',
                            marginBottom:
                                8,
                        }}
                    >
                        Hạng mục
                    </Typography.Text>


                    <Select
                        style={{
                            width:
                                '100%',
                        }}
                        placeholder="Chọn Hạng mục"
                        loading={
                            loadingMasterData ||
                            loadingRecord
                        }
                        disabled={true}
                        showSearch
                        allowClear
                        filterOption={
                            false
                        }
                        value={
                            selectedMasterData
                        }
                        status={
                            errors.masterData
                                ? 'error'
                                : undefined
                        }
                        onChange={
                            handleMasterDataChange
                        }
                        onSearch={
                            handleMasterDataSearch
                        }
                        options={
                            masterData.map(
                                item => ({
                                    value:
                                        item.id,
                                    label:
                                        `${item.itemName} ${item.itemCode ? '(' + item.itemCode + ')' : ''}`,
                                })
                            )
                        }
                    />


                    {errors.masterData && (

                        <Typography.Text
                            type="danger"
                            style={{
                                display:
                                    'block',
                                fontSize:
                                    12,
                                marginTop:
                                    4,
                            }}
                        >
                            {errors.masterData}
                        </Typography.Text>

                    )}
                </div>

            </div>
            {/* =============================================
                    SUMMARY CARD
                ============================================= */}

            {selectedMasterDataRecord && (

                <Card
                    size="small"
                    style={{
                        marginTop:
                            12,
                        backgroundColor:
                            '#f7f7f7',
                        marginBottom:
                            16,
                    }}
                >

                    <Flex
                        align="center"
                        justify="space-between"
                        gap={
                            48
                        }
                        wrap="wrap"
                    >

                        {/* =================================
                                SỐ LƯỢNG HẠNG MỤC
                            ================================= */}

                        <Flex
                            vertical
                            gap={2}
                        >

                            <Typography.Text
                                type="secondary"
                            >
                                Số lượng (Hạng mục)
                            </Typography.Text>

                            <Typography.Text
                                strong
                            >
                                {
                                    masterQuantity !== null
                                        ? formatNumber(
                                            masterQuantity
                                        )
                                        : '-'
                                }

                                {selectedMasterDataRecord?.unit
                                    ? ` ${selectedMasterDataRecord.unit}`
                                    : ''}
                            </Typography.Text>

                        </Flex>


                        {/* =================================
                                ĐÃ PHÂN BỔ
                            ================================= */}

                        <Flex
                            vertical
                            gap={2}
                        >

                            <Typography.Text
                                type="secondary"
                            >
                                Số lượng đã phân bổ
                            </Typography.Text>

                            <Typography.Text
                                strong
                            >
                                {
                                    formatNumber(
                                        allocatedQuantity
                                    )
                                }

                                {selectedMasterDataRecord?.unit
                                    ? ` ${selectedMasterDataRecord.unit}`
                                    : ''}
                            </Typography.Text>

                        </Flex>


                        {/* =================================
                                CÒN LẠI
                            ================================= */}

                        <Flex
                            vertical
                            gap={2}
                        >

                            <Typography.Text
                                type="secondary"
                            >
                                Số lượng còn lại
                            </Typography.Text>

                            <Typography.Text
                                strong
                            >
                                {
                                    formatNumber(
                                        remainingQuantity
                                    )
                                }

                                {selectedMasterDataRecord?.unit
                                    ? ` ${selectedMasterDataRecord.unit}`
                                    : ''}
                            </Typography.Text>

                        </Flex>


                        {/* =================================
                                NGUỒN DỮ LIỆU
                            ================================= */}

                        <Flex
                            vertical
                            gap={2}
                        >

                            <Typography.Text
                                type="secondary"
                            >
                                Nguồn dữ liệu
                            </Typography.Text>

                            <Tag
                                color={
                                    selectedMasterDataRecord.sourceType ===
                                        'MD_IPO'
                                        ? 'green'
                                        : 'blue'
                                }
                                style={{
                                    width:
                                        'fit-content',
                                }}
                            >
                                {
                                    selectedMasterDataRecord.sourceType ===
                                        'MD_IPO'
                                        ? 'IPO'
                                        : 'Report BOQ'
                                }
                            </Tag>

                        </Flex>

                    </Flex>

                </Card>

            )}


            {/* =================================================
              KHU VỰC + SỐ LƯỢNG
            ================================================= */}

            <div
                style={{
                    display:
                        'flex',
                    gap:
                        16,
                    width:
                        '100%',
                    marginBottom:
                        20,
                }}
            >

                {/* =============================================
                    KHU VỰC
                ============================================= */}

                <div
                    style={{
                        flex:
                            1,
                        minWidth:
                            0,
                    }}
                >

                    <Typography.Text
                        strong
                        style={{
                            display:
                                'block',
                            marginBottom:
                                8,
                        }}
                    >
                        Khu vực
                    </Typography.Text>


                    <Select
                        style={{
                            width:
                                '100%',
                        }}
                        placeholder="Chọn Khu vực"
                        loading={
                            loadingAreas ||
                            loadingRecord
                        }
                        disabled={
                            loadingRecord ||
                            saving ||
                            !selectedProjectId
                        }
                        showSearch
                        allowClear
                        filterOption={
                            false
                        }
                        value={
                            idArea
                        }
                        status={
                            errors.idArea
                                ? 'error'
                                : undefined
                        }
                        onChange={
                            handleAreaChange
                        }
                        onSearch={
                            handleAreaSearch
                        }
                        options={
                            areas.map(
                                area => ({
                                    value:
                                        area.id,
                                    label:
                                        area.fullName,
                                })
                            )
                        }
                    />


                    {errors.idArea && (

                        <Typography.Text
                            type="danger"
                            style={{
                                display:
                                    'block',
                                fontSize:
                                    12,
                                marginTop:
                                    4,
                            }}
                        >
                            {errors.idArea}
                        </Typography.Text>

                    )}

                </div>


                {/* =============================================
                    SỐ LƯỢNG
                ============================================= */}

                <div
                    style={{
                        flex:
                            1,
                        minWidth:
                            0,
                    }}
                >

                    <Typography.Text
                        strong
                        style={{
                            display:
                                'block',
                            marginBottom:
                                8,
                        }}
                    >
                        Số lượng lắp đặt
                    </Typography.Text>


                    <Input
                        type="number"
                        min={0}
                        max={
                            remainingQuantity
                        }
                        placeholder="Nhập số lượng"
                        disabled={
                            loadingRecord ||
                            saving
                        }
                        value={
                            quantity ??
                            ''
                        }
                        status={
                            errors.quantity
                                ? 'error'
                                : undefined
                        }
                        onChange={
                            handleQuantityChange
                        }
                        suffix={
                            selectedMasterDataRecord?.unit
                                ? selectedMasterDataRecord.unit
                                : ''
                        }
                    />


                    {errors.quantity && (

                        <Typography.Text
                            type="danger"
                            style={{
                                display:
                                    'block',
                                fontSize:
                                    12,
                                marginTop:
                                    4,
                            }}
                        >
                            {errors.quantity}
                        </Typography.Text>

                    )}

                </div>

            </div>


            {/* =================================================
              FOOTER
            ================================================= */}

            <div
                style={{
                    display:
                        'flex',
                    justifyContent:
                        'flex-end',
                    alignItems:
                        'center',
                    paddingTop:
                        12,
                }}
            >

                <Button
                    type="primary"
                    loading={
                        saving
                    }
                    disabled={
                        loadingRecord ||
                        !recordId ||
                        !selectedProjectId
                    }
                    icon={
                        <SaveOutlined />
                    }
                    onClick={
                        handleSave
                    }
                >
                    Lưu
                </Button>

            </div>

        </div>
    );
};


// =========================================================
// RENDER
// =========================================================

ctx.render(
    <App />
);