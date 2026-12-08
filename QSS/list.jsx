/**
 * ============================================================================
 * DANH SÁCH KHAI BÁO THẦU PHỤ (PRODUCTION REFACTOR)
 * File: ThauPhu/list.jsx
 * 
 * - Tạo Bus Filter (__hsttBus) trên model của block (ctx.model.__hsttBus)
 * - Cho phép JS Block filter liên kết qua:
 *     const bus = ctx.getModel(LIST_UID)?.__hsttBus;
 * - Khắc phục triệt để lỗi:
 *     1. "eK.some is not a function" (bảo đảm dataSource luôn là Array)
 *     2. Gọi fetchData 2 lần khi apply filter (ổn định hook useCallback & kiểm soát filterVersion qua Ref)
 * - Server-side pagination kèm filter từ bus
 * - Định dạng tiền tệ, ngày tháng, đính kèm, số lượng an toàn
 * - Mở rộng sub-table (materialDeclarations) kèm hàng tổng cộng (Summary)
 * ============================================================================
 */

const { React, antd, antdIcons, dayjs: ctxDayjs } = ctx.libs;

const {
  Table,
  Typography,
  message,
  Spin,
  Flex,
  Button,
  Tag,
  Tooltip,
  Popconfirm,
  Badge,
  Empty,
  Card,
  Avatar,
  Image, Modal, Space, Pagination
} = antd;

const {
  ReloadOutlined,
  PlusOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  EnvironmentOutlined,
  UserOutlined,
  CloudDownloadOutlined,
  DownOutlined,
  UpOutlined
} = antdIcons;

const { useState, useEffect, useCallback, useMemo, useRef } = React;

const UID = ctx.model?.uid;
const WORKFLOW_KEY = "mysj5aaqk4t";

// =========================================================
// EVENT BUS CHO FILTER & STATE MANAGEMENT
// =========================================================
function createBus() {
  const subs = new Set();
  return {
    state: { filter: {}, filterVersion: 0, selectedRows: [] },
    set(patch) {
      Object.assign(this.state, patch);
      subs.forEach((fn) => {
        try {
          fn(this.state);
        } catch (e) {
          console.error('[Bus set error]:', e);
        }
      });
    },
    subscribe(fn) {
      subs.add(fn);
      fn(this.state);
      return () => subs.delete(fn);
    },
  };
}

// Khởi tạo và gắn bus vào model của block hiện tại
if (ctx.model) {
  if (!ctx.model.__hsttBus) {
    ctx.model.__hsttBus = createBus();
  }
}
const bus = ctx.model?.__hsttBus || createBus();

// Lưu tham chiếu toàn cục (Fallback nếu chưa cấu hình LIST_UID)
if (typeof window !== 'undefined') {
  window.__punTpBus = bus;
}

// =========================================================
// CONSTANTS & CONFIGURATION
// =========================================================
const MAIN_COLLECTION = 'PUN_TP_QSS_Declaration_Items';
const SYSTEM_CONFIG_COLLECTION = 'PUN_System_Configurations';
const SM_PROJECT_COLLECTION = 'PUN_SM_MDProjects';
const MATERIAL_DECLARATION_COLLECTION = 'PUN_TP_QSS_Material_Declaration';
const SUB_RELATION = 'materialDeclarations';
const RELATED_COLLECTIONS = ['createdBy', 'reportBoq', 'materialDeclarations.declarationItem.reportBoq', 'materialDeclarations.declarationItem.materialDeclarations', 'materialDeclarations.attachments', 'materialDeclarations.createdBy', 'materialDeclarations.vendor', 'materialDeclarations.area'];
const SUB_COLLECTION_PATH = `${MAIN_COLLECTION}.${SUB_RELATION}`;

const PRIMARY_KEY = ctx.collection?.primaryKey || 'id';
const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = ['10', '20', '50', '100'];

// Dùng chung để đọc và kiểm tra role ở các chức năng trong block.
const getCurrentUser = () => ctx.auth?.user || {};
const getCurrentUserRoles = async () => {
  const value = await ctx.getVar('ctx.user.roles.name');
  return (Array.isArray(value) ? value : [value])?.filter(r => r.startsWith("pun"))
    .map((role) => (typeof role === 'string' ? role : role?.name))
    .filter(Boolean);
};
const hasCurrentUserRole = (roles, roleName) => roles.includes(roleName);

// =========================================================
// HELPER FUNCTIONS (FORMATTERS & SAFE UTILITIES)
// =========================================================
const formatCurrency = (value, currency = "VND") => {
  if (value === null || value === undefined || value === '' || isNaN(Number(value))) {
    return '0 ' + currency;
  }

  const result = Number(value).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return result + ' ' + currency;
};

// 1. Mảng chứa danh sách các mã màu đẹp (Tone màu hiện đại, dịu mắt)
const COLOR_PALETTE = [
  '#1890ff', // Blue (Màu mặc định của Ant Design)
  '#2f54eb', // Gecko Blue
  '#722ed1', // Purple
  '#13c2c2', // Cyan
  '#52c41a', // Green
  '#eb2f96', // Magenta
  '#fa8c16', // Sunset Orange
  '#faad14', // Warning Gold
  '#fa541c', // Volcano Red
  '#096dd9', // Deep Blue
  '#08979c', // Deep Teal
  '#3f51b5', // Indigo
  '#e91e63', // Rose Pink
  '#009688', // Teal
  '#673ab7'  // Deep Violet
];

// 2. Hàm ngẫu nhiên lấy ra 1 mã màu từ mảng
const getRandomColor = () => {
  const randomIndex = Math.floor(Math.random() * COLOR_PALETTE.length);
  return COLOR_PALETTE[randomIndex];
};

// 3. Hàm ngẫu nhiên lấy mã màu cố định dựa trên chuỗi chữ (Ví dụ: Theo tên Tác giả)
// Điểm cộng: Cùng một cái tên sẽ LUÔN ra cùng một màu sắc, giúp giao diện đồng bộ hơn
const getColorByString = (str) => {
  if (!str) return COLOR_PALETTE[0];
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % COLOR_PALETTE.length;
  return COLOR_PALETTE[index];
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

const formatDate = (dateValue, formatPattern = 'YYYY-MM-DD') => {
  if (!dateValue) return '-';
  try {
    return ctxDayjs ? ctxDayjs(dateValue).format(formatPattern) : String(dateValue);
  } catch (err) {
    return String(dateValue);
  }
};

const getCategoryColor = (category) => {
  switch (category) {
    case 'TPFO':
      return 'blue';
    case 'MNVT':
      return 'cyan';
    default:
      return 'default';
  }
};

function AttachmentPreview({ attachments = [] }) {
  // State quản lý Modal và tài liệu PDF
  const [modalOpen, setModalOpen] = React.useState(false);
  const [pdfDoc, setPdfDoc] = React.useState(null);
  const [pdfTitle, setPdfTitle] = React.useState('');
  const [loadingPdf, setLoadingPdf] = React.useState(false);
  const [currentPage, setCurrentPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(0);
  const [activeFile, setActiveFile] = React.useState(null);

  const canvasRef = React.useRef(null);
  const renderTaskRef = React.useRef(null);
  const pdfjsRef = React.useRef(null);

  // 1. Nạp thư viện PDF.js an toàn (Sandbox-safe), chống lỗi SES
  const loadPdfJs = async () => {
    if (pdfjsRef.current) return pdfjsRef.current;

    let pdfjs = null;

    if (ctx.importAsync) {
      try {
        const pdfjsModule = await ctx.importAsync('https://esm.sh/pdfjs-dist@3.11.174');
        pdfjs = pdfjsModule;
      } catch (err) {
        console.warn('Không thể nạp qua esm.sh, thử phương án iframe sandbox...', err);
      }
    }

    if (!pdfjs) {
      pdfjs = await new Promise((resolve, reject) => {
        const iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        document.body.appendChild(iframe);

        const iframeWindow = iframe.contentWindow;
        const script = iframeWindow.document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';

        script.onload = () => {
          const lib = iframeWindow.pdfjsLib;
          if (lib) {
            lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
            resolve(lib);
            setTimeout(() => {
              if (document.body.contains(iframe)) {
                document.body.removeChild(iframe);
              }
            }, 1000);
          } else {
            reject(new Error('Không tìm thấy pdfjsLib trong iframe sandbox.'));
          }
        };
        script.onerror = () => reject(new Error('Lỗi tải CDN PDF.js'));
        iframeWindow.document.head.appendChild(script);
      });
    } else {
      if (pdfjs.GlobalWorkerOptions) {
        pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
      }
    }

    pdfjsRef.current = pdfjs;
    return pdfjs;
  };

  // 2. Lấy URL tệp có kèm Token xác thực
  const getDisplayUrl = (file, isForPreview = false) => {
    const baseURL = (ctx.api?.defaults?.baseURL || '').replace(/\/api$/, '');
    const token = ctx.api?.auth?.token || localStorage.getItem('NOCOBASE_TOKEN') || '';

    let path = file?.url;
    if (isForPreview && file) {
      path = file.preview || `${file.url}&preview=1`;
    }

    if (!path) return '';

    let fullUrl = path;
    if (!path.startsWith('http://') && !path.startsWith('https://')) {
      const cleanPath = path.startsWith('/') ? path : `/${path}`;
      fullUrl = `${baseURL}${cleanPath}`;
    }

    if (token) {
      const separator = fullUrl.includes('?') ? '&' : '?';
      fullUrl = `${fullUrl}${separator}token=${token}`;
    }

    return fullUrl;
  };

  // 3. Hàm mở Modal và tải tài liệu PDF qua PDF.js
  const handlePreviewPdf = async (file) => {
    setModalOpen(true);
    setPdfTitle(file.filename);
    setActiveFile(file); // Lưu lại file đang xem để lấy link tải về

    if (pdfDoc) return; // Nếu đã có tài liệu, không tải lại

    setLoadingPdf(true);

    try {
      const pdfjs = await loadPdfJs();
      if (!pdfjs) throw new Error('Không thể khởi tạo PDF.js');

      const filePreviewUrl = getDisplayUrl(file, true);
      const loadingTask = pdfjs.getDocument({
        url: filePreviewUrl,
        withCredentials: true,
      });

      const doc = await loadingTask.promise;
      setPdfDoc(doc);
      setTotalPages(doc.numPages);
      setCurrentPage(1);
    } catch (error) {
      console.error('Lỗi khi nạp PDF:', error);
      ctx.message?.error?.('Phân tích file PDF thất bại, đang mở tab mới...');
      window.open(getDisplayUrl(file, true), '_blank');
      setModalOpen(false);
    } finally {
      setLoadingPdf(false);
    }
  };

  // 4. Vẽ (Render) trang PDF lên thẻ <canvas>
  const renderPage = async (pageNum, doc) => {
    if (!doc || !canvasRef.current) return;

    try {
      if (renderTaskRef.current) renderTaskRef.current.cancel();

      const page = await doc.getPage(pageNum);
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      const viewport = page.getViewport({ scale: 1.5 });
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
      };

      renderTaskRef.current = page.render(renderContext);
      await renderTaskRef.current.promise;
    } catch (err) {
      if (err.name !== 'RenderingCancelledException') console.error('Lỗi vẽ trang PDF:', err);
    }
  };

  // 5. Trigger vẽ lại khi đổi trang hoặc nạp xong tài liệu
  React.useEffect(() => {
    if (pdfDoc && modalOpen) {
      renderPage(currentPage, pdfDoc);
    }
  }, [pdfDoc, currentPage, modalOpen]);

  // 6. Đóng Modal và dọn dẹp bộ nhớ
  const handleClosePdfModal = () => {
    setModalOpen(false);
    setPdfDoc(null);
    setTotalPages(0);
    setCurrentPage(1);
    setActiveFile(null);
    if (renderTaskRef.current) {
      renderTaskRef.current.cancel();
    }
  };

  // --- Các hàm tiện ích ---
  const files = Array.isArray(attachments) ? attachments : (attachments ? [attachments] : []);
  if (files.length === 0) {
    return <span style={{ color: '#bfbfbf', fontSize: 12 }}>Không có file</span>;
  }
  const isImage = (file) => file.mimetype?.startsWith('image/') || ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'].some(ext => file.extname?.toLowerCase().includes(ext));
  const isPdf = (file) => file.mimetype === 'application/pdf' || file.extname?.toLowerCase().includes('.pdf');
  const formatFileSize = (bytes) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };
  const images = files.filter(isImage);
  const nonImages = files.filter(f => !isImage(f));

  return (
    <div className="attachment-preview-container" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {/* 1. KHU VỰC HÌNH ẢNH */}
      {images.length > 0 && (
        <Image.PreviewGroup>
          {images.map((file) => (
            <Tooltip key={file.id} title={`${file.filename} (${formatFileSize(file.size)})`}>
              <Image
                width={28}
                height={28}
                src={getDisplayUrl(file, true)}
                alt={file.title || file.filename}
                style={{ objectFit: 'cover', borderRadius: 4, border: '1px solid #d9d9d9' }}
                fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
              />
            </Tooltip>
          ))}
        </Image.PreviewGroup>
      )}

      {/* 2. KHU VỰC TÀI LIỆU KHÁC */}
      {nonImages.length > 0 && (
        <Space wrap size={4}>
          {nonImages.map((file) => {
            const isFilePdf = isPdf(file);
            return (
              <Tooltip key={file.id} title={`${file.filename} (${formatFileSize(file.size)})`}>
                <Button
                  onClick={() => isFilePdf ? handlePreviewPdf(file) : window.open(getDisplayUrl(file, false), '_blank')}
                  style={{ width: 28, height: 28, overflow: 'hidden', padding: 0, border: isFilePdf ? '1px solid #d9d9d9' : '1px solid #d9d9d9', backgroundColor: isFilePdf ? '#ff4d4f' : '#d9d9d9' }}
                >
                  {isFilePdf ? (
                    <Image width={28}
                      height={28} src="/file-placeholder/pdf-200-200.png" preview={false} />
                  ) : (<span style={{ fontSize: 10, fontWeight: 500, borderRadius: 4, color: isFilePdf ? '#FFFFFF' : '#1e1e1eff' }}>
                    {file.extname?.replace('.', '').substring(0, 3).toUpperCase() || 'FILE'}
                  </span>)}

                </Button>
              </Tooltip>
            );
          })}
        </Space>
      )}

      {/* 3. MODAL PREVIEW PDF BẰNG CANVAS (NỀN SÁNG) */}
      <Modal
        title={pdfTitle}
        open={modalOpen}
        onCancel={handleClosePdfModal}
        width={850}
        style={{ top: 30 }}
        destroyOnClose
        bodyStyle={{
          maxHeight: '70vh',
          overflowY: 'auto',
          display: 'flex',
          justifyContent: 'center',
          backgroundColor: '#f5f5f5', // Nền xám nhạt tinh tế
          padding: '24px 16px',
          position: 'relative',
          minHeight: '400px'
        }}
        footer={[
          <Space key="footer-space" style={{ width: '100%', justifyContent: 'space-between' }}>
            {totalPages > 1 ? (
              <Pagination
                simple
                current={currentPage}
                total={totalPages}
                pageSize={1}
                onChange={(page) => setCurrentPage(page)}
                style={{ background: '#ffffff', padding: '2px 8px', borderRadius: '4px' }}
              />
            ) : <span />}
            <Space>
              <Button href={getDisplayUrl(activeFile, false)} target="_blank" download>
                Tải về máy
              </Button>
              <Button type="primary" onClick={handleClosePdfModal}>
                Đóng
              </Button>
            </Space>
          </Space>
        ]}
      >
        <Spin spinning={loadingPdf} style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}>
          <canvas
            ref={canvasRef}
            style={{
              boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
              backgroundColor: '#ffffff',
              border: '1px solid #e8e8e8',
              maxWidth: '100%',
              height: 'auto',
              display: loadingPdf ? 'none' : 'block'
            }}
          />
        </Spin>
      </Modal>
    </div>
  );
}




// =========================================================
// MAIN COMPONENT
// =========================================================
const Component = () => {
  const currentUserId = getCurrentUser()?.id;
  const isCurrentUserCreator = useCallback((record) => {
    const creatorId = record?.createdById ?? record?.createdBy?.id;
    return currentUserId != null && creatorId != null && String(creatorId) === String(currentUserId);
  }, [currentUserId]);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);

  // State bộ lọc hiển thị UI
  const [activeFilter, setActiveFilter] = useState(() => bus.state.filter || {});
  // subFilter: { vendorId, areaId } — dùng để filter frontend sub-rows
  const [subFilter, setSubFilter] = useState(() => bus.state.subFilter || {});
  // State chọn dòng trên bảng chính & trạng thái xuất Excel
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [selectedRows, setSelectedRows] = useState([]);
  const [exportLoading, setExportLoading] = useState(false);
  // State mở rộng / thu gọn các dòng bảng chính
  const [expandedRowKeys, setExpandedRowKeys] = useState([]);
  const [isPunQSS, setisPunQSS] = useState(false);
  const [rolesLoaded, setRolesLoaded] = useState(false);
  const [maxPlusPercent, setMaxPlusPercent] = useState(1.3);

  useEffect(() => {
    let active = true;
    const loadMaxPlusPercent = async () => {
      try {
        const response = await ctx.request({
          url: `${SYSTEM_CONFIG_COLLECTION}:list`,
          method: 'get',
          params: {
            page: 1,
            pageSize: 100,
            fields: ['id', 'code', 'value'],
            filter: JSON.stringify({ code: { $eq: 'MAX_PLUS_PERCENT' } }),
          },
        });
        const config = (response?.data?.data || []).find(
          (item) => String(item?.code || '').trim().toUpperCase() === 'MAX_PLUS_PERCENT'
        );
        const configuredValue = Number(config?.value);
        if (Number.isFinite(configuredValue) && configuredValue > 0 && active) {
          setMaxPlusPercent(configuredValue);
        } else {
          console.warn('Cấu hình MAX_PLUS_PERCENT không tồn tại hoặc value không hợp lệ; sử dụng mặc định 1.3.');
        }
      } catch (error) {
        console.error('Load MAX_PLUS_PERCENT configuration error:', error);
      }
    };
    loadMaxPlusPercent();
    return () => { active = false; };
  }, []);

  const maxPlusPercentLabel = `${formatNumber((maxPlusPercent - 1) * 100)}%`;

  useEffect(() => {
    let active = true;
    getCurrentUserRoles()
      .then((roles) => {
        if (active) setisPunQSS(hasCurrentUserRole(roles, 'punQSS'));
      })
      .catch((error) => console.error('Không thể tải vai trò người dùng:', error))
      .finally(() => {
        if (active) setRolesLoaded(true);
      });
    return () => { active = false; };
  }, []);

  // Refs giữ tham chiếu ổn định để ngăn fetchData bị recreate gây gọi kép
  const activeFilterRef = useRef(bus.state.filter || {});
  const pageSizeRef = useRef(DEFAULT_PAGE_SIZE);
  const currentPageRef = useRef(1);
  const lastProcessedVersionRef = useRef(null);
  const smProjectCodesRef = useRef(null);
  const fetchDataRef = useRef(null);

  // =========================================================
  // DATA FETCHING (API / RESOURCE LAYER)
  // Stable Callback - Không phụ thuộc state ngoài để tránh duplicate call
  // =========================================================
  const fetchData = useCallback(async (
    page = currentPageRef.current,
    size = pageSizeRef.current,
    filterPayload = activeFilterRef.current
  ) => {
    if (!rolesLoaded) return;
    setLoading(true);
    try {
      const currentUser = getCurrentUser();
      let rows = [];
      let totalCount = 0;

      const params = {
        page,
        pageSize: size,
        sort: ['-createdAt'],
        appends: [SUB_RELATION, ...RELATED_COLLECTIONS],
      };

      // Vai trò punQSS chỉ xem hạng mục BOQ thuộc các dự án được gán trong
      // PUN_SM_MDProjects (cùng nguồn dữ liệu với bộ lọc dự án ở create.jsx).
      if (isPunQSS) {
        if (!currentUser?.phone) {
          setData([]);
          setTotal(0);
          setCurrentPage(page);
          setPageSize(size);
          currentPageRef.current = page;
          pageSizeRef.current = size;
          return;
        }
        if (!smProjectCodesRef.current) {
          smProjectCodesRef.current = (async () => {
            const codes = new Set();
            for (let projectPage = 1; ; projectPage += 1) {
              const response = await ctx.request({
                url: `${SM_PROJECT_COLLECTION}:list`,
                method: 'get',
                params: {
                  page: projectPage,
                  pageSize: 200,
                  sort: ['-id'],
                  fields: ['id'],
                  appends: ['project', 'employee'],
                  filter: JSON.stringify({ 'employee.phoneNumber': { $eq: currentUser.phone } }),
                },
              });
              const projects = response?.data?.data || [];
              projects.forEach((row) => {
                const code = row?.project?.Project_definition;
                if (code != null && String(code).trim()) codes.add(String(code));
              });
              const meta = response?.data?.meta || {};
              const total = Number(meta.count ?? meta.total);
              if (projects.length < 200 || (Number.isFinite(total) && projectPage * 200 >= total)) break;
            }
            return [...codes];
          })();
        }
        const projectCodes = await smProjectCodesRef.current;
        if (!projectCodes.length) {
          setData([]);
          setTotal(0);
          setCurrentPage(page);
          setPageSize(size);
          currentPageRef.current = page;
          pageSizeRef.current = size;
          return;
        }
        const projectCondition = { 'reportBoq.ID_Project_Definition': { $in: projectCodes } };
        params.filter = JSON.stringify(filterPayload && Object.keys(filterPayload).length
          ? { $and: [filterPayload, projectCondition] }
          : projectCondition);
      }

      // Đính kèm filter từ bus nếu có
      if (!isPunQSS && filterPayload && Object.keys(filterPayload).length > 0) {
        params.filter = JSON.stringify(filterPayload);
      }

      // Ưu tiên sử dụng ctx.request (chuẩn NocoBase HTTP client)
      if (typeof ctx.request === 'function') {
        const response = await ctx.request({
          url: `${MAIN_COLLECTION}:list`,
          method: 'get',
          params,
        });

        const responseData = response?.data;
        if (Array.isArray(responseData?.data)) {
          rows = responseData.data;
        } else if (Array.isArray(responseData)) {
          rows = responseData;
        }

        const meta = responseData?.meta;
        totalCount = Number(meta?.count ?? meta?.total ?? rows.length);
      } else if (ctx.resource) {
        // Fallback khi NocoBase cấu hình sẵn ctx.resource
        if (ctx.resource.setSort) ctx.resource.setSort('-createdAt');
        if (ctx.resource.setPage) ctx.resource.setPage(page);
        if (ctx.resource.setPageSize) ctx.resource.setPageSize(size);
        if (ctx.resource.setAppends) ctx.resource.setAppends([SUB_RELATION, ...RELATED_COLLECTIONS]);
        if (ctx.resource.setFilter) ctx.resource.setFilter(filterPayload);
        if (ctx.resource.refresh) await ctx.resource.refresh();

        const rawData = ctx.resource.getData?.() || [];
        rows = Array.isArray(rawData) ? rawData : (Array.isArray(rawData?.data) ? rawData.data : []);
        const meta = ctx.resource.getMeta?.() || {};
        totalCount = Number(meta?.count ?? meta?.total ?? rows.length);
      }

      // Đảm bảo dữ liệu đưa vào state luôn là một Mảng thuần túy
      setData(Array.isArray(rows) ? rows : []);
      setTotal(isNaN(totalCount) ? rows.length : totalCount);
      setCurrentPage(page);
      setPageSize(size);
      currentPageRef.current = page;
      pageSizeRef.current = size;
    } catch (error) {
      console.error('Lỗi khi tải dữ liệu khai báo thầu phụ:', error);
      message.error('Không thể tải dữ liệu danh sách. Vui lòng thử lại!');
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [isPunQSS, rolesLoaded]);

  // Giữ callback mới nhất mà không cần đăng ký lại bus khi fetchData đổi identity.
  fetchDataRef.current = fetchData;

  // =========================================================
  // ĐĂNG KÝ NHẬN SỰ KIỆN FILTER TỪ BUS (CHỈ CHẠY 1 LẦN / VERSION)
  // =========================================================
  useEffect(() => {
    if (!rolesLoaded) return;

    const unsubscribe = bus.subscribe((busState) => {
      const nextVersion = busState?.filterVersion ?? 0;

      // Chặn duplicate call nếu version không thay đổi
      if (lastProcessedVersionRef.current === nextVersion) {
        return;
      }
      lastProcessedVersionRef.current = nextVersion;

      const nextFilter = busState?.filter || {};
      activeFilterRef.current = nextFilter;
      setActiveFilter(nextFilter);
      setSubFilter(busState?.subFilter || {});

      // Gọi tải dữ liệu duy nhất 1 lần khi version thay đổi
      fetchDataRef.current?.(1, pageSizeRef.current, nextFilter);
    });

    return () => {
      unsubscribe();
    };
  }, [rolesLoaded]);

  const handleRefresh = () => {
    fetchData(currentPageRef.current, pageSizeRef.current, activeFilterRef.current);
    message.success('Đã làm mới dữ liệu!');
  };

  // =========================================================
  // ACTIONS / VIEW TRIGGERS (NocoBase UI Bridge)
  // =========================================================

  // 1. Thêm mới khai báo
  const handleAddDeclaration = async () => {
    try {
      await ctx.openView(`${UID}-create`, {
        mode: 'dialog',
        size: 'large',
        title: 'Thêm khai báo mới',
        collectionName: MAIN_COLLECTION,
        dataSourceKey: "main",
        navigation: false,
      });

      // ctx.resource?.refresh?.();
      await fetchData(currentPageRef.current, pageSizeRef.current, activeFilterRef.current);
    } catch (error) {
      console.error('Lỗi khi mở form thêm mới:', error);
    }
  };

  // 2. Xem chi tiết
  const handleView = async (record) => {
    try {
      if (typeof ctx.openView !== 'function') return;

      const recordId = record?.[PRIMARY_KEY] ?? record?.id;
      const targetCollection = MAIN_COLLECTION;

      await ctx.openView(`${UID}-detail`, {
        mode: 'drawer',
        size: 'large',
        title: ctx.t ? ctx.t('Chi tiết khai báo') : 'Chi tiết khai báo',
        params: {
          filterByTk: recordId,
          record: record,
        },
        collectionName: targetCollection,
        filterByTk: recordId,
        dataSourceKey: "main",
      });
    } catch (error) {
      console.error('Lỗi khi mở xem chi tiết:', error);
      message.error('Không thể mở cửa sổ xem chi tiết.');
    }
  };

  const handleSubView = async (record) => {
    try {
      if (typeof ctx.openView !== 'function') return;

      const recordId = record?.[PRIMARY_KEY] ?? record?.id;
      const targetCollection = MATERIAL_DECLARATION_COLLECTION;

      await ctx.openView(`${UID}-sub-details`, {
        mode: 'drawer',
        size: 'large',
        title: ctx.t ? ctx.t('Chi tiết khai báo') : 'Chi tiết khai báo',
        params: {
          filterByTk: recordId,
          record: record,
        },
        collectionName: targetCollection,
        filterByTk: recordId,
        dataSourceKey: "main",
      });
    } catch (error) {
      console.error('Lỗi khi mở xem chi tiết:', error);
      message.error('Không thể mở cửa sổ xem chi tiết.');
    }
  };

  const handleDelete = async (record) => {
    if (!isCurrentUserCreator(record)) {
      message.warning('Bạn chỉ có thể xóa bản ghi do mình tạo.');
      return;
    }
    const recordId = record?.[PRIMARY_KEY] ?? record?.id;
    if (!recordId) {
      message.warning('Không tìm thấy định danh bản ghi cần xóa.');
      return;
    }

    try {
      await ctx.request({
        url: `${MAIN_COLLECTION}:destroy?filterByTk=${recordId}`,
        method: 'post',
      });

      message.success('Đã xóa hạng mục khai báo thành công!');
      await fetchData(currentPageRef.current, pageSizeRef.current, activeFilterRef.current);
    } catch (error) {
      console.error('Lỗi khi xóa bản ghi:', error);
      message.error('Xóa bản ghi thất bại. Vui lòng thử lại.');
    }
  };

  // 3. Chỉnh sửa
  const handleSubEdit = async (record) => {
    if (!isCurrentUserCreator(record)) {
      message.warning('Bạn chỉ có thể chỉnh sửa bản ghi do mình tạo.');
      return;
    }
    try {
      if (typeof ctx.openView !== 'function') return;

      const recordId = record?.[PRIMARY_KEY] ?? record?.id;
      const targetCollection = MATERIAL_DECLARATION_COLLECTION;

      await ctx.openView(`${UID}-sub-edit`, {
        mode: 'dialog',
        size: 'large',
        title: ctx.t ? ctx.t('Chỉnh sửa khai báo') : 'Chỉnh sửa khai báo',
        params: {
          filterByTk: recordId,
          record: record,
        },
        collectionName: targetCollection,
        filterByTk: recordId,
        dataSourceKey: "main",
        navigation: false,
      });

      await fetchData(currentPageRef.current, pageSizeRef.current, activeFilterRef.current);
    } catch (error) {
      console.error('Lỗi khi mở dialog chỉnh sửa:', error);
    }
  };

  // 4. Xóa dòng khai báo (Sub-row)
  const handleDeleteSubRow = async (record) => {
    if (!isCurrentUserCreator(record)) {
      message.warning('Bạn chỉ có thể xóa bản ghi do mình tạo.');
      return;
    }
    const recordId = record?.[PRIMARY_KEY] ?? record?.id;
    if (!recordId) {
      message.warning('Không tìm thấy định danh bản ghi cần xóa.');
      return;
    }

    try {
      const url =
        `${MATERIAL_DECLARATION_COLLECTION}:trigger?` +
        `filterByTk=${recordId}` +
        `&triggerWorkflows=` +
        `${encodeURIComponent(WORKFLOW_KEY)}`;
      await ctx.request({
        url,
        method: "post",
      });
      await ctx.request({
        url: `${MATERIAL_DECLARATION_COLLECTION}:destroy?filterByTk=${recordId}`,
        method: 'post',
      });

      message.success('Đã xóa dòng khai báo thành công!');
      await fetchData(currentPageRef.current, pageSizeRef.current, activeFilterRef.current);
    } catch (error) {
      console.error('Lỗi khi xóa bản ghi con:', error);
      message.error('Xóa bản ghi thất bại. Vui lòng thử lại.');
    }
  };

  // =========================================================
  // SUB-TABLE CONFIG (Bảng con: materialDeclarations)
  // =========================================================
  const subColumns = useMemo(() => [
    {
      title: 'Nhà cung cấp',
      key: 'vendorName',
      width: 140,
      render: (val, r) => {
        return (
          <Flex vertical gap={4}>
            <Typography.Text strong>{r?.vendor?.Vendor_Name}</Typography.Text>
            <Typography.Text type="secondary">{`CODE: ${r?.vendor?.ID_Vendor}`}</Typography.Text>
          </Flex>
        )
      },
    },
    {
      title: 'Khu vực',
      dataIndex: 'areaName',
      key: 'areaName',
      width: 120,
      render: (val, r) => {
        return (
          <Flex gap={4} align="start">
            <EnvironmentOutlined style={{ color: '#006affff' }} />
            <Typography.Text strong>{r?.area?.fullName}</Typography.Text>
          </Flex>
        )
      },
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
      title: 'SL Đặt hàng PO(Luỹ kế)',
      dataIndex: 'orderQuantity',
      key: 'orderQuantity',
      width: 200,
      align: 'right',
      render: (v, r) => {
        const orderId = r.orderId;
        const ordeType = r.orderType;
        const installedQtyCal = r.declarationItem.materialDeclarations?.filter(d => orderId == d.orderId && d.orderType == ordeType).reduce((sum, d) => sum + Number(d.quantity || 0), 0);
        const installedQty = r.installedQuantity || installedQtyCal;
        const remainingQtyCal = Math.max(0, Number(r.orderQuantity || 0) * maxPlusPercent - Number(installedQty || 0));
        const remainingQty = remainingQtyCal;
        return (
          <Flex vertical gap={4}>
            <Typography.Text>{`SL Đặt hàng PO: ${formatNumber(Number(v || 0))} ${r.orderUnit}`}</Typography.Text>
            <Typography.Text strong>SL tổng(<span style={{ color: '#009a1fff' }}>+{maxPlusPercentLabel}</span>):{`${formatNumber(Number(v || 0) * maxPlusPercent)} ${r.orderUnit}`}</Typography.Text>
            <Typography.Text style={{ color: '#009a1fff' }}>{`SL đã khai báo: ${`${formatNumber(installedQty)} ${r.orderUnit}`}`}</Typography.Text>
            <Typography.Text style={{ color: '#0047e0ff' }}>{`SL còn lại: ${`${formatNumber(remainingQty)} ${r.orderUnit}`}`}</Typography.Text>
          </Flex>
        )
      },
    },
    {
      title: 'SL khai báo',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 110,
      align: 'right',
      render: (qty, r) => {
        return `${formatNumber(qty)} ${r.orderUnit}`
      },
    },
    ...(isPunQSS ? [] : [{
      title: 'Trị giá BOQ',
      dataIndex: 'amount',
      key: 'amount',
      width: 150,
      align: 'right',
      render: (amount, r) => (
        <span style={{ fontWeight: 600, color: '#1677ff' }}>
          {formatCurrency(amount, r.unitPrice || 'VND')}
        </span>
      ),
    }])
    ,
    {
      title: 'Ngày khai báo',
      dataIndex: 'declarationDate',
      key: 'declarationDate',
      width: 120,
      render: (date) => formatDate(date, 'DD/MM/YYYY'),
    },
    {
      title: 'Người khai báo',
      dataIndex: 'createdBy',
      key: 'createdBy',
      width: 180,
      render: (creator, record) => {
        const nickname = creator?.nickname;
        if (!nickname) {
          return null;
        }
        const creatorColor = getColorByString(nickname);

        return (
          <Flex gap={4} justify="start" align="center">
            <Avatar style={{ backgroundColor: creatorColor }}>{<UserOutlined />}</Avatar>
            <Flex vertical gap={2} style={{ flex: 1 }}>
              <Typography.Text style={{ flex: 1 }}>{nickname}</Typography.Text>
              {isPunQSS && isCurrentUserCreator(record) && <Tag color="green" style={{ width: 'fit-content' }}>QSS</Tag>}
            </Flex>
          </Flex>
        );
      },
    },
    {
      title: 'Ghi chú',
      dataIndex: 'note',
      key: 'note',
      width: 150,
      render: (val) => val,
    },
    {
      title: 'Biên bản/hình ảnh',
      dataIndex: 'attachments',
      key: 'attachments',
      width: 200,
      render: (attachments, record) => {
        if (!attachments?.length) return null;
        return <AttachmentPreview attachments={attachments} />;
      },
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 140,
      align: 'center',
      render: (date) => formatDate(date, 'DD/MM/YYYY HH:mm'),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      fixed: 'right',
      width: 130,
      align: 'center',
      render: (_, record) => (
        <Flex gap={4} justify="center" align="center">
          <Tooltip title="Xem chi tiết">
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => handleSubView(record)}
              style={{ color: '#1677ff' }}
            />
          </Tooltip>
          {isCurrentUserCreator(record) ? <>
            <Tooltip title="Chỉnh sửa">
              <Button
                type="text"
                size="small"
                icon={<EditOutlined />}
                onClick={() => handleSubEdit(record)}
                style={{ color: '#1677ff' }}
              />
            </Tooltip>
            <Tooltip title="Xóa">
              <Popconfirm
                title="Xóa khai báo này?"
                description="Hành động này không thể hoàn tác."
                onConfirm={() => handleDeleteSubRow(record)}
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
              >
                <Button type="text" size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </Tooltip>
          </> : null}
        </Flex>
      ),
    },
  ], [handleSubView, handleSubEdit, handleDeleteSubRow, isCurrentUserCreator, isPunQSS]);

  // Helper: Lọc và sắp xếp sub-rows theo subFilter giống hệt UI
  const getFilteredSubRows = useCallback((mainRow) => {
    let subDataSource = Array.isArray(mainRow?.[SUB_RELATION]) ? mainRow[SUB_RELATION] : [];

    // ---- Frontend sub-item filtering (theo vendorId / areaId / dateRange từ bus subFilter) ----
    if (subFilter?.vendorId) {
      subDataSource = subDataSource.filter(
        (r) => r.vendorId === subFilter.vendorId || r.vendor?.id === subFilter.vendorId
      );
    }
    if (subFilter?.areaId) {
      subDataSource = subDataSource.filter(
        (r) => r.areaId === subFilter.areaId || r.area?.id === subFilter.areaId
      );
    }
    if (subFilter?.dateStart || subFilter?.dateEnd) {
      const start = subFilter.dateStart ? new Date(subFilter.dateStart + 'T00:00:00') : null;
      const end = subFilter.dateEnd ? new Date(subFilter.dateEnd + 'T23:59:59') : null;
      subDataSource = subDataSource.filter((r) => {
        if (!r.declarationDate) return false;
        const d = new Date(r.declarationDate);
        if (start && d < start) return false;
        if (end && d > end) return false;
        return true;
      });
    }

    return [...subDataSource].sort((a, b) => {
      const dateA = a?.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b?.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA; // Sắp xếp giảm dần (DESC)
    });
  }, [subFilter]);

  // Xuất Excel theo cấu trúc Main - Sub của màn hình List
  const handleExportExcel = async () => {
    if (!selectedRows || selectedRows.length === 0) {
      message.error('Vui lòng chọn ít nhất một dòng để xuất Excel!');
      return;
    }

    try {
      setExportLoading(true);
      const XLSX = await ctx.importAsync('xlsx@0.18.5');
      if (!XLSX) {
        message.error('Không thể tải thư viện xuất Excel.');
        return;
      }

      const now = ctxDayjs ? ctxDayjs() : null;
      const exportTimeText = now ? now.format('DD/MM/YYYY HH:mm:ss') : new Date().toLocaleString('vi-VN');
      const fileTimestamp = now ? `${now.format('DD-MM-YYYY')}_${now.format('HH-mm-ss')}` : Date.now();

      const headers = [
        'STT',
        'Loại dòng',
        'Hạng mục',
        'Mã BOQ',
        'Dự án',
        'Mã dự án',
        'Phân loại',
        'Số lượng BOQ',
        'ĐVT BOQ',
        'Đơn giá BOQ',
        'Trị giá BOQ',
        'Tổng trị giá BOQ khai báo',
        'Số lần khai báo',
        'Nhà cung cấp',
        'Mã NCC',
        'Khu vực',
        'Số PO',
        'Line PO',
        'SL Tổng PO',
        'SL đã khai báo',
        'SL Còn lại',
        'SL Khai báo',
        'ĐVT PO',
        'Trị giá khai báo (Chi tiết)',
        'Tiền tệ',
        'Ngày khai báo',
        'Người khai báo',
        'Ghi chú',
        'Ngày tạo',
      ];

      const excelRows = [
        ['DANH SÁCH KHAI BÁO SỐ LƯỢNG VẬT TƯ'],
        [`Ngày xuất: ${exportTimeText}`, `Số hạng mục đã chọn: ${selectedRows.length}`],
        [],
        headers,
      ];

      selectedRows.forEach((mainRow, mainIndex) => {
        const boq = mainRow?.reportBoq || {};
        const boqQty = Number(boq?.quantity || 0);
        const boqPrice = Number(boq?.costTenderPrice || 0);
        const totalBoqValue = boqQty * boqPrice;
        const allSubRows = Array.isArray(mainRow?.[SUB_RELATION]) ? mainRow[SUB_RELATION] : [];
        const totalInstalledValue = allSubRows.reduce((sum, d) => sum + Number(d.amount || 0), 0);
        const filteredSubRows = getFilteredSubRows(mainRow);

        // Dòng cha (Main row)
        excelRows.push([
          mainIndex + 1,
          'Hạng mục (Main)',
          boq?.serviceDescription || '',
          boq?.serviceNumber || '',
          boq?.projectDescription || '',
          boq?.ID_Project_Definition || '',
          boq?.categorize || '',
          boqQty,
          boq?.baseUnitOfMeasure || '',
          boqPrice,
          totalBoqValue,
          totalInstalledValue,
          allSubRows.length,
          '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
        ]);

        // Các dòng con (Sub rows)
        filteredSubRows.forEach((r, subIndex) => {
          const orderId = r.orderId;
          const orderType = r.orderType;
          const installedQtyCal = (r?.declarationItem?.materialDeclarations || [])
            .filter((d) => orderId == d.orderId && d.orderType == orderType)
            .reduce((sum, d) => sum + Number(d.quantity || 0), 0);
          const installedQty = r.installedQuantity ?? installedQtyCal;
          const remainingQtyCal = Math.max(0, Number(r.orderQuantity || 0) * maxPlusPercent - Number(installedQty || 0));
          const remainingQty = remainingQtyCal;

          excelRows.push([
            `${mainIndex + 1}.${subIndex + 1}`,
            'Chi tiết khai báo (Sub)',
            '', '', '', '', '', '', '', '', '', '', '',
            r?.vendor?.Vendor_Name || '',
            r?.vendor?.ID_Vendor || '',
            r?.area?.fullName || '',
            r?.po || '',
            r?.poLine || '',
            Number(r?.orderQuantity || 0),
            Number(installedQty || 0),
            Number(remainingQty || 0),
            Number(r?.quantity || 0),
            r?.orderUnit || '',
            Number(r?.amount || 0),
            r?.unitPrice || 'VND',
            formatDate(r?.declarationDate, 'DD/MM/YYYY'),
            r?.createdBy?.nickname || '',
            r?.note || '',
            formatDate(r?.createdAt, 'DD/MM/YYYY HH:mm'),
          ]);
        });
      });

      const worksheet = XLSX.utils.aoa_to_sheet(excelRows);
      worksheet['!cols'] = [
        { wch: 8 },  // STT
        { wch: 24 }, // Loại dòng
        { wch: 35 }, // Hạng mục
        { wch: 16 }, // Mã BOQ
        { wch: 30 }, // Dự án
        { wch: 16 }, // Mã dự án
        { wch: 12 }, // Phân loại
        { wch: 15 }, // SL BOQ
        { wch: 10 }, // ĐVT BOQ
        { wch: 16 }, // Đơn giá BOQ
        { wch: 18 }, // Trị giá BOQ
        { wch: 24 }, // Tổng trị giá khai báo
        { wch: 16 }, // Số lần khai báo
        { wch: 28 }, // Nhà cung cấp
        { wch: 14 }, // Mã NCC
        { wch: 25 }, // Khu vực
        { wch: 16 }, // Số PO
        { wch: 10 }, // Line PO
        { wch: 14 }, // SL Tổng PO
        { wch: 14 }, // SL đã khai báo
        { wch: 14 }, // SL Còn lại
        { wch: 14 }, // SL Khai báo
        { wch: 10 }, // ĐVT PO
        { wch: 20 }, // Trị giá Khai báo
        { wch: 10 }, // Tiền tệ
        { wch: 15 }, // Ngày khai báo
        { wch: 20 }, // Người khai báo
        { wch: 25 }, // Ghi chú
        { wch: 18 }, // Ngày tạo
      ];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'KHAI BÁO THẦU PHỤ');

      const fileName = `KHAI_BAO_SAN_LUONG_THAU_PHU_${fileTimestamp}.xlsx`;
      XLSX.writeFile(workbook, fileName);

      message.success('Xuất file Excel thành công!');
    } catch (error) {
      console.error('Export Excel error:', error);
      message.error('Có lỗi xảy ra khi xuất file Excel.');
    } finally {
      setExportLoading(false);
    }
  };

  const expandedRowRender = (mainRow) => {
    const subDataSourceSorted = getFilteredSubRows(mainRow);

    return (
      <div style={{ padding: '12px 16px', backgroundColor: '#fcfcfc', border: '1px solid #f0f0f0', borderRadius: 6, margin: '8px 0' }}>
        <Flex justify="space-between" align="center" style={{ marginBottom: 8 }}>
          <Typography.Text strong style={{ fontSize: 13, color: '#595959' }}>
            Chi tiết khai báo ({subDataSourceSorted.length})
          </Typography.Text>
        </Flex>
        <Table
          columns={subColumns}
          dataSource={subDataSourceSorted}
          pagination={{
            showSizeChanger: true,
            showTotal: (totalRecords) => `Tổng cộng: ${totalRecords} khai báo`,
          }}
          size="small"
          bordered
          rowKey={(r) => r?.[PRIMARY_KEY] ?? r?.id ?? Math.random()}
          scroll={{ x: 1650 }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có dữ liệu khai báo nào" /> }}
        />
      </div>
    );
  };

  // =========================================================
  // MAIN TABLE CONFIG (Bảng cha: PUN_TP_Declaration_Items)
  // =========================================================
  const mainColumns = useMemo(() => [
    {
      title: 'Hạng mục',
      dataIndex: 'serviceDescription',
      key: 'serviceDescription',
      width: 150,
      fixed: 'left',
      render: (v, r) => {
        return (
          <Flex vertical gap={4}>
            <Typography.Text strong>{r?.reportBoq?.serviceDescription}</Typography.Text>
            <Typography.Text type="secondary">Mã BOQ: {r?.reportBoq?.serviceNumber}</Typography.Text>
          </Flex>
        )
      },
    },
    {
      title: 'Dự án',
      dataIndex: 'project',
      key: 'project',
      width: 150,
      render: (v, r) => {
        return (
          <Flex vertical gap={4}>
            <Typography.Text strong>{r?.reportBoq?.projectDescription}</Typography.Text>
            <Typography.Text type="secondary">CODE: {r?.reportBoq?.ID_Project_Definition}</Typography.Text>
          </Flex>
        )
      },
    },
    {
      title: 'Phân loại',
      dataIndex: 'categorize',
      key: 'categorize',
      width: 80,
      align: 'center',
      render: (v, r) => (
        r?.reportBoq?.categorize ? <Tag color={getCategoryColor(r?.reportBoq?.categorize)}>{r?.reportBoq?.categorize}</Tag> : null
      ),
    },
    {
      title: 'Số lượng BOQ',
      dataIndex: 'quantity',
      key: 'quantity',
      align: 'right',
      width: 100,
      render: (v, r) => `${formatNumber(r?.reportBoq?.quantity)} ${r?.reportBoq?.baseUnitOfMeasure}`,
    },
    ...(isPunQSS ? [] : [
      {
        title: 'Trị giá BOQ',
        dataIndex: 'totalBoqValue',
        key: 'totalBoqValue',
        width: 130,
        align: 'right',
        render: (v, r) => {
          const currency = r.reportBoq.currency;
          const unit = r.reportBoq.baseUnitOfMeasure;
          const quantity = r.reportBoq.quantity;
          const price = r.reportBoq.costTenderPrice;
          const totalBoqValue = quantity * price;
          return (
            <Flex vertical>
              <Typography.Text>{formatCurrency(totalBoqValue, currency)}</Typography.Text>
              <Typography.Text type="secondary">{formatCurrency(price, currency)}/{unit}</Typography.Text>
            </Flex>
          )
        },
      }
    ]),
    {
      title: 'Trị giá BOQ khai báo',
      dataIndex: 'totalInstalledValue',
      key: 'totalInstalledValue',
      width: 150,
      align: 'right',
      render: (v, r) => {
        const totalInstalledValue = r.materialDeclarations.reduce((sum, d) => sum + Number(d.amount || 0), 0)
        return (
          <Typography.Text>{formatCurrency(totalInstalledValue, r.currencyBoq)}</Typography.Text>
        )
      },
    },
    {
      title: 'Số lần khai báo',
      key: 'reportBoq.declarationsCount',
      align: 'center',
      width: 120,
      render: (_, r) => {
        const count = Array.isArray(r?.[SUB_RELATION]) ? r[SUB_RELATION].length : 0;
        return (
          <Badge
            count={count}
            showZero
            style={{ backgroundColor: count > 0 ? '#52c41a' : '#d9d9d9' }}
          />
        );
      },
    },
    {
      title: 'Người tạo',
      dataIndex: 'createdBy',
      key: 'createdBy',
      width: 160,
      render: (creator, record) => {
        const name = creator?.nickname || creator?.username;
        if (!name) return <Typography.Text type="secondary">-</Typography.Text>;
        return (
          <Flex gap={6} align="center">
            <Avatar style={{ backgroundColor: getColorByString(name) }}><UserOutlined /></Avatar>
            <Flex vertical gap={2} style={{ flex: 1 }}>
              <Typography.Text>{name}</Typography.Text>
              {isPunQSS && isCurrentUserCreator(record) && <Tag color="green" style={{ width: 'fit-content' }}>QSS</Tag>}
            </Flex>
          </Flex>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      fixed: 'right',
      width: 100,
      align: 'center',
      render: (_, record) => (
        <Flex gap={4} justify="center" align="center">
          <Tooltip title="Xem chi tiết hạng mục">
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => handleView(record)}
              style={{ color: '#1677ff' }}
            />
          </Tooltip>
          {isCurrentUserCreator(record) ? (
            <Tooltip title="Xóa">
              <Popconfirm
                title="Xóa khai báo này?"
                description="Hành động này không thể hoàn tác."
                onConfirm={() => handleDelete(record)}
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
              >
                <Button type="text" size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </Tooltip>
          ) : null}
        </Flex>

      ),
    },
  ], [handleView, handleDelete, isCurrentUserCreator, isPunQSS]);

  // Đảm bảo dataSource của main table luôn là Array
  const safeDataSource = useMemo(() => {
    return Array.isArray(data) ? data : [];
  }, [data]);

  const hasFilterActive = useMemo(() => {
    return activeFilter && Object.keys(activeFilter).length > 0;
  }, [activeFilter]);

  const allCurrentRowKeys = useMemo(() => {
    return safeDataSource
      .map((r) => r?.[PRIMARY_KEY] ?? r?.id)
      .filter((k) => k !== undefined && k !== null);
  }, [safeDataSource]);

  const isAllExpanded = useMemo(() => {
    return allCurrentRowKeys.length > 0 && allCurrentRowKeys.every((k) => expandedRowKeys.includes(k));
  }, [allCurrentRowKeys, expandedRowKeys]);

  const handleToggleExpandAll = () => {
    if (isAllExpanded) {
      setExpandedRowKeys([]);
    } else {
      setExpandedRowKeys(allCurrentRowKeys);
    }
  };

  return (
    <Card bordered={false} bodyStyle={{ padding: 16 }} style={{ width: '100%', borderRadius: 8 }}>
      <Spin spinning={loading} tip="Đang tải dữ liệu...">
        {/* Header toolbar */}
        <Flex justify="space-between" align="center" style={{ marginBottom: 16 }} wrap="wrap" gap={12}>
          <Flex align="center" gap={8}>
            <Typography.Title level={4} style={{ margin: 0 }}>
              Danh sách Khai báo số lượng vật tư
            </Typography.Title>
          </Flex>

          <Flex gap="small">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleAddDeclaration}
            >
              Thêm khai báo VT
            </Button>
            <Button
              icon={<CloudDownloadOutlined />}
              onClick={handleExportExcel}
              loading={exportLoading}
              color="green"
              variant="solid"
            >
              Xuất Excel
            </Button>
            <Button
              icon={isAllExpanded ? <UpOutlined /> : <DownOutlined />}
              onClick={handleToggleExpandAll}
              disabled={safeDataSource.length === 0}
            >
              {isAllExpanded ? 'Thu gọn tất cả' : 'Mở rộng tất cả'}
            </Button>
            <Button
              icon={<ReloadOutlined />}
              onClick={handleRefresh}
            >
              Làm mới
            </Button>
          </Flex>
        </Flex>

        {/* Main Table */}
        <Table
          columns={mainColumns}
          dataSource={safeDataSource}
          rowKey={(record) => record?.[PRIMARY_KEY] ?? record?.id ?? Math.random()}
          rowSelection={{
            selectedRowKeys,
            preserveSelectedRowKeys: true,
            fixed: 'left',
            onChange: (keys, rows) => {
              setSelectedRowKeys(keys);
              setSelectedRows(rows);
              bus.set({ selectedRows: rows });
            },
          }}
          expandable={{
            expandedRowRender,
            expandedRowKeys,
            onExpandedRowsChange: (keys) => setExpandedRowKeys(keys),
            fixed: 'left',
          }}
          pagination={{
            current: currentPage,
            pageSize: pageSize,
            total: total,
            showSizeChanger: true,
            pageSizeOptions: PAGE_SIZE_OPTIONS,
            showTotal: (totalRecords) => `Tổng cộng: ${totalRecords} hạng mục`,
            onChange: (page, size) => {
              pageSizeRef.current = size;
              currentPageRef.current = page;
              fetchData(page, size, activeFilterRef.current);
            },
          }}
          bordered
          scroll={{ x: 600, y: 700 }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  hasFilterActive
                    ? 'Không có hạng mục nào khớp với bộ lọc tìm kiếm'
                    : 'Không có dữ liệu hạng mục khai báo'
                }
              />
            ),
          }}
        />
      </Spin>
    </Card>
  );
};

// Render entrypoint NocoBase RunJS
ctx.render(<Component />);
