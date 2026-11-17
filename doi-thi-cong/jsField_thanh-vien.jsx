/**
 * JS FIELD (readonly)
 *
 * Load danh sách thành viên từ collection PUN_Employee_MDProjects
 * Filter theo idTeamLeader = ctx.value
 */
const { antd, React } = ctx.libs;
const { useEffect, useState, useMemo } = React;
const { Flex, Tag, Popover } = antd;

const JsReadonlyField = () => {
  const COLLECTION = "PUN_Employee_MDProjects";
  const leaderId = ctx.record?.idEmployee;
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Load danh sách thành viên
  const loadMembers = async () => {
    if (leaderId == null || leaderId === "") {
      setMembers([]);
      return;
    }

    setLoading(true);

    try {
      const response = await ctx.request({
        url: `${COLLECTION}:list`,
        method: "get",
        params: {
          page: 1,
          pageSize: 200,
          fields: ["id", "idTeamLeader", "idEmployee"],
          appends: ["employee", "employee.skillLevel", "employee.Position"],
          filter: JSON.stringify({
            $and: [
              {
                idTeamLeader: {
                  $eq: leaderId,
                },
              },
            ],
          }),
        },
      });

      setMembers(response?.data?.data || []);
    } catch (err) {
      console.error("Load team members error:", err);
      setError(err);
      setMembers([]);
      return;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMembers();
  }, [leaderId]);

  const threeMembers = useMemo(() => {
    return members.slice(0, 3);
  }, [members]);
  const remainingMembers = useMemo(() => {
    return members.slice(3);
  }, [members]);

  return (
    <Flex gap={8} wrap>
      {threeMembers.map((member) => (
        <Tag
          key={member.id}
          color={
            member.employee?.skillLevel?.name === "THỢ" ? "blue" : "default"
          }
        >
          {member.employee?.name} - {member.employee?.Position?.name}(
          {member.employee?.skillLevel?.name})
        </Tag>
      ))}
      {remainingMembers.length > 0 && (
        <Popover
          placement="bottomLeft"
          trigger="hover"
          content={
            <Flex
              gap={8}
              wrap
              style={{ maxWidth: 300, maxHeight: 300, overflowY: "auto" }}
            >
              {remainingMembers.map((member) => (
                <Tag
                  key={member.id}
                  color={
                    member.employee?.skillLevel?.name === "THỢ"
                      ? "blue"
                      : "default"
                  }
                >
                  {member.employee?.name} - {member.employee?.Position?.name}(
                  {member.employee?.skillLevel?.name})
                </Tag>
              ))}
            </Flex>
          }
        >
          <Tag>+{remainingMembers.length}</Tag>
        </Popover>
      )}
    </Flex>
  );
};

ctx.render(<JsReadonlyField />);
