const { React, antd, antdIcons } = ctx.libs;
const { useState, useEffect, useRef } = React;
const { Table, Select, Input, Button, Flex, Typography, Alert, message, Card } =
  antd;
const { SearchOutlined, SaveOutlined } = antdIcons;

const MASTER_DATA_COLLECTION = "PUN_Master_Data_App";
const PROJECT_COLLECTION = "PUN_Projects";
const PRODUCT_GROUP_COLLECTION = "PUN_Product_Groups";
const MATERIAL_DATA_COLLECTION = "MD_Material_SAP";
const PAGE_SIZE = 20;

// Tải đủ các trang lựa chọn và bỏ kết quả cũ khi đổi từ khóa.
function useOptions(collection, fields, searchFields, keyword, getLabel) {
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(
      async () => {
        try {
          const results = new Map();
          const search = keyword.trim();
          for (let page = 1; ; page += 1) {
            const response = await ctx.request({
              url: `${collection}:list`,
              method: "get",
              params: {
                page,
                pageSize: 200,
                fields,
                sort: ["id"],
                filter: search
                  ? {
                      $or: searchFields.map((field) => ({
                        [field]: { $includes: search },
                      })),
                    }
                  : {},
              },
            });
            if (cancelled) return;
            const rows = response?.data?.data || [];
            rows.forEach((row) =>
              results.set(row.id, { value: row.id, label: getLabel(row) }),
            );
            const count = response?.data?.meta?.count;
            if (rows.length < 200 || (count != null && page * 200 >= count))
              break;
          }
          setOptions([...results.values()]);
        } catch (error) {
          if (!cancelled) {
            console.error("Load options error:", error);
            message.error(
              "Không thể tải danh sách lựa chọn. Vui lòng thử lại.",
            );
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
      },
      keyword.trim() ? 500 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [collection, keyword]);
  return [options, loading];
}

function BulkProductGroupApp() {
  const [project, setProject] = useState(undefined);
  const [projectSearch, setProjectSearch] = useState("");
  const [group, setGroup] = useState(undefined);
  const [groupSearch, setGroupSearch] = useState("");
  const [keyword, setKeyword] = useState("");
  const [query, setQuery] = useState({ projectId: null, keyword: "", page: 1 });
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [failure, setFailure] = useState("");
  const savingRef = useRef(false);

  const [projects, loadingProjects] = useOptions(
    PROJECT_COLLECTION,
    ["id", "Project_definition", "Name"],
    ["Project_definition", "Name"],
    projectSearch,
    (row) => [row.Project_definition, row.Name].filter(Boolean).join(" - "),
  );
  const [groups, loadingGroups] = useOptions(
    PRODUCT_GROUP_COLLECTION,
    ["id", "name"],
    ["name"],
    groupSearch,
    (row) => row.name || String(row.id),
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery((previous) =>
        previous.keyword === keyword.trim()
          ? previous
          : { ...previous, keyword: keyword.trim(), page: 1 },
      );
    }, 500);
    return () => clearTimeout(timer);
  }, [keyword]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const filter = { parentId: { $empty: true } };
    if (query.projectId != null) filter.idProject = { $eq: query.projectId };
    if (query.keyword) {
      filter.$or = ["itemName", "itemCode", "boqCode"].map((field) => ({
        [field]: { $includes: query.keyword },
      }));
    }
    (async () => {
      try {
        const response = await ctx.request({
          url: `${MASTER_DATA_COLLECTION}:list`,
          method: "get",
          params: {
            page: query.page,
            pageSize: PAGE_SIZE,
            sort: ["-id"],
            filter,
            fields: [
              "id",
              "parentId",
              "idProject",
              "itemName",
              "itemCode",
              "boqCode",
              "idProdGroup",
              "idProductGroupIPO",
            ],
            appends: ["project"],
          },
        });
        if (cancelled) return;
        const records = response?.data?.data || [];
        const groupIds = [
          ...new Set(
            records
              .filter((row) => row.idProdGroup != null)
              .map((row) => row.idProdGroup),
          ),
        ];
        const materialIds = [
          ...new Set(
            records
              .filter(
                (row) =>
                  row.idProdGroup == null && row.idProductGroupIPO != null,
              )
              .map((row) => row.idProductGroupIPO),
          ),
        ];
        const loadNames = async (collection, ids, nameField) => {
          if (!ids.length) return new Map();
          const result = await ctx.request({
            url: `${collection}:list`,
            method: "get",
            params: {
              page: 1,
              pageSize: ids.length,
              fields: ["id", nameField],
              filter: { id: { $in: ids } },
            },
          });
          return new Map(
            (result?.data?.data || []).map((item) => [
              String(item.id),
              item[nameField],
            ]),
          );
        };
        const [groupNames, materialNames] = await Promise.all([
          loadNames(PRODUCT_GROUP_COLLECTION, groupIds, "name"),
          loadNames(
            MATERIAL_DATA_COLLECTION,
            materialIds,
            "productHierarchyDesc",
          ),
        ]);
        if (cancelled) return;
        setRows(
          records.map((row) => ({
            ...row,
            currentGroupName:
              row.idProdGroup != null
                ? groupNames.get(String(row.idProdGroup)) ||
                  `ID: ${row.idProdGroup}`
                : materialNames.get(String(row.idProductGroupIPO)) || "-",
          })),
        );
        setTotal(
          Number(
            response?.data?.meta?.count ??
              response?.data?.meta?.total ??
              records.length,
          ),
        );
      } catch (error) {
        if (!cancelled) {
          setRows([]);
          setTotal(0);
          message.error("Không thể tải danh sách hạng mục.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [query]);

  const handleUpdate = async () => {
    if (savingRef.current || !selectedKeys.length || group?.value == null)
      return;
    savingRef.current = true;
    setSaving(true);
    setFailure("");
    setProgress(0);
    const ids = [...selectedKeys];
    const idProdGroup = group.value;
    const failedIds = [];
    try {
      for (let index = 0; index < ids.length; index += 1) {
        try {
          await ctx.request({
            url: `${MASTER_DATA_COLLECTION}:update`,
            method: "post",
            params: { filterByTk: ids[index] },
            data: { idProdGroup },
          });
          setRows((previous) =>
            previous.map((row) =>
              String(row.id) === String(ids[index])
                ? { ...row, idProdGroup, currentGroupName: group.label }
                : row,
            ),
          );
        } catch (error) {
          console.error("Update product group error:", ids[index], error);
          failedIds.push(ids[index]);
        }
        setProgress(index + 1);
      }
      setSelectedKeys(failedIds);
      if (failedIds.length) {
        setFailure(
          `Đã cập nhật ${ids.length - failedIds.length}/${ids.length} hạng mục. Còn ${failedIds.length} hạng mục lỗi được giữ lại để thử lại.`,
        );
        return;
      }
      message.success(`Đã cập nhật nhóm sản phẩm cho ${ids.length} hạng mục.`);
      try {
        if (typeof ctx.resource?.refresh === "function")
          await ctx.resource.refresh();
      } catch (error) {
        console.error("Refresh table error:", error);
      }
      ctx.view.close();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const columns = [
    {
      title: "Hạng mục",
      key: "item",
      width: 320,
      render: (_, row) => (
        <Flex vertical>
          <Typography.Text>{row.itemName || "-"}</Typography.Text>
          <Typography.Text type="secondary">
            CODE: {row.itemCode || "-"}
          </Typography.Text>
        </Flex>
      ),
    },
    {
      title: "Dự án",
      key: "project",
      width: 260,
      render: (_, row) => (
        <Flex vertical>
          <Typography.Text>{row.project?.Name || "-"}</Typography.Text>
          <Typography.Text type="secondary">
            CODE: {row.project?.Project_definition || "-"}
          </Typography.Text>
        </Flex>
      ),
    },
    { title: "Mã BOQ", dataIndex: "boqCode", width: 160 },
    {
      title: "Nhóm sản phẩm hiện tại",
      dataIndex: "currentGroupName",
      key: "currentGroupName",
      width: 240,
      render: (value) => (
        <Typography.Text
          style={{ whiteSpace: "normal", overflowWrap: "anywhere" }}
        >
          {value || "-"}
        </Typography.Text>
      ),
    },
  ];

  return (
    <Flex vertical gap={12}>
      <Card
        size="small"
        title={
          <Flex vertical>
            <Typography.Title level={5} style={{ marginBottom: 0 }}>
              Chọn hạng mục
            </Typography.Title>
            <Typography.Text type="secondary" style={{ fontWeight: "normal" }}>
              Chọn hạng mục và nhóm sản phẩm mới để thực hiện cập nhật
            </Typography.Text>
          </Flex>
        }
        extra={
          <Flex align="center" gap={8}>
            <Typography.Text strong>Nhóm SP mới</Typography.Text>
            <Select
              aria-label="Nhóm sản phẩm mới"
              labelInValue
              value={group}
              showSearch
              allowClear
              filterOption={false}
              popupMatchSelectWidth={400}
              style={{ width: 300, margin: "12px 0" }}
              placeholder="Chọn nhóm sản phẩm"
              options={groups}
              loading={loadingGroups}
              disabled={saving}
              onSearch={setGroupSearch}
              onChange={(option) => {
                setGroup(option);
                setGroupSearch("");
              }}
            />
          </Flex>
        }
      >
        <Flex gap={8} justify="space-between">
          <Flex gap={8} align="center" style={{ flex: 1 }}>
            <Select
              aria-label="Lọc theo dự án"
              labelInValue
              value={project}
              placeholder="Tất cả dự án"
              allowClear
              showSearch
              filterOption={false}
              popupMatchSelectWidth={400}
              style={{ flex: "1 1 300px", minWidth: 0, maxWidth: 300 }}
              disabled={saving}
              options={projects}
              loading={loadingProjects}
              onSearch={setProjectSearch}
              onChange={(option) => {
                setProject(option);
                setProjectSearch("");
                setQuery({
                  projectId: option?.value ?? null,
                  keyword: keyword.trim(),
                  page: 1,
                });
              }}
            />
            <Input
              aria-label="Tìm hạng mục"
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Tìm tên, mã hạng mục hoặc mã BOQ"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              disabled={saving}
              style={{ flex: "2 1 300px", minWidth: 0, maxWidth: 300 }}
            />
          </Flex>
          <Flex justify="flex-end" align="center" gap={8}>
            <Typography.Text type="secondary">
              Đã chọn {selectedKeys.length}
            </Typography.Text>
            <Button
              danger
              disabled={saving || !selectedKeys.length}
              onClick={() => setSelectedKeys([])}
            >
              Bỏ chọn
            </Button>
          </Flex>
        </Flex>
      </Card>

      <Table
        rowKey="id"
        size="small"
        columns={columns}
        dataSource={rows}
        loading={loading}
        scroll={{ x: 980, y: 320 }}
        bordered
        rowSelection={{
          selectedRowKeys: selectedKeys,
          preserveSelectedRowKeys: true,
          onChange: (keys) => {
            if (!savingRef.current) setSelectedKeys(keys);
          },
          getCheckboxProps: () => ({ disabled: saving }),
        }}
        pagination={{
          current: query.page,
          pageSize: PAGE_SIZE,
          total,
          showSizeChanger: false,
          disabled: saving,
          showTotal: (count) => `${count} hạng mục`,
          onChange: (page) => setQuery((previous) => ({ ...previous, page })),
        }}
      />
      {failure && <Alert type="error" showIcon message={failure} />}
      <Flex justify="space-between" align="center" gap={12} wrap="wrap">
        <Typography.Text type="secondary" aria-live="polite">
          {saving
            ? `Đang cập nhật: ${progress}/${selectedKeys.length}`
            : `Áp dụng nhóm đã chọn cho ${selectedKeys.length} hạng mục.`}
        </Typography.Text>
        <Button
          type="primary"
          icon={<SaveOutlined />}
          loading={saving}
          disabled={!selectedKeys.length || group?.value == null}
          onClick={handleUpdate}
        >
          Cập nhật
        </Button>
      </Flex>
    </Flex>
  );
}

ctx.render(<BulkProductGroupApp />);
