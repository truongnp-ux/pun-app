/**
 * ============================================================================
 * CHỨC NĂNG TẠO KHAI BÁO THẦU PHỤ (CREATE DECLARATION COMPONENT)
 * File: ThauPhu/create.jsx
 * 
 * - Sử dụng Form chuẩn của Ant Design kết hợp với ctx?.form từ NocoBase RunJS
 *   (tham khảo: https://nocode.docs.nocobase.com/runjs/context/form & https://ant.design/components/form)
 * - Tự động validate bằng form.validateFields(), hỗ trợ ctx?.form liên thông với NocoBase
 * - Logic tạo 2 tầng:
 *   1. Tạo hoặc lấy PUN_TP_Declaration_Items (field: reportBoqId, sourceType="REPORT_BOQ")
 *   2. Tạo các constructionDeclarations thuộc PUN_TP_Declaration_Items
 * - Giao diện:
 *   + Ant Design Form layout="vertical" với Form.Item cho Dự án và Ngày khai báo
 *   + Select Dự án (MD_Project, phân trang 20, search mã/tên, infinite scroll)
 *   + DatePicker Ngày khai báo (chỉ cho phép hôm nay và 2 ngày trước, không default)
 *   + Table 1: Danh sách hạng mục thi công (TD_ReportBOQ, TPFO/MNVT NZ, checkbox chọn)
 *   + Table 2: Khai báo theo PO Line & Nhà Cung Cấp (load qua workflow theo PO & BOQ)
 *   + Modal đính kèm biên bản/hình ảnh (chỉ lưu danh sách file tạm, chưa upload ngay)
 * ============================================================================
 */

const { React, antd, antdIcons, dayjs: ctxDayjs } = ctx.libs;

const {
  Form,
  Select,
  DatePicker,
  Table,
  Button,
  Dropdown,
  Alert,
  Typography,
  message,
  Modal,
  Spin,
  Flex,
  Tag,
  Input,
  InputNumber,
  Tooltip,
  Card,
  Row,
  Col,
  Space,
  Upload,
  Empty,
  Popconfirm,
  Badge,
} = antd;

const {
  SearchOutlined,
  ReloadOutlined,
  SaveOutlined,
  DeleteOutlined,
  CopyOutlined,
  PaperClipOutlined,
  UploadOutlined,
  InboxOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  FileExcelOutlined,
  DownloadOutlined,
} = antdIcons;

const { useState, useEffect, useMemo, useCallback, useRef } = React;
const dayjs = ctxDayjs || window.dayjs;

// =========================================================
// COLLECTIONS & CONFIGURATION
// =========================================================
const PROJECT_COLLECTION = 'MD_Project';
const SM_PROJECT_COLLECTION = 'PUN_SM_MDProjects';
const REPORT_BOQ_COLLECTION = 'TD_ReportBOQ';
const PUN_REPORT_BOQ_IMPORTED_COLLECTION = "PUN_Report_BOQ_Imported";
const AREA_COLLECTION = 'PUN_Areas';
const VENDOR_COLLECTION = 'MD_Vendor';
const DECLARATION_ITEMS_COLLECTION = 'PUN_TP_Declaration_Items';
const QSS_DECLARATION_ITEMS_COLLECTION = 'PUN_TP_QSS_Declaration_Items';
const CONSTRUCTION_DECLARATION_COLLECTION = 'PUN_TP_Construction_Declaration';
const ATTACHMENT_COLLECTION = 'PUN_Attachments';
// TODO: thay bằng key workflow thực tế. Workflow nhận actionType và tham số trong data.
const THAU_PHU_QUERY_WORKFLOW_KEY = 'xuzoz37208z';
const THAU_PHU_QUERY_WORKFLOW_TRIGGER = 'workflows';

function logResponse(data) {
  try {
    data = typeof data === "string" ? JSON.parse(data) : data;
  } catch { }
  return [...(data.messages || [])
    .flatMap((entry) => entry.message || [])]
}

const triggerThauPhuQueryWorkflow = async (data) => {
  const response = await ctx.request({
    url: `${THAU_PHU_QUERY_WORKFLOW_TRIGGER}:trigger?triggerWorkflows=${encodeURIComponent(THAU_PHU_QUERY_WORKFLOW_KEY)}`,
    method: 'post',
    data,
    skipNotify: true,
    transformResponse: [logResponse],
  });

  const result = response?.data ?? response;
  if (Array.isArray(result)) return result;

  const workflowMessages = result?.messages ?? response?.messages;
  if (Array.isArray(workflowMessages)) {
    return workflowMessages.flatMap((entry) => (
      Array.isArray(entry?.message) ? entry.message : []
    ));
  }

  if (Array.isArray(result?.rows)) return result.rows;
  if (Array.isArray(result?.data)) return result.data;
  return [];
};

const PAGE_SIZE_PROJECT = 20;
const PAGE_SIZE_AREA = 20;
const PAGE_SIZE_BOQ = 10;
const SOURCE_TYPE = 'REPORT_BOQ';
const IMPORT_SHEET_NAME = 'Dữ liệu import';
const AREA_SHEET_NAME = 'Danh sách khu vực';
const getCurrentUser = () => ctx.auth?.user || {};
const getCurrentUserRoles = async () => {
  const value = await ctx.getVar('ctx.user.roles.name');
  return (Array.isArray(value) ? value : [value])?.filter(r => r.startsWith("pun"))
    .map((role) => (typeof role === 'string' ? role : role?.name))
    .filter(Boolean);
};
const hasCurrentUserRole = (roles, roleName) => roles.includes(roleName);
const IMPORT_EXCEL_HEADERS = [
  'Mã BOQ',
  'Tên hạng mục',
  'Phân loại',
  'Nhà cung cấp',
  'Mã nhà cung cấp',
  'PO',
  'Line PO',
  'Trạng thái PO',
  'Số lượng PO',
  'Số lượng còn lại',
  'Khu vực (nhập đúng tên ở Sheet 2)',
  'Số lượng lắp đặt (bắt buộc)',
  'Ghi chú',
];

const normalizeImportKeyPart = (value) => String(value ?? '').trim().toLocaleLowerCase();
const buildOrderDeclarationKey = (orderId, orderType) =>
  `${String(orderId ?? '').trim()}|${String(orderType ?? '').trim().toUpperCase()}`;
const buildImportMatchKey = (row) => [
  row.serviceNumber,
  row.categorize,
  row.po,
  row.poLine,
  row.supplierCode || row.vendorName,
].map(normalizeImportKeyPart).join('|');

// =========================================================
// HELPER FORMATTERS
// =========================================================
const formatCurrency = (value, currency = "VND") => {
  if (value === null || value === undefined || value === '' || isNaN(Number(value))) {
    return '0 ' + currency;
  }

  const crr = currency || 'VND';

  const result = Number(value).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return result + ' ' + crr;
};

const formatNumber = (value) => {
  if (value === null || value === undefined || value === '' || isNaN(Number(value))) {
    return '0';
  }
  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
};

const parseExcelQuantity = (value) => {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  let text = String(value).trim();
  if (text.includes(',') && text.includes('.')) {
    text = text.lastIndexOf(',') > text.lastIndexOf('.')
      ? text.replace(/\./g, '').replace(',', '.')
      : text.replace(/,/g, '');
  } else if (text.includes(',')) {
    // formatNumber writes en-US thousands separators (for example, "1,234").
    // Keep support for decimal-comma input such as "1,5".
    text = /^-?\d{1,3}(,\d{3})+$/.test(text) ? text.replace(/,/g, '') : text.replace(',', '.');
  }
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
};

const getDeclaredQuantityLimit = (row) => Math.max(0, Number(row?.remainingQuantity || 0));


// =========================================================
// COMPONENT CHÍNH
// =========================================================
const CreateDeclarationComponent = () => {
  // Ưu tiên sử dụng ctx?.form từ NocoBase RunJS, fallback sang local Form.useForm() của Ant Design
  const [localForm] = Form.useForm();
  const form = ctx?.form || localForm;

  // -------------------------------------------------------
  // STATES: DỰ ÁN & NGÀY KHAI BÁO
  // -------------------------------------------------------
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [selectedProjectCode, setSelectedProjectCode] = useState(null);
  const [projectOptions, setProjectOptions] = useState([]);
  const [projectLoading, setProjectLoading] = useState(false);
  const [projectPage, setProjectPage] = useState(1);
  const [projectHasMore, setProjectHasMore] = useState(true);
  const [projectSearch, setProjectSearch] = useState('');
  const projectSearchTimeoutRef = useRef(null);
  const [isPunSM, setIsPunSM] = useState(false);
  const [rolesLoaded, setRolesLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    getCurrentUserRoles()
      .then((roles) => {
        if (active) setIsPunSM(hasCurrentUserRole(roles, 'punSM'));
      })
      .catch((error) => console.error('Không thể tải vai trò người dùng:', error))
      .finally(() => {
        if (active) setRolesLoaded(true);
      });
    return () => { active = false; };
  }, []);

  const [declarationDate, setDeclarationDate] = useState(null);

  // -------------------------------------------------------
  // STATES: KHU VỰC LẮP ĐẶT — per-row (mỗi dòng Table 2 có danh sách riêng)
  // rowAreaStates: Map<rowKey, { options, loading, page, hasMore, search }>
  // -------------------------------------------------------
  const [rowAreaStates, setRowAreaStates] = useState(() => new Map());
  const areaSearchTimeoutsRef = useRef(new Map()); // per-row debounce timers

  // Cache thông tin Vendor: supplierCode -> { id, name }
  const vendorCacheRef = useRef(new Map());

  // -------------------------------------------------------
  // STATES: TABLE 1 - DANH SÁCH HẠNG MỤC THI CÔNG (TD_ReportBOQ)
  // -------------------------------------------------------
  const [boqList, setBoqList] = useState([]);
  const [boqLoading, setBoqLoading] = useState(false);
  const [boqTotal, setBoqTotal] = useState(0);
  const [boqPage, setBoqPage] = useState(1);
  const [boqSearch, setBoqSearch] = useState('');
  const [subGroupOptions, setSubGroupOptions] = useState([]);
  const [subGroupLoading, setSubGroupLoading] = useState(false);
  const [boqSubGroupFilter, setBoqSubGroupFilter] = useState(undefined);
  const subGroupRequestRef = useRef(0);
  const [boqCategoryFilter, setBoqCategoryFilter] = useState(undefined);
  const [selectedBoqKeys, setSelectedBoqKeys] = useState([]);
  const [selectedBoqRows, setSelectedBoqRows] = useState([]);

  // -------------------------------------------------------
  // STATES: TABLE 2 - KHAI BÁO THEO PO LINE & NHÀ CUNG CẤP
  // -------------------------------------------------------
  const [declarationRows, setDeclarationRows] = useState([]);
  const [vendorFilterCode, setVendorFilterCode] = useState(undefined);
  const [noPoBoqs, setNoPoBoqs] = useState([]);
  const [negativeRemainingRows, setNegativeRemainingRows] = useState([]);
  const [noMaterialRows, setNoMaterialRows] = useState([]);
  const [selectedDeclarationRowKeys, setSelectedDeclarationRowKeys] = useState([]);
  const [bulkAreaId, setBulkAreaId] = useState(undefined);
  const [declarationLoading, setDeclarationLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // -------------------------------------------------------
  // STATES: MODAL ĐÍNH KÈM FILE
  // -------------------------------------------------------
  const [fileModalVisible, setFileModalVisible] = useState(false);
  const [currentFileRowId, setCurrentFileRowId] = useState(null);
  const [tempFileList, setTempFileList] = useState([]);
  const [importModalVisible, setImportModalVisible] = useState(false);
  const [importFileList, setImportFileList] = useState([]);
  const [importAnalysis, setImportAnalysis] = useState(null);
  const [importLoading, setImportLoading] = useState(false);

  const vendorFilterOptions = useMemo(() => {
    const vendors = new Map();
    declarationRows.forEach((row) => {
      const code = String(row?.supplierCode || '').trim();
      if (code && !vendors.has(code)) {
        vendors.set(code, {
          value: code,
          label: row.vendorName && row.vendorName !== '-' ? row.vendorName : code,
        });
      }
    });
    return [...vendors.values()].sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  }, [declarationRows]);

  const visibleDeclarationRows = useMemo(
    () => vendorFilterCode
      ? declarationRows.filter((row) => String(row?.supplierCode || '').trim() === vendorFilterCode)
      : declarationRows,
    [declarationRows, vendorFilterCode]
  );

  useEffect(() => {
    if (vendorFilterCode && !vendorFilterOptions.some((option) => option.value === vendorFilterCode)) {
      setVendorFilterCode(undefined);
    }
  }, [vendorFilterCode, vendorFilterOptions]);

  // Đọc giá trị khởi tạo từ ctx?.form nếu có sẵn
  useEffect(() => {
    if (ctx?.form?.getFieldsValue) {
      const initVals = ctx.form.getFieldsValue();
      if (initVals?.projectId) {
        setSelectedProjectId(initVals.projectId);
      }
      if (initVals?.declarationDate) {
        setDeclarationDate(initVals.declarationDate);
      }
    }
  }, []);

  // =======================================================
  // 1. LOAD DỰ ÁN (MD_Project - Phân trang & Infinite Scroll)
  // =======================================================
  const loadProjects = useCallback(async (page = 1, search = '', append = false) => {
    if (!rolesLoaded) return;
    try {
      const currentUser = getCurrentUser();
      setProjectLoading(true);
      if (isPunSM && !currentUser?.phone) {
        setProjectOptions([]);
        setProjectHasMore(false);
        return;
      }
      const filterConditions = [];
      if (isPunSM) {
        filterConditions.push({ 'employee.phoneNumber': { $eq: currentUser.phone } });
      }
      if (search && search.trim()) {
        const kw = search.trim();

        if (isPunSM) {
          filterConditions.push({
            $or: [
              { 'project.Project_definition': { $includes: kw } },
              { 'project.Name': { $includes: kw } },
            ],
          });
        } else {
          filterConditions.push({
            $or: [
              { Project_definition: { $includes: kw } },
              { Name: { $includes: kw } },
            ],
          });
        }

      }



      const params = isPunSM ? {
        page,
        pageSize: PAGE_SIZE_PROJECT,
        sort: ['-id'],
        fields: ['id', 'idEmployee'],
        appends: ['project', 'employee']
      } : {
        page,
        pageSize: PAGE_SIZE_PROJECT,
        sort: ['-id'],
        fields: ['id', 'Project_definition', 'Name'],
      };

      if (filterConditions.length > 0) {
        params.filter = JSON.stringify({ $and: filterConditions });
      }


      const collection =
        isPunSM
          ? SM_PROJECT_COLLECTION
          : PROJECT_COLLECTION;

      const response = await ctx.request({
        url: `${collection}:list`,
        method: 'get',
        params,
      });

      const list = response?.data?.data || [];
      const meta = response?.data?.meta || {};
      const totalCount = Number(meta.count ?? list.length);

      const options = isPunSM ? list
        .filter((item) => item?.project)
        .map((item) => ({
          value: item?.project.id,
          projectCode: String(item?.project.Project_definition),
          label: `${item?.project.Project_definition}${item?.project.Name ? ` - ${item?.project.Name}` : ''}`,
        })) : list
          .filter((item) => item?.Project_definition)
          .map((item) => ({
            value: item.id,
            projectCode: String(item.Project_definition),
            label: `${item.Project_definition}${item.Name ? ` - ${item.Name}` : ''}`,
          }));

      setProjectOptions((prev) => (append ? [...prev, ...options] : options));
      setProjectPage(page);
      setProjectHasMore(page * PAGE_SIZE_PROJECT < totalCount);
    } catch (error) {
      console.error('Lỗi khi tải danh sách dự án:', error);
      message.error('Không thể tải danh sách dự án.');
    } finally {
      setProjectLoading(false);
    }
  }, [isPunSM, rolesLoaded]);

  useEffect(() => {
    if (!rolesLoaded) return;
    loadProjects(1, '', false);
  }, [loadProjects, rolesLoaded]);

  const loadSubGroups = useCallback(async (projectCode) => {
    const requestId = ++subGroupRequestRef.current;
    if (!projectCode) {
      setSubGroupOptions([]);
      setSubGroupLoading(false);
      return;
    }
    setSubGroupLoading(true);
    try {
      const rows = await triggerThauPhuQueryWorkflow({
        actionType: 'GET_SUB_GROUPS',
        projectCode: String(projectCode),
      });
      if (requestId !== subGroupRequestRef.current) return;
      const uniqueValues = [...new Set(rows?.map((row) => String(row?.subGroup ?? '').trim())
        .filter(Boolean))];
      setSubGroupOptions(uniqueValues.map((value) => ({ value, label: value })));
    } catch (error) {
      if (requestId !== subGroupRequestRef.current) return;
      console.error('Lỗi tải danh sách subGroup từ TD_ReportBOQ:', error);
      message.error('Không thể tải danh sách nhóm hạng mục.');
      setSubGroupOptions([]);
    } finally {
      if (requestId === subGroupRequestRef.current) setSubGroupLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSubGroups(selectedProjectCode);
  }, [loadSubGroups, selectedProjectCode]);

  useEffect(() => {
    if (selectedProjectId == null || selectedProjectCode) return;
    const project = projectOptions.find((option) => String(option.value) === String(selectedProjectId));
    if (project?.projectCode) setSelectedProjectCode(project.projectCode);
  }, [projectOptions, selectedProjectId, selectedProjectCode]);

  const handleProjectSearch = (value) => {
    setProjectSearch(value);
    if (projectSearchTimeoutRef.current) clearTimeout(projectSearchTimeoutRef.current);
    projectSearchTimeoutRef.current = setTimeout(() => {
      loadProjects(1, value, false);
    }, 400);
  };

  const handleProjectScroll = (e) => {
    const { target } = e;
    if (target.scrollTop + target.offsetHeight >= target.scrollHeight - 20) {
      if (!projectLoading && projectHasMore) {
        loadProjects(projectPage + 1, projectSearch, true);
      }
    }
  };

  // =======================================================
  // 2. LOAD KHU VỰC LẮP ĐẶT — per-row (PUN_Areas theo Project ID)
  // Mỗi dòng trong Table 2 có danh sách khu vực độc lập.
  // =======================================================

  /** Hàm helper: cập nhật một field trong rowAreaStates cho một rowKey */
  const patchRowAreaState = (rowKey, patch) => {
    setRowAreaStates((prev) => {
      const next = new Map(prev);
      next.set(rowKey, { ...(next.get(rowKey) || { options: [], loading: false, page: 1, hasMore: true, search: '' }), ...patch });
      return next;
    });
  };

  /**
   * Load khu vực cho một dòng cụ thể.
   * @param {string} rowKey     - khóa định danh dòng trong Table 2
   * @param {number|string} projectId - ID dự án đang chọn
   * @param {number} page       - trang cần load
   * @param {string} search     - từ khoá tìm kiếm
   * @param {boolean} append    - true = nối thêm, false = thay mới
   */
  const loadAreasForRow = useCallback(async (rowKey, projectId, page = 1, search = '', append = false) => {
    if (!projectId || !rowKey) return;

    patchRowAreaState(rowKey, { loading: true });
    try {
      const parsedId = Number(projectId);
      const filterConditions = [
        {
          f_IDProject: { $eq: parsedId }
        },
      ];

      if (search && search.trim()) {
        filterConditions.push({ fullName: { $includes: search.trim() } });
      }

      const params = {
        page,
        pageSize: PAGE_SIZE_AREA,
        sort: ['-id'],
        fields: ['id', 'fullName', 'f_IDProject'],
        filter: JSON.stringify({ $and: filterConditions }),
      };

      const response = await ctx.request({
        url: `${AREA_COLLECTION}:list`,
        method: 'get',
        params,
      });

      const list = response?.data?.data || [];
      const meta = response?.data?.meta || {};

      const options = list.map((item) => ({
        value: item.id,
        label: item.fullName || `Khu vực #${item.id}`,
      }));

      setRowAreaStates((prev) => {
        const next = new Map(prev);
        const existing = next.get(rowKey) || { options: [], loading: false, page: 1, hasMore: true, search: '' };
        next.set(rowKey, {
          ...existing,
          options: append ? [...existing.options, ...options] : options,
          page,
          hasMore: meta?.hasNext,
          loading: false,
        });
        return next;
      });
    } catch (error) {
      console.error(`Lỗi khi tải khu vực cho row ${rowKey}:`, error);
      patchRowAreaState(rowKey, { loading: false });
    }
  }, []);

  /** Khởi tạo area state và load trang đầu cho một rowKey mới */
  const initRowAreaState = useCallback((rowKey, projectId) => {
    setRowAreaStates((prev) => {
      if (prev.has(rowKey)) return prev; // đã có, không khởi tạo lại
      const next = new Map(prev);
      next.set(rowKey, { options: [], loading: false, page: 1, hasMore: true, search: '' });
      return next;
    });
    // Load trang đầu (async, không await để không block)
    loadAreasForRow(rowKey, projectId, 1, '', false);
  }, [loadAreasForRow]);

  /** Xoá area state khi row bị remove khỏi Table 2 */
  const removeRowAreaState = (rowKey) => {
    setRowAreaStates((prev) => {
      const next = new Map(prev);
      next.delete(rowKey);
      return next;
    });
    if (areaSearchTimeoutsRef.current.has(rowKey)) {
      clearTimeout(areaSearchTimeoutsRef.current.get(rowKey));
      areaSearchTimeoutsRef.current.delete(rowKey);
    }
  };

  /** Search debounced per row */
  const handleRowAreaSearch = (rowKey, value) => {
    patchRowAreaState(rowKey, { search: value });
    if (areaSearchTimeoutsRef.current.has(rowKey)) {
      clearTimeout(areaSearchTimeoutsRef.current.get(rowKey));
    }
    areaSearchTimeoutsRef.current.set(rowKey, setTimeout(() => {
      loadAreasForRow(rowKey, selectedProjectId, 1, value, false);
    }, 400));
  };

  /** Infinite scroll per row */
  const handleRowAreaScroll = (rowKey, e) => {
    const { target } = e;
    if (target.scrollTop + target.offsetHeight >= target.scrollHeight - 20) {
      const state = rowAreaStates.get(rowKey);
      if (state && !state.loading && state.hasMore && selectedProjectId) {
        loadAreasForRow(rowKey, selectedProjectId, state.page + 1, state.search || '', true);
      }
    }
  };

  useEffect(() => {
    if (selectedProjectId) {
      loadAreasForRow('__bulk_area__', selectedProjectId, 1, '', false);
    }
  }, [selectedProjectId, loadAreasForRow]);

  // =======================================================
  // LOAD IMPORTED SOURCE IDS
  // =======================================================

  const loadImportedSourceIds = async () => {
    try {
      const response = await ctx.request({
        url: `${PUN_REPORT_BOQ_IMPORTED_COLLECTION}:list`,

        method: "get",

        params: {
          page: 1,

          pageSize: 1,

          fields: ["sourceIds"],
        },
      });

      const data = response?.data?.data || [];

      const sourceIds = data.length > 0 ? data[0].sourceIds : [];

      console.log("Imported TD_ReportBOQ sourceIds:", sourceIds);

      return sourceIds;
    } catch (error) {
      console.error("Load imported source IDs error:", error);

      return [];
    }
  };

  // =======================================================
  // 3. LOAD TABLE 1: DANH SÁCH HẠNG MỤC THI CÔNG (TD_ReportBOQ)
  // =======================================================
  const loadCompletedReportBoqIds = async (projectCode) => {
    const completedIds = new Set();
    let page = 1;
    const pageSize = 200;
    let hasMore = true;

    while (hasMore) {
      const response = await ctx.request({
        url: `${DECLARATION_ITEMS_COLLECTION}:list`,
        method: 'get',
        params: {
          page,
          pageSize,
          filter: JSON.stringify({ 'reportBoq.ID_Project_Definition': { $eq: projectCode } }),
          appends: ['constructionDeclarations'],
        },
      });

      const items = response?.data?.data || [];
      items.forEach((item) => {
        const declarations = Array.isArray(item.constructionDeclarations) ? item.constructionDeclarations : [];
        if (declarations.some((declaration) => Number(declaration.remainingQuantity) === 0) && item.reportBoqId != null) {
          completedIds.add(String(item.reportBoqId));
        }
      });

      const totalCount = Number(response?.data?.meta?.count ?? items.length);
      hasMore = items.length === pageSize && page * pageSize < totalCount;
      page += 1;
    }

    return [...completedIds];
  };

  const loadBoqList = useCallback(async (projectCode, page = 1, search = '', categorizeFilter = undefined, subGroupFilter = undefined) => {
    if (!projectCode) {
      setBoqList([]);
      setBoqTotal(0);
      return;
    }

    try {
      setBoqLoading(true);

      const conditions = [
        { ID_Project_Definition: { $eq: projectCode } },
        { lineType: { $includes: 'NZ' } },
        { categorize: { $in: ['TPFO', 'MNVT'] } },
        { deleted: { $empty: true } },
      ];
      if (categorizeFilter) {
        conditions.push({ categorize: { $eq: categorizeFilter } });
      }
      if (subGroupFilter) {
        conditions.push({ subGroup: { $eq: subGroupFilter } });
      }

      // const completedReportBoqIds = await loadCompletedReportBoqIds(projectCode);
      // if (completedReportBoqIds.length > 0) {
      //   conditions.push({ id: { $notIn: completedReportBoqIds } });
      // }

      if (search && search.trim()) {
        const kw = search.trim();
        conditions.push({
          $or: [
            { serviceDescription: { $includes: kw } },
            { serviceNumber: { $includes: kw } },
            { subGroup: { $includes: kw } }
          ],
        });
      }

      const params = {
        page,
        pageSize: PAGE_SIZE_BOQ,
        fields: [
          'id',
          'ID_Project_Definition',
          'projectDescription',
          'serviceDescription',
          'categorize',
          'serviceNumber',
          'lineNumber',
          'quantity',
          'baseUnitOfMeasure',
          'costTenderPrice',
          'currency',
          'subGroup'
        ],
        filter: JSON.stringify({ $and: conditions }),
      };

      const punReportBoqImported = await loadImportedSourceIds();

      const response = await ctx.request({
        url: `${REPORT_BOQ_COLLECTION}:list`,
        method: 'get',
        params,
      });

      const list = response?.data?.data || [];
      const meta = response?.data?.meta || {};
      const totalCount = Number(meta.count ?? list.length);
      const listReportBoq = list?.map(r => {
        const hasPun = punReportBoqImported?.includes(String(r.id));
        return {
          ...r,
          hasPun
        }
      })

      setBoqList(listReportBoq);
      setBoqTotal(totalCount);
      setBoqPage(page);
    } catch (error) {
      console.error('Lỗi tải TD_ReportBOQ:', error);
      message.error('Không thể tải danh sách hạng mục thi công.');
      setBoqList([]);
    } finally {
      setBoqLoading(false);
    }
  }, []);

  // Thay đổi Dự án
  const handleProjectChange = (val, option) => {
    setSelectedProjectId(val);
    const code = option?.projectCode || (val ? projectOptions.find((o) => o.value === val)?.projectCode : null);
    setSelectedProjectCode(code);

    // Cập nhật giá trị lên Ant Design Form / ctx?.form
    form.setFieldsValue({ projectId: val });

    // Reset Table 1 và Table 2 (kèm xoá toàn bộ per-row area states)
    setSelectedBoqKeys([]);
    setSelectedBoqRows([]);
    setDeclarationRows([]);
    setVendorFilterCode(undefined);
    setNoPoBoqs([]);
    setNegativeRemainingRows([]);
    setNoMaterialRows([]);
    setSelectedDeclarationRowKeys([]);
    setBulkAreaId(undefined);
    setBoqSearch('');
    setBoqCategoryFilter(undefined);
    setBoqSubGroupFilter(undefined);
    setRowAreaStates(new Map());

    if (code) {
      loadBoqList(code, 1, '', undefined, undefined);
    } else {
      setBoqList([]);
    }
  };

  // Thay đổi Ngày khai báo
  const handleDeclarationDateChange = (date) => {
    setDeclarationDate(date);
    form.setFieldsValue({ declarationDate: date });
  };

  // =======================================================
  // 4. LOAD CHI TIẾT PO & NHÀ CUNG CẤP KHI CHỌN HẠNG MỤC
  // =======================================================

  // Tìm nạp thông tin Vendor từ MD_Vendor theo mã supplier
  const fetchVendorInfo = async (supplierCode) => {
    if (!supplierCode) return null;
    if (vendorCacheRef.current.has(supplierCode)) {
      return vendorCacheRef.current.get(supplierCode);
    }

    try {
      const res = await ctx.request({
        url: `${VENDOR_COLLECTION}:list`,
        method: 'get',
        params: {
          filter: JSON.stringify({
            $or: [
              { ID_Vendor: { $eq: supplierCode } },
            ],
          }),
          pageSize: 1,
        },
      });

      const vendor = res?.data?.data?.[0];
      const result = vendor ? { id: vendor.id, name: vendor.name || vendor.vendorName } : null;
      vendorCacheRef.current.set(supplierCode, result);
      return result;
    } catch (err) {
      console.warn('Lỗi tìm MD_Vendor:', err);
      return null;
    }
  };

  // Truy vấn dữ liệu chi tiết PO khi tích chọn BOQ
  const fetchPoDetailsForBoq = async (boqRecord) => {
    const { categorize, serviceNumber, serviceDescription, costTenderPrice, quantity, currency: currencyBoq, baseUnitOfMeasure, id: reportBoqId } = boqRecord;
    let rawList = [];

    try {
      rawList = await triggerThauPhuQueryWorkflow({
        actionType: categorize,
        serviceNumber,
      });

      // -----------------------------------------------------------------
      // Lấy các số lượng đã được tính/lưu trên constructionDeclarations.
      // -----------------------------------------------------------------
      let existingItem = null;
      let qssExistingItemPromise = null;
      try {
        const existingRes = await ctx.request({
          url: `${DECLARATION_ITEMS_COLLECTION}:list`,
          method: 'get',
          params: {
            filter: JSON.stringify({ reportBoqId: { $eq: reportBoqId } }),
            appends: ['constructionDeclarations'],
            pageSize: 1,
          },
        });
        existingItem = existingRes?.data?.data?.[0];
      } catch (e) {
        console.warn('Không thể tải constructionDeclarations cho BOQ', reportBoqId, e);
      }
      const loadQssExistingItem = async () => {
        if (!qssExistingItemPromise) {
          qssExistingItemPromise = ctx.request({
            url: `${QSS_DECLARATION_ITEMS_COLLECTION}:list`,
            method: 'get',
            params: {
              filter: JSON.stringify({ reportBoqId: { $eq: reportBoqId } }),
              appends: ['materialDeclarations'],
              pageSize: 1,
            },
          }).then((response) => response?.data?.data?.[0] || null).catch((error) => {
            console.warn('Không thể tải materialDeclarations QSS cho BOQ', reportBoqId, error);
            return null;
          });
        }
        return qssExistingItemPromise;
      };

      // Xử lý chuẩn hóa và tìm nạp vendor
      const formattedRows = await Promise.all(
        rawList.map(async (rawItem, idx) => {
          const po = rawItem.purchasingDocument || rawItem.purchaseDocument || '-';
          const poLine = rawItem.item || '-';
          const supplierCode = rawItem.supplier || '';
          const fallbackVendorName = rawItem.vendorName || rawItem.supplierName || '-';
          const currency = rawItem.currency || rawItem.Currency || 'VND'

          // Load Vendor
          const vendorInfo = await fetchVendorInfo(supplierCode);
          const vendorId = vendorInfo?.id || null;
          const displayVendorName = vendorInfo?.name || fallbackVendorName;

          const orderQty = Number(rawItem.orderQuantity || 0);
          const price = Number(costTenderPrice || 0);
          const totalPoValue = Number(rawItem.netOrderValue ?? rawItem.netOrdervalue ?? 0);
          const orderDeclarationKey = buildOrderDeclarationKey(rawItem.id, categorize);
          const declarations = (existingItem?.constructionDeclarations || []).filter((declaration) =>
            buildOrderDeclarationKey(declaration.orderId, declaration.orderType) === orderDeclarationKey
          );

          let installedQty;
          let remainingQty;
          let materialQty;
          if (declarations.length > 0) {
            const declaration = declarations[0];
            installedQty = declaration.installedQuantity;
            remainingQty = declaration.remainingQuantity;
            materialQty = declaration.materialQuantity;
          } else {
            const qssExistingItem = await loadQssExistingItem();
            const qssDeclarations = (qssExistingItem?.materialDeclarations || [])
              .filter((declaration) =>
                buildOrderDeclarationKey(declaration.orderId, declaration.orderType) === orderDeclarationKey
              );
            installedQty = 0;
            materialQty = Math.max(0, qssDeclarations.reduce((sum, declaration) => sum + Number(declaration.quantity || 0), 0));
            remainingQty = Math.max(0, materialQty - installedQty);
          }

          return {
            rowKey: `${reportBoqId}_${orderDeclarationKey || idx}`,
            reportBoqId,
            serviceDescription,
            serviceNumber,
            categorize,
            boqTotalQuantity: Number(quantity || 0),
            totalBoqValue: Number(quantity || 0) * price,
            baseUnitOfMeasure,
            price,
            po,
            poLine,
            supplierCode,
            vendorId,
            vendorName: displayVendorName,
            orderQuantity: orderQty,
            orderUnit: rawItem.orderUnit,
            currencyBoq: currencyBoq || 'VND',
            currency,
            totalPoValue,
            installedQuantity: installedQty,
            remainingQuantity: remainingQty,
            materialQuantity: materialQty,
            hasProductionDeclaration: declarations.length > 0,
            areaId: null,
            declaredQuantity: 0,
            amount: 0,
            attachments: [],
            note: '',
            orderId: rawItem.id,
            orderType: categorize
          };
        })
      );

      return formattedRows;
    } catch (err) {
      console.error(`Lỗi load PO cho BOQ ${serviceNumber}:`, err);
      return [];
    }
  };

  // Khi tick chọn / bỏ chọn checkbox trên Table 1
  const handleBoqSelectionChange = async (newSelectedKeys, selectedRows) => {
    setSelectedBoqKeys(newSelectedKeys);
    setSelectedBoqRows(selectedRows);

    setDeclarationLoading(true);
    try {
      // Xác định các BOQ mới được thêm vào
      const existingBoqIdsInTable2 = new Set([
        ...declarationRows.map((r) => r.reportBoqId),
        ...noPoBoqs.map((boq) => boq.id),
        ...negativeRemainingRows.map((row) => row.reportBoqId),
        ...noMaterialRows.map((row) => row.reportBoqId),
      ]);
      const removedBoqIds = new Set(
        [...existingBoqIdsInTable2].filter((id) => !newSelectedKeys.includes(id))
      );

      // Loại bỏ các dòng của những BOQ đã bỏ tick + dọn area states tương ứng
      const removedRowKeys = declarationRows
        .filter((r) => removedBoqIds.has(r.reportBoqId))
        .map((r) => r.rowKey);
      removedRowKeys.forEach(removeRowAreaState);
      setSelectedDeclarationRowKeys((prev) => prev.filter((rowKey) => !removedRowKeys.includes(rowKey)));

      let updatedRows = declarationRows.filter((r) => !removedBoqIds.has(r.reportBoqId));
      let updatedNoPoBoqs = noPoBoqs.filter((boq) => newSelectedKeys.includes(boq.id));
      let updatedNegativeRows = negativeRemainingRows.filter((row) => newSelectedKeys.includes(row.reportBoqId));
      let updatedNoMaterialRows = noMaterialRows.filter((row) => newSelectedKeys.includes(row.reportBoqId));

      // Lấy chi tiết cho những BOQ mới được tick
      const boqsToAdd = selectedRows.filter((r) => !existingBoqIdsInTable2.has(r.id));

      for (const boq of boqsToAdd) {
        const newDetails = await fetchPoDetailsForBoq(boq);
        console.log('newDetails:', newDetails)
        if (newDetails.length === 0) {
          updatedNoPoBoqs = [...updatedNoPoBoqs, boq];
        }
        const availableRows = newDetails.filter((row) => row.remainingQuantity > 0);
        const negativeRows = newDetails.filter((row) => row.hasProductionDeclaration && row.remainingQuantity <= 0);
        const noMaterial = newDetails.filter((row) => Number(row.materialQuantity || 0) <= 0
          && !(row.hasProductionDeclaration && row.remainingQuantity <= 0));
        // Khởi tạo area state riêng cho các dòng còn trong hạn mức khai báo.
        availableRows.forEach((row) => initRowAreaState(row.rowKey, selectedProjectId));
        updatedRows = [...updatedRows, ...availableRows];
        updatedNegativeRows = [...updatedNegativeRows, ...negativeRows];
        updatedNoMaterialRows = [...updatedNoMaterialRows, ...noMaterial];
      }

      setDeclarationRows(updatedRows);
      setNoPoBoqs(updatedNoPoBoqs);
      setNegativeRemainingRows(updatedNegativeRows);
      setNoMaterialRows(updatedNoMaterialRows);
    } finally {
      setDeclarationLoading(false);
    }
  };

  // Đặt lại lựa chọn trên Table 1
  const handleResetBoqSelection = () => {
    setSelectedBoqKeys([]);
    setSelectedBoqRows([]);
    setDeclarationRows([]);
    setNoPoBoqs([]);
    setNegativeRemainingRows([]);
    setNoMaterialRows([]);
    setSelectedDeclarationRowKeys([]);
    setBulkAreaId(undefined);
  };

  // =======================================================
  // 5. THAO TÁC TRÊN TABLE 2 (CẬP NHẬT DÒNG KHAI BÁO)
  // =======================================================
  const updateDeclarationRow = (rowKey, field, value) => {
    setDeclarationRows((prev) =>
      prev.map((row) => {
        if (row.rowKey !== rowKey) return row;

        const updated = { ...row, [field]: value };
        // Tự động tính trị giá khi thay đổi số lượng lắp đặt
        if (field === 'declaredQuantity') {
          const qty = Number(value || 0);
          updated.amount = qty * Number(row.price || 0);
        }
        return updated;
      })
    );
  };

  const applyAreaToSelectedRows = () => {
    if (selectedDeclarationRowKeys.length === 0) {
      message.warning('Vui lòng chọn ít nhất một dòng để áp dụng khu vực.');
      return;
    }
    if (bulkAreaId == null) {
      message.warning('Vui lòng chọn khu vực cần áp dụng.');
      return;
    }

    const selectedKeys = new Set(selectedDeclarationRowKeys);
    setDeclarationRows((prev) => prev.map((row) => (
      selectedKeys.has(row.rowKey) ? { ...row, areaId: bulkAreaId } : row
    )));
    form.setFieldsValue({
      declarations: Object.fromEntries(
        selectedDeclarationRowKeys.map((rowKey) => [rowKey, { areaId: bulkAreaId }])
      ),
    });
    message.success(`Đã áp dụng khu vực cho ${selectedDeclarationRowKeys.length} dòng.`);
  };

  const removeSelectedDeclarationRows = () => {
    if (selectedDeclarationRowKeys.length === 0) return;

    const selectedKeys = new Set(selectedDeclarationRowKeys);
    selectedDeclarationRowKeys.forEach((rowKey) => removeRowAreaState(rowKey));
    form.setFieldsValue({
      declarations: Object.fromEntries(selectedDeclarationRowKeys.map((rowKey) => [rowKey, undefined])),
    });
    setDeclarationRows((prev) => prev.filter((row) => !selectedKeys.has(row.rowKey)));
    setSelectedDeclarationRowKeys([]);
    message.success(`Đã xóa ${selectedKeys.size} dòng đã chọn.`);
  };

  const removeDeclarationRow = (rowKey) => {
    removeRowAreaState(rowKey);
    form.setFieldsValue({ declarations: { [rowKey]: undefined } });
    setDeclarationRows((prev) => prev.filter((r) => r.rowKey !== rowKey));
  };

  // Nhân bản một dòng khai báo — clone ngay phía dưới dòng nguồn
  const cloneDeclarationRow = (rowKey) => {
    setDeclarationRows((prev) => {
      const idx = prev.findIndex((r) => r.rowKey === rowKey);
      if (idx === -1) return prev;

      const source = prev[idx];
      const newKey = `clone_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const cloned = {
        ...source,
        rowKey: newKey,
        // Reset các trường định danh để tránh trùng lặp khi lưu
        declaredQuantity: source.declaredQuantity,
        amount: source.amount,
      };

      // Khởi tạo area state cho dòng clone (copy options từ dòng gốc)
      setRowAreaStates((prev) => {
        const next = new Map(prev);
        const sourceState = next.get(rowKey) || { options: [], loading: false, page: 1, hasMore: true, search: '' };
        next.set(newKey, { ...sourceState, loading: false });
        return next;
      });

      const result = [...prev];
      result.splice(idx + 1, 0, cloned);
      return result;
    });
  };

  const loadAllProjectAreas = async () => {
    const areas = [];
    let page = 1;
    const pageSize = 1000;
    let totalCount = Infinity;
    while (areas.length < totalCount) {
      const response = await ctx.request({
        url: `${AREA_COLLECTION}:list`,
        method: 'get',
        params: {
          page,
          pageSize,
          sort: ['-id'],
          fields: ['id', 'fullName', 'f_IDProject'],
          filter: JSON.stringify({ f_IDProject: { $eq: Number(selectedProjectId) } }),
        },
      });
      const batch = response?.data?.data || [];
      areas.push(...batch);
      totalCount = Number(response?.data?.meta?.count ?? areas.length);
      if (batch.length === 0) break;
      page += 1;
    }
    return areas;
  };

  const downloadImportTemplate = async () => {
    if (!selectedProjectId) {
      message.warning('Vui lòng chọn dự án trước khi tải mẫu Excel.');
      return;
    }
    if (declarationRows.length === 0 && noPoBoqs.length === 0) {
      message.warning('Chưa có hạng mục nào trong bảng để tạo mẫu Excel.');
      return;
    }

    try {
      const XLSXModule = await ctx.importAsync('xlsx@0.18.5');
      const XLSX = XLSXModule?.default || XLSXModule;
      const areas = await loadAllProjectAreas();
      const areaById = new Map(areas.map((area) => [String(area.id), area.fullName || '']));
      const dataRows = declarationRows.map((row) => ({
        [IMPORT_EXCEL_HEADERS[0]]: row.serviceNumber || '',
        [IMPORT_EXCEL_HEADERS[1]]: row.serviceDescription || '',
        [IMPORT_EXCEL_HEADERS[2]]: row.categorize || '',
        [IMPORT_EXCEL_HEADERS[3]]: row.vendorName || '',
        [IMPORT_EXCEL_HEADERS[4]]: row.supplierCode || '',
        [IMPORT_EXCEL_HEADERS[5]]: row.po || '',
        [IMPORT_EXCEL_HEADERS[6]]: row.poLine || '',
        [IMPORT_EXCEL_HEADERS[7]]: 'Đã có PO',
        [IMPORT_EXCEL_HEADERS[8]]: formatNumber(row.orderQuantity),
        [IMPORT_EXCEL_HEADERS[9]]: formatNumber(row.remainingQuantity),
        [IMPORT_EXCEL_HEADERS[10]]: areaById.get(String(row.areaId)) || '',
        [IMPORT_EXCEL_HEADERS[11]]: row.remainingQuantity > 0 && Number(row.declaredQuantity) > 0 ? formatNumber(row.declaredQuantity) : '',
        [IMPORT_EXCEL_HEADERS[12]]: row.note || '',
      }));
      noPoBoqs.forEach((boq) => dataRows.push({
        [IMPORT_EXCEL_HEADERS[0]]: boq.serviceNumber || '',
        [IMPORT_EXCEL_HEADERS[1]]: boq.serviceDescription || '',
        [IMPORT_EXCEL_HEADERS[2]]: boq.categorize || '',
        [IMPORT_EXCEL_HEADERS[3]]: '',
        [IMPORT_EXCEL_HEADERS[4]]: '',
        [IMPORT_EXCEL_HEADERS[5]]: '',
        [IMPORT_EXCEL_HEADERS[6]]: '',
        [IMPORT_EXCEL_HEADERS[7]]: 'Chưa lên PO — không thể khai báo',
        [IMPORT_EXCEL_HEADERS[8]]: '',
        [IMPORT_EXCEL_HEADERS[9]]: '',
        [IMPORT_EXCEL_HEADERS[10]]: '',
        [IMPORT_EXCEL_HEADERS[11]]: '',
        [IMPORT_EXCEL_HEADERS[12]]: '',
      }));

      const dataSheet = XLSX.utils.json_to_sheet(dataRows, { header: IMPORT_EXCEL_HEADERS });
      dataSheet['!cols'] = [
        { wch: 18 }, { wch: 42 }, { wch: 14 }, { wch: 28 }, { wch: 20 }, { wch: 16 },
        { wch: 12 }, { wch: 30 }, { wch: 16 }, { wch: 18 }, { wch: 42 }, { wch: 24 }, { wch: 36 },
      ];
      const areaSheet = XLSX.utils.json_to_sheet(
        areas.map((area) => ({ 'Tên đầy đủ khu vực': area.fullName || '' })),
        { header: ['Tên đầy đủ khu vực'] },
      );
      areaSheet['!cols'] = [{ wch: 60 }];
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, dataSheet, IMPORT_SHEET_NAME);
      XLSX.utils.book_append_sheet(workbook, areaSheet, AREA_SHEET_NAME);
      XLSX.writeFile(workbook, `Mau_khai_bao_thau_phu_${selectedProjectCode || selectedProjectId}.xlsx`);
    } catch (error) {
      console.error('Lỗi tạo mẫu Excel khai báo thầu phụ:', error);
      message.error(error?.message || 'Không thể tạo mẫu Excel.');
    }
  };

  const analyzeImportFile = async (file) => {
    setImportLoading(true);
    setImportAnalysis(null);
    try {
      const XLSXModule = await ctx.importAsync('xlsx@0.18.5');
      const XLSX = XLSXModule?.default || XLSXModule;
      const workbook = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' });
      const sheet = workbook.Sheets[IMPORT_SHEET_NAME];
      if (!sheet) throw new Error(`Không tìm thấy Sheet "${IMPORT_SHEET_NAME}".`);
      if (!workbook.Sheets[AREA_SHEET_NAME]) throw new Error(`Không tìm thấy Sheet "${AREA_SHEET_NAME}".`);

      const rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: true });
      if (rows.length === 0) throw new Error('Sheet dữ liệu import không có dòng dữ liệu.');
      const missingHeaders = IMPORT_EXCEL_HEADERS.filter((header) => !Object.prototype.hasOwnProperty.call(rows[0], header));
      if (missingHeaders.length > 0) throw new Error(`Thiếu cột bắt buộc: ${missingHeaders.join(', ')}`);

      const areas = await loadAllProjectAreas();
      const areaByName = new Map(areas
        .filter((area) => area.fullName)
        .map((area) => [String(area.fullName).trim().toLocaleLowerCase(), area]));
      const currentRowsByKey = new Map();
      declarationRows.forEach((row) => {
        const key = buildImportMatchKey(row);
        currentRowsByKey.set(key, [...(currentRowsByKey.get(key) || []), row]);
      });
      const importableRows = declarationRows.filter((row) => Number(row.remainingQuantity) > 0);
      if (importableRows.length === 0) throw new Error('Không có dòng PO nào còn số lượng để import.');
      const seenKeyCounts = new Map();
      const seenAreaKeys = new Set();
      const assignedRowKeys = new Set();
      const reportedMissingKeys = new Set();
      const importedRows = [];
      const errors = [];

      rows.forEach((excelRow, index) => {
        const lineNumber = index + 2;
        const hasAnyValue = Object.values(excelRow).some((value) => String(value ?? '').trim() !== '');
        if (!hasAnyValue || String(excelRow[IMPORT_EXCEL_HEADERS[7]] || '').includes('Chưa lên PO')) return;
        const importKey = [
          excelRow[IMPORT_EXCEL_HEADERS[0]],
          excelRow[IMPORT_EXCEL_HEADERS[2]],
          excelRow[IMPORT_EXCEL_HEADERS[5]],
          excelRow[IMPORT_EXCEL_HEADERS[6]],
          excelRow[IMPORT_EXCEL_HEADERS[4]] || excelRow[IMPORT_EXCEL_HEADERS[3]],
        ].map(normalizeImportKeyPart).join('|');
        if ([0, 2, 5, 6].some((columnIndex) => !normalizeImportKeyPart(excelRow[IMPORT_EXCEL_HEADERS[columnIndex]]))
          || !normalizeImportKeyPart(excelRow[IMPORT_EXCEL_HEADERS[4]] || excelRow[IMPORT_EXCEL_HEADERS[3]])) {
          errors.push(`Dòng ${lineNumber}: thiếu thông tin nhận diện BOQ/Phân loại/PO/Line PO/Nhà cung cấp.`);
          return;
        }
        const candidates = (currentRowsByKey.get(importKey) || [])
          .filter((row) => Number(row.remainingQuantity) > 0);
        if (candidates.length === 0) {
          errors.push(`Dòng ${lineNumber}: không khớp hạng mục BOQ/PO/Line PO/Nhà cung cấp trong danh sách hiện tại.`);
          return;
        }
        const seenCount = seenKeyCounts.get(importKey) || 0;

        const areaName = String(excelRow[IMPORT_EXCEL_HEADERS[10]] ?? '').trim();
        const duplicateKey = `${importKey}|${normalizeImportKeyPart(areaName)}`;
        if (areaName && seenAreaKeys.has(duplicateKey)) {
          errors.push(`Dòng ${lineNumber}: BOQ/PO/Line PO/Nhà cung cấp/Khu vực bị trùng trong file.`);
        }
        if (areaName) seenAreaKeys.add(duplicateKey);
        const area = areaByName.get(areaName.toLocaleLowerCase());
        if (!areaName) errors.push(`Dòng ${lineNumber}: chưa nhập Khu vực.`);
        else if (!area) errors.push(`Dòng ${lineNumber}: không tìm thấy khu vực "${areaName}" trong Sheet "${AREA_SHEET_NAME}" của dự án.`);

        const availableCandidates = candidates.filter((row) => !assignedRowKeys.has(row.rowKey));
        const matchedRow = availableCandidates.find((row) => area && String(row.areaId) === String(area.id)) || availableCandidates[0];
        const isNewRow = !matchedRow;
        const sourceRow = matchedRow || candidates[0];
        const currentRow = isNewRow
          ? {
            ...sourceRow,
            rowKey: `import_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 8)}`,
            areaId: null,
            declaredQuantity: 0,
            amount: 0,
            attachments: [],
            note: '',
          }
          : matchedRow;
        assignedRowKeys.add(currentRow.rowKey);
        seenKeyCounts.set(importKey, seenCount + 1);

        const quantity = parseExcelQuantity(excelRow[IMPORT_EXCEL_HEADERS[11]]);
        if (quantity === null || quantity <= 0) {
          errors.push(`Dòng ${lineNumber}: Số lượng lắp đặt phải là số lớn hơn 0.`);
        } else if (quantity > getDeclaredQuantityLimit(currentRow)) {
          errors.push(`Dòng ${lineNumber}: Số lượng ${quantity} vượt số lượng còn được khai báo (${formatNumber(getDeclaredQuantityLimit(currentRow))}).`);
        }

        if (area && quantity !== null && quantity > 0 && quantity <= getDeclaredQuantityLimit(currentRow)) {
          importedRows.push({
            rowKey: currentRow.rowKey,
            areaId: area.id,
            declaredQuantity: quantity,
            note: String(excelRow[IMPORT_EXCEL_HEADERS[12]] ?? ''),
            areaName,
            areaLabel: area.fullName,
            isNewRow,
            excelRow: lineNumber,
            currentRow,
          });
        }
      });

      importableRows.forEach((row) => {
        const key = buildImportMatchKey(row);
        const requiredCount = importableRows.filter((candidate) => buildImportMatchKey(candidate) === key).length;
        if ((seenKeyCounts.get(key) || 0) < requiredCount && !reportedMissingKeys.has(key)) {
          errors.push(`Thiếu dòng PO ${row.po} / Line ${row.poLine} (Mã BOQ ${row.serviceNumber}) trong file.`);
          reportedMissingKeys.add(key);
        }
      });

      const importedByKey = new Map(importedRows.map((row) => [row.rowKey, row]));
      const groupedQuantities = new Map();
      importedRows.forEach((row) => {
        const key = `${row.currentRow.po}|${row.currentRow.poLine}`;
        const group = groupedQuantities.get(key) || {
          po: row.currentRow.po,
          poLine: row.currentRow.poLine,
          maxQuantity: Number(row.currentRow.remainingQuantity),
          quantity: 0,
        };
        group.quantity += row.declaredQuantity;
        groupedQuantities.set(key, group);
      });
      groupedQuantities.forEach((group) => {
        if (group.quantity > group.maxQuantity) {
          errors.push(`PO ${group.po} / Line ${group.poLine}: tổng số lượng ${group.quantity} vượt số lượng còn được khai báo (${group.maxQuantity}).`);
        }
      });

      setImportAnalysis({ errors, importedRows: [...importedByKey.values()], fileName: file.name });
    } catch (error) {
      setImportAnalysis({ errors: [error?.message || 'Không thể đọc file Excel.'], importedRows: [], fileName: file.name });
    } finally {
      setImportLoading(false);
    }
  };

  const applyImportedRows = () => {
    if (!importAnalysis || importAnalysis.errors.length > 0) return;
    const importedByKey = new Map(importAnalysis.importedRows.map((row) => [row.rowKey, row]));
    setDeclarationRows((prev) => {
      const updatedRows = prev.map((row) => {
        const imported = importedByKey.get(String(row.rowKey));
        if (!imported) return row;
        return {
          ...row,
          areaId: imported.areaId,
          declaredQuantity: imported.declaredQuantity,
          amount: imported.declaredQuantity * Number(row.price || 0),
          note: imported.note,
        };
      });
      const newRows = importAnalysis.importedRows
        .filter((row) => row.isNewRow)
        .map((row) => ({
          ...row.currentRow,
          areaId: row.areaId,
          declaredQuantity: row.declaredQuantity,
          amount: row.declaredQuantity * Number(row.currentRow.price || 0),
          note: row.note,
        }));
      return [...updatedRows, ...newRows];
    });
    setRowAreaStates((prev) => {
      const next = new Map(prev);
      importAnalysis.importedRows.forEach((row) => {
        const state = next.get(row.rowKey) || { options: [], loading: false, page: 1, hasMore: true, search: '' };
        if (!state.options.some((option) => String(option.value) === String(row.areaId))) {
          next.set(row.rowKey, {
            ...state,
            options: [...state.options, { value: row.areaId, label: row.areaLabel }],
          });
        }
      });
      return next;
    });
    form.setFieldsValue({
      declarations: Object.fromEntries(importAnalysis.importedRows.map((row) => [row.rowKey, {
        areaId: row.areaId,
        declaredQuantity: row.declaredQuantity,
        note: row.note,
      }])),
    });
    setImportModalVisible(false);
    message.success(`Đã nhập hợp lệ ${importAnalysis.importedRows.length} dòng vào danh sách. Bấm Lưu khai báo để ghi dữ liệu.`);
  };

  const openImportModal = () => {
    if (!selectedProjectId) {
      message.warning('Vui lòng chọn dự án trước khi import Excel.');
      return;
    }
    if (declarationRows.length === 0) {
      message.warning('Chưa có dòng PO để import. Vui lòng chọn hạng mục có PO trước.');
      return;
    }
    setImportFileList([]);
    setImportAnalysis(null);
    setImportModalVisible(true);
  };

  // =======================================================
  // 6. MODAL UPLOAD / QUẢN LÝ BIÊN BẢN HÌNH ẢNH
  // =======================================================

  /**
   * Upload một file thực lên PUN_Attachments.
   * Dùng window.FormData vì RunJS không expose global FormData.
   * @param {File} file - đối tượng File từ antd Upload
   * @returns {Promise<object>} - record trả về từ API ({ id, filename, url, ... })
   */
  const uploadAttachmentFile = async (file) => {
    const formData = new window.FormData();
    formData.append('file', file, file.name);

    const response = await ctx.request({
      url: `${ATTACHMENT_COLLECTION}:create`,
      method: 'post',
      params: { attachmentField: 'PUN_TP_Construction_Declaration.attachments' },
      data: formData,
      headers: { 'Content-Type': undefined }, // browser tự thêm boundary multipart
      skipNotify: true,
    });

    const record = response?.data?.data;
    if (!record || Array.isArray(record) || record.id == null) {
      throw new Error(`${file.name}: API lưu file không trả về id.`);
    }
    return record;
  };
  const handleOpenAttachmentModal = (record) => {
    setCurrentFileRowId(record.rowKey);
    setTempFileList(Array.isArray(record.attachments) ? [...record.attachments] : []);
    setFileModalVisible(true);
  };

  const handleSaveAttachments = () => {
    if (currentFileRowId) {
      updateDeclarationRow(currentFileRowId, 'attachments', tempFileList);
    }
    setFileModalVisible(false);
    message.success('Đã lưu danh sách file đính kèm tạm thời.');
  };

  // =======================================================
  // 7. LƯU KHAI BÁO (TẠO PUN_TP_Declaration_Items & constructionDeclarations)
  // =======================================================
  const handleSaveAllDeclarations = async () => {
    try {
      // 1. Kiểm tra tính hợp lệ bằng Ant Design Form / ctx?.form validation
      const fieldsToValidate = ['projectId', 'declarationDate', ...visibleDeclarationRows.flatMap((row) => [
        ['declarations', row.rowKey, 'areaId'],
        ['declarations', row.rowKey, 'declaredQuantity'],
        ['declarations', row.rowKey, 'note'],
      ])];
      const values = await form.validateFields(fieldsToValidate);
      const selectedDate = values.declarationDate || declarationDate;

      if (!selectedDate) {
        message.error('Vui lòng chọn Ngày khai báo trước khi lưu!');
        return;
      }

      // Chỉ validate và tạo khai báo cho NCC đang được chọn trong bộ lọc.
      const declarationRowsHasRemainingQuantity = visibleDeclarationRows.filter(d => d.remainingQuantity > 0);

      // 2. Kiểm tra Table 2 có dữ liệu không
      if (declarationRowsHasRemainingQuantity.length === 0) {
        message.warning('Chưa có dòng khai báo nào trong danh sách. Vui lòng tick chọn hạng mục thi công!');
        return;
      }

      // 3. Kiểm tra các dòng hợp lệ (số lượng > 0 và đã chọn khu vực)
      const invalidDeclaredQuantity = declarationRowsHasRemainingQuantity.find((r) => {
        const quantity = Number(r.declaredQuantity);
        return !Number.isFinite(quantity) || quantity <= 0 || quantity > getDeclaredQuantityLimit(r);
      });
      if (invalidDeclaredQuantity) {
        const quantity = Number(invalidDeclaredQuantity.declaredQuantity);
        const maxQuantity = getDeclaredQuantityLimit(invalidDeclaredQuantity);
        const messageText = !Number.isFinite(quantity) || quantity <= 0
          ? 'Vui lòng nhập "Số lượng lắp đặt" lớn hơn 0!'
          : `Số lượng lắp đặt không được vượt quá số lượng còn được khai báo (${formatNumber(maxQuantity)} ${invalidDeclaredQuantity.orderUnit || ''}).`;
        message.error(messageText);
        return;
      }

      const missingArea = declarationRowsHasRemainingQuantity.find((r) => !r.areaId);
      if (missingArea) {
        message.error(`Dòng PO "${missingArea.po} / ${missingArea.poLine}" chưa được chọn Khu vực lắp đặt!`);
        return;
      }

      // 4. Validate tổng số lượng khai báo theo cặp (po, poLine)
      //    Nhiều dòng cùng PO/Line (ví dụ nhân bản) phải nằm trong số lượng còn được khai báo.
      const poLineGroups = new Map(); // key: "po|poLine", value: { rows, remainingQuantity }
      declarationRowsHasRemainingQuantity.forEach((r) => {
        const key = `${r.po}|${r.poLine}`;
        if (!poLineGroups.has(key)) {
          poLineGroups.set(key, { po: r.po, poLine: r.poLine, remainingQuantity: r.remainingQuantity, orderUnit: r.orderUnit || '', rows: [] });
        }
        poLineGroups.get(key).rows.push(r);
      });

      for (const [, grp] of poLineGroups.entries()) {
        const totalDeclared = grp.rows.reduce((sum, r) => sum + Number(r.declaredQuantity || 0), 0);
        if (totalDeclared > grp.remainingQuantity) {
          message.error({
            content: (
              <span>
                PO <strong>{grp.po}</strong> / Line <strong>{grp.poLine}</strong>:{' '}
                Tổng số lượng khai báo <strong>{formatNumber(totalDeclared)} {grp.orderUnit}</strong>{' '}
                vượt số lượng được phép khai báo còn lại <strong>{formatNumber(grp.remainingQuantity)} {grp.orderUnit}</strong>.
                {grp.rows.length > 1 && ` (${grp.rows.length} dòng cộng lại)`}
              </span>
            ),
            duration: 6,
          });
          return;
        }
      }

      setSubmitting(true);
      const formattedDate = selectedDate.format('YYYY-MM-DD');

      // Nhóm các dòng theo reportBoqId để tạo hoặc tìm PUN_TP_Declaration_Items
      const validRows = declarationRowsHasRemainingQuantity.filter(d => d.declaredQuantity > 0);
      const rowsByBoqId = new Map();
      validRows.forEach((row) => {
        if (!rowsByBoqId.has(row.reportBoqId)) {
          rowsByBoqId.set(row.reportBoqId, []);
        }
        rowsByBoqId.get(row.reportBoqId).push(row);
      });

      let totalCreatedDeclarations = 0;

      for (const [reportBoqId, items] of rowsByBoqId.entries()) {
        const firstItem = items[0];

        // Bước 1: Tìm hoặc tạo PUN_TP_Declaration_Items
        let declarationItemId = null;

        const checkRes = await ctx.request({
          url: `${DECLARATION_ITEMS_COLLECTION}:list`,
          method: 'get',
          params: {
            filter: JSON.stringify({
              reportBoqId: { $eq: reportBoqId },
            }),
            pageSize: 1,
          },
        });

        if (checkRes?.data?.data && checkRes.data.data.length > 0) {
          declarationItemId = checkRes.data.data[0].id;
        } else {
          // Tạo mới PUN_TP_Declaration_Items
          const createItemRes = await ctx.request({
            url: `${DECLARATION_ITEMS_COLLECTION}:create`,
            method: 'post',
            data: {
              reportBoqId: reportBoqId,
              sourceType: SOURCE_TYPE,
              serviceDescription: firstItem.serviceDescription,
              boqCode: firstItem.serviceNumber,
              categorize: firstItem.categorize,
              quantity: firstItem.boqTotalQuantity,
              baseUnitOfMeasure: firstItem.baseUnitOfMeasure,
            },
          });
          declarationItemId = createItemRes?.data?.data?.id;
        }

        if (!declarationItemId) {
          throw new Error(`Không thể khởi tạo bản ghi PUN_TP_Declaration_Items cho BOQ #${reportBoqId}`);
        }

        // Bước 2: Upload file đính kèm (nếu có) & tạo các constructionDeclarations
        // Upload song song tất cả file tạm trong từng row, lấy về attachment records
        const declarationData = await Promise.all(
          items.map(async (item) => {
            // Upload từng file (originFileObj) trong item.attachments
            const rawFiles = Array.isArray(item.attachments)
              ? item.attachments.filter((f) => f?.originFileObj) // chỉ file chưa upload
              : [];

            let uploadedRecords = [];
            if (rawFiles.length > 0) {
              try {
                uploadedRecords = await Promise.all(
                  rawFiles.map((f) => uploadAttachmentFile(f.originFileObj))
                );
              } catch (uploadErr) {
                throw new Error(`Lỗi upload file đính kèm: ${uploadErr.message}`);
              }
            }

            return {
              declarationItemId,
              areaId: item.areaId,
              vendorId: item.vendorId,
              orderQuantity: Number(item.orderQuantity),
              quantity: Number(item.declaredQuantity),
              declarationDate: formattedDate,
              note: item.note || '',
              attachments: uploadedRecords,
              price: item.price,
              unitPrice: item.currency,
              orderUnit: item.orderUnit,
              amount: item.amount,
              po: item.po,
              poLine: item.poLine,
              orderId: item.orderId,
              orderType: item.orderType
            };
          })
        );

        await ctx.request({
          url: `${CONSTRUCTION_DECLARATION_COLLECTION}:create`,
          method: 'post',
          data: declarationData,
        });
      }

      message.success(`Đã khai báo thi công thành công`);

      // Cập nhật giá trị vào Ant Design Form & ctx?.form nếu có
      form.setFieldsValue({
        declarationDate: selectedDate,
        totalDeclarations: totalCreatedDeclarations,
      });

      ctx.view.close();
      handleResetBoqSelection();
      setDeclarationDate(null);
      form.resetFields();
    } catch (err) {
      if (err?.errorFields) {
        // Lỗi validation của Ant Design Form
        message.error('Vui lòng kiểm tra lại các trường thông tin bắt buộc!');
        return;
      }
      console.error('Lỗi khi lưu khai báo:', err);
      message.error(err.message || 'Lỗi trong quá trình tạo khai báo. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  // =======================================================
  // 8. ĐỊNH NGHĨA CỘT TABLE 1 (TD_ReportBOQ)
  // =======================================================
  const boqColumns = useMemo(() => [
    {
      title: 'Tên hạng mục',
      dataIndex: 'serviceDescription',
      key: 'serviceDescription',
      ellipsis: true,
      render: (v, r) => {
        return (
          <Flex wrap gap={4}>
            <Typography.Text>{v}</Typography.Text>
            {r.hasPun && <Tag color="green" style={{ width: 'fit-content' }}>PUN</Tag>}

          </Flex>
        )
      },
    },
    {
      title: ' WBS cấp 3',
      dataIndex: 'subGroup',
      key: 'subGroup',
      width: 200,
    },
    {
      title: 'Mã BOQ',
      dataIndex: 'serviceNumber',
      key: 'serviceNumber',
      width: 160,
    },
    {
      title: 'Phân loại',
      dataIndex: 'categorize',
      key: 'categorize',
      width: 120,
      align: 'center',
      render: (tag) => {
        if (!tag) return '-';
        const color = tag === 'TPFO' ? 'blue' : (tag === 'MNVT' ? 'green' : 'default');
        return <Tag color={color}>{tag}</Tag>;
      },
    },
    {
      title: 'Số lượng BOQ',
      key: 'quantityWithUnit',
      width: 140,
      align: 'right',
      render: (_, record) => `${formatNumber(record.quantity)} ${record.baseUnitOfMeasure || ''}`,
    },
  ], []);

  // =======================================================
  // 9. ĐỊNH NGHĨA CỘT TABLE 2 (Khai báo theo PO & NCC)
  // =======================================================
  const declarationColumns = useMemo(() => [
    {
      title: 'Tên hạng mục',
      dataIndex: 'serviceDescription',
      key: 'serviceDescription',
      width: 180,
      ellipsis: true,
    },
    {
      title: 'Nhà cung cấp',
      dataIndex: 'vendorName',
      key: 'vendorName',
      width: 160,
      render: (text) => text || '-',
    },
    {
      title: 'PO / Line PO',
      key: 'po_line',
      width: 130,
      render: (_, r) => {
        return (
          <Flex vertical gap={4}>
            <Tag color="blue">{`PO: ${r.po}`}</Tag>
            <Typography.Text>{`Line: ${r.poLine}`}</Typography.Text>
          </Flex>
        )
      },
    },
    {
      title: <span><span style={{ color: '#f00000ff' }}>{'* '}</span>Khu vực lắp đặt</span>,
      key: 'areaId',
      width: 180,
      render: (_, record) => {
        const rowAreaState = rowAreaStates.get(record.rowKey) || { options: [], loading: false, page: 1, hasMore: true, search: '' };
        return (
          <Form.Item
            name={['declarations', record.rowKey, 'areaId']}
            initialValue={record.areaId}
            rules={record.remainingQuantity > 0 ? [{ required: true, message: 'Vui lòng chọn khu vực lắp đặt' }] : []}
            style={{ marginBottom: 0 }}
          >
            <Select
              style={{ width: '100%' }}
              placeholder="Chọn khu vực"
              options={rowAreaState.options}
              loading={rowAreaState.loading}
              popupMatchSelectWidth={400}
              showSearch
              filterOption={false}
              onSearch={(val) => handleRowAreaSearch(record.rowKey, val)}
              onPopupScroll={(e) => handleRowAreaScroll(record.rowKey, e)}
              onChange={(val) => updateDeclarationRow(record.rowKey, 'areaId', val)}
            />
          </Form.Item>
        );
      },
    },
    {
      title: 'SL BOQ (Tổng)',
      dataIndex: 'boqTotalQuantity',
      key: 'boqTotalQuantity',
      width: 110,
      align: 'right',
      render: (v, r) => `${formatNumber(v)} ${r.baseUnitOfMeasure || ''}`,
    },
    ...(isPunSM ? [] : [{
      title: 'Trị giá BOQ',
      dataIndex: 'totalBoqValue',
      key: 'totalBoqValue',
      width: 130,
      align: 'right',
      render: (v, r) => {
        return (
          <Flex vertical>
            <Typography.Text>{formatCurrency(v, r.currencyBoq)}</Typography.Text>
            <Typography.Text type="secondary">{formatCurrency(r.price, r.currencyBoq)}/{r.baseUnitOfMeasure}</Typography.Text>
          </Flex>
        )
      },
    }]),
    {
      title: 'SL Đặt hàng PO',
      dataIndex: 'orderQuantity',
      key: 'orderQuantity',
      width: 110,
      align: 'right',
      render: (v, r) => `${formatNumber(v)} ${r.orderUnit || r.baseUnitOfMeasure}`,
    },
    {
      title: 'Giá trị tổng PO',
      dataIndex: 'totalPoValue',
      key: 'totalPoValue',
      width: 130,
      align: 'right',
      render: (v, r) => {
        return (
          <Flex vertical>
            <Typography.Text>{formatCurrency(v, r.currency)}</Typography.Text>
            {/* <Typography.Text type="secondary">{formatCurrency(r.price, r.currency)}/{r.orderUnit}</Typography.Text> */}
          </Flex>
        )
      },
    },
    {
      title: 'Số lượng',
      dataIndex: 'remainingQuantity',
      key: 'poQuantities',
      width: 190,
      align: 'right',
      render: (_, r) => (
        <Flex vertical gap={2}>
          <Typography.Text strong >
            Vật tư: <span>{formatNumber(r.materialQuantity)} {r.orderUnit || r.baseUnitOfMeasure}</span>
          </Typography.Text>
          <Typography.Text >Đã lắp đặt: <span style={{ color: '#389e0d' }}>{formatNumber(r.installedQuantity)} {r.orderUnit || r.baseUnitOfMeasure}</span></Typography.Text>
          <Typography.Text >Còn lại: <span style={{ color: r.remainingQuantity > 0 ? '#1f00e8ff' : '#cf1322', fontWeight: 600 }}>{formatNumber(r.remainingQuantity)} {r.orderUnit || r.baseUnitOfMeasure}</span></Typography.Text>
        </Flex>
      ),
    },
    {
      title: <span><span style={{ color: '#f00000ff' }}>{'* '}</span>SL lắp đặt</span>,
      key: 'declaredQuantity',
      width: 120,
      render: (_, record) => (
        <Form.Item
          name={['declarations', record.rowKey, 'declaredQuantity']}
          initialValue={record.declaredQuantity}
          rules={record.remainingQuantity > 0 ? [
            { required: true, message: 'Bắt buộc nhập số lượng lắp đặt' },
            { type: 'number', min: Number.MIN_VALUE, message: 'Số lượng phải lớn hơn 0' },
            {
              validator: (_, value) => value == null || Number(value) <= getDeclaredQuantityLimit(record)
                ? Promise.resolve()
                : Promise.reject(new Error(`Vượt số lượng còn được khai báo: ${formatNumber(getDeclaredQuantityLimit(record))}`)),
            },
          ] : []}
          style={{ marginBottom: 0 }}
        >
          <InputNumber
            style={{ width: '100%' }}
            min={0}
            max={record.remainingQuantity > 0 ? getDeclaredQuantityLimit(record) : undefined}
            onChange={(val) => updateDeclarationRow(record.rowKey, 'declaredQuantity', val)}
            suffix={record.orderUnit}
            precision={2}
          />
        </Form.Item>
      ),
    },
    {
      title: 'Trị giá lắp đặt',
      dataIndex: 'amount',
      key: 'amount',
      width: 130,
      align: 'right',
      render: (v, r) => (
        <span style={{ color: '#1677ff', fontWeight: 600 }}>
          {formatCurrency(v, r.currency)}
        </span>
      ),
    },
    {
      title: 'Biên bản / Hình ảnh',
      key: 'attachments',
      width: 130,
      align: 'center',
      render: (_, record) => {
        const count = Array.isArray(record.attachments) ? record.attachments.length : 0;
        return (
          <Button
            size="small"
            icon={<PaperClipOutlined />}
            onClick={() => handleOpenAttachmentModal(record)}
          >
            {count > 0 ? `${count} file` : 'Đính kèm'}
          </Button>
        );
      },
    },
    {
      title: 'Ghi chú',
      key: 'note',
      width: 140,
      render: (_, record) => (
        <Form.Item
          name={['declarations', record.rowKey, 'note']}
          initialValue={record.note}
          style={{ marginBottom: 0 }}
        >
          <Input
            placeholder="Nhập ghi chú..."
            onChange={(e) => updateDeclarationRow(record.rowKey, 'note', e.target.value)}
          />
        </Form.Item>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      fixed: 'right',
      width: 70,
      align: 'center',
      render: (_, record) => (
        <Flex gap={4} justify="center" align="center">
          <Tooltip title="Nhân bản khai báo này">
            <Button
              type="text"
              icon={<CopyOutlined />}
              onClick={() => cloneDeclarationRow(record.rowKey)}
              style={{ color: '#1677ff' }}
            />
          </Tooltip>
          <Tooltip title="Xóa dòng khai báo này">
            <Button
              type="text"
              danger
              icon={<DeleteOutlined />}
              onClick={() => removeDeclarationRow(record.rowKey)}
            />
          </Tooltip>
        </Flex>

      ),
    },
  ], [rowAreaStates, isPunSM]);

  // =======================================================
  // 10. DISABLE DATE: CHỈ HÔM NAY VÀ 2 NGÀY TRƯỚC ĐÓ
  // =======================================================
  const disabledDeclarationDate = (current) => {
    if (!current) return false;
    const today = dayjs().endOf('day');
    const minDate = dayjs().subtract(2, 'day').startOf('day');
    return current.isBefore(minDate) || current.isAfter(today);
  };

  return (
    <Card bordered={false} title={
      <Flex vertical>
        <Typography.Title level={4} style={{ margin: 0 }}>
          Tạo Khai Báo Thi Công Thầu Phụ
        </Typography.Title>
        <Typography.Text type="secondary" style={{ fontSize: 13, fontWeight: 400 }}>
          Chọn Dự án, Ngày khai báo và tích chọn Hạng mục để điền chi tiết PO & Nhà cung cấp
        </Typography.Text>
      </Flex>
    }
      actions={[
        <Flex justify="end" style={{ padding: '0 10px' }}>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={submitting}
            onClick={handleSaveAllDeclarations}
            style={{ minWidth: 120 }}
          >
            Lưu khai báo
          </Button>
        </Flex>
      ]}
    >
      <Flex vertical gap={20}>

        {/* ANT DESIGN FORM (TÍCH HỢP ctx?.form) */}
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            projectId: selectedProjectId,
            declarationDate: declarationDate,
          }}
          onValuesChange={(changedValues) => {
            if ('projectId' in changedValues) {
              const option = projectOptions.find((opt) => opt.value === changedValues.projectId);
              handleProjectChange(changedValues.projectId, option);
            }
            if ('declarationDate' in changedValues) {
              handleDeclarationDateChange(changedValues.declarationDate);
            }
          }}
        >
          <Flex vertical gap={12}>
            <Card size="small" style={{ backgroundColor: '#fafafa', border: '1px solid #f0f0f0' }}>
              <Row gutter={[16, 0]}>
                {/* Field Select Dự án */}
                <Col xs={24} sm={14} md={12}>
                  <Form.Item
                    name="projectId"
                    label={<span>Dự án thi công</span>}
                    rules={[{ required: true, message: 'Vui lòng chọn Dự án thi công!' }]}
                    style={{ marginBottom: 0 }}
                  >
                    <Select
                      placeholder="Tìm và chọn dự án (Mã hoặc Tên dự án)..."
                      loading={projectLoading}
                      showSearch
                      filterOption={false}
                      options={projectOptions}
                      onSearch={handleProjectSearch}
                      onPopupScroll={handleProjectScroll}
                      onChange={(val, opt) => handleProjectChange(val, opt)}
                      allowClear
                    />
                  </Form.Item>
                </Col>

                {/* Field DatePicker Ngày khai báo */}
                <Col xs={24} sm={14} md={12}>
                  <Form.Item
                    name="declarationDate"
                    label={<span>Ngày khai báo</span>}
                    rules={[{ required: true, message: 'Vui lòng chọn Ngày khai báo!' }]}
                    style={{ marginBottom: 0 }}
                  >
                    <DatePicker
                      style={{ width: '100%' }}
                      format="DD/MM/YYYY"
                      placeholder="Chọn ngày khai báo"
                      disabledDate={disabledDeclarationDate}
                      onChange={handleDeclarationDateChange}
                    />
                  </Form.Item>
                </Col>
              </Row>
            </Card>

            {/* TABLE 1: DANH SÁCH HẠNG MỤC THI CÔNG */}
            <Card
              size="small"
              title={
                <Flex justify="space-between" align="center">
                  <span>Danh sách hạng mục thi công</span>
                  {selectedBoqKeys.length > 0 && (
                    <Tag color="processing">Đã chọn {selectedBoqKeys.length} hạng mục</Tag>
                  )}
                </Flex>
              }
              extra={
                <Space gap={10} style={{ margin: '10px 0' }} >
                  <Input
                    placeholder="Tìm theo mã hoặc tên hạng mục..."
                    prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
                    allowClear
                    style={{ width: 240 }}
                    value={boqSearch}
                    onChange={(e) => {
                      setBoqSearch(e.target.value);
                      loadBoqList(selectedProjectCode, 1, e.target.value, boqCategoryFilter, boqSubGroupFilter);
                    }}
                  />
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    loading={subGroupLoading}
                    popupMatchSelectWidth={400}
                    placeholder="Lọc theo WBS cấp 3"
                    style={{ width: 220 }}
                    value={boqSubGroupFilter}
                    options={subGroupOptions}
                    onChange={(value) => {
                      setBoqSubGroupFilter(value);
                      loadBoqList(selectedProjectCode, 1, boqSearch, boqCategoryFilter, value);
                    }}
                  />
                  <Select
                    allowClear
                    placeholder="Lọc theo phân loại"
                    style={{ width: 180 }}
                    value={boqCategoryFilter}
                    options={[
                      { value: 'TPFO', label: 'TPFO' },
                      { value: 'MNVT', label: 'MNVT' },
                    ]}
                    onChange={(value) => {
                      setBoqCategoryFilter(value);
                      loadBoqList(selectedProjectCode, 1, boqSearch, value, boqSubGroupFilter);
                    }}
                  />
                  <Button
                    icon={<DeleteOutlined />}
                    variant="outline"
                    danger
                    disabled={selectedBoqKeys.length === 0}
                    onClick={handleResetBoqSelection}
                  >
                    Bỏ chọn
                  </Button>
                </Space>
              }
            >
              <Table
                size="small"
                bordered
                rowKey="id"
                loading={boqLoading}
                columns={boqColumns}
                dataSource={boqList}
                rowSelection={{
                  type: 'checkbox',
                  selectedRowKeys: selectedBoqKeys,
                  onChange: handleBoqSelectionChange,
                }}
                pagination={{
                  current: boqPage,
                  pageSize: PAGE_SIZE_BOQ,
                  total: boqTotal,
                  showTotal: (total) => `Tổng cộng: ${total} hạng mục`,
                  onChange: (page) => loadBoqList(selectedProjectCode, page, boqSearch, boqCategoryFilter, boqSubGroupFilter),
                }}
                locale={{
                  emptyText: (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={
                        selectedProjectCode
                          ? 'Không tìm thấy hạng mục nào phù hợp'
                          : 'Vui lòng chọn Dự án ở trên để tải danh sách hạng mục'
                      }
                    />
                  ),
                }}
              />
            </Card>

            {/* TABLE 2: KHAI BÁO THEO PO LINE & NHÀ CUNG CẤP */}
            <Card
              size="small"
              title={
                <Flex justify="space-between" align="center" style={{ margin: '10px 0' }}>
                  <span>Khai báo theo PO Line & Nhà Cung Cấp</span>
                  <Tag color="blue">{visibleDeclarationRows.length} / {declarationRows.length} dòng khai báo</Tag>
                </Flex>
              }
              extra={(
                <Flex align="center" gap={8}>
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    placeholder="Lọc nhà cung cấp"
                    popupMatchSelectWidth={400}
                    style={{ width: 220 }}
                    value={vendorFilterCode}
                    options={vendorFilterOptions}
                    disabled={vendorFilterOptions.length === 0}
                    onChange={(value) => {
                      setVendorFilterCode(value);
                      setSelectedDeclarationRowKeys([]);
                    }}
                  />
                  <Dropdown
                    trigger={['click']}
                    menu={{
                      items: [
                        { key: 'template', label: 'Tải mẫu', icon: <DownloadOutlined /> },
                        { key: 'import', label: 'Upload', icon: <UploadOutlined /> },
                      ],
                      onClick: ({ key }) => key === 'template' ? downloadImportTemplate() : openImportModal(),
                    }}
                  >
                    <Button color="green"
                      variant="solid" icon={<FileExcelOutlined />}>Import Excel</Button>
                  </Dropdown>
                </Flex>
              )}
            >
              {declarationRows.length > 0 && (
                <Flex wrap gap={8} align="center" style={{ marginBottom: 12 }}>
                  <Typography.Text type="secondary">
                    Đã chọn {selectedDeclarationRowKeys.length} dòng
                  </Typography.Text>
                  <Select
                    allowClear
                    showSearch
                    filterOption={false}
                    placeholder="Chọn khu vực để áp dụng"
                    style={{ width: 280 }}
                    popupMatchSelectWidth={400}
                    value={bulkAreaId}
                    options={rowAreaStates.get('__bulk_area__')?.options || []}
                    loading={rowAreaStates.get('__bulk_area__')?.loading || false}
                    onChange={setBulkAreaId}
                    onSearch={(value) => handleRowAreaSearch('__bulk_area__', value)}
                    onPopupScroll={(event) => handleRowAreaScroll('__bulk_area__', event)}
                  />
                  <Button
                    type="primary"
                    disabled={selectedDeclarationRowKeys.length === 0 || bulkAreaId == null}
                    onClick={applyAreaToSelectedRows}
                  >
                    Chọn nhanh khu vực
                  </Button>
                  <Button
                    danger
                    icon={<DeleteOutlined />}
                    disabled={selectedDeclarationRowKeys.length === 0}
                    onClick={removeSelectedDeclarationRows}
                  >
                    Xóa hàng loạt
                  </Button>
                </Flex>
              )}
              {noPoBoqs.length > 0 && (
                <Card
                  size="small"
                  style={{ marginBottom: 12, background: '#fffbe6', borderColor: '#ffe58f' }}
                  title={<Typography.Text strong>Hạng mục chưa lên PO ({noPoBoqs.length})</Typography.Text>}
                >
                  <Flex vertical gap={8}>
                    {noPoBoqs.map((boq) => (
                      <Flex key={boq.id} justify="space-between" align="center" wrap="wrap" gap={8}>
                        <span>
                          <Tag color="orange">{boq.categorize}</Tag>
                          <Typography.Text strong>{boq.serviceNumber || 'Chưa có mã BOQ'}</Typography.Text>
                          <Typography.Text> — {boq.serviceDescription || 'Chưa có tên hạng mục'}</Typography.Text>
                        </span>
                        <Typography.Text type="secondary">Chưa tìm thấy PO/Nhà cung cấp</Typography.Text>
                      </Flex>
                    ))}
                  </Flex>
                </Card>
              )}
              {negativeRemainingRows.length > 0 && (
                <Card
                  size="small"
                  style={{ marginBottom: 12, background: '#f0fff4ff', borderColor: '#c7ffc7ff' }}
                  title={<Typography.Text strong>PO đã hoàn thành ({negativeRemainingRows.length})</Typography.Text>}
                >
                  <Flex vertical gap={8}>
                    {negativeRemainingRows.map((row) => (
                      <Flex key={row.rowKey} justify="space-between" align="center" wrap="wrap" gap={8}>
                        <span>
                          <Tag color={row.categorize === 'TPFO' ? 'blue' : (row.categorize === 'MNVT' ? 'green' : 'default')}>{row.categorize}</Tag>
                          <Typography.Text strong>{row.serviceNumber || 'Chưa có mã BOQ'}</Typography.Text>
                          <Typography.Text> — {row.serviceDescription || 'Chưa có tên hạng mục'}</Typography.Text>
                          <Typography.Text type="secondary"> — NCC: {row.vendorName || row.supplierCode || '-'}</Typography.Text>
                        </span>
                        <Typography.Text>
                          PO  <Tag color="blue">{row.po}</Tag> / Line {row.poLine}: <Typography.Text type="success">SL đã lắp {formatNumber(row.installedQuantity || 0)} {row.orderUnit}</Typography.Text>
                        </Typography.Text>
                      </Flex>
                    ))}
                  </Flex>
                </Card>
              )}
              {noMaterialRows.length > 0 && (
                <Card
                  size="small"
                  style={{ marginBottom: 12, background: '#fff7e6', borderColor: '#ffd591' }}
                  title={<Typography.Text strong>PO chưa có vật tư ({noMaterialRows.length})</Typography.Text>}
                >
                  <Flex vertical gap={8}>
                    {noMaterialRows.map((row) => (
                      <Flex key={row.rowKey} justify="space-between" align="center" wrap="wrap" gap={8}>
                        <span>
                          <Tag color={row.categorize === 'TPFO' ? 'blue' : (row.categorize === 'MNVT' ? 'green' : 'default')}>{row.categorize}</Tag>
                          <Typography.Text strong>{row.serviceNumber || 'Chưa có mã BOQ'}</Typography.Text>
                          <Typography.Text> — {row.serviceDescription || 'Chưa có tên hạng mục'}</Typography.Text>
                          <Typography.Text type="secondary"> — NCC: {row.vendorName || row.supplierCode || '-'}</Typography.Text>
                        </span>
                        <Typography.Text>
                          PO <Tag color="blue">{row.po}</Tag> / Line {row.poLine}: <Typography.Text type="secondary">Chưa có khai báo vật tư</Typography.Text>
                        </Typography.Text>
                      </Flex>
                    ))}
                  </Flex>
                </Card>
              )}
              <Table
                size="small"
                bordered
                rowKey="rowKey"
                loading={declarationLoading}
                columns={declarationColumns}
                dataSource={visibleDeclarationRows}
                rowSelection={{
                  selectedRowKeys: selectedDeclarationRowKeys,
                  onChange: (keys) => setSelectedDeclarationRowKeys(keys),
                }}
                pagination={false}
                scroll={{ x: 1950, y: 520 }}
                locale={{
                  emptyText: (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description="Tick chọn hạng mục ở bảng trên để tải thông tin PO & Nhà cung cấp vào đây"
                    />
                  ),
                }}
              />
            </Card>
          </Flex>
        </Form>
      </Flex>

      <Modal
        title="Import danh sách khai báo từ Excel"
        open={importModalVisible}
        onOk={applyImportedRows}
        onCancel={() => {
          setImportModalVisible(false);
          setImportFileList([]);
          setImportAnalysis(null);
        }}
        okText="Thêm vào danh sách"
        cancelText="Hủy"
        confirmLoading={importLoading}
        okButtonProps={{ disabled: importLoading || !importAnalysis || importAnalysis.errors.length > 0 }}
        destroyOnClose
        width={720}
      >
        <Flex vertical gap={12}>
          <Alert
            type="info"
            showIcon
            message="Chọn file mẫu đã điền đầy đủ"
            description={`Chỉ điền Khu vực theo fullName trong Sheet "${AREA_SHEET_NAME}", Số lượng lắp đặt và Ghi chú. Giữ nguyên các thông tin nhận diện PO/BOQ; số lượng phải lớn hơn 0 và không vượt số lượng còn lại.`}
          />
          <Upload
            accept=".xlsx,.xls"
            maxCount={1}
            fileList={importFileList}
            beforeUpload={(file) => {
              setImportFileList([file]);
              analyzeImportFile(file);
              return false;
            }}
            onRemove={() => {
              setImportFileList([]);
              setImportAnalysis(null);
            }}
          >
            <Button icon={<UploadOutlined />}>Chọn file Excel</Button>
          </Upload>
          {importLoading && <Flex align="center" gap={8}><Spin size="small" /> Đang đọc và kiểm tra dữ liệu...</Flex>}
          {importAnalysis && !importLoading && (
            importAnalysis.errors.length > 0 ? (
              <Alert
                type="error"
                showIcon
                message={`File có ${importAnalysis.errors.length} lỗi; chưa thêm dữ liệu vào danh sách.`}
                description={(
                  <div style={{ maxHeight: 240, overflow: 'auto' }}>
                    <ul style={{ paddingLeft: 20, margin: 0 }}>
                      {importAnalysis.errors.map((error, index) => <li key={`${index}_${error}`}>{error}</li>)}
                    </ul>
                  </div>
                )}
              />
            ) : (
              <Alert
                type="success"
                showIcon
                message={`File ${importAnalysis.fileName} hợp lệ`}
                description={`${importAnalysis.importedRows.length} dòng đã sẵn sàng thêm vào danh sách khai báo.`}
              />
            )
          )}
        </Flex>
      </Modal>

      {/* MODAL UPLOAD FILE ĐÍNH KÈM (BIÊN BẢN / HÌNH ẢNH) */}
      <Modal
        title="Đính kèm Biên bản / Hình ảnh"
        open={fileModalVisible}
        onOk={handleSaveAttachments}
        onCancel={() => setFileModalVisible(false)}
        okText="Lưu"
        cancelText="Hủy"
        destroyOnClose
      >
        <div style={{ marginBottom: 12 }}>
          <Typography.Text type="secondary">
            Chọn các file biên bản nghiệm thu hoặc hình ảnh đính kèm cho dòng khai báo này.
          </Typography.Text>
        </div>

        <Upload.Dragger
          multiple
          beforeUpload={(file) => {
            // Chỉ lưu file vào state, chưa upload ngay lên server
            setTempFileList((prev) => [
              ...prev,
              {
                uid: file.uid || String(Date.now() + Math.random()),
                name: file.name,
                size: file.size,
                type: file.type,
                originFileObj: file,
              },
            ]);
            return false;
          }}
          fileList={tempFileList}
          onRemove={(file) => {
            setTempFileList((prev) => prev.filter((item) => item.uid !== file.uid));
          }}
        >
          <p className="ant-upload-drag-icon">
            <InboxOutlined style={{ fontSize: 36, color: '#1677ff' }} />
          </p>
          <p className="ant-upload-text">Nhấp hoặc kéo thả file vào khu vực này</p>
          <p className="ant-upload-hint">Hỗ trợ đính kèm nhiều file (PDF, hình ảnh, tài liệu...)</p>
        </Upload.Dragger>
      </Modal>
    </Card>
  );
};

// Render entrypoint NocoBase RunJS
ctx.render(<CreateDeclarationComponent />);
