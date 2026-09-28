const {
    React,
    antd,
} = ctx.libs;

const {
    useEffect,
    useRef,
} = React;

const {
    Card,
    Typography,
} = antd;


// =========================================================
// COMPONENT
// =========================================================

function ProductionChart() {

    const chartRef = useRef(null);

    useEffect(() => {

        let chart = null;
        let resizeObserver = null;

        async function initChart() {

            // Load ECharts
            const echarts = await ctx.requireAsync(
                'echarts@5/dist/echarts.min.js'
            );

            if (!chartRef.current) {
                return;
            }

            // Khởi tạo chart
            chart = echarts.init(chartRef.current);

            // =====================================================
            // DATA
            // =====================================================

            const categories = [
                'Mộc',
                'PU',
                'PK',
                'Đá',
            ];

            const values = [
                70,
                20,
                10,
                0,
            ];

            // =====================================================
            // OPTION
            // =====================================================

            const option = {

                tooltip: {
                    trigger: 'axis',
                    axisPointer: {
                        type: 'shadow',
                    },

                    formatter: function (params) {

                        const item = params[0];

                        return `
              <div>
                <strong>${item.name}</strong>
                <br/>
                Sản lượng: ${item.value}%
              </div>
            `;
                    },
                },

                grid: {
                    left: 50,
                    right: 30,
                    top: 30,
                    bottom: 50,
                    containLabel: true,
                },

                xAxis: {
                    type: 'category',

                    data: categories,

                    axisTick: {
                        alignWithLabel: true,
                    },
                },

                yAxis: {
                    type: 'value',

                    min: 0,
                    max: 100,

                    axisLabel: {
                        formatter: '{value}%',
                    },
                },

                series: [
                    {
                        name: 'Sản lượng',

                        type: 'bar',

                        data: values,

                        barWidth: '45%',

                        label: {
                            show: true,

                            position: 'top',

                            formatter: '{c}%',
                        },

                        itemStyle: {
                            borderRadius: [
                                4,
                                4,
                                0,
                                0,
                            ],
                        },
                    },
                ],

            };


            // =====================================================
            // RENDER
            // =====================================================

            chart.setOption(option);


            // =====================================================
            // RESPONSIVE
            // =====================================================

            resizeObserver = new ResizeObserver(() => {

                if (chart) {
                    chart.resize();
                }

            });

            resizeObserver.observe(chartRef.current);

        }


        initChart();


        // =====================================================

        return () => {

            if (resizeObserver) {
                resizeObserver.disconnect();
            }

            if (chart) {
                chart.dispose();
            }

        };

    }, []);


    return (

        <Card
            title="Sản lượng theo công đoạn"
            size="small"
        >

            <div
                ref={chartRef}
                style={{
                    width: '100%',
                    height: 350,
                }}
            />

        </Card>

    );

}


// =========================================================
// RENDER
// =========================================================

ctx.render(<ProductionChart />);