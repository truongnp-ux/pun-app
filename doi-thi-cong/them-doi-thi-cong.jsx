const { React, antd, antdIcons } = ctx.libs;

const {
  Button,
  Typography,
  Select,
  message,
  Modal,
  Table,
  Flex,
  Input,
  Tag,
  Tooltip,
  Checkbox,
  Row,
  Col,
} = antd;

const { SaveOutlined, PlusOutlined, DeleteOutlined, UserOutlined } = antdIcons;

const { useState, useEffect, useRef, useMemo } = React;

// =========================================================
// CONFIG
// =========================================================

const TEAM_COLLECTION = "PUN_Employee_MDProjects";
const EMPLOYEE_COLLECTION = "PUN_Employees";
const PROJECT_COLLECTION = "MD_Project";

const SEARCH_LIMIT = 500;
const SEARCH_DEBOUNCE = 300;

// =========================================================
// APP
// =========================================================

const App = () => {
  // =====================================================
  // STATE
  // =====================================================

  const [projects, setProjects] = useState([]);
  const [teamLeaders, setTeamLeaders] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [selectedProject, setSelectedProject] = useState(null);
  const [selectedTeamLeader, setSelectedTeamLeader] = useState(null);
  const [selectedEmployees, setSelectedEmployees] = useState([]);

  const [loadingProjects, setLoadingProjects] = useState(false);
  const [loadingTeamLeaders, setLoadingTeamLeaders] = useState(false);
  const [loadingEmployees, setLoadingEmployees] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  // Employee Modal State (Tương tự cham-cong-goc.jsx)
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);
  const [employeeSearchKeyword, setEmployeeSearchKeyword] = useState("");
  const [employeePositionFilter, setEmployeePositionFilter] =
    useState(undefined);
  const [employeeSkillFilter, setEmployeeSkillFilter] = useState(undefined);

  // =====================================================
  // SEARCH TIMER
  // =====================================================

  const projectSearchTimer = useRef(null);
  const teamLeaderSearchTimer = useRef(null);

  // =====================================================
  // HELPER - NORMALIZE ID
  // =====================================================

  const normalizeId = (value) => {
    if (value === null || value === undefined || value === "") {
      return null;
    }
    return String(value);
  };

  // =====================================================
  // GET RELATION ID
  // =====================================================

  const getRelationId = (value) => {
    if (value === null || value === undefined) {
      return null;
    }
    if (typeof value === "object") {
      if (value.id !== undefined && value.id !== null) {
        return normalizeId(value.id);
      }
      return null;
    }
    return normalizeId(value);
  };

  // =====================================================
  // EMPLOYEE LABEL
  // =====================================================

  const getEmployeeLabel = (employee) => {
    if (!employee) {
      return "";
    }
    return employee.fullName || employee.name || employee.code || "";
  };

  // =====================================================
  // PROJECT LABEL
  // =====================================================

  const getProjectLabel = (project) => {
    return [project?.Project_definition, project?.Name]
      .filter(
        (value) =>
          value !== null && value !== undefined && String(value).trim() !== "",
      )
      .join(" - ");
  };

  // =====================================================
  // LOAD PROJECTS
  // =====================================================

  const loadProjects = async (search = "") => {
    try {
      setLoadingProjects(true);

      const params = {
        page: 1,
        pageSize: SEARCH_LIMIT,
        sort: ["-id"],
      };

      const keyword = String(search || "").trim();

      if (keyword !== "") {
        params.filter = JSON.stringify({
          $or: [
            {
              Name: {
                $includes: keyword,
              },
            },
            {
              Project_definition: {
                $includes: keyword,
              },
            },
          ],
        });
      }

      const response = await ctx.request({
        url: `${PROJECT_COLLECTION}:list`,
        method: "get",
        params,
      });

      const data = response?.data?.data || [];
      setProjects(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Load Projects error:", error);
      message.error("Không thể tải danh sách dự án.");
    } finally {
      setLoadingProjects(false);
    }
  };

  // =====================================================
  // LOAD TEAM LEADERS (idPosition IN [1, 2])
  // =====================================================

  const loadTeamLeaders = async (search = "") => {
    try {
      setLoadingTeamLeaders(true);

      const filter = {
        $and: [
          {
            $and: [
              {
                deletedAt: {
                  $empty: true,
                },
              },
            ],
          },
          {
            $and: [
              {
                status: {
                  $eq: "ACTIVE",
                },
              },
            ],
          },
          {
            $and: [
              {
                idPosition: {
                  $in: [1, 2],
                },
              },
            ],
          },
        ],
      };

      const keyword = String(search || "").trim();

      if (keyword !== "") {
        filter.$and.push({
          $or: [
            {
              code: {
                $includes: keyword,
              },
            },
            {
              fullName: {
                $includes: keyword,
              },
            },
            {
              name: {
                $includes: keyword,
              },
            },
          ],
        });
      }

      const params = {
        filter: JSON.stringify(filter),
        append: ["Position", "skillLevel"],
        page: 1,
        pageSize: SEARCH_LIMIT,
        sort: ["-id"],
        tree: false,
      };

      const response = await ctx.request({
        url: `${EMPLOYEE_COLLECTION}:list`,
        method: "get",
        params,
      });

      const data = response?.data?.data || [];
      setTeamLeaders(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Load Team Leaders error:", error);
      message.error(
        error?.response?.data?.message || "Không thể tải danh sách đội trưởng.",
      );
    } finally {
      setLoadingTeamLeaders(false);
    }
  };

  // =====================================================
  // LOAD EMPLOYEES (Tương tự cham-cong-goc.jsx)
  //
  // deletedAt empty
  // status ACTIVE
  // idPosition NOT IN [1, 2, 7, 8, 9]
  // =====================================================

  const loadEmployees = async () => {
    try {
      setLoadingEmployees(true);

      const baseConditions = [
        {
          deletedAt: {
            $empty: true,
          },
        },
        {
          status: {
            $eq: "ACTIVE",
          },
        },
        {
          idPosition: {
            $notIn: [1, 2, 7, 8, 9],
          },
        },
      ];

      const filter = {
        $and: [
          {
            $and: baseConditions,
          },
        ],
      };

      const response = await ctx.request({
        url: `${EMPLOYEE_COLLECTION}:list`,
        method: "get",
        params: {
          page: 1,
          pageSize: 100000,
          sort: ["code", "name"],
          fields: [
            "id",
            "code",
            "name",
            "fullName",
            "idPosition",
            "status",
            "deletedAt",
          ],
          appends: ["Position", "skillLevel"],
          filter: JSON.stringify(filter),
        },
      });

      const data = response?.data?.data || [];
      setEmployees(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Load Employees error:", error);
      message.error(
        error?.response?.data?.message || "Không thể tải danh sách nhân viên.",
      );
    } finally {
      setLoadingEmployees(false);
    }
  };

  // =====================================================
  // INITIAL LOAD
  // =====================================================

  useEffect(() => {
    loadProjects();
    loadTeamLeaders();
    loadEmployees();

    return () => {
      if (projectSearchTimer.current) {
        clearTimeout(projectSearchTimer.current);
      }
      if (teamLeaderSearchTimer.current) {
        clearTimeout(teamLeaderSearchTimer.current);
      }
    };
  }, []);

  // =====================================================
  // SEARCH PROJECT & TEAM LEADER
  // =====================================================

  const handleProjectSearch = (value) => {
    if (projectSearchTimer.current) {
      clearTimeout(projectSearchTimer.current);
    }
    projectSearchTimer.current = setTimeout(() => {
      loadProjects(value);
    }, SEARCH_DEBOUNCE);
  };

  const handleTeamLeaderSearch = (value) => {
    if (teamLeaderSearchTimer.current) {
      clearTimeout(teamLeaderSearchTimer.current);
    }
    teamLeaderSearchTimer.current = setTimeout(() => {
      loadTeamLeaders(value);
    }, SEARCH_DEBOUNCE);
  };

  // =====================================================
  // CHANGE PROJECT
  // =====================================================

  const handleProjectChange = (value) => {
    setSelectedProject(value);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.idProject;
      return next;
    });
  };

  // =====================================================
  // CHANGE TEAM LEADER
  // =====================================================

  const handleTeamLeaderChange = (value) => {
    setSelectedTeamLeader(value);

    // Không cho chọn đội trưởng làm nhân viên trong đội
    setSelectedEmployees((prev) =>
      prev.filter(
        (employeeId) => normalizeId(employeeId) !== normalizeId(value),
      ),
    );

    setErrors((prev) => {
      const next = { ...prev };
      delete next.idTeamLeader;
      return next;
    });
  };

  // =====================================================
  // GET EMPLOYEE BY ID
  // =====================================================

  const getEmployeeById = (employeeId) => {
    const id = normalizeId(employeeId);
    return (
      employees.find((item) => normalizeId(item.id) === id) ||
      teamLeaders.find((item) => normalizeId(item.id) === id) ||
      null
    );
  };

  const getEmployeeLabelById = (employeeId) => {
    const employee = getEmployeeById(employeeId);
    if (employee) {
      return getEmployeeLabel(employee);
    }
    return `ID: ${employeeId}`;
  };

  // =====================================================
  // FILTER EMPLOYEES CHO MODAL (Tương tự cham-cong-goc.jsx)
  // =====================================================

  const filteredEmployees = useMemo(() => {
    const keywords = String(employeeSearchKeyword || "")
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter((k) => k);

    const selectedIds = new Set(selectedEmployees.map((id) => normalizeId(id)));

    // Loại trừ nhân viên đã chọn và loại trừ đội trưởng đang chọn
    const availableEmployees = employees.filter((employee) => {
      const empId = normalizeId(employee.id);
      return (
        !selectedIds.has(empId) && empId !== normalizeId(selectedTeamLeader)
      );
    });

    return availableEmployees.filter((employee) => {
      const code = String(employee?.code || "").toLowerCase();
      const name = String(employee?.name || "").toLowerCase();
      const fullName = String(employee?.fullName || "").toLowerCase();

      const positionId = Number(
        getRelationId(employee?.idPosition) ??
          getRelationId(employee?.Position),
      );

      const skillId = Number(getRelationId(employee?.skillLevel));

      const matchesKeyword =
        keywords.length === 0 ||
        keywords.some(
          (k) => code.includes(k) || name.includes(k) || fullName.includes(k),
        );

      const matchesPosition =
        employeePositionFilter === undefined ||
        positionId === Number(employeePositionFilter);

      const matchesSkill =
        employeeSkillFilter === undefined ||
        skillId === Number(employeeSkillFilter);

      return matchesKeyword && matchesPosition && matchesSkill;
    });
  }, [
    employees,
    employeeSearchKeyword,
    selectedEmployees,
    selectedTeamLeader,
    employeePositionFilter,
    employeeSkillFilter,
  ]);

  const employeePositionOptions = useMemo(() => {
    const options = new Map();
    employees.forEach((employee) => {
      const position = employee?.Position || employee?.position;
      const id = getRelationId(employee?.idPosition) ?? getRelationId(position);
      const label = position?.name;
      if (id !== null && id !== undefined && label) {
        options.set(Number(id), label);
      }
    });
    return [...options.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "vi"));
  }, [employees]);

  const employeeSkillOptions = useMemo(() => {
    const options = new Map();
    employees.forEach((employee) => {
      const skill = employee?.skillLevel;
      const id = getRelationId(skill);
      const label = skill?.name || skill?.title;
      if (id !== null && id !== undefined && label) {
        options.set(Number(id), label);
      }
    });
    return [...options.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "vi"));
  }, [employees]);

  // =====================================================
  // EMPLOYEE MODAL HANDLERS
  // =====================================================

  const openEmployeeModal = () => {
    setSelectedEmployeeIds([]);
    setEmployeeSearchKeyword("");
    setEmployeePositionFilter(undefined);
    setEmployeeSkillFilter(undefined);
    setEmployeeModalOpen(true);
  };

  const closeEmployeeModal = () => {
    setSelectedEmployeeIds([]);
    setEmployeeSearchKeyword("");
    setEmployeePositionFilter(undefined);
    setEmployeeSkillFilter(undefined);
    setEmployeeModalOpen(false);
  };

  const isAllSelected = useMemo(() => {
    if (!filteredEmployees || filteredEmployees.length === 0) return false;
    const selectedSet = new Set(selectedEmployeeIds.map(normalizeId));
    return filteredEmployees.every((emp) =>
      selectedSet.has(normalizeId(emp.id)),
    );
  }, [filteredEmployees, selectedEmployeeIds]);

  const isSomeSelected = useMemo(() => {
    if (!filteredEmployees || filteredEmployees.length === 0) return false;
    const selectedSet = new Set(selectedEmployeeIds.map(normalizeId));
    return filteredEmployees.some((emp) =>
      selectedSet.has(normalizeId(emp.id)),
    );
  }, [filteredEmployees, selectedEmployeeIds]);

  const handleToggleSelectAll = (e) => {
    const checked = e.target.checked;
    if (checked) {
      const allFilteredIds = filteredEmployees.map((emp) =>
        normalizeId(emp.id),
      );
      setSelectedEmployeeIds((prev) => {
        const set = new Set([...prev, ...allFilteredIds]);
        return Array.from(set);
      });
    } else {
      const filteredIdSet = new Set(
        filteredEmployees.map((emp) => normalizeId(emp.id)),
      );
      setSelectedEmployeeIds((prev) =>
        prev.filter((id) => !filteredIdSet.has(id)),
      );
    }
  };

  const saveEmployeeSelection = () => {
    const normalizedIds = selectedEmployeeIds
      .map(normalizeId)
      .filter(
        (id) =>
          id &&
          !selectedEmployees.map(normalizeId).includes(id) &&
          id !== normalizeId(selectedTeamLeader),
      );

    const nextEmployees = [...selectedEmployees, ...normalizedIds];
    setSelectedEmployees(nextEmployees);
    closeEmployeeModal();

    setErrors((prev) => {
      const next = { ...prev };
      delete next.idEmployee;
      return next;
    });
  };

  // =====================================================
  // SELECTED EMPLOYEES TABLE HANDLERS
  // =====================================================

  const selectedEmployeeRows = useMemo(() => {
    return selectedEmployees.map((id) => getEmployeeById(id)).filter(Boolean);
  }, [selectedEmployees, employees, teamLeaders]);

  const handleRemoveEmployee = (employeeId) => {
    setSelectedEmployees((prev) =>
      prev.filter((id) => normalizeId(id) !== normalizeId(employeeId)),
    );
  };

  const resetSelectedEmployees = () => {
    setSelectedEmployees([]);
  };

  // =====================================================
  // MODAL & TABLE COLUMNS
  // =====================================================

  const employeeModalColumns = [
    {
      title: "Mã nhân viên",
      dataIndex: "code",
      key: "code",
      width: 140,
    },
    {
      title: "Tên nhân viên",
      key: "name",
      width: 220,
      render: (_, record) => record?.name || record?.fullName || "-",
    },
    {
      title: "Chức vụ",
      key: "position",
      width: 180,
      render: (_, record) =>
        record?.Position?.name || record?.position?.name || "-",
    },
    {
      title: "Tay nghề",
      key: "skillLevel",
      width: 180,
      render: (_, record) =>
        record?.skillLevel?.name || record?.skillLevel?.title || "-",
    },
  ];

  const employeeRowSelection = {
    selectedRowKeys: selectedEmployeeIds.map(normalizeId),
    onChange: (keys) => {
      setSelectedEmployeeIds(keys.map(normalizeId));
    },
  };

  const selectedEmployeeColumns = [
    {
      title: "STT",
      key: "index",
      width: 60,
      align: "center",
      render: (_, __, index) => index + 1,
    },
    {
      title: "Mã nhân viên",
      key: "code",
      width: 130,
      render: (_, record) => record.code || "-",
    },
    {
      title: "Tên nhân viên",
      key: "name",
      width: 200,
      render: (_, record) => (
        <Typography.Text strong>
          {record.name || record.fullName || "-"}
        </Typography.Text>
      ),
    },
    {
      title: "Chức vụ",
      key: "position",
      width: 160,
      render: (_, record) =>
        record.Position?.name || record.position?.name || "-",
    },
    {
      title: "Tay nghề",
      key: "skillLevel",
      width: 160,
      render: (_, record) =>
        record.skillLevel?.name || record.skillLevel?.title || "-",
    },
    {
      title: "",
      key: "action",
      width: 60,
      align: "center",
      render: (_, record) => (
        <Tooltip title="Xóa nhân viên khỏi đội">
          <Button
            danger
            type="text"
            icon={<DeleteOutlined />}
            onClick={() => handleRemoveEmployee(record.id)}
          />
        </Tooltip>
      ),
    },
  ];

  // =====================================================
  // VALIDATE
  // =====================================================

  const validate = () => {
    const newErrors = {};
    let valid = true;

    if (
      selectedProject === null ||
      selectedProject === undefined ||
      selectedProject === ""
    ) {
      newErrors.idProject = "Vui lòng chọn Dự án.";
      valid = false;
    }

    if (
      selectedTeamLeader === null ||
      selectedTeamLeader === undefined ||
      selectedTeamLeader === ""
    ) {
      newErrors.idTeamLeader = "Vui lòng chọn Đội trưởng.";
      valid = false;
    }

    if (!selectedEmployees || selectedEmployees.length === 0) {
      newErrors.idEmployee = "Vui lòng chọn ít nhất 1 nhân viên.";
      valid = false;
    }

    setErrors(newErrors);
    return valid;
  };

  // =====================================================
  // LOAD EXISTING PROJECT RECORDS
  // =====================================================

  const loadExistingProjectRecords = async () => {
    const filter = {
      idProject: {
        $eq: selectedProject,
      },
      $or: [
        { idTeamLeader: { $eq: selectedTeamLeader } },
        {
          idEmployee: { $eq: selectedTeamLeader },
          isTeamLeader: { $eq: true },
        },
      ],
    };

    const params = {
      filter: JSON.stringify(filter),
      page: 1,
      pageSize: 1000,
      sort: ["-id"],
      tree: false,
    };

    console.log("Load Existing Records Params:", params);

    const response = await ctx.request({
      url: `${TEAM_COLLECTION}:list`,
      method: "get",
      params,
    });

    const data = response?.data?.data || [];
    return Array.isArray(data) ? data : [];
  };

  // =====================================================
  // CHECK TEAM LEADER EXISTS
  // =====================================================

  const isTeamLeaderExists = (existingRecords) => {
    return existingRecords.some((record) => {
      const recordEmployeeId = getRelationId(record.idEmployee);
      const isLeader =
        record.isTeamLeader === true ||
        record.isTeamLeader === 1 ||
        record.isTeamLeader === "true";

      return (
        normalizeId(recordEmployeeId) === normalizeId(selectedTeamLeader) &&
        isLeader
      );
    });
  };

  // =====================================================
  // CREATE EMPLOYEES FIRST
  // =====================================================

  const createEmployees = async (employeeIds) => {
    for (const employeeId of employeeIds) {
      const payload = {
        idProject: selectedProject,
        idTeamLeader: selectedTeamLeader,
        idEmployee: employeeId,
        isTeamLeader: false,
      };

      console.log("Create Employee Payload:", payload);

      await ctx.request({
        url: `${TEAM_COLLECTION}:create`,
        method: "post",
        data: payload,
      });
    }
  };

  // =====================================================
  // CREATE TEAM LEADER
  // =====================================================

  const createTeamLeader = async () => {
    const payload = {
      idProject: selectedProject,
      idTeamLeader: null,
      idEmployee: selectedTeamLeader,
      isTeamLeader: true,
    };

    console.log("Create Team Leader Payload:", payload);

    await ctx.request({
      url: `${TEAM_COLLECTION}:create`,
      method: "post",
      data: payload,
    });
  };

  // =====================================================
  // RESET
  // =====================================================

  const handleReset = () => {
    setSelectedProject(null);
    setSelectedTeamLeader(null);
    setSelectedEmployees([]);
    setErrors({});
  };

  // =====================================================
  // PROCESS SAVE
  // =====================================================

  const processSave = async (newEmployees, existingRecords) => {
    await createEmployees(newEmployees);

    const teamLeaderExists = isTeamLeaderExists(existingRecords);
    if (!teamLeaderExists) {
      await createTeamLeader();
    }

    message.success(`Đã thêm ${newEmployees.length} nhân viên thành công.`);
    handleReset();
    ctx.view.close();
  };

  // =====================================================
  // SAVE
  // =====================================================

  const handleSave = async () => {
    if (!validate()) {
      return;
    }

    try {
      setSaving(true);

      const existingRecords = await loadExistingProjectRecords();
      console.log("Existing Records:", existingRecords);

      const teamEmployeeIds = new Set();
      existingRecords.forEach((record) => {
        if (
          normalizeId(getRelationId(record.idProject)) !==
            normalizeId(selectedProject) ||
          normalizeId(getRelationId(record.idTeamLeader)) !==
            normalizeId(selectedTeamLeader)
        )
          return;
        const employeeId = getRelationId(record.idEmployee);
        if (employeeId !== null) {
          teamEmployeeIds.add(normalizeId(employeeId));
        }
      });

      const duplicateEmployees = selectedEmployees.filter((employeeId) =>
        teamEmployeeIds.has(normalizeId(employeeId)),
      );

      const newEmployees = selectedEmployees.filter(
        (employeeId) => !teamEmployeeIds.has(normalizeId(employeeId)),
      );

      if (newEmployees.length === 0) {
        if (duplicateEmployees.length > 0) {
          const names = duplicateEmployees.map((employeeId) =>
            getEmployeeLabelById(employeeId),
          );
          message.warning(
            `Nhân viên ${names.join(", ")} đã tồn tại trong đội của đội trưởng đã chọn.`,
          );
        }
        return;
      }

      if (duplicateEmployees.length > 0) {
        const names = duplicateEmployees.map((employeeId) =>
          getEmployeeLabelById(employeeId),
        );

        Modal.confirm({
          title: "Cảnh báo nhân viên đã tồn tại",
          content: (
            <div>
              <div style={{ marginBottom: 8 }}>
                Nhân viên <strong>{names.join(", ")}</strong> đã tồn tại trong
                đội của đội trưởng đã chọn.
              </div>
              <div>Bạn có muốn tiếp tục thêm các nhân viên khác không?</div>
            </div>
          ),
          okText: "Confirm",
          cancelText: "Hủy",
          onOk: async () => {
            try {
              await processSave(newEmployees, existingRecords);
            } catch (error) {
              console.error("Confirm Save error:", error);
              message.error(
                error?.response?.data?.message || "Lưu dữ liệu thất bại.",
              );
            }
          },
          onCancel: () => {
            setSaving(false);
          },
        });

        setSaving(false);
        return;
      }

      await processSave(newEmployees, existingRecords);
    } catch (error) {
      console.error("Save error:", error);
      message.error(error?.response?.data?.message || "Lưu dữ liệu thất bại.");
    } finally {
      setSaving(false);
    }
  };

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div
      style={{
        width: "100%",
        padding: "4px 0",
        boxSizing: "border-box",
      }}
    >
      {/* =============================================
                DỰ ÁN
            ============================================= */}
      <Row gutter={16}>
        <Col xs={24} sm={12} md={12} lg={12} xl={12}>
          <div style={{ marginBottom: 16 }}>
            <Typography.Text
              strong
              style={{
                display: "block",
                marginBottom: 8,
              }}
            >
              <span
                style={{
                  color: "#ff4d4f",
                  marginRight: 4,
                }}
              >
                *
              </span>
              Dự án
            </Typography.Text>

            <Select
              style={{
                width: "100%",
              }}
              placeholder="Chọn Dự án"
              showSearch
              allowClear
              filterOption={false}
              loading={loadingProjects}
              value={selectedProject}
              status={errors.idProject ? "error" : undefined}
              onChange={handleProjectChange}
              onSearch={handleProjectSearch}
              options={projects.map((project) => ({
                value: project.id,
                label: getProjectLabel(project),
              }))}
            />

            {errors.idProject && (
              <Typography.Text
                type="danger"
                style={{
                  display: "block",
                  marginTop: 4,
                  fontSize: 12,
                }}
              >
                {errors.idProject}
              </Typography.Text>
            )}
          </div>
        </Col>
        <Col xs={24} sm={12} md={12} lg={12} xl={12}>
          {/* =============================================
                ĐỘI TRƯỞNG
            ============================================= */}
          <div style={{ marginBottom: 16 }}>
            <Typography.Text
              strong
              style={{
                display: "block",
                marginBottom: 8,
              }}
            >
              <span
                style={{
                  color: "#ff4d4f",
                  marginRight: 4,
                }}
              >
                *
              </span>
              Đội trưởng
            </Typography.Text>

            <Select
              style={{
                width: "100%",
              }}
              placeholder="Chọn Đội trưởng"
              showSearch
              allowClear
              filterOption={false}
              loading={loadingTeamLeaders}
              value={selectedTeamLeader}
              status={errors.idTeamLeader ? "error" : undefined}
              onChange={handleTeamLeaderChange}
              onSearch={handleTeamLeaderSearch}
              options={teamLeaders.map((employee) => ({
                value: employee.id,
                label: getEmployeeLabel(employee),
              }))}
            />

            {errors.idTeamLeader && (
              <Typography.Text
                type="danger"
                style={{
                  display: "block",
                  marginTop: 4,
                  fontSize: 12,
                }}
              >
                {errors.idTeamLeader}
              </Typography.Text>
            )}
          </div>
        </Col>
      </Row>

      {/* =============================================
                NHÂN VIÊN (DẠNG TABLE)
            ============================================= */}
      <div style={{ marginBottom: 24 }}>
        <Flex
          justify="space-between"
          align="center"
          wrap="wrap"
          gap={12}
          style={{ marginBottom: 12 }}
        >
          <Flex vertical gap={2}>
            <Typography.Text strong>
              <span
                style={{
                  color: "#ff4d4f",
                  marginRight: 4,
                }}
              >
                *
              </span>
              Nhân viên ({selectedEmployees.length})
            </Typography.Text>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Chọn nhân viên thi công cho đội
            </Typography.Text>
          </Flex>

          <Flex gap={8} wrap="wrap">
            <Button
              disabled={selectedEmployees.length === 0}
              onClick={resetSelectedEmployees}
            >
              Đặt lại
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={openEmployeeModal}
            >
              Thêm nhân viên
            </Button>
          </Flex>
        </Flex>

        <Table
          rowKey={(record) => normalizeId(record?.id)}
          bordered
          size="middle"
          columns={selectedEmployeeColumns}
          dataSource={selectedEmployeeRows}
          pagination={{
            defaultPageSize: 5,
            showSizeChanger: true,
            pageSizeOptions: ["5", "10", "20", "50"],
            showTotal: (total) => `Tổng ${total} nhân viên`,
          }}
          scroll={{
            x: 700,
          }}
          locale={{
            emptyText: (
              <Flex
                vertical
                align="center"
                gap={12}
                style={{
                  padding: 24,
                }}
              >
                <Typography.Text type="secondary">
                  Chưa có nhân viên nào được chọn.
                </Typography.Text>

                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={openEmployeeModal}
                >
                  Thêm nhân viên
                </Button>
              </Flex>
            ),
          }}
        />

        {errors.idEmployee && (
          <Typography.Text
            type="danger"
            style={{
              display: "block",
              marginTop: 6,
              fontSize: 12,
            }}
          >
            {errors.idEmployee}
          </Typography.Text>
        )}
      </div>

      {/* =============================================
                FOOTER
            ============================================= */}
      <Flex justify="end">
        <Button
          type="primary"
          icon={<SaveOutlined />}
          loading={saving}
          onClick={handleSave}
        >
          Lưu
        </Button>
      </Flex>

      {/* ============================================= */}
      {/* EMPLOYEE MODAL (TƯƠNG TỰ cham-cong-goc.jsx) */}
      {/* ============================================= */}
      <Modal
        open={employeeModalOpen}
        title="Chọn nhân viên"
        width={850}
        centered
        okText="Xác nhận"
        cancelText="Hủy"
        onCancel={closeEmployeeModal}
        onOk={saveEmployeeSelection}
      >
        <Typography.Text strong>Tìm kiếm</Typography.Text>
        <Flex
          gap={8}
          justify="space-between"
          align="center"
          wrap="wrap"
          style={{ marginBottom: 12, marginTop: 8 }}
        >
          <Input
            allowClear
            prefix={<UserOutlined />}
            placeholder="Phân tách bằng dấu phẩy để tìm kiếm nhiều nhân viên"
            value={employeeSearchKeyword}
            onChange={(event) => setEmployeeSearchKeyword(event.target.value)}
            style={{ flex: "1 1 240px" }}
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Chức vụ"
            value={employeePositionFilter}
            options={employeePositionOptions}
            onChange={setEmployeePositionFilter}
            style={{ flex: "1 1 160px" }}
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Tay nghề"
            value={employeeSkillFilter}
            options={employeeSkillOptions}
            onChange={setEmployeeSkillFilter}
            style={{ flex: "1 1 160px" }}
          />
        </Flex>

        <Flex
          justify="space-between"
          align="center"
          wrap="wrap"
          gap={12}
          style={{ marginBottom: 12 }}
        >
          <Checkbox
            indeterminate={isSomeSelected && !isAllSelected}
            checked={isAllSelected}
            onChange={handleToggleSelectAll}
            disabled={filteredEmployees.length === 0}
          >
            <Typography.Text strong>Chọn/bỏ chọn tất cả</Typography.Text>
            {filteredEmployees.length > 0 && (
              <Typography.Text type="secondary" style={{ marginLeft: 6 }}>
                ({filteredEmployees.length} nhân viên)
              </Typography.Text>
            )}
          </Checkbox>

          <Tag color="blue" style={{ padding: "4px 8px", fontSize: 13 }}>
            Đang chọn: <strong>{selectedEmployeeIds.length}</strong> nhân viên
          </Tag>
        </Flex>

        <Table
          rowKey={(record) => normalizeId(record?.id)}
          bordered
          size="middle"
          loading={loadingEmployees}
          rowSelection={employeeRowSelection}
          columns={employeeModalColumns}
          dataSource={filteredEmployees}
          scroll={{
            x: 750,
          }}
          pagination={{
            pageSize: 10,
            showSizeChanger: false,
            showTotal: (total) => `Tổng ${total} nhân viên`,
          }}
          locale={{
            emptyText:
              employeeSearchKeyword && employeeSearchKeyword.trim() !== ""
                ? "Không tìm thấy nhân viên phù hợp."
                : "Không có nhân viên.",
          }}
        />
      </Modal>
    </div>
  );
};

// =========================================================
// RENDER
// =========================================================

ctx.render(<App />);
