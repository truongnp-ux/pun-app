/**
 * ============================================================================
 * MODULE BỘ LỌC KHAI BÁO THẦU PHỤ (FILTER BLOCK)
 * File: ThauPhu/filter.jsx
 *
 * - Khối giao diện bộ lọc độc lập.
 * - Liên kết trực tiếp với JS Block list.jsx qua Bus Filter:
 *     const bus = ctx.getModel(LIST_UID)?.__hsttBus;
 *
 * Lưu ý về cấu trúc dữ liệu (theo list.jsx):
 *   - Hạng mục cha  : PUN_TP_Declaration_Items (field: boqCode, sourceType, categorize lưu local)
 *   - BOQ relation  : reportBoq (serviceDescription, serviceNumber, categorize)
 *   - Khai báo con  : constructionDeclarations (relation)
 *       + vendor    : constructionDeclarations.vendor.Vendor_Name
 *       + khu vực   : constructionDeclarations.area.fullName
 *       + ngày      : constructionDeclarations.declarationDate
 * ============================================================================
 */

const { React, antd, antdIcons, dayjs: ctxDayjs } = ctx.libs;

const {
  Card,
  Row,
  Col,
  Input,
  Select,
  DatePicker,
  Button,
  Space,
  Tag,
  Badge,
  Divider,
  Spin,
  message,
} = antd;

const {
  SearchOutlined,
  ClearOutlined,
  DownOutlined,
  UpOutlined,
  FilterOutlined,
} = antdIcons;

const { RangePicker } = DatePicker;
const { useState, useMemo, useEffect, useCallback, useRef } = React;

// =========================================================
// CONFIGURATION & LIST_UID
// =========================================================
// Điền UID của JS Block list.jsx vào đây (Lấy từ tag UID trên tiêu đề của list.jsx hoặc ctx.model.uid)
const LIST_UID = '60ushjwhq8y';

const SUB_RELATION = 'constructionDeclarations';

// Collections
const VENDOR_COLLECTION = 'MD_Vendor';
const AREA_COLLECTION = 'PUN_Areas';
const PROJECT_COLLECTION = 'MD_Project';
const PAGE_SIZE_VENDOR = 20;
const PAGE_SIZE_AREA = 20;
const PAGE_SIZE_PROJECT = 20;

// Phân loại BOQ khớp với TD_ReportBOQ.categorize trong list.jsx
const CATEGORY_OPTIONS = [
  { label: 'Tất cả phân loại', value: '' },
  { label: 'TPFO', value: 'TPFO' },
  { label: 'MNVT', value: 'MNVT' },
];

const INITIAL_FILTER_STATE = {
  keyword: '',      // Mã BOQ hoặc Tên Hạng mục
  projectCode: '',  // Dự án (lọc trên main collection qua reportBoq)
  categorize: '',   // Phân loại
  dateRange: null,  // [startDate, endDate] — Ngày khai báo
  vendorId: null,   // Nhà cung cấp (sub-item, lọc theo id)
  areaId: null,     // Khu vực (sub-item, lọc theo id)
  po: '',           // Số PO (sub-item)
  poLine: '',       // Line PO (sub-item)
};

// =========================================================
// HELPER: LẤY BUS TỪ BLOCK LIST (ctx.getModel(LIST_UID)?.__hsttBus)
// =========================================================
const getFilterBus = () => {
  // 1. Lấy chuẩn từ NocoBase getModel — bus key phải khớp với list.jsx (__hsttBus)
  if (LIST_UID && typeof ctx.getModel === 'function') {
    const listModel = ctx.getModel(LIST_UID);
    if (listModel?.__hsttBus) {
      return listModel.__hsttBus;
    }
  }

  // 2. Fallback nếu LIST_UID chưa điền hoặc tìm qua window
  if (typeof window !== 'undefined' && window.__punTpBus) {
    return window.__punTpBus;
  }

  return null;
};

// =========================================================
// QUERY BUILDER (Chuyển đổi State sang NocoBase Filter JSON)
// Ánh xạ field theo đúng cấu trúc relation trong list.jsx:
//   - boqCode / serviceDescription : field local trên PUN_TP_Declaration_Items
//   - reportBoq.categorize          : relation sang TD_ReportBOQ
//   - constructionDeclarations.vendor.Vendor_Name : relation lồng
//   - constructionDeclarations.area.fullName       : relation lồng
//   - constructionDeclarations.declarationDate     : field trên sub-collection
// =========================================================
const buildNocoBaseFilter = (filters) => {
  const conditions = [];

  // 1. Tìm kiếm theo Mã BOQ hoặc Tên hạng mục
  if (filters.keyword && filters.keyword.trim()) {
    const kw = filters.keyword.trim();
    conditions.push({
      $or: [
        { 'reportBoq.serviceNumber': { $includes: kw } },
        { 'reportBoq.serviceDescription': { $includes: kw } },
        { 'reportBoq.ID_Project_Definition': { $includes: kw } },
        { 'reportBoq.projectDescription': { $includes: kw } },
      ],
    });
  }

  // 2. Phân loại BOQ — lọc qua relation reportBoq.categorize (TPFO / MNVT)
  if (filters.projectCode) {
    conditions.push({
      'reportBoq.ID_Project_Definition': { $eq: filters.projectCode },
    });
  }

  // 3. Phân loại BOQ — lọc qua relation reportBoq.categorize (TPFO / MNVT)
  if (filters.categorize) {
    conditions.push({
      'reportBoq.categorize': { $eq: filters.categorize },
    });
  }

  // 3. Trạng thái bị bỏ — không còn dùng status filter

  // 4. Lọc theo Nhà cung cấp — qua relation constructionDeclarations.vendorId
  if (filters.vendorId) {
    conditions.push({
      [`${SUB_RELATION}.vendorId`]: { $eq: filters.vendorId },
    });
  }

  // 5. Lọc theo Khu vực — qua relation constructionDeclarations.areaId
  if (filters.areaId) {
    conditions.push({
      [`${SUB_RELATION}.areaId`]: { $eq: filters.areaId },
    });
  }

  // 6. Lọc theo số PO — field po trên sub-collection
  if (filters.po && filters.po.trim()) {
    conditions.push({
      [`${SUB_RELATION}.po`]: { $includes: filters.po.trim() },
    });
  }

  // 7. Lọc theo Line PO — field poLine trên sub-collection
  if (filters.poLine && filters.poLine.trim()) {
    conditions.push({
      [`${SUB_RELATION}.poLine`]: { $includes: filters.poLine.trim() },
    });
  }

  // 8. Khoảng ngày khai báo — trên field declarationDate của sub-collection
  if (filters.dateRange && filters.dateRange[0] && filters.dateRange[1]) {
    const startDate = filters.dateRange[0].format('YYYY-MM-DD 00:00:00');
    const endDate = filters.dateRange[1].format('YYYY-MM-DD 23:59:59');
    conditions.push({
      [`${SUB_RELATION}.declarationDate`]: {
        $dateBetween: [startDate, endDate],
      },
    });
  }

  if (conditions.length === 0) return {};
  if (conditions.length === 1) return conditions[0];
  return { $and: conditions };
};

// =========================================================
// FILTER COMPONENT
// =========================================================
const FilterComponent = () => {
  const [filters, setFilters] = useState(INITIAL_FILTER_STATE);
  const [expandAdvanced, setExpandAdvanced] = useState(false);

  // ---- Project Select state ----
  const [projectOptions, setProjectOptions] = useState([]);
  const [projectLoading, setProjectLoading] = useState(false);
  const [projectPage, setProjectPage] = useState(1);
  const [projectHasMore, setProjectHasMore] = useState(true);
  const [projectSearch, setProjectSearch] = useState('');
  const projectSearchTimeoutRef = useRef(null);

  // ---- Vendor Select state ----
  const [vendorOptions, setVendorOptions] = useState([]);
  const [vendorLoading, setVendorLoading] = useState(false);
  const [vendorPage, setVendorPage] = useState(1);
  const [vendorHasMore, setVendorHasMore] = useState(true);
  const [vendorSearch, setVendorSearch] = useState('');
  const vendorSearchTimeoutRef = useRef(null);

  // ---- Area Select state ----
  const [areaOptions, setAreaOptions] = useState([]);
  const [areaLoading, setAreaLoading] = useState(false);
  const [areaPage, setAreaPage] = useState(1);
  const [areaHasMore, setAreaHasMore] = useState(true);
  const [areaSearch, setAreaSearch] = useState('');
  const areaSearchTimeoutRef = useRef(null);

  // ---- Load projects ----
  const loadProjects = useCallback(async (page = 1, search = '', append = false) => {
    setProjectLoading(true);
    try {
      const kw = search?.trim();
      const res = await ctx.request({
        url: `${PROJECT_COLLECTION}:list`,
        method: 'get',
        params: {
          page,
          pageSize: PAGE_SIZE_PROJECT,
          sort: ['-id'],
          fields: ['id', 'Project_definition', 'Name'],
          ...(kw ? {
            filter: JSON.stringify({
              $or: [
                { Project_definition: { $includes: kw } },
                { Name: { $includes: kw } },
              ],
            })
          } : {}),
        },
      });
      const list = res?.data?.data || [];
      const total = Number(res?.data?.meta?.count ?? list.length);
      const options = list
        .filter((project) => project?.Project_definition)
        .map((project) => ({
          // reportBoq lưu mã dự án; dùng mã làm value để lọc trực tiếp trên main collection.
          value: String(project.Project_definition),
          label: `${project.Project_definition}${project.Name ? ` - ${project.Name}` : ''}`,
        }));
      setProjectOptions((prev) => {
        const merged = append ? [...prev, ...options] : options;
        // Một mã dự án có thể xuất hiện ở nhiều bản ghi MD_Project hoặc lặp ở ranh giới trang.
        return Array.from(new Map(merged.map((option) => [option.value, option])).values());
      });
      setProjectPage(page);
      setProjectHasMore(page * PAGE_SIZE_PROJECT < total);
    } catch (e) {
      console.error('Lỗi load project:', e);
    } finally {
      setProjectLoading(false);
    }
  }, []);

  // ---- Load vendors ----
  const loadVendors = useCallback(async (page = 1, search = '', append = false) => {
    setVendorLoading(true);
    try {
      const filterConditions = search?.trim()
        ? { $or: [{ Vendor_Name: { $includes: search.trim() } }, { ID_Vendor: { $includes: search.trim() } }] }
        : undefined;
      const res = await ctx.request({
        url: `${VENDOR_COLLECTION}:list`,
        method: 'get',
        params: {
          page,
          pageSize: PAGE_SIZE_VENDOR,
          sort: ['-id'],
          fields: ['id', 'Vendor_Name', 'ID_Vendor'],
          filter: JSON.stringify({
            $and: [
              {
                ID_Vendor: { $notEmpty: true },
                Vendor_Name: { $notEmpty: true }
              },
              filterConditions ? filterConditions : {}
            ]
          }),
        },
      });
      const list = res?.data?.data || [];
      const total = Number(res?.data?.meta?.count ?? list.length);
      const options = list.map((v) => ({
        value: v.id,
        label: `${v.Vendor_Name || ''} (${v.ID_Vendor || ''})`,
      }));
      setVendorOptions((prev) => (append ? [...prev, ...options] : options));
      setVendorPage(page);
      setVendorHasMore(page * PAGE_SIZE_VENDOR < total);
    } catch (e) {
      console.error('Lỗi load vendor:', e);
    } finally {
      setVendorLoading(false);
    }
  }, []);

  // ---- Load areas ----
  const loadAreas = useCallback(async (page = 1, search = '', append = false) => {
    setAreaLoading(true);
    try {
      const filterConditions = search?.trim()
        ? { fullName: { $includes: search.trim() } }
        : undefined;
      const res = await ctx.request({
        url: `${AREA_COLLECTION}:list`,
        method: 'get',
        params: {
          page,
          pageSize: PAGE_SIZE_AREA,
          sort: ['-id'],
          fields: ['id', 'fullName'],
          ...(filterConditions ? { filter: JSON.stringify(filterConditions) } : {}),
        },
      });
      const list = res?.data?.data || [];
      const total = Number(res?.data?.meta?.count ?? list.length);
      const options = list.map((a) => ({
        value: a.id,
        label: a.fullName || `#${a.id}`,
      }));
      setAreaOptions((prev) => (append ? [...prev, ...options] : options));
      setAreaPage(page);
      setAreaHasMore(page * PAGE_SIZE_AREA < total);
    } catch (e) {
      console.error('Lỗi load area:', e);
    } finally {
      setAreaLoading(false);
    }
  }, []);

  // Load on mount
  useEffect(() => {
    loadProjects(1, '', false);
    loadVendors(1, '', false);
    loadAreas(1, '', false);
  }, [loadProjects, loadVendors, loadAreas]);

  // Áp dụng bộ lọc lên Bus
  const applyFilterToBus = useCallback((newFilters) => {
    const filterPayload = buildNocoBaseFilter(newFilters);
    const bus = getFilterBus();

    if (bus) {
      bus.set({
        filter: filterPayload,
        filterVersion: (bus.state.filterVersion || 0) + 1,
        rawFilters: newFilters,
        subFilter: {
          vendorId: newFilters.vendorId || null,
          areaId: newFilters.areaId || null,
          dateStart: (newFilters.dateRange && newFilters.dateRange[0])
            ? newFilters.dateRange[0].format('YYYY-MM-DD')
            : null,
          dateEnd: (newFilters.dateRange && newFilters.dateRange[1])
            ? newFilters.dateRange[1].format('YYYY-MM-DD')
            : null,
        },
      });
      return true;
    } else {
      console.warn('Chưa tìm thấy Bus từ block list. Hãy kiểm tra LIST_UID hoặc thứ tự load của 2 block.');
      return false;
    }
  }, []);

  const handleChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleSearch = () => {
    const success = applyFilterToBus(filters);
    if (success) {
      message.success('Đã áp dụng bộ lọc!');
    } else {
      message.warning('Không tìm thấy liên kết Bus với khối danh sách.');
    }
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTER_STATE);
    applyFilterToBus(INITIAL_FILTER_STATE);
    message.info('Đã đặt lại bộ lọc về mặc định.');
  };

  const handleRemoveFilterKey = (key, resetValue) => {
    const updated = { ...filters, [key]: resetValue };
    setFilters(updated);
    applyFilterToBus(updated);
  };

  // Đếm số lượng tiêu chí lọc đang được chọn
  const activeCount = useMemo(() => {
    let count = 0;
    if (filters.keyword) count++;
    if (filters.projectCode) count++;
    if (filters.categorize) count++;
    if (filters.dateRange) count++;
    if (filters.vendorId) count++;
    if (filters.areaId) count++;
    if (filters.po) count++;
    if (filters.poLine) count++;
    return count;
  }, [filters]);

  return (
    <Card
      bordered={false}
    >
      {/* Hàng lọc cơ bản */}
      <Row gutter={[16, 12]} align="middle">
        {/* Tìm kiếm từ khóa */}
        <Col xs={24} sm={12} md={8} lg={4}>
          <div style={{ marginBottom: 4, fontSize: 13, color: '#595959', fontWeight: 500 }}>
            Tìm kiếm:
          </div>
          <Input
            placeholder="Nhập Mã BOQ/Hạng mục/Tên dự án/Mã dự án"
            allowClear
            prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
            value={filters.keyword}
            onChange={(e) => handleChange('keyword', e.target.value)}
            onPressEnter={handleSearch}
          />
        </Col>

        {/* Dự án */}
        <Col xs={24} sm={12} md={8} lg={4}>
          <div style={{ marginBottom: 4, fontSize: 13, color: '#595959', fontWeight: 500 }}>
            Dự án:
          </div>
          <Select
            style={{ width: '100%' }}
            placeholder="Chọn dự án..."
            allowClear
            showSearch
            filterOption={false}
            popupMatchSelectWidth={400}
            value={filters.projectCode || undefined}
            options={projectOptions}
            loading={projectLoading}
            notFoundContent={projectLoading ? <Spin size="small" /> : 'Không có dữ liệu'}
            onSearch={(val) => {
              setProjectSearch(val);
              clearTimeout(projectSearchTimeoutRef.current);
              projectSearchTimeoutRef.current = setTimeout(() => loadProjects(1, val, false), 1000);
            }}
            onPopupScroll={(e) => {
              const { target } = e;
              if (
                target.scrollTop + target.offsetHeight >= target.scrollHeight - 20 &&
                !projectLoading &&
                projectHasMore
              ) {
                loadProjects(projectPage + 1, projectSearch, true);
              }
            }}
            onClear={() => {
              loadProjects(1, "", false)
            }}
            onDropdownVisibleChange={(open) => {
              if (!open) {
                loadProjects(1, "", false)
              }
            }}
            onChange={(val) => handleChange('projectCode', val ?? '')}
          />
        </Col>

        {/* Phân loại BOQ */}
        <Col xs={24} sm={12} md={8} lg={4}>
          <div style={{ marginBottom: 4, fontSize: 13, color: '#595959', fontWeight: 500 }}>
            Phân loại BOQ:
          </div>
          <Select
            style={{ width: '100%' }}
            placeholder="Chọn phân loại"
            value={filters.categorize}
            options={CATEGORY_OPTIONS}
            onChange={(val) => handleChange('categorize', val)}
          />
        </Col>

        {/* Ngày khai báo */}
        <Col xs={24} sm={12} md={8} lg={4}>
          <div style={{ marginBottom: 4, fontSize: 13, color: '#595959', fontWeight: 500 }}>
            Ngày khai báo:
          </div>
          <RangePicker
            style={{ width: '100%' }}
            format="DD/MM/YYYY"
            placeholder={['Từ ngày', 'Đến ngày']}
            value={filters.dateRange}
            onChange={(dates) => handleChange('dateRange', dates)}
          />
        </Col>

        {/* Nút thao tác Tìm kiếm / Đặt lại / Mở rộng */}
        <Col xs={24} sm={24} md={24} lg={8} style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
          <Space wrap>
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={handleSearch}
            >
              Tìm kiếm
            </Button>
            <Button
              icon={<ClearOutlined />}
              onClick={handleReset}
            >
              Đặt lại
            </Button>
            <Button
              type="link"
              size="small"
              onClick={() => setExpandAdvanced(!expandAdvanced)}
              style={{ padding: 0 }}
            >
              {expandAdvanced ? (
                <>Thu gọn <UpOutlined /></>
              ) : (
                <>
                  Nâng cao {activeCount > 0 && <Badge count={activeCount} size="small" />} <DownOutlined />
                </>
              )}
            </Button>
          </Space>
        </Col>
      </Row>

      {/* Hàng lọc nâng cao (Sub-item) */}
      {expandAdvanced && (
        <>
          <Divider style={{ margin: '14px 0' }} dashed />
          <Row gutter={[16, 12]} align="middle">
            {/* Nhà cung cấp */}
            <Col xs={24} sm={12} md={6}>
              <div style={{ marginBottom: 4, fontSize: 13, color: '#595959', fontWeight: 500 }}>
                Nhà cung cấp:
              </div>
              <Select
                style={{ width: '100%' }}
                placeholder="Chọn nhà cung cấp..."
                allowClear
                showSearch
                filterOption={false}
                popupMatchSelectWidth={400}
                value={filters.vendorId}
                options={vendorOptions}
                loading={vendorLoading}
                notFoundContent={vendorLoading ? <Spin size="small" /> : 'Không có dữ liệu'}
                onSearch={(val) => {
                  setVendorSearch(val);
                  clearTimeout(vendorSearchTimeoutRef.current);
                  vendorSearchTimeoutRef.current = setTimeout(() => loadVendors(1, val, false), 1000);
                }}
                onPopupScroll={(e) => {
                  const { target } = e;
                  if (
                    target.scrollTop + target.offsetHeight >= target.scrollHeight - 20 &&
                    !vendorLoading &&
                    vendorHasMore
                  ) {
                    loadVendors(vendorPage + 1, vendorSearch, true);
                  }
                }}
                onClear={() => {
                  loadVendors(1, "", false)
                }}
                onDropdownVisibleChange={(open) => {
                  if (!open) {
                    loadVendors(1, "", false)
                  }
                }}
                onChange={(val) => handleChange('vendorId', val ?? null)}
              />
            </Col>

            {/* Khu vực lắp đặt */}
            <Col xs={24} sm={12} md={6}>
              <div style={{ marginBottom: 4, fontSize: 13, color: '#595959', fontWeight: 500 }}>
                Khu vực lắp đặt:
              </div>
              <Select
                style={{ width: '100%' }}
                placeholder="Chọn khu vực..."
                allowClear
                showSearch
                filterOption={false}
                popupMatchSelectWidth={400}
                value={filters.areaId}
                options={areaOptions}
                loading={areaLoading}
                notFoundContent={areaLoading ? <Spin size="small" /> : 'Không có dữ liệu'}
                onSearch={(val) => {
                  setAreaSearch(val);
                  clearTimeout(areaSearchTimeoutRef.current);
                  areaSearchTimeoutRef.current = setTimeout(() => loadAreas(1, val, false), 1000);
                }}
                onPopupScroll={(e) => {
                  const { target } = e;
                  if (
                    target.scrollTop + target.offsetHeight >= target.scrollHeight - 20 &&
                    !areaLoading &&
                    areaHasMore
                  ) {
                    loadAreas(areaPage + 1, areaSearch, true);
                  }
                }}
                onClear={() => {
                  loadAreas(1, "", false)
                }}
                onDropdownVisibleChange={(open) => {
                  if (!open) {
                    loadAreas(1, "", false)
                  }
                }}
                onChange={(val) => handleChange('areaId', val ?? null)}
              />
            </Col>

            {/* Số PO */}
            <Col xs={24} sm={12} md={6}>
              <div style={{ marginBottom: 4, fontSize: 13, color: '#595959', fontWeight: 500 }}>
                Số PO:
              </div>
              <Input
                placeholder="Nhập số PO..."
                allowClear
                value={filters.po}
                onChange={(e) => handleChange('po', e.target.value)}
                onPressEnter={handleSearch}
              />
            </Col>

            {/* Line PO */}
            <Col xs={24} sm={12} md={6}>
              <div style={{ marginBottom: 4, fontSize: 13, color: '#595959', fontWeight: 500 }}>
                Line PO:
              </div>
              <Input
                placeholder="Nhập line PO..."
                allowClear
                value={filters.poLine}
                onChange={(e) => handleChange('poLine', e.target.value)}
                onPressEnter={handleSearch}
              />
            </Col>
          </Row>
        </>
      )}

      {/* Thẻ lọc đang áp dụng (Active Tags) */}
      {activeCount > 0 && (
        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <span style={{ fontSize: 12, color: '#8c8c8c' }}>
            <FilterOutlined style={{ marginRight: 4 }} />
            Đang lọc:
          </span>
          {filters.keyword && (
            <Tag closable onClose={() => handleRemoveFilterKey('keyword', '')} color="geekblue">
              Từ khóa: &quot;{filters.keyword}&quot;
            </Tag>
          )}
          {filters.projectCode && (
            <Tag closable onClose={() => handleRemoveFilterKey('projectCode', '')} color="cyan">
              Dự án: {projectOptions.find((o) => o.value === filters.projectCode)?.label || filters.projectCode}
            </Tag>
          )}
          {filters.categorize && (
            <Tag closable onClose={() => handleRemoveFilterKey('categorize', '')} color="blue">
              Phân loại: {filters.categorize}
            </Tag>
          )}
          {filters.vendorId && (
            <Tag closable onClose={() => handleRemoveFilterKey('vendorId', null)} color="cyan">
              NCC: {vendorOptions.find((o) => o.value === filters.vendorId)?.label || filters.vendorId}
            </Tag>
          )}
          {filters.areaId && (
            <Tag closable onClose={() => handleRemoveFilterKey('areaId', null)} color="orange">
              Khu vực: {areaOptions.find((o) => o.value === filters.areaId)?.label || filters.areaId}
            </Tag>
          )}
          {filters.po && (
            <Tag closable onClose={() => handleRemoveFilterKey('po', '')} color="purple">
              PO: &quot;{filters.po}&quot;
            </Tag>
          )}
          {filters.poLine && (
            <Tag closable onClose={() => handleRemoveFilterKey('poLine', '')} color="volcano">
              Line PO: &quot;{filters.poLine}&quot;
            </Tag>
          )}
          {filters.dateRange && (
            <Tag closable onClose={() => handleRemoveFilterKey('dateRange', null)} color="magenta">
              Ngày: {filters.dateRange[0]?.format('DD/MM/YY')} - {filters.dateRange[1]?.format('DD/MM/YY')}
            </Tag>
          )}
          <Button
            type="link"
            size="small"
            onClick={handleReset}
            style={{ fontSize: 12, padding: 0 }}
          >
            Xóa tất cả
          </Button>
        </div>
      )}
    </Card>
  );
};

// Render NocoBase RunJS
ctx.render(<FilterComponent />);
