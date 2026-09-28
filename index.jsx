const {
    React,
    antd,
} = ctx.libs;


// =========================================================
// ANT DESIGN
// =========================================================

const {
    Tag,
} = antd;


// =========================================================
// CONFIG
// =========================================================

const PARTICIPANT_COLLECTION =
    'PUN_Execution_Plan_Participants';


const EMPLOYEE_COLLECTION =
    'PUN_Employees';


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

result.style.whiteSpace =
    'normal';

result.style.wordBreak =
    'break-word';

result.style.overflowWrap =
    'anywhere';

result.style.overflow =
    'visible';

result.style.textOverflow =
    'clip';

result.style.lineHeight =
    '1.6';

result.style.height =
    'auto';

result.style.minHeight =
    'auto';

result.style.display =
    'flex';

result.style.flexWrap =
    'wrap';

result.style.gap =
    '4px';

result.style.alignItems =
    'center';
const formatCurrency = (
    value
) => {

    if (
        value === null ||
        value === undefined ||
        value === ''
    ) {

        return '';

    }

    const number = value;

    return number.toLocaleString(
        'en-US',
        {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
        }
    );

};

// =========================================================
// LẤY EXECUTION PLAN ITEM ID
// TỪ RECORD HIỆN TẠI
// =========================================================

const executionPlanItemId =
    Number(
        ctx.record?.id
    );


// =========================================================
// KIỂM TRA EXECUTION PLAN ITEM ID
// =========================================================

if (
    !executionPlanItemId ||
    Number.isNaN(
        executionPlanItemId
    )
) {

    ctx.render(
        result
    );

} else {

    try {

        // =================================================
        // LOAD DANH SÁCH NHÂN VIÊN THAM GIA
        //
        // PUN_Execution_Plan_Participants
        //
        // idExecutionPlanItem = record.id
        // =================================================

        const participantResponse =
            await ctx.request({

                url:
                    `${PARTICIPANT_COLLECTION}:list`,

                method:
                    'get',

                params: {

                    page:
                        1,

                    pageSize:
                        1000,

                    fields: [

                        'id',

                        'idEmployee',

                        'idExecutionPlanItem',
                        'actualTotalAmount'

                    ],

                    filter:
                        JSON.stringify({

                            idExecutionPlanItem: {

                                $eq:
                                    executionPlanItemId,

                            },

                        }),

                },

            });


        const participants =
            participantResponse?.data?.data ||
            [];


        // =================================================
        // KHÔNG CÓ NHÂN VIÊN
        // =================================================

        if (
            !Array.isArray(
                participants
            ) ||
            participants.length === 0
        ) {

            ctx.render(
                result
            );

        } else {

            // =============================================
            // LẤY DANH SÁCH ID NHÂN VIÊN
            // =============================================

            const employeeIds =
                participants

                    .map(
                        item =>
                            Number(
                                item?.idEmployee
                            )
                    )

                    .filter(
                        id =>
                            !Number.isNaN(
                                id
                            ) &&
                            id > 0
                    );


            // =============================================
            // LOẠI BỎ ID TRÙNG
            // NHƯNG GIỮ NGUYÊN THỨ TỰ
            // =============================================

            const uniqueEmployeeIds =
                [
                    ...new Set(
                        employeeIds
                    ),
                ];


            // =============================================
            // KHÔNG CÓ ID NHÂN VIÊN HỢP LỆ
            // =============================================

            if (
                uniqueEmployeeIds.length === 0
            ) {

                ctx.render(
                    result
                );

            } else {

                // =========================================
                // LOAD DANH SÁCH NHÂN VIÊN
                // =========================================

                const response =
                    await ctx.request({

                        url:
                            `${EMPLOYEE_COLLECTION}:list`,

                        method:
                            'get',

                        params: {

                            page:
                                1,

                            pageSize:
                                uniqueEmployeeIds.length,

                            fields: [

                                'id',

                                'name',

                                'fullName',

                                'code',

                            ],

                            appends: [
                                'skillLevel'
                            ],

                            filter:
                                JSON.stringify({

                                    id: {

                                        $in:
                                            uniqueEmployeeIds,

                                    },

                                }),

                        },

                    });


                const employees =
                    response?.data?.data ||
                    [];


                // =========================================
                // TẠO MAP
                //
                // employee ID
                //        ↓
                // employee info
                // =========================================

                const employeeMap =
                    new Map(

                        employees.map(
                            employee => [

                                Number(
                                    employee.id
                                ),

                                employee,

                            ]
                        )

                    );


                // =========================================
                // CLEAR NỘI DUNG CŨ
                // =========================================

                result.innerHTML =
                    '';


                // =========================================
                // TẠO TAG CHO TỪNG NHÂN VIÊN
                //
                // GIỮ NGUYÊN THỨ TỰ
                // TRONG
                // PUN_Execution_Plan_Participants
                // =========================================

                uniqueEmployeeIds.forEach(
                    employeeId => {

                        const employee =
                            employeeMap.get(
                                employeeId
                            );
                        const participant = participants?.find(item => item.idEmployee === employeeId);


                        const employeeName =
                            employee?.name ||
                            employee?.fullName ||
                            employee?.code ||
                            `ID: ${employeeId}`;

                        const skill = employee?.skillLevel?.name;


                        // =====================================
                        // TẠO CONTAINER CHO TAG
                        // =====================================

                        const tagContainer =
                            document.createElement(
                                'span'
                            );


                        tagContainer.style.display =
                            'inline-flex';


                        tagContainer.style.maxWidth =
                            '100%';


                        // =====================================
                        // RENDER ANT DESIGN TAG
                        // =====================================

                        ctx.render(

                            <Tag
                                color="blue"
                            >
                                {`${employeeName}  (${skill})`} {participant?.actualTotalAmount ? (
                                    <Tag color='green' style={{ margin: '7px 0' }}>
                                        {`${formatCurrency(participant?.actualTotalAmount)} VNĐ`}
                                    </Tag>
                                ) : ''}
                            </Tag>,

                            tagContainer

                        );


                        result.appendChild(
                            tagContainer
                        );

                    }
                );

            }

        }

    } catch (
    error
    ) {

        console.error(
            'Load execution plan participant names error:',
            error
        );


        result.innerHTML =
            '';

    }

}


// =========================================================
// RENDER
// =========================================================

ctx.render(
    result
);