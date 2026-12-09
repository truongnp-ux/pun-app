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
 *   - Hạng mục cha  : PUN_QSS_Declaration_Items
 *   - IPO relation  : ipo (Material_description, ID_Material, BOQ, ID_Factory_Order)
 *   - Khai báo con  : materialDeclarations (relation)
 *       + ngày      : materialDeclarations.declarationDate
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
  Spin,
  message,
} = antd;

const {
  SearchOutlined,
  ClearOutlined,
  FilterOutlined,
} = antdIcons;

const { RangePicker } = DatePicker;
const { useState, useMemo, useEffect, useCallback, useRef } = React;

// =========================================================
// CONFIGURATION & LIST_UID
// =========================================================
// Điền UID của JS Block list.jsx vào đây (Lấy từ tag UID trên tiêu đề của list.jsx hoặc ctx.model.uid)
const LIST_UID = '240da40e07d';

const IPO_COLLECTION = 'PUN_IPO_Data';
const PAGE_SIZE_PROJECT = 20;
const IPO_BASE_FILTER = [
  { Source: { $eq: 'PS' } },
  { Status_IPO: { $includes: '1 - Approve' } },
];

const INITIAL_FILTER_STATE = {
  keyword: '',      // Mã BOQ hoặc tên thành phẩm
  projectCode: '',  // Mã dự án IPO
  factoryOrder: '', // Mã nhà máy IPO
  dateRange: null,  // [startDate, endDate] — Ngày khai báo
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
// Hạng mục cha liên kết với PUN_IPO_Data qua relation ipo.
// =========================================================
const buildNocoBaseFilter = (filters) => {
  const conditions = [];

  // 1. Tìm theo mã/tên thành phẩm, BOQ hoặc dự án.
  if (filters.keyword && filters.keyword.trim()) {
    const kw = filters.keyword.trim();
    conditions.push({
      $or: [
        { 'ipo.ID_Material': { $includes: kw } },
        { 'ipo.Material_description': { $includes: kw } },
        { 'ipo.BOQ': { $includes: kw } },
        { 'ipo.ID_Project': { $includes: kw } },
        { 'ipo.Project_name': { $includes: kw } },
      ],
    });
  }

  // 2. Lọc theo mã dự án.
  if (filters.projectCode) {
    conditions.push({
      'ipo.ID_Project': { $eq: filters.projectCode },
    });
  }

  // 3. Lọc theo mã nhà máy.
  if (filters.factoryOrder) {
    conditions.push({
      'ipo.ID_Factory_Order': { $eq: filters.factoryOrder },
    });
  }

  // 4. Khoảng ngày khai báo — trên field declarationDate của sub-collection
  if (filters.dateRange && filters.dateRange[0] && filters.dateRange[1]) {
    const startDate = filters.dateRange[0].format('YYYY-MM-DD 00:00:00');
    const endDate = filters.dateRange[1].format('YYYY-MM-DD 23:59:59');
    conditions.push({
      'materialDeclarations.declarationDate': {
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

  // ---- Project Select state ----
  const [projectOptions, setProjectOptions] = useState([]);
  const [projectLoading, setProjectLoading] = useState(false);
  const [projectPage, setProjectPage] = useState(1);
  const [projectHasMore, setProjectHasMore] = useState(true);
  const [projectSearch, setProjectSearch] = useState('');
  const projectSearchTimeoutRef = useRef(null);

  // ---- Load projects ----
  const loadProjects = useCallback(async (page = 1, search = '', append = false) => {
    setProjectLoading(true);
    try {
      const kw = search?.trim();
      const conditions = [...IPO_BASE_FILTER];
      if (kw) {
        conditions.push({
          $or: [
            { ID_Project: { $includes: kw } },
            { Project_name: { $includes: kw } },
          ],
        });
      }
      const res = await ctx.request({
        url: `${IPO_COLLECTION}:list`,
        method: 'get',
        params: {
          page,
          pageSize: PAGE_SIZE_PROJECT,
          sort: ['-id'],
          fields: ['id', 'ID_Project', 'Project_name'],
          filter: JSON.stringify({ $and: conditions }),
        },
      });
      const list = res?.data?.data || [];
      const total = Number(res?.data?.meta?.count ?? list.length);
      const options = list
        .filter((project) => project?.ID_Project)
        .map((project) => ({
          value: String(project.ID_Project),
          label: `${project.ID_Project}${project.Project_name ? ` - ${project.Project_name}` : ''}`,
        }));
      setProjectOptions((prev) => {
        const merged = append ? [...prev, ...options] : options;
        // Một mã dự án có thể lặp lại trong nhiều dòng IPO.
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

  // Load on mount
  useEffect(() => {
    loadProjects(1, '', false);
  }, [loadProjects]);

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
    if (filters.factoryOrder) count++;
    if (filters.dateRange) count++;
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
            placeholder="Nhập mã/tên thành phẩm, BOQ hoặc dự án"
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

        {/* Mã nhà máy */}
        <Col xs={24} sm={12} md={8} lg={4}>
          <div style={{ marginBottom: 4, fontSize: 13, color: '#595959', fontWeight: 500 }}>
            Mã nhà máy:
          </div>
          <Input
            style={{ width: '100%' }}
            placeholder="Nhập mã nhà máy"
            allowClear
            value={filters.factoryOrder}
            onChange={(event) => handleChange('factoryOrder', event.target.value)}
            onPressEnter={handleSearch}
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
          </Space>
        </Col>
      </Row>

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
          {filters.factoryOrder && (
            <Tag closable onClose={() => handleRemoveFilterKey('factoryOrder', '')} color="blue">
              Mã nhà máy: {filters.factoryOrder}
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
