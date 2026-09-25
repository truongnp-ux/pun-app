const {
    React,
    antd,
    antdIcons,
} = ctx.libs;


// =========================================================
// ANT DESIGN
// =========================================================

const {
    InputNumber,
    Button,
    message,
    Popover,
    Flex,
    Form,
} = antd;


// =========================================================
// ICONS
// =========================================================

const {
    EditOutlined,
} = antdIcons;


// =========================================================
// CONFIG
// =========================================================

const MASTER_DATA_COLLECTION =
    'PUN_Master_Data_App';


// =========================================================
// TẠO ELEMENT HIỂN THỊ
// =========================================================

const result =
    document.createElement(
        'div'
    );


// =========================================================
// CSS CONTAINER
// =========================================================

result.style.width =
    '100%';

result.style.maxWidth =
    'none';

result.style.minHeight =
    '32px';

result.style.display =
    'flex';

result.style.alignItems =
    'center';

result.style.overflow =
    'visible';


// =========================================================
// LẤY RECORD HIỆN TẠI
// =========================================================

const currentRecord =
    ctx.record ||
    {};


// =========================================================
// LẤY RECORD ID
// =========================================================

const recordId =
    Number(
        currentRecord?.id
    );


// =========================================================
// LẤY PARENT ID
// =========================================================

const parentId =
    currentRecord?.parentId;


// =========================================================
// LẤY WEIGHT RATIO
//
// Database:
//
// 0.25 = 25%
// 0.5  = 50%
// 1    = 100%
// =========================================================

const currentWeightRatio =
    Number(
        currentRecord?.weightRatio
    ) ||
    0;


// =========================================================
// FORMAT PERCENTAGE
//
// 0.25   → 25%
// 0.1234 → 12.34%
// =========================================================

const formatPercentage =
    value => {

        const numericValue =
            Number(
                value
            ) ||
            0;


        const percentage =
            numericValue *
            100;


        return (
            percentage
                .toFixed(
                    2
                )
                .replace(
                    /\.?0+$/,
                    ''
                )
            +
            '%'
        );

    };


// =========================================================
// KIỂM TRA RECORD ID
// =========================================================

if (
    !recordId ||
    Number.isNaN(
        recordId
    )
) {

    ctx.render(
        result
    );

} else {

    // =====================================================
    // KIỂM TRA CÓ PARENT ID
    //
    // Chỉ record có parentId
    // mới được phép edit
    // =====================================================

    const hasParentId =
        parentId !== null &&
        parentId !== undefined &&
        parentId !== '';


    // =====================================================
    // COMPONENT
    // =====================================================

    const WeightRatioField =
        () => {

            // =================================================
            // FORM
            // =================================================

            const [
                form
            ] =
                Form.useForm();


            // =================================================
            // STATE:
            // POPOVER
            // =================================================

            const [
                popoverOpen,
                setPopoverOpen,
            ] =
                React.useState(
                    false
                );


            // =================================================
            // STATE:
            // SUBMITTING
            // =================================================

            const [
                isSubmitting,
                setIsSubmitting,
            ] =
                React.useState(
                    false
                );


            // =================================================
            // STATE:
            // HOVER
            // =================================================

            const [
                isHovered,
                setIsHovered,
            ] =
                React.useState(
                    false
                );


            // =================================================
            // FORMAT NUMBER
            // =================================================

            const formatNumber =
                value => {

                    return Number(
                        value
                    )
                        .toFixed(
                            2
                        )
                        .replace(
                            /\.?0+$/,
                            ''
                        );

                };


            // =================================================
            // HANDLE POPOVER OPEN CHANGE
            // =================================================

            const handlePopoverOpenChange =
                open => {

                    // =============================================
                    // KHÔNG CHO ĐÓNG POPOVER
                    // KHI ĐANG SUBMIT
                    // =============================================

                    if (
                        isSubmitting
                    ) {

                        return;

                    }


                    setPopoverOpen(
                        open
                    );


                    // =============================================
                    // KHI MỞ POPOVER
                    // SET GIÁ TRỊ HIỆN TẠI
                    // =============================================

                    if (
                        open
                    ) {

                        form.setFieldsValue({

                            weightRatio:
                                currentWeightRatio *
                                100,

                        });

                    }

                };


            // =================================================
            // VALIDATE WEIGHT RATIO
            // =================================================

            const validateWeightRatio =
                async (
                    newPercentage
                ) => {

                    // =============================================
                    // VALIDATE INPUT
                    // =============================================

                    const numericPercentage =
                        Number(
                            newPercentage
                        );


                    if (
                        newPercentage ===
                        null ||
                        newPercentage ===
                        undefined ||
                        newPercentage ===
                        ''
                    ) {

                        return {

                            valid:
                                false,

                            message:
                                'Vui lòng nhập tỷ trọng.',

                        };

                    }


                    if (
                        Number.isNaN(
                            numericPercentage
                        )
                    ) {

                        return {

                            valid:
                                false,

                            message:
                                'Tỷ trọng không hợp lệ.',

                        };

                    }


                    if (
                        numericPercentage <
                        0
                    ) {

                        return {

                            valid:
                                false,

                            message:
                                'Tỷ trọng không được nhỏ hơn 0%.',

                        };

                    }


                    if (
                        numericPercentage >
                        100
                    ) {

                        return {

                            valid:
                                false,

                            message:
                                'Tỷ trọng không được lớn hơn 100%.',

                        };

                    }


                    // =============================================
                    // LOAD CÁC RECORD CÙNG PARENT ID
                    // =============================================

                    const response =
                        await ctx.request({

                            url:
                                `${MASTER_DATA_COLLECTION}:list`,

                            method:
                                'get',

                            params: {

                                page:
                                    1,

                                pageSize:
                                    1000,

                                fields: [

                                    'id',

                                    'parentId',

                                    'weightRatio',

                                ],

                                filter:
                                    JSON.stringify({

                                        parentId: {

                                            $eq:
                                                parentId,

                                        },

                                    }),

                            },

                        });


                    const siblingRecords =
                        response?.data?.data ||
                        [];


                    // =============================================
                    // LOẠI TRỪ RECORD ĐANG EDIT
                    // =============================================

                    const otherRecords =
                        siblingRecords.filter(
                            item =>
                                Number(
                                    item?.id
                                ) !==
                                recordId
                        );


                    // =============================================
                    // KIỂM TRA TẤT CẢ RECORD KHÁC
                    // ĐÃ CÓ VALUE CHƯA
                    //
                    // Lưu ý:
                    // 0 vẫn được xem là CÓ VALUE
                    // =============================================

                    const allOtherRecordsHaveValue =
                        otherRecords.every(
                            item => {

                                const value =
                                    item?.weightRatio;


                                return (
                                    value !==
                                    null &&
                                    value !==
                                    undefined &&
                                    value !==
                                    ''
                                );

                            }
                        );


                    // =============================================
                    // CHUYỂN GIÁ TRỊ INPUT
                    //
                    // 25 → 0.25
                    // =============================================

                    const newWeightRatio =
                        numericPercentage /
                        100;


                    // =============================================
                    // TÍNH TỔNG CÁC RECORD KHÁC
                    // =============================================

                    const otherWeightRatioTotal =
                        otherRecords.reduce(

                            (
                                total,
                                item
                            ) => {

                                const itemWeightRatio =
                                    Number(
                                        item?.weightRatio
                                    ) ||
                                    0;


                                return (
                                    total +
                                    itemWeightRatio
                                );

                            },

                            0

                        );


                    // =============================================
                    // TỔNG SAU KHI EDIT
                    // =============================================

                    const totalWeightRatio =
                        otherWeightRatioTotal +
                        newWeightRatio;


                    // =============================================
                    // KIỂM TRA TỔNG > 100%
                    //
                    // Trường hợp này luôn không hợp lệ
                    // =============================================

                    if (
                        totalWeightRatio >
                        1
                    ) {

                        const remainingWeightRatio =
                            Math.max(

                                0,

                                1 -
                                otherWeightRatioTotal

                            );


                        return {

                            valid:
                                false,

                            type:
                                'EXCEED_TOTAL',

                            remainingPercentage:
                                remainingWeightRatio *
                                100,

                            totalPercentage:
                                totalWeightRatio *
                                100,

                        };

                    }


                    // =============================================
                    // NẾU TẤT CẢ RECORD KHÁC ĐỀU ĐÃ CÓ VALUE
                    //
                    // THÌ TỔNG BẮT BUỘC PHẢI = 100%
                    // =============================================

                    if (
                        allOtherRecordsHaveValue
                    ) {

                        const totalPercentage =
                            totalWeightRatio *
                            100;


                        // =============================================
                        // SO SÁNH VỚI SAI SỐ NHỎ
                        //
                        // Tránh lỗi floating point
                        // =============================================

                        const isTotal100 =
                            Math.abs(
                                totalPercentage -
                                100
                            ) <
                            0.000001;


                        if (
                            !isTotal100
                        ) {

                            return {

                                valid:
                                    false,

                                type:
                                    'TOTAL_NOT_100',

                                totalPercentage:
                                    totalPercentage,

                                remainingPercentage:
                                    (
                                        1 -
                                        totalWeightRatio
                                    ) *
                                    100,

                            };

                        }

                    }


                    // =============================================
                    // VALID
                    // =============================================

                    return {

                        valid:
                            true,

                        newWeightRatio,

                    };

                };


            // =================================================
            // SUBMIT
            // =================================================

            const handleSubmit =
                async () => {

                    try {

                        // =========================================
                        // VALIDATE ANT DESIGN FORM
                        // =========================================

                        const values =
                            await form.validateFields();


                        const inputPercentage =
                            values?.weightRatio;


                        setIsSubmitting(
                            true
                        );


                        // =========================================
                        // BUSINESS VALIDATION
                        // =========================================

                        const validation =
                            await validateWeightRatio(
                                inputPercentage
                            );


                        // =========================================
                        // VALIDATION FAILED
                        // =========================================

                        if (
                            !validation?.valid
                        ) {

                            // =====================================
                            // TỔNG > 100%
                            // =====================================

                            if (
                                validation?.type ===
                                'EXCEED_TOTAL'
                            ) {

                                const remainingText =
                                    formatNumber(
                                        validation.remainingPercentage
                                    );


                                message.error(

                                    `Tổng tỷ trọng đang vượt quá 100%. Tỷ trọng còn lại là ${remainingText}%`

                                );

                            }

                            // =====================================
                            // TẤT CẢ ĐÃ CÓ VALUE
                            // NHƯNG TỔNG != 100%
                            // =====================================

                            else if (
                                validation?.type ===
                                'TOTAL_NOT_100'
                            ) {

                                const totalText =
                                    formatNumber(
                                        validation.totalPercentage
                                    );


                                message.error(

                                    `Tổng tỷ trọng phải bằng 100%. Hiện tại là ${totalText}%.`

                                );

                            }

                            // =====================================
                            // VALIDATION KHÁC
                            // =====================================

                            else {

                                message.error(

                                    validation?.message ||
                                    'Tỷ trọng không hợp lệ.'

                                );

                            }


                            return;

                        }


                        // =========================================
                        // UPDATE RECORD
                        //
                        // Dùng filterByTk để xác định
                        // chính xác record cần update
                        // =========================================

                        await ctx.request({

                            url:
                                `${MASTER_DATA_COLLECTION}:update`,

                            method:
                                'post',

                            params: {

                                filterByTk:
                                    recordId,

                            },

                            data: {

                                weightRatio:
                                    validation.newWeightRatio,

                            },

                        });


                        // =========================================
                        // SUCCESS
                        // =========================================

                        message.success(
                            'Cập nhật tỷ trọng thành công.'
                        );


                        // =========================================
                        // ĐÓNG POPOVER
                        // =========================================

                        setPopoverOpen(
                            false
                        );


                        // =========================================
                        // REFRESH RESOURCE
                        // =========================================

                        if (
                            ctx.resource &&
                            typeof ctx.resource.refresh ===
                            'function'
                        ) {

                            await ctx.resource.refresh();

                        }


                        // =========================================
                        // REFRESH CONTEXT
                        // =========================================

                        if (
                            typeof ctx.refresh ===
                            'function'
                        ) {

                            await ctx.refresh();

                        }

                    } catch (
                    error
                    ) {

                        // =========================================
                        // LỖI VALIDATE FORM
                        // =========================================

                        if (
                            error?.errorFields
                        ) {

                            return;

                        }


                        console.error(
                            'Update weight ratio error:',
                            error
                        );


                        message.error(
                            'Không thể cập nhật tỷ trọng.'
                        );

                    } finally {

                        setIsSubmitting(
                            false
                        );

                    }

                };


            // =================================================
            // CANCEL
            // =================================================

            const handleCancel =
                () => {

                    // =============================================
                    // RESET FORM
                    // =============================================

                    form.setFieldsValue({

                        weightRatio:
                            currentWeightRatio *
                            100,

                    });


                    // =============================================
                    // CLOSE POPOVER
                    // =============================================

                    setPopoverOpen(
                        false
                    );

                };


            // =================================================
            // POPOVER CONTENT
            // =================================================

            const popoverContent = (

                <div
                    style={{

                        width:
                            '360px',

                    }}
                >

                    <Form
                        form={
                            form
                        }
                        layout="vertical"
                    >

                        {/* =====================================
                            TỶ TRỌNG INPUT
                        ====================================== */}

                        <Form.Item

                            name="weightRatio"

                            style={{

                                marginBottom:
                                    '16px',

                            }}

                            rules={[

                                {

                                    required:
                                        true,

                                    message:
                                        'Vui lòng nhập tỷ trọng.',

                                },

                                {

                                    validator:
                                        (
                                            _,
                                            value
                                        ) => {

                                            if (
                                                value ===
                                                null ||
                                                value ===
                                                undefined
                                            ) {

                                                return Promise.resolve();

                                            }


                                            const numericValue =
                                                Number(
                                                    value
                                                );


                                            if (
                                                numericValue <
                                                0
                                            ) {

                                                return Promise.reject(

                                                    new Error(

                                                        'Tỷ trọng không được nhỏ hơn 0%.'

                                                    )

                                                );

                                            }


                                            if (
                                                numericValue >
                                                100
                                            ) {

                                                return Promise.reject(

                                                    new Error(

                                                        'Tỷ trọng không được lớn hơn 100%.'

                                                    )

                                                );

                                            }


                                            return Promise.resolve();

                                        },

                                },

                            ]}
                        >

                            <InputNumber

                                autoFocus

                                min={
                                    0
                                }

                                max={
                                    100
                                }

                                step={
                                    1
                                }

                                addonAfter="%"

                                style={{

                                    width:
                                        '100%',

                                }}

                            />

                        </Form.Item>


                        {/* =====================================
                            BUTTONS
                        ====================================== */}

                        <Flex
                            justify="flex-end"
                            gap={
                                8
                            }
                        >

                            <Button

                                onClick={
                                    handleCancel
                                }

                                disabled={
                                    isSubmitting
                                }

                            >

                                Cancel

                            </Button>


                            <Button

                                type="primary"

                                onClick={
                                    handleSubmit
                                }

                                loading={
                                    isSubmitting
                                }

                            >

                                Submit

                            </Button>

                        </Flex>

                    </Form>

                </div>

            );


            // =================================================
            // RECORD KHÔNG CÓ PARENT ID
            //
            // CHỈ HIỂN THỊ TỶ TRỌNG
            // =================================================

            if (
                !hasParentId
            ) {

                return (

                    <div
                        style={{

                            width:
                                '100%',

                            minHeight:
                                '32px',

                            display:
                                'flex',

                            alignItems:
                                'center',

                        }}
                    >

                        {
                            formatPercentage(
                                currentWeightRatio
                            )
                        }

                    </div>

                );

            }


            // =================================================
            // RECORD CÓ PARENT ID
            //
            // ICON EDIT CHỈ HIỆN KHI HOVER
            // =================================================

            return (

                <div

                    style={{

                        minHeight:
                            '40px',

                        lineHeight:
                            '56px',

                        backgroundColor:
                            isHovered
                                ? 'rgba(24, 144, 255, 0.1)'
                                : 'transparent',

                        position:
                            'absolute',

                        top:
                            '0px',

                        left:
                            '0px',

                        height:
                            '100%',

                        width:
                            '100%',

                        padding:
                            '0 10px',

                    }}

                    onMouseEnter={
                        () =>
                            setIsHovered(
                                true
                            )
                    }

                    onMouseLeave={
                        () =>
                            setIsHovered(
                                false
                            )
                    }

                >

                    <Flex
                        align="center"
                        justify="space-between"
                        gap={
                            8
                        }
                    >

                        {/* =====================================
                            HIỂN THỊ TỶ TRỌNG
                        ====================================== */}

                        <span>

                            {
                                formatPercentage(
                                    currentWeightRatio
                                )
                            }

                        </span>


                        {/* =====================================
                            EDIT ICON
                            
                            CHỈ HIỆN KHI HOVER
                        ====================================== */}

                        {
                            isHovered && (

                                <Popover

                                    content={
                                        popoverContent
                                    }

                                    trigger="click"

                                    open={
                                        popoverOpen
                                    }

                                    onOpenChange={
                                        handlePopoverOpenChange
                                    }

                                    placement="bottomLeft"

                                    destroyTooltipOnHide

                                >

                                    <EditOutlined

                                        style={{

                                            cursor:
                                                'pointer',

                                            color:
                                                '#1677ff',

                                        }}

                                    />

                                </Popover>

                            )
                        }

                    </Flex>

                </div>

            );

        };


    // =====================================================
    // RENDER COMPONENT
    // =====================================================

    ctx.render(

        <WeightRatioField />,

        result

    );

}


// =========================================================
// RENDER
// =========================================================

ctx.render(
    result
);