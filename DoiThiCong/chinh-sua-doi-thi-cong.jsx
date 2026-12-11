const { React, antd, antdIcons } = ctx.libs;

const { Button, Typography, Select, message, Modal } = antd;

const { SaveOutlined } = antdIcons;

const { useState, useEffect, useRef } = React;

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

  const [recordId, setRecordId] = useState(null);

  const [currentEmployeeId, setCurrentEmployeeId] = useState(null);

  const [currentIsTeamLeader, setCurrentIsTeamLeader] = useState(false);

  const [projects, setProjects] = useState([]);

  const [teamLeaders, setTeamLeaders] = useState([]);

  const [selectedProject, setSelectedProject] = useState(null);

  const [selectedTeamLeader, setSelectedTeamLeader] = useState(null);

  const [loadingProjects, setLoadingProjects] = useState(false);

  const [loadingTeamLeaders, setLoadingTeamLeaders] = useState(false);

  const [loadingRecord, setLoadingRecord] = useState(false);

  const [saving, setSaving] = useState(false);

  const [errors, setErrors] = useState({});

  // =====================================================
  // SEARCH TIMER
  // =====================================================

  const projectSearchTimer = useRef(null);

  const teamLeaderSearchTimer = useRef(null);

  // =====================================================
  // NORMALIZE ID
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
      if (value.id !== null && value.id !== undefined) {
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

    return employee.fullName || `ID: ${employee.id}`;
  };

  // =====================================================
  // PROJECT LABEL
  // =====================================================

  const getProjectLabel = (project) => {
    if (!project) {
      return "";
    }

    const label = [project.Project_definition, project.Description]

      .filter(
        (value) =>
          value !== null && value !== undefined && String(value).trim() !== "",
      )

      .join(" - ");

    return label || `ID: ${project.id}`;
  };

  // =====================================================
  // GET CURRENT RECORD ID
  // =====================================================

  const getCurrentRecordId = async () => {
    try {
      // =================================================
      // 1. RECORD CONTEXT
      // =================================================

      const recordContextId = await ctx.getVar?.("ctx.record.id");

      if (
        recordContextId !== null &&
        recordContextId !== undefined &&
        recordContextId !== ""
      ) {
        return recordContextId;
      }

      // =================================================
      // 2. POPUP RECORD CONTEXT
      // =================================================

      const popupRecordId = await ctx.getVar?.("ctx.popup.record.id");

      if (
        popupRecordId !== null &&
        popupRecordId !== undefined &&
        popupRecordId !== ""
      ) {
        return popupRecordId;
      }

      // =================================================
      // 3. VIEW INPUT ARGS
      // =================================================

      const filterByTk = ctx.view?.inputArgs?.filterByTk;

      if (
        filterByTk !== null &&
        filterByTk !== undefined &&
        filterByTk !== ""
      ) {
        return filterByTk;
      }

      // =================================================
      // 4. SOURCE ID
      // =================================================

      const sourceId = ctx.view?.inputArgs?.sourceId;

      if (sourceId !== null && sourceId !== undefined && sourceId !== "") {
        return sourceId;
      }

      return null;
    } catch (error) {
      console.error("Get Current Record ID error:", error);

      return null;
    }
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
              Description: {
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

      console.error("Response:", error?.response?.data);

      message.error(
        error?.response?.data?.message || "Không thể tải danh sách dự án.",
      );
    } finally {
      setLoadingProjects(false);
    }
  };

  // =====================================================
  // LOAD TEAM LEADERS
  //
  // deletedAt EMPTY
  // idPosition = 1
  // =====================================================

  const loadTeamLeaders = async (search = "") => {
    try {
      setLoadingTeamLeaders(true);

      // =================================================
      // FILTER
      // =================================================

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
                idPosition: {
                  $in: [1, 2],
                },
              },
            ],
          },
        ],
      };

      // =================================================
      // SEARCH
      // =================================================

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

      // =================================================
      // PARAMS
      // =================================================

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

      console.error("Response:", error?.response?.data);

      message.error(
        error?.response?.data?.message || "Không thể tải danh sách đội trưởng.",
      );
    } finally {
      setLoadingTeamLeaders(false);
    }
  };

  // =====================================================
  // ENSURE PROJECT OPTION
  //
  // Đảm bảo project hiện tại luôn tồn tại
  // trong Select options
  // =====================================================

  const ensureProjectOption = async (projectId) => {
    if (projectId === null || projectId === undefined || projectId === "") {
      return;
    }

    try {
      // =================================================
      // LOAD PROJECT BY ID
      // =================================================

      const response = await ctx.request({
        url: `${PROJECT_COLLECTION}:get`,

        method: "get",

        params: {
          filterByTk: projectId,
        },
      });

      const project = response?.data?.data || response?.data;

      if (!project || project.id === null || project.id === undefined) {
        return;
      }

      // =================================================
      // ADD TO OPTIONS
      // =================================================

      setProjects((prev) => {
        const exists = prev.some(
          (item) => normalizeId(item.id) === normalizeId(project.id),
        );

        if (exists) {
          return prev;
        }

        return [project, ...prev];
      });
    } catch (error) {
      console.error("Ensure Project Option error:", error);
    }
  };

  // =====================================================
  // ENSURE TEAM LEADER OPTION
  //
  // Đảm bảo đội trưởng hiện tại luôn tồn tại
  // trong Select options
  // =====================================================

  const ensureTeamLeaderOption = async (teamLeaderId) => {
    if (
      teamLeaderId === null ||
      teamLeaderId === undefined ||
      teamLeaderId === ""
    ) {
      return;
    }

    try {
      const response = await ctx.request({
        url: `${EMPLOYEE_COLLECTION}:get`,

        method: "get",

        params: {
          filterByTk: teamLeaderId,

          append: ["Position", "skillLevel"],
        },
      });

      const employee = response?.data?.data || response?.data;

      if (!employee || employee.id === null || employee.id === undefined) {
        return;
      }

      setTeamLeaders((prev) => {
        const exists = prev.some(
          (item) => normalizeId(item.id) === normalizeId(employee.id),
        );

        if (exists) {
          return prev;
        }

        return [employee, ...prev];
      });
    } catch (error) {
      console.error("Ensure Team Leader Option error:", error);
    }
  };

  // =====================================================
  // LOAD CURRENT RECORD DETAIL
  // =====================================================

  const loadRecordDetail = async (id) => {
    if (id === null || id === undefined || id === "") {
      return;
    }

    try {
      setLoadingRecord(true);

      const response = await ctx.request({
        url: `${TEAM_COLLECTION}:get`,

        method: "get",

        params: {
          filterByTk: id,
        },
      });

      const record = response?.data?.data || response?.data;

      console.log("Current Edit Record:", record);

      if (!record || record.id === null || record.id === undefined) {
        message.error("Không tìm thấy thông tin nhân viên thi công.");

        return;
      }

      // =================================================
      // SET RECORD ID
      // =================================================

      setRecordId(record.id);

      // =================================================
      // CURRENT EMPLOYEE
      //
      // Nhân viên đang được edit
      // Không hiển thị trên form
      // =================================================

      const employeeId = getRelationId(record.idEmployee);

      setCurrentEmployeeId(employeeId);

      // =================================================
      // IS TEAM LEADER
      // =================================================

      const isLeader =
        record.isTeamLeader === true ||
        record.isTeamLeader === 1 ||
        record.isTeamLeader === "1" ||
        record.isTeamLeader === "true";

      setCurrentIsTeamLeader(isLeader);

      // =================================================
      // PROJECT
      // =================================================

      const projectId = getRelationId(record.idProject);

      // =================================================
      // TEAM LEADER
      // =================================================

      const teamLeaderId = getRelationId(record.idTeamLeader);

      // =================================================
      // ENSURE OPTIONS
      //
      // Đây là phần quan trọng để Select
      // hiển thị TÊN thay vì ID
      // =================================================

      if (projectId !== null) {
        await ensureProjectOption(projectId);
      }

      if (teamLeaderId !== null) {
        await ensureTeamLeaderOption(teamLeaderId);
      }

      // =================================================
      // SET FORM VALUES
      // =================================================

      setSelectedProject(projectId);

      setSelectedTeamLeader(teamLeaderId);
    } catch (error) {
      console.error("Load Record Detail error:", error);

      console.error("Response:", error?.response?.data);

      message.error(
        error?.response?.data?.message ||
          "Không thể tải thông tin nhân viên thi công.",
      );
    } finally {
      setLoadingRecord(false);
    }
  };

  // =====================================================
  // INITIAL LOAD
  // =====================================================

  useEffect(() => {
    const initialize = async () => {
      // ===============================================
      // LOAD MASTER DATA
      // ===============================================

      await Promise.all([loadProjects(), loadTeamLeaders()]);

      // ===============================================
      // GET CURRENT RECORD ID
      // ===============================================

      const currentId = await getCurrentRecordId();

      console.log("Current Team Record ID:", currentId);

      // ===============================================
      // VALIDATE
      // ===============================================

      if (currentId === null || currentId === undefined || currentId === "") {
        message.error("Không xác định được dữ liệu cần chỉnh sửa.");

        return;
      }

      // ===============================================
      // LOAD DETAIL
      // ===============================================

      await loadRecordDetail(currentId);
    };

    initialize();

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
  // PROJECT SEARCH
  // =====================================================

  const handleProjectSearch = (value) => {
    if (projectSearchTimer.current) {
      clearTimeout(projectSearchTimer.current);
    }

    projectSearchTimer.current = setTimeout(() => {
      loadProjects(value);
    }, SEARCH_DEBOUNCE);
  };

  // =====================================================
  // TEAM LEADER SEARCH
  // =====================================================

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
      const next = {
        ...prev,
      };

      delete next.idProject;

      return next;
    });
  };

  // =====================================================
  // CHANGE TEAM LEADER
  // =====================================================

  const handleTeamLeaderChange = (value) => {
    setSelectedTeamLeader(value);

    setErrors((prev) => {
      const next = {
        ...prev,
      };

      delete next.idTeamLeader;

      return next;
    });
  };

  // =====================================================
  // VALIDATE
  // =====================================================

  const validate = () => {
    const newErrors = {};

    let valid = true;

    // =================================================
    // RECORD ID
    // =================================================

    if (recordId === null || recordId === undefined || recordId === "") {
      message.error("Không xác định được dữ liệu cần cập nhật.");

      return false;
    }

    // =================================================
    // PROJECT
    // =================================================

    if (
      selectedProject === null ||
      selectedProject === undefined ||
      selectedProject === ""
    ) {
      newErrors.idProject = "Vui lòng chọn Dự án.";

      valid = false;
    }

    // =================================================
    // TEAM LEADER
    //
    // Nếu là record đội trưởng thì không bắt buộc
    // =================================================

    if (
      !currentIsTeamLeader &&
      (selectedTeamLeader === null ||
        selectedTeamLeader === undefined ||
        selectedTeamLeader === "")
    ) {
      newErrors.idTeamLeader = "Vui lòng chọn Đội trưởng.";

      valid = false;
    }

    setErrors(newErrors);

    return valid;
  };

  // =====================================================
  // LOAD EXISTING PROJECT RECORDS
  // =====================================================

  const loadExistingProjectRecords = async (projectId) => {
    const filter = {
      idProject: {
        $eq: projectId,
      },
    };

    const params = {
      filter: JSON.stringify(filter),

      page: 1,

      pageSize: 1000,

      sort: ["-id"],

      tree: false,
    };

    console.log("Load Existing Project Records Params:", params);

    const response = await ctx.request({
      url: `${TEAM_COLLECTION}:list`,

      method: "get",

      params,
    });

    const data = response?.data?.data || [];

    return Array.isArray(data) ? data : [];
  };

  // =====================================================
  // CHECK DUPLICATE
  //
  // Không tính record hiện tại đang Edit
  // =====================================================

  const findDuplicateRecord = (records) => {
    return records.find((record) => {
      // =========================================
      // EXCLUDE CURRENT RECORD
      // =========================================

      if (normalizeId(record.id) === normalizeId(recordId)) {
        return false;
      }

      // =========================================
      // EMPLOYEE
      // =========================================

      const employeeId = getRelationId(record.idEmployee);

      // =========================================
      // TEAM LEADER
      // =========================================

      const teamLeaderId = getRelationId(record.idTeamLeader);

      // =========================================
      // IS LEADER
      // =========================================

      const isLeader =
        record.isTeamLeader === true ||
        record.isTeamLeader === 1 ||
        record.isTeamLeader === "1" ||
        record.isTeamLeader === "true";

      // =========================================
      // CASE 1:
      // CURRENT RECORD IS TEAM LEADER
      // =========================================

      if (currentIsTeamLeader) {
        return (
          isLeader && normalizeId(employeeId) === normalizeId(currentEmployeeId)
        );
      }

      // =========================================
      // CASE 2:
      // CURRENT RECORD IS EMPLOYEE
      // =========================================

      return (
        !isLeader &&
        normalizeId(employeeId) === normalizeId(currentEmployeeId) &&
        normalizeId(teamLeaderId) === normalizeId(selectedTeamLeader)
      );
    });
  };

  // =====================================================
  // GET EMPLOYEE LABEL BY ID
  // =====================================================

  const getTeamLeaderLabelById = (employeeId) => {
    const employee = teamLeaders.find(
      (item) => normalizeId(item.id) === normalizeId(employeeId),
    );

    if (employee) {
      return getEmployeeLabel(employee);
    }

    return `ID: ${employeeId}`;
  };

  // =====================================================
  // UPDATE RECORD
  // =====================================================

  const updateRecord = async () => {
    const payload = {
      idProject: selectedProject,

      idTeamLeader: currentIsTeamLeader ? null : selectedTeamLeader,
    };

    console.log("Update Team Record ID:", recordId);

    console.log("Update Team Record Payload:", payload);

    await ctx.request({
      url: `${TEAM_COLLECTION}:update`,

      method: "post",

      params: {
        filterByTk: recordId,
      },

      data: payload,
    });

    message.success("Đã cập nhật thông tin nhân viên thi công.");

    // =================================================
    // REFRESH PARENT
    // =================================================

    if (ctx.resource?.refresh) {
      await ctx.resource.refresh();
    }

    // =================================================
    // CLOSE
    // =================================================

    ctx.view?.close?.();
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

      // =================================================
      // LOAD RECORDS OF SELECTED PROJECT
      // =================================================

      const existingRecords = await loadExistingProjectRecords(selectedProject);

      console.log("Existing Records:", existingRecords);

      // =================================================
      // CHECK DUPLICATE
      // =================================================

      const duplicateRecord = findDuplicateRecord(existingRecords);

      // =================================================
      // DUPLICATE WARNING
      // =================================================

      if (duplicateRecord) {
        const duplicateEmployeeId = getRelationId(duplicateRecord.idEmployee);

        const duplicateLeaderId = getRelationId(duplicateRecord.idTeamLeader);

        let warningMessage = "Dữ liệu này đã tồn tại trong dự án.";

        // =============================================
        // EMPLOYEE RECORD
        // =============================================

        if (!currentIsTeamLeader) {
          const leaderName = getTeamLeaderLabelById(duplicateLeaderId);

          warningMessage = `Nhân viên này đã tồn tại trong dự án thuộc đội của đội trưởng ${leaderName}.`;
        }

        // =============================================
        // TEAM LEADER RECORD
        // =============================================

        if (currentIsTeamLeader) {
          warningMessage = "Đội trưởng này đã tồn tại trong dự án.";
        }

        // =================================================
        // CONFIRM
        // =================================================

        Modal.confirm({
          title: "Cảnh báo dữ liệu đã tồn tại",

          content: (
            <div>
              <div
                style={{
                  marginBottom: 8,
                }}
              >
                {warningMessage}
              </div>

              <div>Bạn có muốn tiếp tục cập nhật không?</div>
            </div>
          ),

          okText: "Xác nhận",

          cancelText: "Hủy",

          centered: true,

          onOk: async () => {
            try {
              setSaving(true);

              await updateRecord();
            } catch (error) {
              console.error("Confirm Update error:", error);

              console.error("Response:", error?.response?.data);

              message.error(
                error?.response?.data?.message || "Cập nhật dữ liệu thất bại.",
              );
            } finally {
              setSaving(false);
            }
          },

          onCancel: () => {
            setSaving(false);
          },
        });

        // Không chạy update tiếp
        return;
      }

      // =================================================
      // UPDATE
      // =================================================

      await updateRecord();
    } catch (error) {
      console.error("Save error:", error);

      console.error("Response:", error?.response?.data);

      message.error(
        error?.response?.data?.message || "Cập nhật dữ liệu thất bại.",
      );
    } finally {
      // Chỉ reset nếu không có Modal Confirm đang mở.
      // setTimeout giúp tránh loading bị tắt trước khi
      // người dùng click Confirm.
      setTimeout(() => {
        setSaving(false);
      }, 100);
    }
  };

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div
      style={{
        width: "100%",

        maxWidth: "100%",

        padding: "4px 0",

        boxSizing: "border-box",
      }}
    >
      {/* =========================================
                        DỰ ÁN
                    ========================================== */}

      <div
        style={{
          marginBottom: 16,
        }}
      >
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
          disabled
          filterOption={false}
          loading={loadingProjects}
          value={selectedProject}
          status={errors.idProject ? "error" : undefined}
          onChange={handleProjectChange}
          onSearch={handleProjectSearch}
          options={projects.map((project) => ({
            value: normalizeId(project.id),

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

      {/* =========================================
                        ĐỘI TRƯỞNG
                    ========================================== */}

      <div
        style={{
          marginBottom: 24,
        }}
      >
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
          disabled={currentIsTeamLeader}
          status={errors.idTeamLeader ? "error" : undefined}
          onChange={handleTeamLeaderChange}
          onSearch={handleTeamLeaderSearch}
          options={teamLeaders.map((leader) => ({
            value: normalizeId(leader.id),

            label: getEmployeeLabel(leader),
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

        {currentIsTeamLeader && (
          <Typography.Text
            type="secondary"
            style={{
              display: "block",

              marginTop: 4,

              fontSize: 12,
            }}
          >
            Đây là record đội trưởng nên không thể thay đổi Đội trưởng.
          </Typography.Text>
        )}
      </div>

      {/* =========================================
                        FOOTER
                    ========================================== */}

      <div
        style={{
          display: "flex",

          justifyContent: "flex-start",

          alignItems: "center",

          gap: 8,

          paddingTop: 12,

          borderTop: "1px solid #f0f0f0",
        }}
      >
        <Button
          type="primary"
          icon={<SaveOutlined />}
          loading={saving}
          onClick={handleSave}
        >
          Lưu
        </Button>
      </div>
    </div>
  );
};

// =========================================================
// RENDER
// =========================================================

ctx.render(<App />);
