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
 * - Mở rộng sub-table (constructionDeclarations) kèm hàng tổng cộng (Summary)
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
  Image, Modal, Space
} = antd;

const {
  ReloadOutlined,
  PlusOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  EnvironmentOutlined,
  UserOutlined
} = antdIcons;

const { useState, useEffect, useCallback, useMemo, useRef } = React;

const UID = ctx.model?.uid;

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
const MAIN_COLLECTION = 'PUN_TP_Declaration_Items';
const CONSTRUCTION_DECLARATION_COLLECTION = 'PUN_TP_Construction_Declaration';
const SUB_RELATION = 'constructionDeclarations';
const RELATED_COLLECTIONS = ['reportBoq', 'constructionDeclarations.declarationItem.reportBoq', 'constructionDeclarations.declarationItem.constructionDeclarations', 'constructionDeclarations.attachments', 'constructionDeclarations.createdBy', 'constructionDeclarations.vendor', 'constructionDeclarations.area'];
const SUB_COLLECTION_PATH = `${MAIN_COLLECTION}.${SUB_RELATION}`;

const PRIMARY_KEY = ctx.collection?.primaryKey || 'id';
const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = ['5', '10', '20', '50', '100'];

// =========================================================
// HELPER FUNCTIONS (FORMATTERS & SAFE UTILITIES)
// =========================================================
const formatCurrency = (value, currency = 'VND') => {
  if (value === null || value === undefined || value === '' || isNaN(Number(value))) {
    return '0 ' + currency;
  }
  return Number(value).toLocaleString('vi-VN') + ' ' + currency;
};

const formatNumber = (value) => {
  if (value === null || value === undefined || value === '' || isNaN(Number(value))) {
    return '0';
  }
  return Number(value).toLocaleString('vi-VN');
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
  const [pdfPreviewUrl, setPdfPreviewUrl] = React.useState(null);
  const [pdfTitle, setPdfTitle] = React.useState('');
  const [loadingPdf, setLoadingPdf] = React.useState(false);

  const baseURL = (ctx.api?.defaults?.baseURL || '').replace(/\/api$/, '');
  const token = ctx.api?.auth?.token || localStorage.getItem('NOCOBASE_TOKEN') || '';

  const files = Array.isArray(attachments) ? attachments : (attachments ? [attachments] : []);

  if (files.length === 0) {
    return <span style={{ color: '#bfbfbf', fontSize: 12 }}>Không có file</span>;
  }

  const getDisplayUrl = (file, isForPreview = false) => {
    let path = file.url;
    if (isForPreview) {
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

  // Hàm nâng cao: Tải PDF dưới dạng Blob và tạo URL tạm thời để nhúng Iframe an toàn
  const handlePreviewPdf = async (file) => {
    const filePreviewUrl = getDisplayUrl(file, true);
    setPdfTitle(file.filename);
    setLoadingPdf(true);

    try {
      // 1. Dùng fetch của NocoBase (đã kèm sẵn Authorization Header) để lấy file dạng blob
      const response = await ctx.api.get(filePreviewUrl, {
        responseType: 'blob'
      });

      // 2. Tạo một đối tượng Blob với đúng MIME Type của PDF
      const blob = new Blob([response.data], { type: 'application/pdf' });

      // 3. Sinh ra một URL tạm thời của trình duyệt (Vượt qua hoàn toàn lỗi X-Frame-Options/CORS)
      const blobUrl = URL.createObjectURL(blob);

      setPdfPreviewUrl(blobUrl);
    } catch (error) {
      console.error('Lỗi khi tải PDF preview:', error);
      // Phương án dự phòng (Fallback): Nếu không fetch bằng blob được, mở tab mới trực tiếp
      window.open(filePreviewUrl, '_blank');
    } finally {
      setLoadingPdf(false);
    }
  };

  // Dọn dẹp Blob URL khi đóng modal để tránh rò rỉ bộ nhớ
  const handleClosePdfModal = () => {
    if (pdfPreviewUrl && pdfPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(pdfPreviewUrl);
    }
    setPdfPreviewUrl(null);
    setPdfTitle('');
  };

  const isImage = (file) => {
    return file.mimetype?.startsWith('image/') ||
      ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'].includes(file.extname?.toLowerCase());
  };

  const isPdf = (file) => {
    return file.mimetype === 'application/pdf' || file.extname?.toLowerCase() === '.pdf';
  };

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
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Image.PreviewGroup>
            {images.map((file) => {
              const previewSrc = getDisplayUrl(file, true);
              return (
                <Tooltip key={file.id} title={`${file.filename} (${formatFileSize(file.size)})`}>
                  <div style={{ position: 'relative', display: 'inline-block' }}>
                    <Image
                      width={28}
                      height={28}
                      src={previewSrc}
                      alt={file.title || file.filename}
                      style={{ objectFit: 'cover', borderRadius: 4, border: '1px solid #d9d9d9' }}
                      fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
                    />
                  </div>
                </Tooltip>
              );
            })}
          </Image.PreviewGroup>
        </div>
      )}

      {/* 2. KHU VỰC TÀI LIỆU KHÁC */}
      {nonImages.length > 0 && (
        <Space direction="vertical" wrap size={4} style={{ width: '100%' }}>
          {nonImages.map((file) => {
            const isFilePdf = isPdf(file);
            const fileDownloadUrl = getDisplayUrl(file, false);

            return (
              <Tooltip key={file.id} title={`${file.filename} (${formatFileSize(file.size)})`}>
                <Button onClick={() => handlePreviewPdf(file)} variant="outlined" color={isFilePdf ? 'red' : 'blue'} style={{ width: 28, height: 28, lineHeight: 28 }}>
                  {file.extname ? file.extname.replace('.', '').toUpperCase() : 'FILE'}
                </Button>
              </Tooltip>
            );
          })}
        </Space>
      )}

      {/* 3. MODAL PREVIEW PDF AN TOÀN */}
      <Modal
        title={pdfTitle || 'Xem tài liệu PDF'}
        open={!!pdfPreviewUrl}
        onCancel={handleClosePdfModal}
        footer={[
          <Button key="download" type="primary" href={getDisplayUrl(files.find(f => f.filename === pdfTitle) || {}, false)} target="_blank" download={pdfTitle}>
            Tải về PDF
          </Button>,
          <Button key="close" onClick={handleClosePdfModal}>
            Đóng
          </Button>
        ]}
        width="85vw"
        style={{ top: 20 }}
        bodyStyle={{ height: '78vh', padding: 0 }}
        destroyOnClose // Hủy component khi đóng để dọn dẹp iframe
      >
        {pdfPreviewUrl && (
          <iframe
            src={pdfPreviewUrl}
            title={pdfTitle}
            width="100%"
            height="100%"
            style={{ border: 'none' }}
          />
        )}
      </Modal>
    </div>
  );
}



// =========================================================
// MAIN COMPONENT
// =========================================================
const Component = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);

  // State bộ lọc hiển thị UI
  const [activeFilter, setActiveFilter] = useState(() => bus.state.filter || {});
  // subFilter: { vendorId, areaId } — dùng để filter frontend sub-rows
  const [subFilter, setSubFilter] = useState(() => bus.state.subFilter || {});

  // Refs giữ tham chiếu ổn định để ngăn fetchData bị recreate gây gọi kép
  const activeFilterRef = useRef(bus.state.filter || {});
  const pageSizeRef = useRef(DEFAULT_PAGE_SIZE);
  const currentPageRef = useRef(1);
  const lastProcessedVersionRef = useRef(null);

  // =========================================================
  // DATA FETCHING (API / RESOURCE LAYER)
  // Stable Callback - Không phụ thuộc state ngoài để tránh duplicate call
  // =========================================================
  const fetchData = useCallback(async (
    page = currentPageRef.current,
    size = pageSizeRef.current,
    filterPayload = activeFilterRef.current
  ) => {
    setLoading(true);
    try {
      let rows = [];
      let totalCount = 0;

      const params = {
        page,
        pageSize: size,
        sort: ['-createdAt'],
        appends: [SUB_RELATION, ...RELATED_COLLECTIONS],
      };

      // Đính kèm filter từ bus nếu có
      if (filterPayload && Object.keys(filterPayload).length > 0) {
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
  }, []);

  // =========================================================
  // ĐĂNG KÝ NHẬN SỰ KIỆN FILTER TỪ BUS (CHỈ CHẠY 1 LẦN / VERSION)
  // =========================================================
  useEffect(() => {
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
      fetchData(1, pageSizeRef.current, nextFilter);
    });

    return () => {
      unsubscribe();
    };
  }, [fetchData]);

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
  const handleView = async (record, isSubRow = false) => {
    try {
      if (typeof ctx.openView !== 'function') return;

      const recordId = record?.[PRIMARY_KEY] ?? record?.id;
      const targetCollection = isSubRow ? SUB_COLLECTION_PATH : MAIN_COLLECTION;

      await ctx.openView(`${UID}-detail`, {
        mode: 'drawer',
        size: 'large',
        title: ctx.t ? ctx.t('Chi tiết khai báo') : 'Chi tiết khai báo',
        params: {
          filterByTk: recordId,
          record: record,
        },
        collectionName: targetCollection,
        dataSourceKey: "main",
      });
    } catch (error) {
      console.error('Lỗi khi mở xem chi tiết:', error);
      message.error('Không thể mở cửa sổ xem chi tiết.');
    }
  };

  const handleDelete = async (record) => {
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
  const handleEdit = async (record, isSubRow = false) => {
    try {
      if (typeof ctx.openView !== 'function') return;

      const recordId = record?.[PRIMARY_KEY] ?? record?.id;
      const targetCollection = isSubRow ? SUB_COLLECTION_PATH : MAIN_COLLECTION;

      await ctx.openView(`${UID}-edit`, {
        mode: 'dialog',
        size: 'large',
        title: ctx.t ? ctx.t('Chỉnh sửa khai báo') : 'Chỉnh sửa khai báo',
        params: {
          filterByTk: recordId,
          record: record,
        },
        collectionName: targetCollection,
        dataSourceKey: "main",
      });

      await fetchData(currentPageRef.current, pageSizeRef.current, activeFilterRef.current);
    } catch (error) {
      console.error('Lỗi khi mở dialog chỉnh sửa:', error);
    }
  };

  // 4. Xóa dòng khai báo (Sub-row)
  const handleDeleteSubRow = async (record) => {
    const recordId = record?.[PRIMARY_KEY] ?? record?.id;
    if (!recordId) {
      message.warning('Không tìm thấy định danh bản ghi cần xóa.');
      return;
    }

    try {
      await ctx.request({
        url: `${CONSTRUCTION_DECLARATION_COLLECTION}:destroy?filterByTk=${recordId}`,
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
  // SUB-TABLE CONFIG (Bảng con: constructionDeclarations)
  // =========================================================
  const subColumns = useMemo(() => [
    {
      title: 'Nhà cung cấp',
      key: 'vendorName',
      width: 140,
      render: (val, r) => {
        return (
          <Flex vertical gap={4}>
            <Typography.Text>{r?.vendor?.Vendor_Name}</Typography.Text>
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
            <Typography.Text>{r?.area?.fullName}</Typography.Text>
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
      width: 150,
      align: 'right',
      render: (v, r) => {
        const orderId = r.orderId;
        const ordeType = r.orderType;
        const installedQty = r.declarationItem.constructionDeclarations?.filter(d => orderId == d.orderId && d.orderType == ordeType).reduce((sum, d) => sum + Number(d.quantity || 0), 0);
        const remainingQty = r.orderQuantity - installedQty;
        return (
          <Flex vertical gap={4}>
            <Typography.Text strong>{`SL tổng: ${v} ${r.orderUnit}`}</Typography.Text>
            <Typography.Text style={{ color: '#009a1fff' }}>{`SL đã đặt: ${`${formatNumber(installedQty)} ${r.orderUnit}`}`}</Typography.Text>
            <Typography.Text style={{ color: '#0047e0ff' }}>{`SL còn lại: ${`${formatNumber(remainingQty)} ${r.orderUnit}`}`}</Typography.Text>
          </Flex>
        )
      },
    },
    {
      title: 'SL Lắp đặt',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 110,
      align: 'right',
      render: (qty, r) => {
        return `${formatNumber(qty)} ${r.orderUnit}`
      },
    },
    {
      title: 'Trị giá lắp đặt',
      dataIndex: 'amount',
      key: 'amount',
      width: 150,
      align: 'right',
      render: (amount, r) => (
        <span style={{ fontWeight: 600, color: '#1677ff' }}>
          {formatCurrency(amount, r.unitPrice || 'VND')}
        </span>
      ),
    },
    {
      title: 'Ngày khai báo',
      dataIndex: 'declarationDate',
      key: 'declarationDate',
      width: 120,
      align: 'center',
      render: (date) => formatDate(date, 'DD/MM/YYYY'),
    },
    {
      title: 'Người khai báo',
      dataIndex: 'createdBy',
      key: 'createdBy',
      width: 130,
      render: (creator) => {
        const nickname = creator?.nickname;
        if (!nickname) {
          return null;
        }

        return (
          <Flex gap={4} justify="start" align="center">
            <Avatar>{<UserOutlined />}</Avatar>
            <Typography.Text style={{ flex: 1 }}>{nickname}</Typography.Text>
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
              onClick={() => handleView(record, true)}
              style={{ color: '#1677ff' }}
            />
          </Tooltip>
          <Tooltip title="Chỉnh sửa">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record, true)}
              style={{ color: '#faad14' }}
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
        </Flex>
      ),
    },
  ], [handleView, handleEdit, handleDeleteSubRow]);

  const expandedRowRender = (mainRow) => {
    // Đảm bảo dataSource của sub-table luôn là một Mảng
    let subDataSource = Array.isArray(mainRow?.[SUB_RELATION]) ? mainRow[SUB_RELATION] : [];

    // ---- Frontend sub-item filtering (theo vendorId / areaId từ bus subFilter) ----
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

    const subDataSourceSorted = [...subDataSource].sort((a, b) => {
      const dateA = a?.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b?.createdAt ? new Date(b.createdAt).getTime() : 0;

      return dateB - dateA; // Sắp xếp giảm dần (DESC)
    });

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
          pagination={false}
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
      render: (v, r) => {
        return (
          <Flex vertical gap={4}>
            <Typography.Text strong>{r?.reportBoq?.serviceDescription}</Typography.Text>
            <Typography.Text >Mã BOQ: {r?.reportBoq?.serviceNumber}</Typography.Text>
          </Flex>
        )
      },
    },
    {
      title: 'Phân loại',
      dataIndex: 'categorize',
      key: 'categorize',
      width: 140,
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
      width: 140,
      render: (v, r) => `${formatNumber(r?.reportBoq?.quantity)} ${r?.reportBoq?.baseUnitOfMeasure}`,
    },
    {
      title: 'Số lần khai báo',
      key: 'reportBoq.declarationsCount',
      align: 'center',
      width: 130,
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
              onClick={() => handleView(record, false)}
              style={{ color: '#1677ff' }}
            />
          </Tooltip>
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
        </Flex>

      ),
    },
  ], [handleView]);

  // Đảm bảo dataSource của main table luôn là Array
  const safeDataSource = useMemo(() => {
    return Array.isArray(data) ? data : [];
  }, [data]);

  const hasFilterActive = useMemo(() => {
    return activeFilter && Object.keys(activeFilter).length > 0;
  }, [activeFilter]);

  return (
    <Card bordered={false} bodyStyle={{ padding: 16 }} style={{ width: '100%', borderRadius: 8 }}>
      <Spin spinning={loading} tip="Đang tải dữ liệu...">
        {/* Header toolbar */}
        <Flex justify="space-between" align="center" style={{ marginBottom: 16 }} wrap="wrap" gap={12}>
          <Flex align="center" gap={8}>
            <Typography.Title level={4} style={{ margin: 0 }}>
              Danh sách Khai báo Thầu phụ
            </Typography.Title>
          </Flex>

          <Flex gap="small">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleAddDeclaration}
            >
              Thêm khai báo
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
          expandable={{
            expandedRowRender,
            defaultExpandAllRows: false,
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
          scroll={{ x: 1000 }}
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
