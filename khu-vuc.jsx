const {
  React,
  antd,
  antdIcons,
  dayjs: ctxDayjs,
} = ctx.libs;

const {
  Form,
  Select,
  DatePicker,
  Table,
  Button,
  Typography,
  message,
  Modal,
  Spin,
  Flex,
  Tag,
} = antd;

const {
  SaveOutlined,
  UserOutlined,
  PlusOutlined,
} = antdIcons;

const {
  useState,
  useEffect,
  useMemo,
} = React;


// =========================================================
// DAYJS
// =========================================================

const dayjs =
  ctxDayjs ||
  window.dayjs;


// =========================================================
// CONFIG
// =========================================================

const DECLARATION_COLLECTION =
  'PUN_Construction_Declaration';

const MASTER_DATA_COLLECTION =
  'PUN_Master_Data_App';

const BOQ_AREA_MAPPING_COLLECTION =
  'PUN_BOQ_Area_Mapping';

const PROJECT_COLLECTION =
  'MD_Project';

const DECLARATION_WORKER_COLLECTION =
  'PUN_Construction_Declaration_Workers';

const PROJECT_EMPLOYEE_COLLECTION =
  'PUN_Employee_MDProjects';


// =========================================================
// CONSTANT
// =========================================================

const DECLARATION_TYPE =
  'BOQ';

const MAX_EMPLOYEES_PER_PROCESS =
  4;


// =========================================================
// HELPER
// =========================================================

const getRelationId = (
  value
) => {

  if (
    value === null ||
    value === undefined
  ) {

    return null;

  }

  if (
    typeof value === 'object'
  ) {

    return value.id;

  }

  return value;

};


const formatNumber = (
  value
) => {

  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {

    return '-';

  }

  const number =
    Number(
      value
    );

  if (
    Number.isNaN(
      number
    )
  ) {

    return '-';

  }

  return number.toLocaleString(
    'vi-VN'
  );

};


const toNumber = (
  value
) => {

  const number =
    Number(
      value
    );

  return Number.isNaN(
    number
  )
    ? 0
    : number;

};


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
    loading,
    setLoading,
  ] =
    useState(false);


  const [
    projects,
    setProjects,
  ] =
    useState([]);


  const [
    projectLoading,
    setProjectLoading,
  ] =
    useState(false);


  const [
    parentItems,
    setParentItems,
  ] =
    useState([]);


  const [
    parentItemLoading,
    setParentItemLoading,
  ] =
    useState(false);


  const [
    selectedProject,
    setSelectedProject,
  ] =
    useState(null);


  const [
    selectedParentItem,
    setSelectedParentItem,
  ] =
    useState(null);


  const [
    selectedArea,
    setSelectedArea,
  ] =
    useState(null);


  const [
    childItems,
    setChildItems,
  ] =
    useState([]);


  const [
    areaOptions,
    setAreaOptions,
  ] =
    useState([]);


  const [
    employees,
    setEmployees,
  ] =
    useState([]);


  const [
    existingChildMasterDataIds,
    setExistingChildMasterDataIds,
  ] =
    useState([]);


  const [
    processRows,
    setProcessRows,
  ] =
    useState([]);


  const [
    employeeModalOpen,
    setEmployeeModalOpen,
  ] =
    useState(false);


  const [
    editingProcessId,
    setEditingProcessId,
  ] =
    useState(null);


  const [
    selectedEmployeeIds,
    setSelectedEmployeeIds,
  ] =
    useState([]);


  // =======================================================
  // DEFAULT DATE
  // =======================================================

  useEffect(() => {

    if (
      dayjs &&
      typeof dayjs === 'function'
    ) {

      form.setFieldsValue({

        declarationDate:
          dayjs(),

      });

    }

  }, []);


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

          'Description',

        ],

      };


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

                Description: {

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


      setProjects(
        data
      );

    } catch (error) {

      console.error(
        'Load project error:',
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
  // LOAD PARENT MASTER DATA
  // =======================================================

  const loadParentItems = async (
    projectId
  ) => {

    if (
      !projectId
    ) {

      setParentItems(
        []
      );

      return;

    }


    try {

      setParentItemLoading(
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

            idProject: {

              $eq:
                Number(
                  projectId
                ),

            },

          },

        ],

      };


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
              1000,

            sort: [
              '-id',
            ],

            fields: [

              'id',

              'parentId',

              'sourceType',

              'boqCode',

              'boqLine',

              'boqCategory',

              'itemName',

              'unit',

              'quantity',

              'unitPrice',

              'idSalaryRate',

              'idProject',

              'consumptionRatePerUnit',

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


      setParentItems(
        data
      );

    } catch (error) {

      console.error(
        'Load parent item error:',
        error
      );


      message.error(
        'Không thể tải danh sách hạng mục.'
      );

    } finally {

      setParentItemLoading(
        false
      );

    }

  };


  // =======================================================
  // LOAD CHILD MASTER DATA
  // =======================================================

  const loadChildItems = async (
    parentId
  ) => {

    if (
      !parentId
    ) {

      setChildItems(
        []
      );

      setProcessRows(
        []
      );

      return [];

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
              1000,

            fields: [

              'id',

              'parentId',

              'boqCode',

              'itemName',

              'unit',

              'quantity',

              'unitPrice',

              'consumptionRate',

              'consumptionRatePerUnit',

              'weightRatio',

              'idProcessType',

            ],

            appends: [

              'processType',

            ],

            filter:
              JSON.stringify({

                parentId: {

                  $eq:
                    Number(
                      parentId
                    ),

                },

              }),

          },

        });


      const data =
        response?.data?.data ||
        [];


      setChildItems(
        data
      );


      return data;

    } catch (error) {

      console.error(
        'Load child item error:',
        error
      );


      message.error(
        'Không thể tải danh sách công đoạn.'
      );


      return [];

    }

  };


  // =======================================================
  // LOAD EXISTING DECLARATIONS
  // =======================================================

  const loadExistingDeclarations = async (
    areaMappingId
  ) => {

    if (
      !areaMappingId
    ) {

      setExistingChildMasterDataIds(
        []
      );

      return {

        uniqueIds:
          [],

        data:
          [],

      };

    }


    try {

      const response =
        await ctx.request({

          url:
            `${DECLARATION_COLLECTION}:list`,

          method:
            'get',

          params: {

            page:
              1,

            pageSize:
              10000,

            fields: [

              'id',

              'idMasterDataApp',

              'parentId',

              'idBoqAreaMapping',

              'actualConsumptionRate',

              'totalAmount',

              'declarationType',

            ],

            appends: [

              'boqAreaMapping',

              'masterDataApp',

              'employeeWorkers.employee',

            ],

            filter:
              JSON.stringify({

                $and: [

                  {

                    idBoqAreaMapping: {

                      $eq:
                        Number(
                          areaMappingId
                        ),

                    },

                  },

                  {

                    declarationType: {

                      $eq:
                        DECLARATION_TYPE,

                    },

                  },

                ],

              }),

          },

        });


      const data =
        response?.data?.data ||
        [];


      const childDeclarations =
        data.filter(
          item =>
            item.parentId !== null &&
            item.parentId !== undefined
        );


      const ids =
        childDeclarations

          .map(
            item =>
              Number(
                getRelationId(
                  item.idMasterDataApp
                )
              )
          )

          .filter(
            id =>
              !Number.isNaN(
                id
              )
          );


      const uniqueIds =
        [
          ...new Set(
            ids
          ),
        ];


      setExistingChildMasterDataIds(
        uniqueIds
      );


      return {

        uniqueIds,

        data:
          childDeclarations,

      };

    } catch (error) {

      console.error(
        'Load existing declarations error:',
        error
      );


      setExistingChildMasterDataIds(
        []
      );


      return {

        uniqueIds:
          [],

        data:
          [],

      };

    }

  };


  // =======================================================
  // FIND EXISTING PARENT DECLARATION
  // =======================================================

  const findExistingParentDeclaration = async (
    masterDataId,
    areaMappingId
  ) => {

    try {

      const response =
        await ctx.request({

          url:
            `${DECLARATION_COLLECTION}:list`,

          method:
            'get',

          params: {

            page:
              1,

            pageSize:
              1,

            fields: [

              'id',

              'idMasterDataApp',

              'parentId',

              'idBoqAreaMapping',

              'declarationType',

              'actualConsumptionRate',

              'totalAmount',

            ],

            filter:
              JSON.stringify({

                $and: [

                  {

                    idMasterDataApp: {

                      $eq:
                        Number(
                          masterDataId
                        ),

                    },

                  },

                  {

                    idBoqAreaMapping: {

                      $eq:
                        Number(
                          areaMappingId
                        ),

                    },

                  },

                  {

                    parentId: {

                      $is:
                        null,

                    },

                  },

                  {

                    declarationType: {

                      $eq:
                        DECLARATION_TYPE,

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
        data.length > 0
          ? data[0]
          : null
      );

    } catch (error) {

      console.error(
        'Find existing parent declaration error:',
        error
      );

      throw error;

    }

  };


  // =======================================================
  // LOAD AREA
  // =======================================================

  const loadAreas = async (
    masterDataId
  ) => {

    if (
      !masterDataId
    ) {

      setAreaOptions(
        []
      );

      return;

    }


    try {

      const response =
        await ctx.request({

          url:
            `${BOQ_AREA_MAPPING_COLLECTION}:list`,

          method:
            'get',

          params: {

            page:
              1,

            pageSize:
              1000,

            sort: [
              '-id',
            ],

            fields: [

              'id',

              'idMasterDataApp',

              'idArea',

              'quantity',

            ],

            appends: [

              'area',

              'masterDataApp',

            ],

            filter:
              JSON.stringify({

                idMasterDataApp: {

                  $eq:
                    Number(
                      masterDataId
                    ),

                },

              }),

          },

        });


      const data =
        response?.data?.data ||
        [];


      setAreaOptions(
        data
      );

    } catch (error) {

      console.error(
        'Load area error:',
        error
      );


      message.error(
        'Không thể tải danh sách khu vực.'
      );

    }

  };


  // =======================================================
  // LOAD PROJECT EMPLOYEES
  // =======================================================

  const loadProjectEmployees = async (
    projectId
  ) => {

    if (
      !projectId
    ) {

      setEmployees(
        []
      );

      return;

    }


    try {

      const response =
        await ctx.request({

          url:
            `${PROJECT_EMPLOYEE_COLLECTION}:list`,

          method:
            'get',

          params: {

            page:
              1,

            pageSize:
              10000,

            fields: [

              'id',

              'idEmployee',

              'idProject',

              'idTeamLeader',

              'isTeamLeader',

            ],

            appends: [

              'employee',
              'employee.Position',
              'employee.skillLevel',

            ],

            filter:
              JSON.stringify({

                $and: [

                  {

                    idProject: {

                      $eq:
                        Number(
                          projectId
                        ),

                    },

                  },

                  {

                    isTeamLeader: {

                      $eq:
                        false,

                    },

                  },

                ],

              }),

          },

        });


      const projectEmployeeData =
        response?.data?.data ||
        [];


      const employeeList =
        projectEmployeeData

          .map(
            item =>
              item.employee
          )

          .filter(
            Boolean
          );


      setEmployees(
        employeeList
      );

    } catch (error) {

      console.error(
        'Load project employees error:',
        error
      );


      message.error(
        'Không thể tải danh sách nhân viên thuộc dự án.'
      );

    }

  };


  // =======================================================
  // INITIAL LOAD
  // =======================================================

  useEffect(() => {

    loadProjects();

  }, []);


  // =======================================================
  // HANDLE PROJECT CHANGE
  // =======================================================

  const handleProjectChange = async (
    projectId
  ) => {

    setSelectedProject(
      projectId
    );

    setSelectedParentItem(
      null
    );

    setSelectedArea(
      null
    );

    setParentItems(
      []
    );

    setChildItems(
      []
    );

    setProcessRows(
      []
    );

    setAreaOptions(
      []
    );

    setEmployees(
      []
    );

    setExistingChildMasterDataIds(
      []
    );


    form.setFieldsValue({

      idMasterDataApp:
        null,

      idBoqAreaMapping:
        null,

    });


    if (
      !projectId
    ) {

      return;

    }


    await Promise.all([

      loadParentItems(
        projectId
      ),

      loadProjectEmployees(
        projectId
      ),

    ]);

  };


  // =======================================================
  // HANDLE PARENT ITEM CHANGE
  // =======================================================

  const handleParentItemChange = async (
    masterDataId
  ) => {

    setSelectedParentItem(
      masterDataId
    );

    setSelectedArea(
      null
    );

    setChildItems(
      []
    );

    setProcessRows(
      []
    );

    setAreaOptions(
      []
    );

    setExistingChildMasterDataIds(
      []
    );


    form.setFieldsValue({

      idBoqAreaMapping:
        null,

    });


    if (
      !masterDataId
    ) {

      return;

    }


    try {

      setLoading(
        true
      );


      const [
        children,
      ] =
        await Promise.all([

          loadChildItems(
            masterDataId
          ),

          loadAreas(
            masterDataId
          ),

        ]);


      const rows =
        children.map(
          item => ({

            key:
              item.id,

            id:
              item.id,

            name:
              item.itemName ||
              item.title ||
              '-',

            masterData:
              item,

            processType:
              item.processType,

            employeeIds:
              [],

            employeeWorks:
              [],

            existingDeclaration:
              null,

            disabled:
              false,

          })
        );


      setProcessRows(
        rows
      );

    } catch (error) {

      console.error(
        'Handle parent item error:',
        error
      );

    } finally {

      setLoading(
        false
      );

    }

  };


  // =======================================================
  // HANDLE AREA CHANGE
  // =======================================================

  const handleAreaChange = async (
    areaMappingId
  ) => {

    const area =
      areaOptions.find(
        item =>
          Number(
            item.id
          ) ===
          Number(
            areaMappingId
          )
      );


    setSelectedArea(
      area ||
      null
    );

    setExistingChildMasterDataIds(
      []
    );


    if (
      !areaMappingId
    ) {

      setProcessRows(
        previous =>
          previous.map(
            row => ({

              ...row,

              disabled:
                false,

              existingDeclaration:
                null,

              employeeWorks:
                [],

              employeeIds:
                [],

            })
          )
      );

      return;

    }


    try {

      setLoading(
        true
      );


      const result =
        await loadExistingDeclarations(
          areaMappingId
        );


      const existingIds =
        result?.uniqueIds ||
        [];


      const existingDeclarations =
        result?.data ||
        [];


      setProcessRows(
        previous =>
          previous.map(
            row => {

              const existingDeclaration =
                existingDeclarations.find(
                  item =>
                    Number(
                      getRelationId(
                        item.idMasterDataApp
                      )
                    ) ===
                    Number(
                      row.id
                    )
                );


              const isDeclared =
                !!existingDeclaration ||
                existingIds.includes(
                  Number(
                    row.id
                  )
                );


              const employeeWorks =
                existingDeclaration?.employeeWorkers ||
                [];


              return {

                ...row,

                disabled:
                  isDeclared,

                existingDeclaration:
                  existingDeclaration ||
                  null,

                employeeWorks,

                employeeIds:
                  isDeclared
                    ? []
                    : (
                      row.employeeIds ||
                      []
                    ),

              };

            }
          )
      );

    } catch (error) {

      console.error(
        'Handle area change error:',
        error
      );


      message.error(
        'Không thể tải dữ liệu khai báo của khu vực.'
      );

    } finally {

      setLoading(
        false
      );

    }

  };


  // =======================================================
  // GET SELECTED PARENT
  // =======================================================

  const selectedParentRecord =
    useMemo(
      () =>
        parentItems.find(
          item =>
            Number(
              item.id
            ) ===
            Number(
              selectedParentItem
            )
        ),
      [

        parentItems,

        selectedParentItem,

      ]
    );


  // =======================================================
  // UNIT PRICE
  // =======================================================

  const salaryValue =
    selectedParentRecord?.unitPrice ??
    null;


  // =======================================================
  // UPDATE PROCESS ROW
  // =======================================================

  const updateProcessRow = (
    processId,
    field,
    value
  ) => {

    setProcessRows(
      previous =>
        previous.map(
          row => {

            if (
              Number(
                row.id
              ) !==
              Number(
                processId
              )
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

  };


  // =======================================================
  // OPEN EMPLOYEE MODAL
  // =======================================================

  const openEmployeeModal = (
    record
  ) => {

    setEditingProcessId(
      record.id
    );


    setSelectedEmployeeIds(
      (
        record.employeeIds ||
        []
      ).map(
        id =>
          Number(
            id
          )
      )
    );


    setEmployeeModalOpen(
      true
    );

  };


  // =======================================================
  // SAVE EMPLOYEE SELECTION
  // =======================================================

  const saveEmployeeSelection = () => {

    if (
      !editingProcessId
    ) {

      return;

    }


    updateProcessRow(

      editingProcessId,

      'employeeIds',

      selectedEmployeeIds

    );


    setEmployeeModalOpen(
      false
    );

    setEditingProcessId(
      null
    );

  };


  // =======================================================
  // GET EMPLOYEE
  // =======================================================

  const getEmployeeById = (
    employeeId
  ) =>
    employees.find(
      employee =>
        Number(
          employee.id
        ) ===
        Number(
          employeeId
        )
    );


  // =======================================================
  // CREATE DECLARATION
  // =======================================================

  const createDeclaration = async (
    data
  ) => {

    const response =
      await ctx.request({

        url:
          `${DECLARATION_COLLECTION}:create`,

        method:
          'post',

        data,

      });


    return (
      response?.data?.data ||
      response?.data
    );

  };


  // =======================================================
  // CREATE DECLARATION WORKER
  // =======================================================

  const createDeclarationWorker = async (
    declarationId,
    employeeId
  ) => {

    await ctx.request({

      url:
        `${DECLARATION_WORKER_COLLECTION}:create`,

      method:
        'post',

      data: {

        idConstructionDeclaration:
          Number(
            declarationId
          ),

        idEmployee:
          Number(
            employeeId
          ),

      },

    });

  };


  // =======================================================
  // SUBMIT
  // =======================================================

  const handleSubmit = async (
    values
  ) => {

    if (
      !selectedProject
    ) {

      message.warning(
        'Vui lòng chọn dự án.'
      );

      return;

    }


    if (
      !selectedParentItem
    ) {

      message.warning(
        'Vui lòng chọn hạng mục.'
      );

      return;

    }


    if (
      !selectedArea
    ) {

      message.warning(
        'Vui lòng chọn khu vực.'
      );

      return;

    }


    if (
      !values.declarationDate
    ) {

      message.warning(
        'Vui lòng chọn ngày khai báo.'
      );

      return;

    }


    Modal.confirm({

      title:
        'Xác nhận lưu',

      content:
        'Hệ thống sẽ kiểm tra record hạng mục đã tồn tại và chỉ tạo các công đoạn có nhân viên thực hiện.',

      okText:
        'Lưu',

      cancelText:
        'Hủy',

      centered:
        true,

      onOk:
        async () => {

          try {

            setLoading(
              true
            );


            const declarationDate =
              values.declarationDate &&
                typeof values.declarationDate.format ===
                'function'
                ? values.declarationDate.format(
                  'YYYY-MM-DD'
                )
                : null;


            // ==========================================
            // TÍNH DỮ LIỆU RECORD CHA
            // ==========================================

            const areaQuantity =
              toNumber(
                selectedArea?.quantity
              );


            const parentConsumptionRatePerUnit =
              toNumber(
                selectedParentRecord?.consumptionRatePerUnit
              );


            const parentActualConsumptionRate =
              areaQuantity *
              parentConsumptionRatePerUnit;


            const parentTotalAmount =
              selectedParentRecord.unitPrice *
              parentActualConsumptionRate *
              areaQuantity;


            // ==========================================
            // KIỂM TRA RECORD CHA
            // ==========================================

            const existingParentDeclaration =
              await findExistingParentDeclaration(

                selectedParentItem,

                selectedArea.id

              );


            let parentDeclarationId;


            // ==========================================
            // CHƯA CÓ RECORD CHA
            // → TẠO MỚI
            // ==========================================

            if (
              !existingParentDeclaration
            ) {

              const parentDeclaration =
                await createDeclaration({

                  idMasterDataApp:
                    Number(
                      selectedParentItem
                    ),

                  idBoqAreaMapping:
                    Number(
                      selectedArea.id
                    ),

                  declarationType:
                    DECLARATION_TYPE,

                  actualConsumptionRate:
                    parentActualConsumptionRate,

                  totalAmount:
                    parentTotalAmount,

                  declarationDate,

                });


              parentDeclarationId =
                parentDeclaration?.id;


              if (
                !parentDeclarationId
              ) {

                throw new Error(
                  'Không thể tạo khai báo hạng mục cha.'
                );

              }

            } else {

              // ======================================
              // RECORD CHA ĐÃ TỒN TẠI
              // → KHÔNG TẠO LẠI
              // ======================================

              parentDeclarationId =
                existingParentDeclaration.id;

            }


            // ==========================================
            // CHỈ LẤY CÔNG ĐOẠN:
            //
            // 1. CHƯA KHAI BÁO
            // 2. CÓ NHÂN VIÊN THỰC HIỆN
            // ==========================================

            const activeRows =
              processRows.filter(
                row =>
                  !row.disabled &&
                  Array.isArray(
                    row.employeeIds
                  ) &&
                  row.employeeIds.length > 0
              );


            // ==========================================
            // CREATE CHILD DECLARATIONS
            // ==========================================

            for (
              const row of activeRows
            ) {

              const weightRatio =
                toNumber(
                  row.masterData?.weightRatio
                );


              const childActualConsumptionRate =
                parentActualConsumptionRate *
                weightRatio;


              const childTotalAmount =
                parentTotalAmount *
                weightRatio;


              // ======================================
              // TÍNH WORKING HOURS
              //
              // workingHours =
              // actualConsumptionRate /
              // số lượng nhân viên được chọn
              // ======================================

              const employeeCount =
                Array.isArray(
                  row.employeeIds
                )
                  ? row.employeeIds.length
                  : 0;


              const workingHours =
                employeeCount > 0
                  ? childActualConsumptionRate /
                  employeeCount
                  : 0;


              const childDeclaration =
                await createDeclaration({

                  idMasterDataApp:
                    Number(
                      row.id
                    ),

                  parentId:
                    Number(
                      parentDeclarationId
                    ),

                  idBoqAreaMapping:
                    Number(
                      selectedArea.id
                    ),

                  declarationType:
                    DECLARATION_TYPE,

                  actualConsumptionRate:
                    childActualConsumptionRate,

                  // ==================================
                  // GIỜ LÀM VIỆC CỦA MỖI NHÂN VIÊN
                  // ==================================

                  workingHours:
                    workingHours,

                  totalAmount:
                    childTotalAmount,

                  declarationDate,

                });


              const childDeclarationId =
                childDeclaration?.id;


              if (
                !childDeclarationId
              ) {

                throw new Error(
                  `Không thể tạo khai báo công đoạn "${row.name}".`
                );

              }


              // ======================================
              // CREATE EMPLOYEE WORKERS
              // ======================================

              for (
                const employeeId of
                row.employeeIds
              ) {

                await createDeclarationWorker(

                  childDeclarationId,

                  employeeId

                );

              }

            }


            message.success(
              existingParentDeclaration
                ? 'Đã sử dụng record hạng mục hiện có và bổ sung các công đoạn mới.'
                : 'Tạo khai báo thi công thành công.'
            );


            setTimeout(
              () => {

                ctx.view.close();

              },
              500
            );

          } catch (error) {

            console.error(
              'Create declaration error:',
              error
            );


            message.error(
              error?.message ||
              'Tạo khai báo thi công thất bại.'
            );

          } finally {

            setLoading(
              false
            );

          }

        },

    });

  };


  // =======================================================
  // OPTIONS
  // =======================================================

  const projectOptions =
    projects.map(
      project => ({

        value:
          project.id,

        label:
          `${project.Project_definition || ''}` +
          (
            project.Description
              ? ` - ${project.Description}`
              : ''
          ),

      })
    );


  const parentItemOptions =
    parentItems.map(
      item => ({

        value:
          item.id,

        label:
          `${item.itemName || '-'}${item.boqCode
            ? ` (BOQ: ${item.boqCode})`
            : ''
          }`,

      })
    );


  const areaSelectOptions =
    areaOptions.map(
      item => {

        const areaName =
          item.area?.fullName ||
          item.area?.name ||
          item.idArea ||
          '-';


        return {

          value:
            item.id,

          label:
            areaName,

        };

      }
    );


  // =======================================================
  // PROCESS COLUMNS
  // =======================================================

  const processColumns = [

    {

      title:
        'Tên công đoạn',

      dataIndex:
        'name',

      key:
        'name',

      width:
        300,

      render: (
        value,
        record
      ) => (

        <Flex
          gap={4}
          align="center"
        >

          <Typography.Text
            strong
            disabled={
              record.disabled
            }
          >

            {
              record.processType?.name ||
              value ||
              '-'
            }

          </Typography.Text>


          {
            record.disabled &&
            (
              <Tag
                color="success"
              >

                Đã khai báo

              </Tag>
            )
          }

        </Flex>

      ),

    },


    {

      title:
        'Nhân viên thực hiện',

      dataIndex:
        'employeeIds',

      key:
        'employeeIds',

      width:
        500,

      render: (
        employeeIds,
        record
      ) => {

        // ===============================================
        // CÔNG ĐOẠN ĐÃ KHAI BÁO
        // ===============================================

        if (
          record.disabled
        ) {

          const employeeWorks =
            record.employeeWorks ||
            [];


          if (
            employeeWorks.length === 0
          ) {

            return (

              <Typography.Text
                type="secondary"
              >

                Chưa có nhân viên

              </Typography.Text>

            );

          }


          return (

            <Flex
              wrap="wrap"
              gap={8}
              align="center"
            >

              {
                employeeWorks.map(
                  item => {

                    const employee =
                      item?.employee ||
                      {};


                    return (

                      <Tag
                        key={
                          item.id
                        }
                      >

                        {
                          employee.name ||
                          employee.fullName ||
                          employee.code ||
                          '-'
                        }

                      </Tag>

                    );

                  }
                )
              }

            </Flex>

          );

        }


        // ===============================================
        // CÔNG ĐOẠN CHƯA KHAI BÁO
        // ===============================================

        const selectedEmployees =
          (
            employeeIds ||
            []
          )
            .map(
              employeeId =>
                getEmployeeById(
                  employeeId
                )
            )
            .filter(
              Boolean
            );


        // ===============================================
        // CHƯA CHỌN NHÂN VIÊN
        // ===============================================

        if (
          selectedEmployees.length === 0
        ) {

          return (

            <Button
              icon={
                <UserOutlined />
              }
              onClick={() =>
                openEmployeeModal(
                  record
                )
              }
            >

              Chọn nhân viên

            </Button>

          );

        }


        // ===============================================
        // ĐÃ CHỌN NHÂN VIÊN
        // ===============================================

        return (

          <Flex
            wrap="wrap"
            gap={8}
            align="center"
          >

            {
              selectedEmployees.map(
                employee => (

                  <Tag
                    key={
                      employee.id
                    }
                  >

                    {
                      employee.name ||
                      employee.fullName ||
                      employee.code ||
                      '-'
                    }

                  </Tag>

                )
              )
            }


            <Button
              type="dashed"
              icon={
                <PlusOutlined />
              }
              onClick={() =>
                openEmployeeModal(
                  record
                )
              }
              title="Thêm nhân viên"
            />

          </Flex>

        );

      },

    },

  ];


  // =======================================================
  // EMPLOYEE MODAL COLUMNS
  // =======================================================

  const employeeModalColumns = [

    {

      title:
        'Mã nhân viên',

      dataIndex:
        'code',

      key:
        'code',

      width:
        140,

    },


    {

      title:
        'Tên nhân viên',

      key:
        'name',

      render: (
        _,
        record
      ) =>
        record.name ||
        record.fullName ||
        '-',

    },


    {

      title:
        'Chức vụ',

      key:
        'osition',

      width:
        160,

      render: (
        _,
        record
      ) =>
        record?.Position?.name ||
        record?.position?.name ||
        '-',

    },


    {

      title:
        'Tay nghề',

      key:
        'skillLevel',

      width:
        140,

      render: (
        _,
        record
      ) =>
        record?.skillLevel?.name ||
        record?.skillLevel?.title ||
        '-',

    },

  ];


  // =======================================================
  // EMPLOYEE ROW SELECTION
  // =======================================================

  const employeeRowSelection = {

    selectedRowKeys:
      selectedEmployeeIds,

    onChange: (
      keys
    ) => {

      const normalizedKeys =
        keys.map(
          key =>
            Number(
              key
            )
        );


      if (
        normalizedKeys.length >
        MAX_EMPLOYEES_PER_PROCESS
      ) {

        message.warning(
          `Mỗi công đoạn chỉ được chọn tối đa ${MAX_EMPLOYEES_PER_PROCESS} nhân viên.`
        );

        return;

      }


      setSelectedEmployeeIds(
        normalizedKeys
      );

    },

    getCheckboxProps: (
      record
    ) => ({

      disabled:
        !selectedEmployeeIds.includes(
          Number(
            record.id
          )
        ) &&
        selectedEmployeeIds.length >=
        MAX_EMPLOYEES_PER_PROCESS,

    }),

  };


  // =======================================================
  // RENDER
  // =======================================================

  return (

    <div
      style={{
        width:
          '100%',
        paddingBottom:
          16,
      }}
    >

      <Spin
        spinning={
          loading
        }
      >

        <Form
          form={
            form
          }
          layout="vertical"
          onFinish={
            handleSubmit
          }
        >

          {/* ================================================= */}
          {/* ROW 1 */}
          {/* ================================================= */}

          <div
            style={{

              display:
                'grid',

              gridTemplateColumns:
                'repeat(2, minmax(0, 1fr))',

              gap:
                16,

              marginBottom:
                8,

            }}
          >

            <Form.Item
              label="Dự án"
              name="idProject"
              rules={[

                {

                  required:
                    true,

                  message:
                    'Vui lòng chọn dự án.',

                },

              ]}
            >

              <Select
                showSearch
                allowClear
                filterOption={false}
                loading={
                  projectLoading
                }
                placeholder="Chọn dự án"
                options={
                  projectOptions
                }
                onSearch={
                  loadProjects
                }
                onChange={
                  handleProjectChange
                }
              />

            </Form.Item>


            <Form.Item
              label="Ngày khai báo"
              name="declarationDate"
              rules={[

                {

                  required:
                    true,

                  message:
                    'Vui lòng chọn ngày khai báo.',

                },

              ]}
            >

              <DatePicker
                style={{
                  width:
                    '100%',
                }}
                format="DD/MM/YYYY"
              />

            </Form.Item>

          </div>


          {/* ================================================= */}
          {/* ROW 2 */}
          {/* ================================================= */}

          <div
            style={{

              display:
                'grid',

              gridTemplateColumns:
                'repeat(2, minmax(0, 1fr))',

              gap:
                16,

              marginBottom:
                8,

            }}
          >

            <Form.Item
              label="Hạng mục"
              name="idMasterDataApp"
              rules={[

                {

                  required:
                    true,

                  message:
                    'Vui lòng chọn hạng mục.',

                },

              ]}
            >

              <Select
                showSearch
                allowClear
                optionFilterProp="label"
                loading={
                  parentItemLoading
                }
                disabled={
                  !selectedProject
                }
                placeholder="Chọn hạng mục"
                options={
                  parentItemOptions
                }
                onChange={
                  handleParentItemChange
                }
              />

            </Form.Item>


            <Form.Item
              label="Khu vực"
              name="idBoqAreaMapping"
              rules={[

                {

                  required:
                    true,

                  message:
                    'Vui lòng chọn khu vực.',

                },

              ]}
            >

              <Select
                showSearch
                allowClear
                optionFilterProp="label"
                disabled={
                  !selectedParentItem
                }
                placeholder="Chọn khu vực"
                options={
                  areaSelectOptions
                }
                onChange={
                  handleAreaChange
                }
              />

            </Form.Item>

          </div>


          {/* ================================================= */}
          {/* BOQ INFORMATION */}
          {/* ================================================= */}

          <div
            style={{

              display:
                'grid',

              gridTemplateColumns:
                'repeat(5, minmax(0, 1fr))',

              gap:
                16,

              padding:
                16,

              marginBottom:
                16,

              border:
                '1px solid #f0f0f0',

              borderRadius:
                8,

              background:
                '#fafafa',

            }}
          >

            <div>

              <Typography.Text
                type="secondary"
                style={{
                  fontSize:
                    16,
                  fontWeight:
                    600,
                }}
              >
                Mã BOQ
              </Typography.Text>

              <div>
                <Typography.Text strong>
                  {
                    selectedParentRecord?.boqCode ||
                    '-'
                  }
                </Typography.Text>
              </div>

            </div>


            <div>

              <Typography.Text
                type="secondary"
                style={{
                  fontSize:
                    16,
                  fontWeight:
                    600,
                }}
              >
                Đơn vị
              </Typography.Text>

              <div>
                <Typography.Text strong>
                  {
                    selectedParentRecord?.unit ||
                    '-'
                  }
                </Typography.Text>
              </div>

            </div>


            <div>

              <Typography.Text
                type="secondary"
                style={{
                  fontSize:
                    16,
                  fontWeight:
                    600,
                }}
              >
                Số lượng
              </Typography.Text>

              <div>
                <Typography.Text strong>
                  {
                    formatNumber(
                      selectedParentRecord?.quantity
                    )
                  }
                </Typography.Text>
              </div>

            </div>


            <div>

              <Typography.Text
                type="secondary"
                style={{
                  fontSize:
                    16,
                  fontWeight:
                    600,
                }}
              >
                Số lượng hoàn thành
              </Typography.Text>

              <div>
                <Typography.Text strong>
                  {
                    formatNumber(
                      selectedArea?.quantity
                    )
                  }
                </Typography.Text>
              </div>

            </div>


            <div>

              <Typography.Text
                type="secondary"
                style={{
                  fontSize:
                    16,
                  fontWeight:
                    600,
                }}
              >
                Đơn giá (VNĐ)
              </Typography.Text>

              <div>
                <Typography.Text strong>
                  {
                    formatNumber(
                      salaryValue
                    )
                  }
                </Typography.Text>
              </div>

            </div>

          </div>


          {/* ================================================= */}
          {/* PROCESS LIST */}
          {/* ================================================= */}

          <Flex
            vertical
            style={{
              marginBottom:
                12,
            }}
          >

            <Typography.Title
              level={5}
              style={{
                marginBottom:
                  0,
              }}
            >
              Danh sách công đoạn
            </Typography.Title>


            <Typography.Text
              type="secondary"
            >
              Chỉ các công đoạn có nhân viên thực hiện mới được tạo khi lưu.
            </Typography.Text>

          </Flex>


          <Table
            rowKey="id"
            bordered
            size="middle"
            columns={
              processColumns
            }
            dataSource={
              processRows
            }
            pagination={
              false
            }
            scroll={{
              x:
                800,
            }}
            locale={{
              emptyText:
                selectedParentItem
                  ? 'Không có công đoạn.'
                  : 'Vui lòng chọn hạng mục.',
            }}
          />


          {/* ================================================= */}
          {/* SAVE */}
          {/* ================================================= */}

          <Flex
            justify="end"
            style={{
              marginTop:
                20,
            }}
          >

            <Button
              type="primary"
              htmlType="submit"
              icon={
                <SaveOutlined />
              }
              loading={
                loading
              }
            >
              Lưu
            </Button>

          </Flex>

        </Form>


        {/* ================================================= */}
        {/* EMPLOYEE MODAL */}
        {/* ================================================= */}

        <Modal
          open={
            employeeModalOpen
          }
          title="Chọn nhân viên thực hiện"
          width={
            850
          }
          centered
          okText="Xác nhận"
          cancelText="Hủy"
          onCancel={() => {

            setEmployeeModalOpen(
              false
            );

            setEditingProcessId(
              null
            );

          }}
          onOk={
            saveEmployeeSelection
          }
        >

          <Typography.Text
            type="secondary"
            style={{
              display:
                'block',
              marginBottom:
                12,
            }}
          >
            Chọn tối đa {MAX_EMPLOYEES_PER_PROCESS} nhân viên cho mỗi công đoạn.
          </Typography.Text>


          <Table
            rowKey="id"
            bordered
            size="middle"
            rowSelection={
              employeeRowSelection
            }
            columns={
              employeeModalColumns
            }
            dataSource={
              employees
            }
            pagination={{
              pageSize:
                10,
              showSizeChanger:
                false,
            }}
          />

        </Modal>

      </Spin>

    </div>

  );

};


// =========================================================
// RENDER
// =========================================================

ctx.render(
  <App />
);