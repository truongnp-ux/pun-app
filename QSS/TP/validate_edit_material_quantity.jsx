/**
 * Validate quantity edits on PUN_TP_QSS_Material_Declaration.
 *
 * Intended for a before-submit / validation RunJS action on the edit form.
 * Prevents the total material quantity for an order from falling below the
 * quantity already declared in PUN_TP_Construction_Declaration.
 */

const { antd } = ctx.libs;
const { message } = antd;

const MATERIAL_DECLARATION_COLLECTION = 'PUN_TP_QSS_Material_Declaration';
const PRODUCTION_DECLARATION_COLLECTION = 'PUN_TP_Construction_Declaration';
const MATERIAL_PAGE_SIZE = 1000;

const formatNumber = (value) => {
  if (value === null || value === undefined || value === '' || isNaN(Number(value))) {
    return '0';
  }
  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
};

const getRows = (response) => response?.data?.data || [];

const values = ctx.form?.getFieldsValue?.() || {};
const currentRecord = ctx.resource?.getData?.() || {};
const orderId = values.orderId ?? currentRecord.orderId;
const orderType = values.orderType ?? currentRecord.orderType;
const newQuantity = Number(values.quantity) || 0;
const oldQuantity = Number(currentRecord.quantity) || 0;
const currentCumulativeMaterialQuantity = Number(currentRecord.installedQuantity) || 0;

if (orderId == null || !orderType) {
  message.error('Không xác định được orderId/orderType để kiểm tra khai báo sản lượng.');
  ctx.exitAll();
}

const orderFilter = {
  $and: [
    { orderId: { $eq: orderId } },
    { orderType: { $eq: orderType } },
  ],
};

// Only enforce this rule when production declarations exist for this PO/order type.
const productionResponse = await ctx.request({
  url: `${PRODUCTION_DECLARATION_COLLECTION}:list`,
  method: 'get',
  params: {
    page: 1,
    pageSize: 1,
    fields: ['id', 'installedQuantity'],
    filter: JSON.stringify(orderFilter),
  },
});
const productionDeclaration = getRows(productionResponse)[0];

if (productionDeclaration) {
  const productionQuantity = Number(productionDeclaration.installedQuantity) || 0;
  // installedQuantity is the current cumulative total and already includes
  // this record's old quantity. Apply only this record's edit delta.
  const updatedMaterialQuantity = currentCumulativeMaterialQuantity + newQuantity - oldQuantity;

  if (updatedMaterialQuantity < productionQuantity) {
    const orderUnit = values.orderUnit ?? currentRecord.orderUnit ?? '';
    message.error(
      `Tổng số lượng vật tư sau khi chỉnh sửa (${formatNumber(updatedMaterialQuantity)} ${orderUnit}) `
      + `thấp hơn số lượng đã khai báo sản lượng (${formatNumber(productionQuantity)} ${orderUnit}).`
    );
    ctx.exitAll();
  }
}
