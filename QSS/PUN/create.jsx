const { React, antd, antdIcons, dayjs: ctxDayjs } = ctx.libs;
const { Form, Select, DatePicker, Table, Button, Typography, message, Flex, Input, InputNumber, Card, Row, Col, Space, Empty, Modal, Upload, Alert, Dropdown } = antd;
const { SearchOutlined, SaveOutlined, DeleteOutlined, PaperClipOutlined, InboxOutlined, DownloadOutlined, UploadOutlined, FileExcelOutlined } = antdIcons;
const { useState, useEffect, useCallback, useMemo, useRef } = React;
const dayjs = ctxDayjs || window.dayjs;

const IPO_COLLECTION = 'PUN_IPO_Data';
const PROJECT_COLLECTION = 'MD_Project';
const DECLARATION_ITEMS_COLLECTION = 'PUN_QSS_Declaration_Items';
const MATERIAL_DECLARATION_COLLECTION = 'PUN_QSS_Material_Declaration';
const SYSTEM_CONFIG_COLLECTION = 'PUN_System_Configurations';
const ATTACHMENT_COLLECTION = 'PUN_Attachments';
const PAGE_SIZE = 10;
const PAGE_SIZE_PROJECT = 20;
const IPO_FILTER = { $and: [{ Source: { $eq: 'PS' } }, { Status_IPO: { $includes: '1 - Approve' } }] };
const number = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const formatNumber = (value) => number(value).toLocaleString('en-US', { maximumFractionDigits: 2 });
const parseExcelNumber = (value) => {
  if (value === null || value === undefined || value === '') return NaN;
  const parsed = Number(String(value).replace(/,/g, '').trim());
  return Number.isFinite(parsed) ? parsed : NaN;
};

const CreateDeclarationComponent = () => {
  const [form] = Form.useForm();
  const [project, setProject] = useState();
  const [projectOptions, setProjectOptions] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectPage, setProjectPage] = useState(1);
  const [projectHasMore, setProjectHasMore] = useState(true);
  const [projectSearch, setProjectSearch] = useState('');
  const projectSearchTimeoutRef = useRef(null);
  const [ipos, setIpos] = useState([]);
  const [ipoTotal, setIpoTotal] = useState(0);
  const [ipoPage, setIpoPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState([]);
  const [rows, setRows] = useState([]);
  const [saving, setSaving] = useState(false);
  const [fileModalVisible, setFileModalVisible] = useState(false);
  const [currentFileRowId, setCurrentFileRowId] = useState(null);
  const [tempFileList, setTempFileList] = useState([]);
  const [importModalVisible, setImportModalVisible] = useState(false);
  const [importFileList, setImportFileList] = useState([]);
  const [importAnalysis, setImportAnalysis] = useState(null);
  const [importLoading, setImportLoading] = useState(false);
  const maxPlusPercentPromiseRef = useRef(null);

  const loadMaxPlusPercent = async () => {
    if (!maxPlusPercentPromiseRef.current) {
      maxPlusPercentPromiseRef.current = ctx.request({
        url: `${SYSTEM_CONFIG_COLLECTION}:list`,
        method: 'get',
        params: {
          page: 1,
          pageSize: 100,
          fields: ['id', 'code', 'value'],
          filter: JSON.stringify({ code: { $eq: 'MAX_PLUS_PERCENT' } }),
        },
      }).then((response) => {
        const config = (response?.data?.data || []).find(
          (item) => String(item?.code || '').trim().toUpperCase() === 'MAX_PLUS_PERCENT'
        );
        const value = Number(config?.value);
        return Number.isFinite(value) && value > 0 ? value : 1.3;
      }).catch((error) => {
        console.error('Load MAX_PLUS_PERCENT configuration error:', error);
        return 1.3;
      });
    }
    return maxPlusPercentPromiseRef.current;
  };

  const loadProjects = useCallback(async (page = 1, keyword = '', append = false) => {
    setProjectsLoading(true);
    try {
      const conditions = [];
      if (keyword.trim()) {
        conditions.push({
          $or: [
            { Project_definition: { $includes: keyword.trim() } }, { Name: { $includes: keyword.trim() } },
          ]
        });
      }
      const res = await ctx.request({
        url: `${PROJECT_COLLECTION}:list`, method: 'get', params: {
          page, pageSize: PAGE_SIZE_PROJECT, sort: ['-id'], fields: ['id', 'Project_definition', 'Name'],
          ...(conditions.length ? { filter: JSON.stringify({ $and: conditions }) } : {}),
        },
      });
      const list = res?.data?.data || [];
      const total = Number(res?.data?.meta?.count ?? list.length);
      const options = list.filter((item) => item?.Project_definition).map((item) => ({
        value: item.id,
        projectCode: String(item.Project_definition),
        label: `${item.Project_definition}${item.Name ? ` - ${item.Name}` : ''}`,
      }));
      setProjectOptions((prev) => append ? [...prev, ...options] : options);
      setProjectPage(page);
      setProjectHasMore(page * PAGE_SIZE_PROJECT < total);
    } catch (error) { console.error(error); message.error('Không thể tải danh sách dự án.'); }
    finally { setProjectsLoading(false); }
  }, []);

  useEffect(() => { loadProjects(1, '', false); }, [loadProjects]);

  const handleProjectSearch = (value) => {
    setProjectSearch(value);
    if (projectSearchTimeoutRef.current) clearTimeout(projectSearchTimeoutRef.current);
    projectSearchTimeoutRef.current = setTimeout(() => loadProjects(1, value, false), 400);
  };

  const handleProjectScroll = (event) => {
    const { target } = event;
    if (target.scrollTop + target.offsetHeight >= target.scrollHeight - 20 && !projectsLoading && projectHasMore) {
      loadProjects(projectPage + 1, projectSearch, true);
    }
  };

  // PUN_IPO_Data là nguồn dữ liệu duy nhất cho bảng Danh sách IPO.
  const loadIpos = useCallback(async (page = 1, keyword = search, projectCode = project) => {
    if (!projectCode) { setIpos([]); setIpoTotal(0); return; }
    setLoading(true);
    try {
      const and = [...IPO_FILTER.$and, { ID_Project: { $eq: projectCode } }];
      if (keyword.trim()) and.push({
        $or: [
          { ID_Material: { $includes: keyword.trim() } },
          { Material_description: { $includes: keyword.trim() } },
          { BOQ: { $includes: keyword.trim() } },
          { ID_Factory_Order: { $includes: keyword.trim() } },
          { Area: { $includes: keyword.trim() } },
        ]
      });
      const res = await ctx.request({
        url: `${IPO_COLLECTION}:list`, method: 'get', params: {
          page, pageSize: PAGE_SIZE, sort: ['-id'],
          fields: ['id', 'ID_Project', 'Project_name', 'ID_Factory_Order', 'Base_Unit', 'BOQ', 'Quantity_IPO', 'Pricing_Transfer', 'ID_Material', 'Material_description', 'currency', 'Area'],
          filter: JSON.stringify({ $and: and }),
        }
      });
      const list = res?.data?.data || [];
      setIpos(list);
      setIpoTotal(Number(res?.data?.meta?.count ?? list.length)); setIpoPage(page);
    } catch (error) { console.error(error); message.error('Không thể tải danh sách IPO.'); setIpos([]); }
    finally { setLoading(false); }
  }, [project, search]);

  const handleProjectChange = async (value, option) => {
    const projectCode = option?.projectCode || projectOptions.find((item) => String(item.value) === String(value))?.projectCode;
    setProject(projectCode);
    reset();
    if (!projectCode) {
      setIpos([]);
      setIpoTotal(0);
      return;
    }
    await loadIpos(1, search, projectCode);
  };

  const loadDeclarationState = async (ipo) => {
    const itemsRes = await ctx.request({
      url: `${DECLARATION_ITEMS_COLLECTION}:list`, method: 'get', params: {
        page: 1, pageSize: 1, filter: JSON.stringify({ ipoId: { $eq: ipo.id } }), appends: ['materialDeclarations'],
      }
    });
    const item = itemsRes?.data?.data?.[0];
    const materialDeclarations = item?.materialDeclarations || [];
    const firstDeclaration = materialDeclarations[0] || {};
    const configuredMaxPlusPercent = item ? null : await loadMaxPlusPercent();
    const fallbackTotalQuantity = number(ipo.Quantity_IPO) * configuredMaxPlusPercent;
    const fallbackInstalledQuantity = item
      ? materialDeclarations.reduce((sum, declaration) => sum + number(declaration.quantity), 0)
      : 0;
    const totalQuantity = item
      ? (firstDeclaration.totalQuantity ?? fallbackTotalQuantity)
      : fallbackTotalQuantity;
    const installedQuantity = firstDeclaration.installedQuantity ?? fallbackInstalledQuantity;
    return {
      declarationItemId: item?.id,
      totalQuantity,
      installedQuantity,
      remainingQuantity: firstDeclaration.remainingQuantity ?? Math.max(0, number(totalQuantity) - number(installedQuantity)),
    };
  };

  const onSelectionChange = async (keys, selectedRows) => {
    setSelected(keys);
    setLoading(true);
    try {
      const loaded = await Promise.all(selectedRows.map(async (ipo) => {
        const prev = rows.find((row) => row.ipoId === ipo.id);
        if (prev) return prev;
        const state = await loadDeclarationState(ipo);
        return { ...state, rowKey: String(ipo.id), ipoId: ipo.id, ipo, quantity: 0, note: '' };
      }));
      setRows(loaded);
    } catch (error) { console.error(error); message.error('Không thể tải số lượng khai báo.'); }
    finally { setLoading(false); }
  };

  const updateRow = (rowKey, field, value) => setRows((prev) => prev.map((row) => row.rowKey === rowKey ? { ...row, [field]: value } : row));
  const reset = () => { setSelected([]); setRows([]); };

  const importHeaders = ['Mã dự án', 'Tên dự án', 'Mã thành phẩm', 'Tên thành phẩm', 'Mã BOQ', 'Mã nhà máy', 'Số lượng gốc', 'Số lượng tổng', 'Số lượng còn lại', 'Số lượng khai báo', 'Ghi chú'];
  const getImportKey = (row) => [
    row.ipo?.ID_Project,
    row.ipo?.ID_Material,
    row.ipo?.BOQ,
    row.ipo?.ID_Factory_Order,
  ].map((value) => String(value ?? '').trim().toLocaleLowerCase()).join('|');
  const downloadImportTemplate = async () => {
    if (!rows.length) { message.warning('Vui lòng chọn IPO trước khi tải mẫu.'); return; }
    try {
      const module = await ctx.importAsync('xlsx@0.18.5');
      const XLSX = module?.default || module;
      const data = rows.map((row) => ({
        [importHeaders[0]]: row.ipo.ID_Project || '',
        [importHeaders[1]]: row.ipo.Project_name || '',
        [importHeaders[2]]: row.ipo.ID_Material || '',
        [importHeaders[3]]: row.ipo.Material_description || '',
        [importHeaders[4]]: row.ipo.BOQ || '',
        [importHeaders[5]]: row.ipo.ID_Factory_Order || '',
        [importHeaders[6]]: formatNumber(row.ipo.Quantity_IPO),
        [importHeaders[7]]: formatNumber(row.totalQuantity),
        [importHeaders[8]]: formatNumber(row.remainingQuantity),
        [importHeaders[9]]: row.quantity === null || row.quantity === undefined || row.quantity === '' ? '' : formatNumber(row.quantity),
        [importHeaders[10]]: row.note || '',
      }));
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(data, { header: importHeaders }), 'Khai báo');
      XLSX.writeFile(workbook, 'Mau_khai_bao_vat_tu_PUN.xlsx');
    } catch (error) { console.error(error); message.error('Không thể tạo mẫu Excel.'); }
  };

  const analyzeImportFile = async (file) => {
    setImportLoading(true);
    try {
      const module = await ctx.importAsync('xlsx@0.18.5');
      const XLSX = module?.default || module;
      const workbook = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' });
      const sheet = workbook.Sheets['Khai báo'] || workbook.Sheets[workbook.SheetNames?.[0]];
      if (!sheet) throw new Error('File không có sheet dữ liệu.');
      const records = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: true });
      if (!records.length) throw new Error('Sheet không có dữ liệu.');
      const missing = importHeaders.filter((header) => !(header in records[0]));
      if (missing.length) throw new Error(`Thiếu cột: ${missing.join(', ')}`);
      const current = new Map(rows.map((row) => [getImportKey(row), row]));
      const seen = new Set();
      const updates = [];
      const errors = [];
      records.forEach((record, index) => {
        if (!String(record[importHeaders[0]]).trim()) return;
        const key = [importHeaders[0], importHeaders[2], importHeaders[4], importHeaders[5]]
          .map((header) => String(record[header] ?? '').trim().toLocaleLowerCase()).join('|');
        const row = current.get(key);
        const quantity = parseExcelNumber(record[importHeaders[9]]);
        if (seen.has(key)) errors.push(`Dòng ${index + 2}: IPO bị lặp.`);
        else if (!row) errors.push(`Dòng ${index + 2}: không tìm thấy IPO đã chọn theo mã dự án, mã thành phẩm, mã BOQ và mã nhà máy.`);
        else if (!Number.isFinite(quantity) || quantity <= 0 || quantity > number(row.remainingQuantity)) errors.push(`Dòng ${index + 2}: số lượng khai báo không hợp lệ hoặc vượt số lượng còn lại.`);
        else { seen.add(key); updates.push({ key, quantity, note: String(record[importHeaders[10]] || '') }); }
      });
      if (updates.length === 0 && errors.length === 0) errors.push('File không có dòng khai báo để nhập.');
      setImportAnalysis({ errors, updates, fileName: file.name });
    } catch (error) { setImportAnalysis({ errors: [error?.message || 'Không đọc được file Excel.'], updates: [], fileName: file.name }); }
    finally { setImportLoading(false); }
  };

  const applyImportedRows = () => {
    if (!importAnalysis || importAnalysis.errors.length) return;
    const currentByKey = new Map(rows.map((row) => [getImportKey(row), row]));
    const importedRows = importAnalysis.updates.map((item) => {
      const currentRow = currentByKey.get(item.key);
      return { ...currentRow, quantity: item.quantity, note: item.note };
    });
    setRows(importedRows);
    setSelected(importedRows.map((row) => row.ipoId));
    setImportModalVisible(false);
    message.success(`Đã thay danh sách bằng ${importedRows.length} dòng từ file. Bấm Lưu khai báo để ghi dữ liệu.`);
  };

  const openImportModal = () => {
    if (!rows.length) { message.warning('Vui lòng chọn IPO trước khi upload Excel.'); return; }
    setImportFileList([]);
    setImportAnalysis(null);
    setImportModalVisible(true);
  };

  const openAttachmentModal = (row) => {
    setCurrentFileRowId(row.rowKey);
    setTempFileList(Array.isArray(row.attachments) ? [...row.attachments] : []);
    setFileModalVisible(true);
  };

  const saveAttachments = () => {
    if (currentFileRowId) updateRow(currentFileRowId, 'attachments', tempFileList);
    setFileModalVisible(false);
    message.success('Đã lưu danh sách file đính kèm tạm thời.');
  };

  const uploadAttachmentFile = async (file) => {
    const formData = new window.FormData();
    formData.append('file', file, file.name);
    const response = await ctx.request({
      url: `${ATTACHMENT_COLLECTION}:create`, method: 'post',
      params: { attachmentField: `${MATERIAL_DECLARATION_COLLECTION}.attachments` },
      data: formData, headers: { 'Content-Type': undefined }, skipNotify: true,
    });
    const attachment = response?.data?.data;
    if (!attachment || Array.isArray(attachment) || attachment.id == null) throw new Error(`${file.name}: API lưu file không trả về id.`);
    return attachment;
  };

  const save = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    if (!rows.length) { message.warning('Vui lòng chọn ít nhất một hạng mục.'); return; }
    const invalid = rows.find((row) => number(row.quantity) <= 0 || number(row.quantity) > number(row.remainingQuantity));
    if (invalid) { message.error(`Số lượng khai báo ${invalid.ipo.Material_description} phải lớn hơn 0 và không vượt quá ${formatNumber(invalid.remainingQuantity)} ${invalid.ipo.Base_Unit || ''}.`); return; }
    setSaving(true);
    try {
      const declarationDate = values.declarationDate.format('YYYY-MM-DD');
      const declarationData = await Promise.all(rows.map(async (row) => {
        let declarationItemId = row.declarationItemId;
        if (!declarationItemId) {
          const created = await ctx.request({ url: `${DECLARATION_ITEMS_COLLECTION}:create`, method: 'post', data: { ipoId: row.ipoId, sourceType: 'IPO' } });
          declarationItemId = created?.data?.data?.id;
        }
        if (!declarationItemId) throw new Error(`Không tạo được khai báo cho IPO #${row.ipoId}`);
        const attachments = await Promise.all((row.attachments || [])
          .filter((file) => file?.originFileObj)
          .map((file) => uploadAttachmentFile(file.originFileObj)));
        return {
          declarationItemId, ipoId: row.ipoId, ipoQuantity: number(row.ipo.Quantity_IPO),
          quantity: number(row.quantity), unit: row.ipo.Base_Unit || '',
          declarationDate, note: row.note || '',
          price: number(row.ipo.Pricing_Transfer), unitPrice: row.ipo.currency || 'VND',
          amount: number(row.quantity) * number(row.ipo.Pricing_Transfer),
          attachments,
        };
      }));
      await ctx.request({
        url: `${MATERIAL_DECLARATION_COLLECTION}:create`,
        method: 'post',
        data: declarationData,
      });
      message.success('Đã lưu khai báo vật tư.');
      reset(); form.resetFields();
      if (ctx.view?.close) ctx.view.close();
    } catch (error) { console.error(error); message.error(error?.message || 'Lỗi khi lưu khai báo.'); }
    finally { setSaving(false); }
  };

  const ipoColumns = useMemo(() => [
    { title: 'Dự án', key: 'project', width: 150, render: (_, r) => <Flex vertical><Typography.Text strong>{r.Project_name || '-'}</Typography.Text><Typography.Text type="secondary">{r.ID_Project || '-'}</Typography.Text></Flex> },
    { title: 'Hạng mục/Thành phẩm', key: 'material', fixed: 'left', width: 150, render: (_, r) => <Flex vertical><Typography.Text strong>{r.Material_description || '-'}</Typography.Text><Typography.Text type="secondary">{r.ID_Material}</Typography.Text></Flex> },
    { title: 'Khu vực', dataIndex: 'Area', key: 'Area', width: 100 },
    { title: 'Mã BOQ', dataIndex: 'BOQ', key: 'BOQ', width: 100 },
    { title: 'Mã nhà máy', dataIndex: 'ID_Factory_Order', width: 100, key: 'ID_Factory_Order' },
    { title: 'SL gốc', key: 'ipoQuantity', align: 'right', width: 100, render: (_, r) => `${formatNumber(r.Quantity_IPO)} ${r.Base_Unit || ''}` },
    { title: 'Giá Cost', key: 'cost', align: 'right', width: 100, render: (_, r) => `${formatNumber(r.Pricing_Transfer)} ${r.currency || 'VND'}` },
  ], []);

  const declarationColumns = useMemo(() => [
    { title: 'Hạng mục/Thành phẩm', fixed: 'left', width: 180, key: 'material', render: (_, r) => <Flex vertical><Typography.Text strong>{r.ipo.Material_description || '-'}</Typography.Text><Typography.Text type="secondary">{r.ipo.ID_Material || '-'}</Typography.Text></Flex> },
    { title: 'Mã BOQ & Mã nhà máy', dataIndex: ['ipo', 'BOQ'], key: 'boq', width: 180, render: (_, r) => <Flex vertical><Typography.Text><strong>Mã BOQ:</strong> {r.ipo.BOQ || '-'}</Typography.Text><Typography.Text ><strong>Mã nhà máy:</strong>{r.ipo.ID_Factory_Order || '-'}</Typography.Text></Flex> },
    { title: 'SL gốc', key: 'sourceQuantity', width: 100, align: 'right', render: (_, r) => `${formatNumber(r.ipo.Quantity_IPO)} ${r.ipo.Base_Unit || ''}` },
    { title: 'Số lượng (Luỹ kế)', key: 'cumulative', width: 150, align: 'right', render: (_, r) => <Flex vertical align="end"><span>Tổng: {formatNumber(r.totalQuantity)}</span><Typography.Text style={{ color: '#389e0d' }}>Đã phân bổ: {formatNumber(r.installedQuantity)}</Typography.Text><Typography.Text strong style={{ color: number(r.remainingQuantity) > 0 ? '#1f00e8ff' : '#cf1322' }}>Còn lại: {formatNumber(r.remainingQuantity)}</Typography.Text></Flex> },
    { title: 'SL khai báo', key: 'quantity', width: 150, render: (_, r) => <InputNumber min={0} max={number(r.remainingQuantity)} precision={2} value={r.quantity} onChange={(v) => updateRow(r.rowKey, 'quantity', v)} style={{ width: 130 }} suffix={r.ipo.Base_Unit} /> },
    { title: 'Biên bản / Hình ảnh', key: 'attachments', width: 140, align: 'center', render: (_, r) => <Button size="small" icon={<PaperClipOutlined />} onClick={() => openAttachmentModal(r)}>{r.attachments?.length ? `${r.attachments.length} file` : 'Đính kèm'}</Button> },
    { title: 'Ghi chú', key: 'note', width: 200, render: (_, r) => <Input value={r.note} onChange={(e) => updateRow(r.rowKey, 'note', e.target.value)} /> },
    { title: '', key: 'remove', width: 50, fixed: 'right', render: (_, r) => <Button danger type="text" icon={<DeleteOutlined />} onClick={() => { setRows((prev) => prev.filter((x) => x.rowKey !== r.rowKey)); setSelected((prev) => prev.filter((x) => String(x) !== r.rowKey)); }} /> },
  ], []);

  return <Card bordered={false} title="Tạo khai báo vật tư">
    <Form form={form} layout="vertical"><Row gutter={16}>
      <Col xs={24} md={12}><Form.Item name="projectId" label="Dự án" rules={[{ required: true, message: 'Vui lòng chọn dự án.' }]}><Select showSearch filterOption={false} options={projectOptions} loading={projectsLoading} placeholder="Chọn mã hoặc tên dự án" onSearch={handleProjectSearch} onPopupScroll={handleProjectScroll} onChange={handleProjectChange} /></Form.Item></Col>
      <Col xs={24} md={12}><Form.Item name="declarationDate" label="Ngày khai báo" rules={[{ required: true, message: 'Vui lòng chọn ngày khai báo.' }]}><DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" disabledDate={(d) => d && (d.isBefore(dayjs().subtract(2, 'day').startOf('day')) || d.isAfter(dayjs().endOf('day')))} /></Form.Item></Col>
    </Row></Form>
    <Card size="small" title="Danh sách IPO" extra={<Space gap={8} style={{ margin: '10px 0' }}><Input style={{ width: 300 }} prefix={<SearchOutlined />} allowClear placeholder="Tìm mã/tên/BOQ/mã nhà máy/khu vực" value={search} onChange={(e) => { setSearch(e.target.value); loadIpos(1, e.target.value); }} /><Button onClick={reset}>Bỏ chọn</Button></Space>}>
      <Table rowKey="id" size="small" loading={loading} columns={ipoColumns} dataSource={ipos} rowSelection={{ selectedRowKeys: selected, onChange: onSelectionChange }} pagination={{ current: ipoPage, pageSize: PAGE_SIZE, total: ipoTotal, onChange: (page) => loadIpos(page) }} scroll={{ x: 600, y: 520 }} locale={{ emptyText: <Empty description={project ? 'Không có IPO phù hợp' : 'Chọn dự án để tải IPO'} /> }} />
    </Card>
    <Card size="small" title="Khai báo vật tư" extra={(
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
        <Button color="green" variant="solid" style={{ margin: '10px 0' }} icon={<FileExcelOutlined />}>Import Excel</Button>
      </Dropdown>
    )} style={{ marginTop: 16 }}>
      <Table rowKey="rowKey" size="small" loading={loading} columns={declarationColumns} dataSource={rows} pagination={false} scroll={{ x: 600, y: 512 }} locale={{ emptyText: 'Chọn IPO ở bảng trên để khai báo' }} />
    </Card>
    <Flex justify="end" style={{ marginTop: 16 }}>
      <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={save}>Lưu khai báo</Button>
    </Flex>
    <Modal title={<><FileExcelOutlined /> Import khai báo vật tư</>} open={importModalVisible} confirmLoading={importLoading} okText="Cập nhật danh sách" cancelText="Đóng" onOk={applyImportedRows} onCancel={() => setImportModalVisible(false)} okButtonProps={{ disabled: !importAnalysis || importAnalysis.errors.length > 0 }}>
      <Upload.Dragger accept=".xlsx,.xls" maxCount={1} fileList={importFileList} beforeUpload={(file) => { setImportFileList([file]); analyzeImportFile(file); return false; }} onRemove={() => { setImportFileList([]); setImportAnalysis(null); }}>
        <p className="ant-upload-drag-icon"><InboxOutlined /></p><p className="ant-upload-text">Chọn hoặc kéo thả file Excel</p><p className="ant-upload-hint">Tải mẫu từ danh sách IPO; chỉ nhập IPO đã chọn.</p>
      </Upload.Dragger>
      {importAnalysis?.errors?.length > 0 && <Alert style={{ marginTop: 12 }} type="error" showIcon message="File có lỗi" description={<ul>{importAnalysis.errors.map((error, index) => <li key={index}>{error}</li>)}</ul>} />}
      {importAnalysis && !importAnalysis.errors.length && <Alert style={{ marginTop: 12 }} type="success" showIcon message={`${importAnalysis.fileName}: ${importAnalysis.updates.length} dòng hợp lệ`} />}
    </Modal>
    <Modal title="Đính kèm Biên bản / Hình ảnh" open={fileModalVisible} onOk={saveAttachments} onCancel={() => setFileModalVisible(false)} okText="Lưu" cancelText="Hủy" destroyOnClose>
      <Typography.Text type="secondary">Chọn biên bản nghiệm thu hoặc hình ảnh cho dòng khai báo này.</Typography.Text>
      <Upload.Dragger
        multiple
        style={{ marginTop: 12 }}
        beforeUpload={(file) => {
          setTempFileList((prev) => [...prev, { uid: file.uid || String(Date.now() + Math.random()), name: file.name, size: file.size, type: file.type, originFileObj: file }]);
          return false;
        }}
        fileList={tempFileList}
        onRemove={(file) => setTempFileList((prev) => prev.filter((item) => item.uid !== file.uid))}
      >
        <p className="ant-upload-drag-icon"><InboxOutlined style={{ fontSize: 36, color: '#1677ff' }} /></p>
        <p className="ant-upload-text">Nhấp hoặc kéo thả file vào khu vực này</p>
        <p className="ant-upload-hint">Có thể đính kèm nhiều file.</p>
      </Upload.Dragger>
    </Modal>
  </Card>;
};

return ctx.render(<CreateDeclarationComponent />);
