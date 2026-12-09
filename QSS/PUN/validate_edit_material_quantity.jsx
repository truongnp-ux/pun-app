/**
 * Validate quantity edits on PUN_QSS_Material_Declaration.
 *
 * Intended for a before-submit / validation RunJS action on the edit form.
 * Prevents the total material quantity for an order from falling below the
 * quantity already declared for the same material in PUN_Master_Data_App.
 */

const { antd } = ctx.libs;
const { message } = antd;

const MASTER_DATA_APP_COLLECTION = 'PUN_Master_Data_App';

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
const newQuantity = Number(values.quantity) || 0;
const oldQuantity = Number(currentRecord.quantity) || 0;
const currentCumulativeMaterialQuantity = Number(currentRecord.installedQuantity) || 0;
const itemCode = currentRecord?.declarationItem?.ipo?.ID_Material;

if (!itemCode) {
  message.error('Không xác định được mã thành phẩm để kiểm tra khai báo sản lượng.');
  ctx.exitAll();
}

// Kiểm tra sản lượng lũy kế theo mã thành phẩm.
const productionResponse = await ctx.request({
  url: `${MASTER_DATA_APP_COLLECTION}:list`,
  method: 'get',
  params: {
    page: 1,
    pageSize: 1,
    fields: ['id', 'itemCode', 'installedQuantityV2'],
    filter: JSON.stringify({ itemCode: { $eq: itemCode } }),
  },
});
const masterDataApp = getRows(productionResponse)[0];

if (masterDataApp) {
  const productionQuantity = Number(masterDataApp.installedQuantityV2) || 0;
  // installedQuantity is the current cumulative total and already includes
  // this record's old quantity. Apply only this record's edit delta.
  const updatedMaterialQuantity = currentCumulativeMaterialQuantity + newQuantity - oldQuantity;

  if (updatedMaterialQuantity < productionQuantity) {
    const unit = values.unit ?? currentRecord.unit ?? '';
    message.error(
      `Tổng số lượng vật tư sau khi chỉnh sửa (${formatNumber(updatedMaterialQuantity)} ${unit}) `
      + `thấp hơn số lượng đã phân bổ sản lượng (${formatNumber(productionQuantity)} ${unit}).`
    );
    ctx.exitAll();
  }
}
