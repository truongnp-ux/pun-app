const React = ctx.React;
const { Typography, Tag } = ctx.antd;
const { Text } = Typography;

const PROGRESS_TYPE_COLORS = {
  MOC: "cyan",
  PK: "blue",
  PU: "green",
  DAT: "default",
  DTT: "error",
};

function JsReadonlyField() {
  const progressType = ctx.value;

  if (!progressType) return null;

  return (
    <Tag color={PROGRESS_TYPE_COLORS[progressType.code]}>
      {progressType?.name}
    </Tag>
  );
}

ctx.render(<JsReadonlyField />);
