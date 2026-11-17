const { React, antd, dayjs } = ctx.libs;
const { Card, Row, Col, Statistic } = antd;

const today = dayjs();
const pageSize = 10000;

const startDate = today.subtract(1, "month").date(24).format("YYYY-MM-DD");

const endDate = today.date(23).format("YYYY-MM-DD");

const listRes = ctx.makeResource("MultiRecordResource");

listRes.setResourceName("PUN_Employee_Daily_Work");
listRes.setPageSize(pageSize);
listRes.setFilter({
  $and: [
    {
      workDate: {
        $dateBetween: [startDate, endDate],
      },
    },
  ],
});

await listRes.refresh();

const users = listRes.getData() || [];

const totalAmount = users.reduce(
  (sum, item) => sum + (Number(item.totalAmount) || 0),
  0,
);

const amountAwaitingApproval = users.reduce(
  (sum, item) => sum + (Number(item.amountAwaitingApproval) || 0),
  0,
);

const expectedAmount = totalAmount + amountAwaitingApproval;

const formatCurrency = (value) => {
  const roundedValue = Math.round(Number(value) || 0);
  return roundedValue.toLocaleString("vi-VN") + " VNĐ";
};

const cardStyle = {
  borderRadius: 12,
  height: "100%",
};

const titleStyle = {
  fontSize: 13,
  color: "#64748b",
  marginBottom: 8,
};

const valueStyle = {
  fontSize: 24,
  fontWeight: 700,
};

ctx.render(
  <Card
    title={`Tổng tiền công trong kỳ (${dayjs(startDate).format("DD/MM/YYYY")} - ${dayjs(endDate).format("DD/MM/YYYY")})`}
  >
    <Row gutter={[12, 12]}>
      <Col xs={24} sm={12} lg={8}>
        <Card style={cardStyle}>
          <div style={titleStyle}>Tổng tiền công đã duyệt</div>
          <Statistic
            value={totalAmount}
            formatter={(value) => formatCurrency(Number(value))}
            valueStyle={{
              ...valueStyle,
              color: "#16a34a",
            }}
          />
        </Card>
      </Col>

      <Col xs={24} sm={12} lg={8}>
        <Card style={cardStyle}>
          <div style={titleStyle}>Tổng tiền công chờ duyệt</div>
          <Statistic
            value={amountAwaitingApproval}
            formatter={(value) => formatCurrency(Number(value))}
            valueStyle={{
              ...valueStyle,
              color: "#d97706",
            }}
          />
        </Card>
      </Col>

      <Col xs={24} sm={24} lg={8}>
        <Card style={cardStyle}>
          <div style={titleStyle}>Tổng tiền công dự kiến</div>
          <Statistic
            value={expectedAmount}
            formatter={(value) => formatCurrency(Number(value))}
            valueStyle={{
              ...valueStyle,
              color: "#2563eb",
            }}
          />
        </Card>
      </Col>
    </Row>
  </Card>,
);
