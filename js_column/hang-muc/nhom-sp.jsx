const { React } = ctx.libs;
const { useState, useEffect } = React;

const MATERIAL_DATA_COLLECTION = "MD_Material_SAP";
const PRODUCT_GROUP_COLLECTION = "PUN_Product_Groups";

function JsColumn() {
  const [record, setRecord] = useState(null);
  const [productGroup, setProductGroup] = useState(null);

  useEffect(() => {
    setRecord(ctx.record);
  }, [ctx.record]);

  useEffect(() => {
    if (!record) return;

    const loadProductGroup = async () => {
      try {
        setProductGroup(null);

        // MD_IPO → PUN_Material_Data
        if (record.sourceType === "MD_IPO" && !!record.idProductGroupIPO) {
          const productGroupId = record.idProductGroupIPO;

          if (!productGroupId) return;

          const response = await ctx.request({
            url: `${MATERIAL_DATA_COLLECTION}:get`,
            method: "get",
            params: {
              filterByTk: productGroupId,
            },
          });

          setProductGroup(response?.data?.data || null);
          return;
        }

        // Các source khác → PUN_Product_Groups
        const productGroupId = record.idProdGroup;

        if (!productGroupId) return;

        const response = await ctx.request({
          url: `${PRODUCT_GROUP_COLLECTION}:get`,
          method: "get",
          params: {
            filterByTk: productGroupId,
          },
        });

        setProductGroup(response?.data?.data || null);
      } catch (error) {
        console.error("Load product group error:", error);
        setProductGroup(null);
      }
    };

    loadProductGroup();
  }, [record]);

  const text =
    record?.sourceType === "MD_IPO" && !!record.idProductGroupIPO
      ? productGroup?.productHierarchyDesc
      : productGroup?.name;

  return <span style={{ textWrap: "auto" }}>{text || ""}</span>;
}

ctx.render(<JsColumn />);
