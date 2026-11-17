const { React, antd } = ctx.libs;

// =========================================================
// ANT DESIGN
// =========================================================

const { Tag } = antd;

// =========================================================
// CONFIG
// =========================================================

const DECLARATION_COLLECTION = "PUN_Construction_Declaration";

// =========================================================
// PROCESS TYPE
// =========================================================

// Mộc
const PROCESS_TYPE_MOC = 1;

// PU
const PROCESS_TYPE_PU = 2;

// PK
const PROCESS_TYPE_PK = 3;

// Đá
// const PROCESS_TYPE_DA = 4;
//
// Không sử dụng trong tính tiến độ.

// =========================================================
// TRỌNG SỐ
// =========================================================

// Giao mặt bằng
const WEIGHT_SITE_HANDOVER = 0.05;

// Giao hàng
const WEIGHT_DELIVERY = 0.1;

// Mộc
const WEIGHT_MOC = 0.7;

// PU
const WEIGHT_PU = 0.1;

// PK
const WEIGHT_PK = 0.05;

// =========================================================
// TẠO ELEMENT HIỂN THỊ
// =========================================================

const result = document.createElement("div");

// =========================================================
// CSS CONTAINER
// =========================================================

result.style.width = "100%";

result.style.maxWidth = "none";

result.style.whiteSpace = "normal";

result.style.wordBreak = "break-word";

result.style.overflowWrap = "anywhere";

result.style.overflow = "visible";

result.style.textOverflow = "clip";

result.style.lineHeight = "1.6";

result.style.height = "auto";

result.style.minHeight = "auto";

result.style.display = "flex";

result.style.flexWrap = "wrap";

result.style.gap = "4px";

result.style.alignItems = "center";

// =========================================================
// LẤY RECORD ID HIỆN TẠI
// =========================================================

const recordId = Number(ctx.record?.id);

// =========================================================
// RENDER TIẾN ĐỘ
// =========================================================

const renderProgress = (completionPercent) => {
  result.innerHTML = "";

  ctx.render(
    <Tag color={completionPercent === 100 ? "green" : "blue"}>
      {`${completionPercent}%`}
    </Tag>,

    result,
  );
};

// =========================================================
// KIỂM TRA RECORD ID
// =========================================================

if (!recordId || Number.isNaN(recordId)) {
  renderProgress(0);
} else {
  try {
    // =================================================
    // LOAD KHAI BÁO THI CÔNG
    //
    // Chỉ kiểm tra 3 công đoạn:
    //
    // 1 = Mộc
    // 2 = PU
    // 3 = PK
    //
    // Không sử dụng:
    // 4 = Đá
    //
    // Giao mặt bằng và Giao hàng không phải
    // process type.
    // =================================================

    const response = await ctx.request({
      url: `${DECLARATION_COLLECTION}:list`,

      method: "get",

      params: {
        page: 1,

        pageSize: 1000,

        fields: ["id", "parentId"],

        appends: ["masterDataApp"],

        filter: JSON.stringify({
          $and: [
            // =================================
            // Chỉ lấy khai báo thuộc record
            // hiện tại
            // =================================

            {
              parentId: {
                $eq: recordId,
              },
            },

            // =================================
            // Chỉ lấy 3 công đoạn:
            //
            // Mộc = 1
            // PU  = 2
            // PK  = 3
            // =================================

            {
              "masterDataApp.idProcessType": {
                $in: [PROCESS_TYPE_MOC, PROCESS_TYPE_PU, PROCESS_TYPE_PK],
              },
            },
          ],
        }),
      },
    });

    // =================================================
    // DANH SÁCH KHAI BÁO
    // =================================================

    const declarations = response?.data?.data || [];

    // =================================================
    // TRẠNG THÁI CỦA 3 CÔNG ĐOẠN
    // =================================================

    let hasMoc = false;

    let hasPU = false;

    let hasPK = false;

    // =================================================
    // DUYỆT DANH SÁCH KHAI BÁO
    // =================================================

    if (Array.isArray(declarations)) {
      declarations.forEach((declaration) => {
        const processTypeId = Number(declaration?.masterDataApp?.idProcessType);

        // =====================================
        // MỘC
        // =====================================

        if (processTypeId === PROCESS_TYPE_MOC) {
          hasMoc = true;
        }

        // =====================================
        // PU
        // =====================================

        if (processTypeId === PROCESS_TYPE_PU) {
          hasPU = true;
        }

        // =====================================
        // PK
        // =====================================

        if (processTypeId === PROCESS_TYPE_PK) {
          hasPK = true;
        }
      });
    }

    // =================================================
    // KIỂM TRA ĐÃ CÓ CÔNG ĐOẠN NÀO CHƯA
    //
    // Chỉ cần có ít nhất một trong:
    //
    // Mộc / PU / PK
    //
    // thì:
    //
    // Giao mặt bằng = 100%
    // Giao hàng     = 100%
    //
    // Nếu chưa có công đoạn nào:
    //
    // Giao mặt bằng = 0%
    // Giao hàng     = 0%
    // =================================================

    const hasAnyConstructionProcess = hasMoc || hasPU || hasPK;

    // =================================================
    // GIAO MẶT BẰNG
    //
    // Có ít nhất 1 công đoạn:
    // => 100%
    //
    // Không có:
    // => 0%
    // =================================================

    const siteHandoverPercent = hasAnyConstructionProcess ? 100 : 0;

    // =================================================
    // GIAO HÀNG
    //
    // Có ít nhất 1 công đoạn:
    // => 100%
    //
    // Không có:
    // => 0%
    // =================================================

    const deliveryPercent = hasAnyConstructionProcess ? 100 : 0;

    // =================================================
    // MỘC
    // =================================================

    const mocPercent = hasMoc ? 100 : 0;

    // =================================================
    // PU
    // =================================================

    const puPercent = hasPU ? 100 : 0;

    // =================================================
    // PK
    // =================================================

    const pkPercent = hasPK ? 100 : 0;

    // =================================================
    // TÍNH TIẾN ĐỘ TỔNG
    //
    // Công thức:
    //
    // Giao mặt bằng × 5%
    // + Giao hàng × 10%
    // + Mộc × 70%
    // + PU × 10%
    // + PK × 5%
    //
    // =================================================

    const completionPercent = Math.round(
      siteHandoverPercent * WEIGHT_SITE_HANDOVER +
        deliveryPercent * WEIGHT_DELIVERY +
        mocPercent * WEIGHT_MOC +
        puPercent * WEIGHT_PU +
        pkPercent * WEIGHT_PK,
    );

    // =================================================
    // RENDER
    // =================================================

    renderProgress(completionPercent);
  } catch (error) {
    console.error("Load total construction progress error:", error);

    // =================================================
    // NẾU CÓ LỖI => 0%
    // =================================================

    renderProgress(0);
  }
}

// =========================================================
// RENDER
// =========================================================

ctx.render(result);
