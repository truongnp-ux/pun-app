const React = ctx.React;
const { Typography, Flex } = ctx.antd;
const { Text } = Typography;

function JsReadonlyField() {
  const text = String(ctx.value ?? "");
  const projectCode = ctx.record?.project?.Project_definition || "";
  const textStyle = { whiteSpace: "normal", overflowWrap: "anywhere" };

  return (
    <Flex vertical gap={4} style={{ minWidth: 0, width: "100%" }}>
      <Text style={textStyle}>{text}</Text>
      <Text type="secondary" style={textStyle}>
        {projectCode}
      </Text>
    </Flex>
  );
}

ctx.render(<JsReadonlyField />);
