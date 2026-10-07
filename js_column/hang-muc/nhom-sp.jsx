const { React, antd, antdIcons } = ctx.libs;
const { useState, useEffect, useRef } = React;
const { Button, Form, Popover, Select, message } = antd;
const { EditOutlined, ReloadOutlined, SaveOutlined } = antdIcons;

const MASTER_DATA_COLLECTION = "PUN_Master_Data_App";
const MATERIAL_DATA_COLLECTION = "MD_Material_SAP";
const PRODUCT_GROUP_COLLECTION = "PUN_Product_Groups";

function JsColumn() {
  const [record, setRecord] = useState(ctx.record);
  const [productGroup, setProductGroup] = useState(null);
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState(undefined);
  const savingRef = useRef(false);

  useEffect(() => {
    setRecord(ctx.record);
    setOpen(false);
  }, [ctx.record]);

  useEffect(() => {
    let cancelled = false;
    setProductGroup(null);
    if (!record) return;

    const loadProductGroup = async () => {
      const hasProductGroup = record.idProdGroup != null;
      const productGroupId = hasProductGroup
        ? record.idProdGroup
        : record.idProductGroupIPO;
      if (productGroupId == null) return;

      try {
        const response = await ctx.request({
          url: `${hasProductGroup ? PRODUCT_GROUP_COLLECTION : MATERIAL_DATA_COLLECTION}:get`,
          method: "get",
          params: { filterByTk: productGroupId },
        });
        if (!cancelled) setProductGroup(response?.data?.data || null);
      } catch (error) {
        if (!cancelled) {
          console.error("Load product group error:", error);
          setProductGroup(null);
        }
      }
    };

    loadProductGroup();
    return () => {
      cancelled = true;
    };
  }, [record]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setOptions([]);

    const loadOptions = async () => {
      try {
        const groups = [];
        const pageSize = 200;
        let page = 1;
        while (true) {
          const response = await ctx.request({
            url: `${PRODUCT_GROUP_COLLECTION}:list`,
            method: "get",
            params: {
              fields: ["id", "name"],
              sort: ["id"],
              page,
              pageSize,
              filter: search.trim()
                ? { name: { $includes: search.trim() } }
                : {},
            },
          });
          if (cancelled) return;
          const rows = response?.data?.data || [];
          groups.push(...rows);
          const count = response?.data?.meta?.count;
          if (
            rows.length < pageSize ||
            (count != null && groups.length >= count)
          )
            break;
          page += 1;
        }
        setOptions(
          groups.map((group) => ({ value: group.id, label: group.name })),
        );
      } catch (error) {
        if (!cancelled) {
          console.error("Load product group options error:", error);
          message.error("Không thể tải danh sách nhóm sản phẩm.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    const timer = setTimeout(loadOptions, search ? 300 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, search]);

  const saveProductGroup = async (idProdGroup) => {
    if (savingRef.current || record?.parentId !== null || record?.id == null)
      return;
    savingRef.current = true;
    setSaving(true);
    try {
      await ctx.request({
        url: `${MASTER_DATA_COLLECTION}:update`,
        method: "post",
        params: { filterByTk: record.id },
        data: { idProdGroup },
      });
      setRecord((previous) => ({ ...previous, idProdGroup }));
      setOpen(false);
      message.success("Cập nhật nhóm sản phẩm thành công.");
      try {
        if (ctx.resource && typeof ctx.resource.refresh === "function") {
          await ctx.resource.refresh();
        }
      } catch (error) {
        console.error("Refresh table error:", error);
        message.warning("Đã lưu nhóm sản phẩm nhưng chưa tải lại được bảng.");
      }
    } catch (error) {
      console.error("Update product group error:", error);
      message.error("Không thể cập nhật nhóm sản phẩm.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const text =
    record?.idProdGroup != null
      ? productGroup?.name
      : productGroup?.productHierarchyDesc;

  return (
    <span style={{ textWrap: "auto" }}>
      {text || ""}
      {record?.parentId === null && (
        <Popover
          trigger="click"
          open={open}
          onOpenChange={(nextOpen) => {
            if (!saving) {
              setSearch("");
              if (nextOpen) {
                setSelectedGroup(
                  record?.idProdGroup != null
                    ? {
                        value: record.idProdGroup,
                        label: productGroup?.name ?? record.idProdGroup,
                      }
                    : undefined,
                );
              }
              setOpen(nextOpen);
            }
          }}
          title="Cập nhật nhóm sản phẩm"
          content={
            <div onClick={(event) => event.stopPropagation()}>
              <Form layout="vertical" style={{ width: 280 }}>
                <Form.Item label="" style={{ marginBottom: 0 }}>
                  <Select
                    showSearch
                    filterOption={false}
                    searchValue={search}
                    onSearch={setSearch}
                    placeholder="Chọn nhóm sản phẩm"
                    style={{ width: "100%" }}
                    labelInValue
                    value={selectedGroup}
                    options={options}
                    loading={loading || saving}
                    disabled={saving}
                    notFoundContent={
                      loading ? "Đang tải..." : "Không tìm thấy nhóm sản phẩm"
                    }
                    onChange={setSelectedGroup}
                  />
                </Form.Item>
                {hasProductGroup && (
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "flex-end",
                      gap: 8,
                      marginTop: 12,
                    }}
                  >
                    <Button
                      disabled={saving}
                      icon={<ReloadOutlined />}
                      onClick={() => saveProductGroup(null)}
                    >
                      Đặt lại nhóm mặc định
                    </Button>
                    <Button
                      type="primary"
                      loading={saving}
                      icon={<SaveOutlined />}
                      disabled={saving || selectedGroup?.value == null}
                      onClick={() => saveProductGroup(selectedGroup.value)}
                    >
                      Lưu
                    </Button>
                  </div>
                )}
              </Form>
            </div>
          }
        >
          <Button
            type="link"
            size="small"
            aria-label="Chỉnh sửa nhóm sản phẩm"
            icon={<EditOutlined />}
            loading={saving}
            onClick={(event) => event.stopPropagation()}
          />
        </Popover>
      )}
    </span>
  );
}

ctx.render(<JsColumn />);
