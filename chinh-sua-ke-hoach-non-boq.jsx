// RunJS: Chỉnh sửa kế hoạch thi công Non BOQ.
const { React, antd, antdIcons, dayjs } = ctx.libs;
const { Form, Select, DatePicker, Input, InputNumber, Button, Table, Space, Tag, Modal, Spin, message, Typography, Flex, Tooltip } = antd;
const { PlusOutlined, DeleteOutlined, SaveOutlined, CopyOutlined, TeamOutlined, SnippetsOutlined, CloseOutlined } = antdIcons;
const { useState, useEffect, useRef } = React;

const PLAN = "PUN_Execution_Non_Boq_Plans";
const ASSIGNEE = "PUN_Execution_Non_Boq_Plan_Assignee";
const ITEM = "PUN_Execution_Non_Boq_Plan_Items";
const PARTICIPANT = "PUN_Execution_Non_Boq_Plan_Participants";
const PROJECT = "MD_Project";
const AREA = "PUN_Areas";
const PROJECT_EMPLOYEE = "PUN_Employee_MDProjects";
const PROCESS_TYPE = "PUN_Process_Types";
const CONSTRUCTION_CODE = "PUN_Construction_Codes";
const EMPLOYEE = "PUN_Employees";

const getCurrentUserRoles = async () => {
  const value = await ctx.getVar("ctx.user.roles.name");
  return (Array.isArray(value) ? value : [value])?.filter(r => r.startsWith("pun"))
    .map((role) => typeof role === "string" ? role : role?.name)
    .filter(Boolean);
};

const rowsOf = (r) => {
  const data = r?.data?.data ?? r?.data ?? [];
  return Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
};
const list = async (collection, params = {}) => rowsOf(await ctx.request({ url: `${collection}:list`, method: "get", params: { page: 1, pageSize: 2000, ...params } }));
const create = async (collection, data) => {
  const response = await ctx.request({ url: `${collection}:create`, method: "post", data });
  return response?.data?.data || response?.data;
};
const destroyMany = (collection, records) => {
  const ids = (records || []).map((record) => typeof record === "object" ? record?.id : record).filter((id) => id != null);
  if (!ids.length) return Promise.resolve();
  return ctx.request({
    url: `${collection}:destroy`,
    method: "post",
    params: { filter: JSON.stringify({ id: { $in: ids } }) },
  });
};
const employeeLabel = (r) => r?.name || r?.fullName || r?.Name || r?.employee?.name || r?.employee?.fullName || `#${r?.idEmployee || r?.id}`;
const toNumber = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const getUnitPrice = (employee) => {
  const value = employee?.unitPrice;
  if (value && typeof value === "object") return toNumber(value.value ?? value.amount ?? value.price ?? value.unitPrice ?? value.id);
  return toNumber(value);
};
const newItem = () => ({ key: `item-${Date.now()}-${Math.random()}`, idProcessType: null, idConstructionCode: null, itemName: "", quantity: 1, unit: "CÔNG", employeeIds: [] });

const App = () => {
  const [form] = Form.useForm();
  const [projects, setProjects] = useState([]);
  const [projectIds, setProjectIds] = useState([]);
  const [projectIdsLoaded, setProjectIdsLoaded] = useState(false);
  const [isOnlyPunDTDP, setIsOnlyPunDTDP] = useState(false);
  const [rolesLoaded, setRolesLoaded] = useState(false);
  const currentUser = ctx.auth?.user || {};
  const [areas, setAreas] = useState([]);
  const [areaPage, setAreaPage] = useState(1);
  const [areaHasMore, setAreaHasMore] = useState(true);
  const [areaLoading, setAreaLoading] = useState(false);
  const [areaSearch, setAreaSearch] = useState("");
  const [employees, setEmployees] = useState([]);
  const [teamLeaders, setTeamLeaders] = useState([]);
  const [processTypes, setProcessTypes] = useState([]);
  const [codes, setCodes] = useState([]);
  const [processPage, setProcessPage] = useState(1);
  const [processHasMore, setProcessHasMore] = useState(true);
  const [processLoading, setProcessLoading] = useState(false);
  const [codePage, setCodePage] = useState(1);
  const [codeHasMore, setCodeHasMore] = useState(true);
  const [codeLoading, setCodeLoading] = useState(false);
  const optionTimers = useRef({ process: null, code: null });
  const optionSearch = useRef({ process: "", code: "" });
  const [items, setItems] = useState([newItem()]);
  const [busy, setBusy] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [editPlanId, setEditPlanId] = useState(null);
  const [existingPlan, setExistingPlan] = useState(null);
  const [existingAssignees, setExistingAssignees] = useState([]);
  const [existingItems, setExistingItems] = useState([]);
  const [existingParticipants, setExistingParticipants] = useState([]);
  const [projectId, setProjectId] = useState(null);
  const [projectPage, setProjectPage] = useState(1);
  const [projectHasMore, setProjectHasMore] = useState(true);
  const [projectLoading, setProjectLoading] = useState(false);
  const [projectSearch, setProjectSearch] = useState("");
  const projectSearchTimer = useRef(null);
  const areaSearchTimer = useRef(null);
  const areaRequestId = useRef(0);
  const [employeePicker, setEmployeePicker] = useState({ open: false, rowKey: null, selected: [] });
  const [copiedEmployees, setCopiedEmployees] = useState([]);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [employeePage, setEmployeePage] = useState(1);

  useEffect(() => {
    Promise.all([
      loadSelectOptions(PROCESS_TYPE, "", 1, false, setProcessTypes, setProcessPage, setProcessHasMore, setProcessLoading, ["id", "code", "name", "type"], ["id"]),
      loadSelectOptions(CONSTRUCTION_CODE, "", 1, false, setCodes, setCodePage, setCodeHasMore, setCodeLoading, ["id", "code"], ["code"]),
    ])
      .catch((e) => { console.error(e); message.error("Không thể tải dữ liệu danh mục."); });
  }, []);

  useEffect(() => {
    let cancelled = false;
    getCurrentUserRoles()
      .then((roles) => {
        if (!cancelled) setIsOnlyPunDTDP(roles.length === 1 && roles[0] === "pundtdp");
      })
      .catch((error) => {
        console.error("Không thể tải role hiện tại:", error);
        if (!cancelled) setIsOnlyPunDTDP(false);
      })
      .finally(() => { if (!cancelled) setRolesLoaded(true); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!rolesLoaded || !isOnlyPunDTDP) return;
    let cancelled = false;
    const loadAllowedProjects = async () => {
      try {
        const rows = [];
        let page = 1;
        while (!cancelled) {
          const response = await ctx.request({
            url: `${PROJECT_EMPLOYEE}:list`, method: "get", params: {
              page, pageSize: 2000, fields: ["idProject", "idEmployee"], appends: ["employee", "project"],
              filter: JSON.stringify({ "employee.phoneNumber": { $eq: currentUser.phone } }),
            },
          });
          const pageRows = rowsOf(response);
          rows.push(...pageRows);
          const meta = response?.data?.meta || {};
          const hasNext = typeof meta.hasNext === "boolean" ? meta.hasNext : page < Number(meta.totalPage || 1);
          if (!hasNext || !pageRows.length) break;
          page += 1;
        }
        if (!cancelled) setProjectIds([...new Set(rows.map((row) => Number(row.idProject?.id || row.idProject)).filter(Boolean))]);
      } catch (error) {
        console.error("Không thể tải danh sách dự án được phân công:", error);
        if (!cancelled) setProjectIds([]);
      } finally {
        if (!cancelled) setProjectIdsLoaded(true);
      }
    };
    setProjectIdsLoaded(false);
    loadAllowedProjects();
    return () => { cancelled = true; };
  }, [rolesLoaded, isOnlyPunDTDP]);

  useEffect(() => {
    if (!rolesLoaded || (isOnlyPunDTDP && !projectIdsLoaded)) return;
    loadProjects(1, "", false);
  }, [rolesLoaded, projectIdsLoaded, isOnlyPunDTDP]);

  const loadProjects = async (page = 1, keyword = "", append = false) => {
    if (isOnlyPunDTDP && (!projectIdsLoaded || !projectIds.length)) {
      setProjects([]);
      setProjectHasMore(false);
      setProjectLoading(false);
      return;
    }
    setProjectLoading(true);
    try {
      const conditions = [];
      if (isOnlyPunDTDP) conditions.push({ id: { $in: projectIds } });
      if (keyword.trim()) conditions.push({
        $or: [
          { Project_definition: { $includes: keyword.trim() } },
          { Name: { $includes: keyword.trim() } },
        ]
      });
      const response = await ctx.request({
        url: `${PROJECT}:list`, method: "get", params: {
          page, pageSize: 20, sort: ["-id"], fields: ["id", "Project_definition", "Name"],
          ...(conditions.length ? { filter: JSON.stringify({ $and: conditions }) } : {}),
        }
      });
      const rows = rowsOf(response);
      const meta = response?.data?.meta || {};
      const count = Number(meta.count ?? rows.length);
      setProjects((old) => append ? [...old, ...rows] : rows);
      setProjectPage(page);
      setProjectHasMore(typeof meta.hasNext === "boolean" ? meta.hasNext : page * 20 < count);
    } catch (e) { console.error(e); message.error("Không thể tải danh sách dự án."); }
    finally { setProjectLoading(false); }
  };
  const loadSelectOptions = async (collection, keyword, page, append, setter, setPage, setMore, setLoading, fields, sort) => {
    setLoading(true);
    try {
      const filter = keyword.trim()
        ? collection === CONSTRUCTION_CODE
          ? { code: { $includes: keyword.trim() } }
          : { $or: [{ code: { $includes: keyword.trim() } }, { name: { $includes: keyword.trim() } }] }
        : undefined;
      const response = await ctx.request({
        url: `${collection}:list`, method: "get", params: {
          page, pageSize: 20, fields, sort,
          ...(filter ? { filter: JSON.stringify(filter) } : {}),
        }
      });
      const rows = rowsOf(response);
      const total = Number(response?.data?.meta?.count ?? rows.length);
      setter((old) => append ? [...old, ...rows] : rows);
      setPage(page);
      setMore(page * 20 < total);
    } catch (e) { console.error(e); message.error("Không thể tải danh sách lựa chọn."); }
    finally { setLoading(false); }
  };
  const searchSelectOptions = (kind, value) => {
    optionSearch.current[kind] = value || "";
    const config = kind === "code"
      ? [CONSTRUCTION_CODE, setCodes, setCodePage, setCodeHasMore, setCodeLoading, ["id", "code"], ["code"]]
      : [PROCESS_TYPE, setProcessTypes, setProcessPage, setProcessHasMore, setProcessLoading, ["id", "code", "name", "type"], ["id"]];
    clearTimeout(optionTimers.current[kind]);
    optionTimers.current[kind] = setTimeout(() => loadSelectOptions(config[0], value, 1, false, ...config.slice(1)), 350);
  };
  const scrollSelectOptions = (kind, event) => {
    const el = event.target;
    if (el.scrollTop + el.offsetHeight < el.scrollHeight - 20) return;
    if (kind === "code" && !codeLoading && codeHasMore) loadSelectOptions(CONSTRUCTION_CODE, optionSearch.current.code, codePage + 1, true, setCodes, setCodePage, setCodeHasMore, setCodeLoading, ["id", "code"], ["code"]);
    if (kind === "process" && !processLoading && processHasMore) loadSelectOptions(PROCESS_TYPE, optionSearch.current.process, processPage + 1, true, setProcessTypes, setProcessPage, setProcessHasMore, setProcessLoading, ["id", "code", "name", "type"], ["id"]);
  };
  const searchProjects = (value) => {
    setProjectSearch(value);
    clearTimeout(projectSearchTimer.current);
    projectSearchTimer.current = setTimeout(() => loadProjects(1, value, false), 400);
  };
  const scrollProjects = (event) => {
    const el = event.target;
    if (el.scrollTop + el.offsetHeight >= el.scrollHeight - 20 && !projectLoading && projectHasMore) loadProjects(projectPage + 1, projectSearch, true);
  };

  const loadAreas = async (forProjectId, page = 1, keyword = "", append = false) => {
    const requestId = ++areaRequestId.current;
    setAreaLoading(true);
    try {
      const conditions = [{ f_IDProject: { $eq: Number(forProjectId) } }];
      if (keyword.trim()) conditions.push({ fullName: { $includes: keyword.trim() } });
      const response = await ctx.request({
        url: `${AREA}:list`, method: "get", params: {
          page, pageSize: 20, sort: ["fullName"], fields: ["id", "fullName", "f_IDProject"],
          filter: JSON.stringify({ $and: conditions }),
        },
      });
      if (requestId !== areaRequestId.current) return;
      const rows = rowsOf(response);
      const meta = response?.data?.meta || {};
      const total = Number(meta.count ?? rows.length);
      setAreas((previous) => append ? [...previous, ...rows] : rows);
      setAreaPage(page);
      setAreaHasMore(typeof meta.hasNext === "boolean" ? meta.hasNext : page * 20 < total);
    } catch (error) {
      if (requestId === areaRequestId.current) {
        console.error("Load areas error:", error);
        message.error("Không thể tải danh sách khu vực.");
      }
    } finally {
      if (requestId === areaRequestId.current) setAreaLoading(false);
    }
  };
  const searchAreas = (value) => {
    setAreaSearch(value);
    clearTimeout(areaSearchTimer.current);
    if (!projectId) return;
    areaSearchTimer.current = setTimeout(() => loadAreas(projectId, 1, value, false), 350);
  };
  const scrollAreas = (event) => {
    const el = event.target;
    if (el.scrollTop + el.offsetHeight >= el.scrollHeight - 20 && !areaLoading && areaHasMore && projectId) {
      loadAreas(projectId, areaPage + 1, areaSearch, true);
    }
  };

  const changeProject = async (id) => {
    setProjectId(id || null);
    clearTimeout(areaSearchTimer.current);
    setAreaSearch("");
    setAreaPage(1);
    form.setFieldValue("idArea", undefined);
    form.setFieldValue("assigneeIds", []);
    const clearedItems = items.map((row) => ({ ...row, employeeIds: [] }));
    setItems(clearedItems);
    form.setFieldValue("planItems", clearedItems);
    if (!id) { areaRequestId.current += 1; setAreas([]); setEmployees([]); setTeamLeaders([]); return; }
    setBusy(true);
    try {
      const teamLeaderFilter = [
        {
          isTeamLeader: {
            $isTruly: true,
          },
        },

        {
          idProject: {
            $eq: id,
          },
        }
      ];
      if (isOnlyPunDTDP) {
        teamLeaderFilter.push({
          'employee.phoneNumber': { $eq: currentUser?.phone }
        })
      }
      const [, projectRecords, leaders] = await Promise.all([
        loadAreas(id, 1, "", false),
        list(PROJECT_EMPLOYEE, { fields: ["id", "idProject", "idEmployee", "isTeamLeader", "employee"], appends: ["employee"], filter: JSON.stringify({ $and: [{ idProject: { $eq: id } }, { isTeamLeader: { $isFalsy: true } }] }) }),
        list(PROJECT_EMPLOYEE, { fields: ["id", "idProject", "idEmployee", "isTeamLeader", "employee"], appends: ["employee"], filter: JSON.stringify({ $and: teamLeaderFilter }) }),
      ]);
      const ids = [...new Set(projectRecords.map((r) => Number(r.idEmployee?.id || r.idEmployee)).filter(Boolean))];
      const allEmployees = ids.length ? await list(EMPLOYEE, { fields: ["id", "code", "name", "fullName", "unitPrice", "idSkillLevel"], appends: ["Position", "skillLevel", "unitPrice"], filter: JSON.stringify({ id: { $in: ids } }) }) : [];
      setEmployees(allEmployees);
      setTeamLeaders(leaders);
    } catch (e) { console.error(e); message.error("Không thể tải khu vực hoặc đội trưởng."); }
    finally { setBusy(false); }
  };

  useEffect(() => {
    let cancelled = false;
    const initialize = async () => {
      try {
        let contextRecord = null;
        try { contextRecord = await ctx.getVar("ctx.popup.record"); } catch (error) { console.warn("Cannot read popup record:", error); }
        let recordId = typeof contextRecord === "object"
          ? contextRecord?.id || contextRecord?.filterByTk || contextRecord?.executionPlanId
          : contextRecord;
        if (!recordId) {
          const pathMatch = window.location?.pathname?.match(/filterbytk\/([^/?#]+)/i);
          const query = new URLSearchParams(window.location?.search || "");
          recordId = pathMatch?.[1] || query.get("filterbytk") || query.get("id");
        }
        if (!recordId) throw new Error("Không tìm thấy ID kế hoạch cần chỉnh sửa.");

        const response = await ctx.request({
          url: `${PLAN}:get`, method: "get", params: {
            filterByTk: recordId,
            appends: [
              "project",
              "area",
              "constructionCode",
              "planAssignees",
              "planAssignees.employee",
              "executionPlanItems",
              "executionPlanItems.executionPlanParticipants",
              "executionPlanItems.executionPlanParticipants.employee",
            ],
          },
        });
        const plan = response?.data?.data ?? response?.data;
        if (!plan) throw new Error(`Không tìm thấy kế hoạch #${recordId}.`);
        const projectIdValue = Number(plan.projectId?.id || plan.projectId);
        const areaIdValue = Number(plan.area?.id || plan.areaId?.id || plan.areaId);
        setEditPlanId(plan.id || recordId);
        setExistingPlan(plan);
        await changeProject(projectIdValue);
        if (plan.project) setProjects((previous) => previous.some((project) => String(project.id) === String(projectIdValue)) ? previous : [plan.project, ...previous]);
        if (plan.area) setAreas((previous) => previous.some((area) => String(area.id) === String(areaIdValue)) ? previous : [plan.area, ...previous]);

        const assigneeRows = Array.isArray(plan.planAssignees) ? plan.planAssignees : [];
        const planItemRows = Array.isArray(plan.executionPlanItems) ? plan.executionPlanItems : [];
        const participantRows = planItemRows.flatMap((row) => Array.isArray(row.executionPlanParticipants) ? row.executionPlanParticipants : []);
        if (cancelled) return;

        const loadedItems = planItemRows.map((row) => ({
          key: `edit-item-${row.id}`,
          existingId: row.id,
          idProcessType: Number(row.processTypeId?.id || row.processTypeId) || null,
          idConstructionCode: Number(row.constructionCodeId?.id || row.constructionCodeId) || null,
          itemName: row.itemName || "",
          quantity: Number(row.plannedQuantity) || 0,
          unit: row.unit || "CÔNG",
          employeeIds: (Array.isArray(row.executionPlanParticipants) ? row.executionPlanParticipants : [])
            .map((participant) => Number(participant.employeeId?.id || participant.employeeId || participant.employee?.id))
            .filter(Boolean),
        }));
        const selectedAssignees = assigneeRows
          .map((row) => Number(row.employeeId?.id || row.employeeId || row.employee?.id))
          .filter(Boolean);
        const rows = loadedItems.length ? loadedItems : [newItem()];
        setExistingAssignees(assigneeRows);
        setExistingItems(planItemRows);
        setExistingParticipants(participantRows);
        setItems(rows);
        form.setFieldsValue({
          idProject: projectIdValue,
          idArea: areaIdValue,
          assigneeIds: selectedAssignees,
          startDate: plan.startDate ? dayjs(plan.startDate) : null,
          endDate: plan.endDate ? dayjs(plan.endDate) : null,
          planItems: rows,
        });
      } catch (error) {
        console.error("Load Non BOQ execution plan for edit error:", error);
        message.error(error?.message || "Không thể tải kế hoạch cần chỉnh sửa.");
      } finally {
        if (!cancelled) setInitialLoading(false);
      }
    };
    initialize();
    return () => { cancelled = true; };
  }, []);

  const update = (key, field, value) => {
    const index = items.findIndex((row) => row.key === key);
    if (index >= 0) form.setFieldValue(["planItems", index, field], value);
    setItems((prev) => prev.map((r) => r.key === key ? { ...r, [field]: value } : r));
  };
  const removeItem = (key) => {
    if (items.length <= 1) return;
    const next = items.filter((r) => r.key !== key);
    setItems(next);
    form.setFieldValue("planItems", next);
  };
  const calc = (row) => {
    const perEmployee = row.employeeIds.length ? toNumber(row.quantity) / row.employeeIds.length : 0;
    const calculations = row.employeeIds.map((id) => {
      const employee = employees.find((e) => String(e.id) === String(id));
      return employee ? { id: Number(id), employee, hours: perEmployee, amount: getUnitPrice(employee) * perEmployee } : null;
    }).filter(Boolean);
    return { perEmployee, total: calculations.reduce((sum, c) => sum + c.amount, 0), calculations };
  };
  const openEmployeePicker = (row) => setEmployeePicker({ open: true, rowKey: row.key, selected: [...row.employeeIds] });
  const saveEmployeePicker = () => {
    if (employeePicker.rowKey === "__all_items__") {
      const nextItems = items.map((row) => ({ ...row, employeeIds: [...employeePicker.selected] }));
      setItems(nextItems);
      form.setFieldValue("planItems", nextItems);
    } else {
      update(employeePicker.rowKey, "employeeIds", employeePicker.selected);
    }
    setEmployeePicker({ open: false, rowKey: null, selected: [] });
  };
  const openBulkEmployeePicker = () => setEmployeePicker({ open: true, rowKey: "__all_items__", selected: [] });
  const duplicateItem = (row) => {
    const i = items.findIndex((x) => x.key === row.key);
    const copy = { ...row, key: `item-${Date.now()}-${Math.random()}`, idProcessType: null, employeeIds: [...row.employeeIds] };
    const next = [...items.slice(0, i + 1), copy, ...items.slice(i + 1)];
    setItems(next);
    form.setFieldValue("planItems", next);
  };
  const employeeChoices = employees.filter((e) => {
    const q = employeeSearch.trim().toLocaleLowerCase();
    return !q || `${e.name || ""} ${e.fullName || ""} ${e.code || ""}`.toLocaleLowerCase().includes(q);
  });
  const employeePageSize = 10;
  const visibleEmployees = employeeChoices.slice((employeePage - 1) * employeePageSize, employeePage * employeePageSize);

  const submit = async (values) => {
    const submittedRows = (values.planItems || []).map((row, i) => ({ ...items[i], ...row }));
    const validRows = submittedRows.filter((r) => String(r.itemName || "").trim());
    if (!validRows.length) { message.warning("Vui lòng nhập ít nhất một hạng mục."); return; }
    const missing = validRows.find((r) => !r.idConstructionCode || !r.employeeIds?.length || !Number(r.quantity) || Number(r.quantity) <= 0);
    if (missing) { message.warning("Mỗi hạng mục cần có phân loại công việc, tổng số công lớn hơn 0 và ít nhất một nhân viên thực hiện."); return; }
    if (values.startDate.isBefore(dayjs(), "day") || values.endDate.isBefore(dayjs(), "day")) { message.warning("Ngày bắt đầu và ngày kết thúc không được trước ngày hiện tại."); return; }
    if (values.endDate.isBefore(values.startDate, "day")) { message.warning("Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu."); return; }
    const currentPlanId = editPlanId;
    const madeAssignees = []; const madeItems = []; const madeParticipants = [];
    setBusy(true);
    try {
      await ctx.request({
        url: `${PLAN}:update?filterByTk=${currentPlanId}`,
        method: "post",
        data: {
          projectId: values.idProject,
          areaId: values.idArea,
          startDate: values.startDate.format("YYYY-MM-DD"),
          endDate: values.endDate.format("YYYY-MM-DD"),
        },
      });
      const assigneePayloads = (values.assigneeIds || [])
        .filter((employeeId) => teamLeaders.some((e) => String(e.idEmployee?.id || e.idEmployee) === String(employeeId)))
        .map((employeeId) => ({ employeeId: Number(employeeId), executionPlanId: currentPlanId }));
      const createdAssigneesResponse = await create(ASSIGNEE, assigneePayloads);
      const savedAssignees = Array.isArray(createdAssigneesResponse)
        ? createdAssigneesResponse
        : createdAssigneesResponse ? [createdAssigneesResponse] : [];
      madeAssignees.push(...savedAssignees.filter((record) => record?.id));
      if (savedAssignees.length !== assigneePayloads.length || savedAssignees.some((record) => !record?.id)) {
        throw new Error("Không thể tạo đầy đủ đội trưởng được chỉ định.");
      }
      const itemPayloads = validRows.map((row) => ({
        executionPlanId: currentPlanId,
        processTypeId: row.idProcessType ? Number(row.idProcessType) : null,
        constructionCodeId: row.idConstructionCode ? Number(row.idConstructionCode) : null,
        itemName: row.itemName.trim(), note: "", unit: "CÔNG",
        plannedQuantity: Number(row.quantity),
      }));
      const createdItemsResponse = await create(ITEM, itemPayloads);
      const savedItems = Array.isArray(createdItemsResponse) ? createdItemsResponse : createdItemsResponse ? [createdItemsResponse] : [];
      if (savedItems.length !== validRows.length || savedItems.some((record) => !record?.id)) {
        madeItems.push(...savedItems.filter((record) => record?.id));
        throw new Error("Không thể tạo đầy đủ các hạng mục Non BOQ.");
      }
      madeItems.push(...savedItems);
      const participantPayloads = [];
      for (let rowIndex = 0; rowIndex < validRows.length; rowIndex += 1) {
        const row = validRows[rowIndex];
        const saved = savedItems[rowIndex];
        const { calculations } = calc(row);
        for (const calculation of calculations) {
          participantPayloads.push({
            executionPlanItemId: saved.id,
            employeeId: calculation.id,
            actualWorkHours: calculation.hours,
            actualTotalAmount: calculation.amount,
          });
        }
      }
      const createdParticipantsResponse = await create(PARTICIPANT, participantPayloads);
      const savedParticipants = Array.isArray(createdParticipantsResponse)
        ? createdParticipantsResponse
        : createdParticipantsResponse ? [createdParticipantsResponse] : [];
      madeParticipants.push(...savedParticipants.filter((record) => record?.id));
      if (savedParticipants.length !== participantPayloads.length || savedParticipants.some((record) => !record?.id)) {
        throw new Error("Không thể tạo đầy đủ danh sách nhân viên thực hiện.");
      }
      try { await destroyMany(PARTICIPANT, existingParticipants); } catch (e) { console.error("Delete old participants error:", e); }
      try { await destroyMany(ITEM, existingItems); } catch (e) { console.error("Delete old plan items error:", e); }
      try { await destroyMany(ASSIGNEE, existingAssignees); } catch (e) { console.error("Delete old assignees error:", e); }
      message.success("Cập nhật kế hoạch Non BOQ thành công.");
      if (ctx.view?.close) setTimeout(() => ctx.view.close(), 400);
    } catch (error) {
      console.error("Update Non BOQ plan error:", error);
      try { await destroyMany(PARTICIPANT, madeParticipants); } catch (e) { console.error("Rollback participants error:", e); }
      try { await destroyMany(ITEM, madeItems); } catch (e) { console.error("Rollback plan items error:", e); }
      try { await destroyMany(ASSIGNEE, madeAssignees); } catch (e) { console.error("Rollback assignees error:", e); }
      if (existingPlan && currentPlanId) {
        try {
          await ctx.request({
            url: `${PLAN}:update?filterByTk=${currentPlanId}`,
            method: "post",
            data: {
              projectId: existingPlan.projectId?.id || existingPlan.projectId,
              areaId: existingPlan.areaId?.id || existingPlan.areaId,
              startDate: existingPlan.startDate,
              endDate: existingPlan.endDate,
            },
          });
        } catch (rollbackError) { console.error("Rollback plan update error:", rollbackError); }
      }
      message.error(error?.message || "Cập nhật kế hoạch thất bại.");
    } finally { setBusy(false); }
  };

  const columns = [
    { title: "Tên hạng mục", width: 220, fixed: "left", render: (_, r, i) => <Form.Item name={["planItems", i, "itemName"]} rules={[{ required: true, whitespace: true, message: "Vui lòng nhập tên hạng mục." }]} style={{ marginBottom: 0 }}><Input placeholder="Nhập tên hạng mục" /></Form.Item> },
    { title: "Phân loại công việc", width: 200, render: (_, r, i) => <Form.Item name={["planItems", i, "idConstructionCode"]} rules={[{ required: true, message: "Vui lòng chọn phân loại công việc." }]} style={{ marginBottom: 0 }}><Select showSearch allowClear filterOption={false} style={{ width: "100%" }} placeholder="Chọn phân loại" optionFilterProp="label" loading={codeLoading} onSearch={(v) => searchSelectOptions("code", v)} onPopupScroll={(e) => scrollSelectOptions("code", e)} options={codes.map((x) => ({ value: x.id, label: x.code || "" }))} /></Form.Item> },
    { title: "Công đoạn khai báo", width: 220, render: (_, r, i) => <Form.Item name={["planItems", i, "idProcessType"]} style={{ marginBottom: 0 }}><Select showSearch allowClear filterOption={false} style={{ width: "100%" }} placeholder="Chọn công đoạn (không bắt buộc)" optionFilterProp="label" loading={processLoading} onSearch={(v) => searchSelectOptions("process", v)} onPopupScroll={(e) => scrollSelectOptions("process", e)} options={processTypes.map((x) => ({ value: x.id, label: `${x.name || x.code}${x.code && x.name ? ` (${x.code})` : ""}` }))} /></Form.Item> },
    { title: "Tổng số công", width: 180, render: (_, r, i) => <Form.Item name={["planItems", i, "quantity"]} rules={[{ required: true, message: "Vui lòng nhập tổng số công." }, { type: "number", min: 0.01, message: "Tổng số công phải lớn hơn 0." }]} style={{ marginBottom: 0 }}><InputNumber min={0.01} step={0.01} precision={2} suffix="CÔNG" style={{ width: "100%" }} /></Form.Item> },
    { title: "Số công / nhân viên", width: 165, render: (_, r) => <Form.Item style={{ marginBottom: 0 }}><InputNumber readOnly controls={false} precision={2} style={{ width: "100%" }} value={calc(r).perEmployee} /></Form.Item> },
    { title: "Thành tiền (VNĐ)", width: 170, render: (_, r) => <Form.Item style={{ marginBottom: 0 }}><InputNumber readOnly controls={false} precision={2} style={{ width: "100%" }} value={calc(r).total} formatter={(v) => toNumber(v).toLocaleString("vi-VN")} /></Form.Item> },
    {
      title: "Nhân viên thực hiện", width: 300, render: (_, r, i) => <>
        <Form.Item name={["planItems", i, "employeeIds"]} hidden rules={[{ required: true, type: "array", min: 1, message: "Vui lòng chọn nhân viên thực hiện." }]}><Select mode="multiple" /></Form.Item>
        <Flex wrap="wrap" gap={4}>
          {r.employeeIds.length ? r.employeeIds.map((id) => { const emp = employees.find((e) => String(e.id) === String(id)); return <Tag key={id} closable closeIcon={<CloseOutlined />} onClose={(e) => { e.preventDefault(); update(r.key, "employeeIds", r.employeeIds.filter((x) => String(x) !== String(id))); }}>{employeeLabel(emp || { id })}</Tag>; }) : <Typography.Text type="secondary">Chưa có nhân viên</Typography.Text>}
        </Flex>
      </>
    },
    {
      title: "Thao tác", width: 145, fixed: "right", render: (_, r) => <Space size={0}>
        <Tooltip title="Thêm nhân viên"><Button type="text" icon={<TeamOutlined />} onClick={() => openEmployeePicker(r)} /></Tooltip>
        <Tooltip title="Sao chép nhân viên"><Button type="text" icon={<CopyOutlined />} onClick={() => setCopiedEmployees([...r.employeeIds])} /></Tooltip>
        <Tooltip title="Dán nhân viên"><Button type="text" icon={<SnippetsOutlined />} disabled={!copiedEmployees.length} onClick={() => update(r.key, "employeeIds", [...copiedEmployees])} /></Tooltip>
        <Tooltip title="Nhân bản hạng mục"><Button type="text" icon={<CopyOutlined />} onClick={() => duplicateItem(r)} /></Tooltip>
        <Tooltip title="Xóa hạng mục"><Button danger type="text" icon={<DeleteOutlined />} onClick={() => removeItem(r.key)} /></Tooltip>
      </Space>
    },
  ];

  return <Spin spinning={busy || initialLoading}>
    <Form form={form} layout="vertical" onFinish={submit} onValuesChange={(_, allValues) => {
      if (Array.isArray(allValues.planItems)) {
        setItems((previous) => allValues.planItems.map((row, index) => ({ ...previous[index], ...row, key: row?.key || previous[index]?.key || `item-form-${index}` })));
      }
    }} initialValues={{ startDate: dayjs?.(), endDate: dayjs?.(), assigneeIds: [], planItems: items }}>
      <Flex align="start" gap={16} style={{ width: "100%" }}>
        <Form.Item label="Dự án" name="idProject" rules={[{ required: true, message: "Vui lòng chọn dự án." }]} style={{ flex: 1, minWidth: 260 }}>
          <Select showSearch filterOption={false} disabled={!rolesLoaded || (isOnlyPunDTDP && !projectIdsLoaded)} loading={projectLoading} optionFilterProp="label" placeholder="Chọn dự án" onSearch={searchProjects} onPopupScroll={scrollProjects} options={(isOnlyPunDTDP && (!projectIdsLoaded || !projectIds.length) ? [] : [...(existingPlan?.project && !projects.some((p) => String(p.id) === String(existingPlan.project.id)) ? [existingPlan.project] : []), ...projects]).map((p) => ({ value: p.id, label: [p.Project_definition, p.Name].filter(Boolean).join(" - ") || `Dự án #${p.id}` }))} onChange={changeProject} />
        </Form.Item>
        <Form.Item label="Khu vực" name="idArea" rules={[{ required: true, message: "Vui lòng chọn khu vực." }]} style={{ flex: 1, minWidth: 220 }}>
          <Select showSearch filterOption={false} loading={areaLoading} disabled={!projectId} placeholder="Chọn khu vực" onSearch={searchAreas} onPopupScroll={scrollAreas} options={areas.map((a) => ({ value: a.id, label: a.fullName || `Khu vực #${a.id}` }))} />
        </Form.Item>
      </Flex>
      <Flex align="start" gap={16} style={{ width: "100%" }}>
        <Form.Item label="Đội trưởng" name="assigneeIds" rules={[{ required: true, message: "Vui lòng chọn đội trưởng." }]} style={{ flex: 1, minWidth: 250 }}>
          <Select mode="multiple" showSearch optionFilterProp="label" allowClear={!isOnlyPunDTDP} disabled={!projectId || isOnlyPunDTDP} placeholder="Chọn đội trưởng" options={teamLeaders.map((e) => ({ value: e.idEmployee?.id || e.idEmployee, label: employeeLabel(e) }))} />
        </Form.Item>
        <Flex gap={16} style={{ flex: 1, minWidth: 380 }}>
          <Form.Item label="Ngày bắt đầu" name="startDate" rules={[{ required: true, message: "Vui lòng chọn ngày bắt đầu." }]} style={{ flex: 1 }}>
            <DatePicker format="DD/MM/YYYY" disabledDate={(current) => current && current.isBefore(dayjs(), "day")} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="Ngày kết thúc" name="endDate" dependencies={["startDate"]} rules={[
            { required: true, message: "Vui lòng chọn ngày kết thúc." },
            ({ getFieldValue }) => ({
              validator(_, value) {
                const startDate = getFieldValue("startDate");
                if (!value || !startDate || !value.isBefore(startDate, "day")) return Promise.resolve();
                return Promise.reject(new Error("Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu."));
              },
            }),
          ]} style={{ flex: 1 }}>
            <DatePicker format="DD/MM/YYYY" disabledDate={(current) => {
              const startDate = form.getFieldValue("startDate");
              return current && (current.isBefore(dayjs(), "day") || (startDate && current.isBefore(startDate, "day")));
            }} style={{ width: "100%" }} />
          </Form.Item>
        </Flex>
      </Flex>
      <Flex align="center" justify="space-between" style={{ marginBottom: 12 }}>
        <Space><Typography.Title level={5} style={{ margin: 0 }}>Hạng mục kế hoạch</Typography.Title><Tag color="blue">Non BOQ</Tag></Space>
        <Button icon={<TeamOutlined />} onClick={openBulkEmployeePicker}>Thêm nhân viên thực hiện</Button>
      </Flex>
      <Table rowKey="key" size="small" bordered pagination={false} scroll={{ x: 1300 }} columns={columns} dataSource={items} />
      <Space style={{ marginTop: 12 }}>
        <Button icon={<PlusOutlined />} onClick={() => {
          const next = [...items, newItem()];
          setItems(next);
          form.setFieldValue("planItems", next);
        }}>Thêm hạng mục</Button>
      </Space>
      <Flex justify="end" style={{ marginTop: -32, marginBottom: 16 }}><Button type="primary" icon={<SaveOutlined />} htmlType="submit">Cập nhật kế hoạch</Button></Flex>
    </Form>
    <Modal title="Chọn nhân viên thực hiện" open={employeePicker.open} onCancel={() => setEmployeePicker({ open: false, rowKey: null, selected: [] })} onOk={saveEmployeePicker} okText="Áp dụng" cancelText="Hủy" width={760}>
      <Space style={{ marginBottom: 12 }}>
        <Input.Search allowClear placeholder="Tìm mã hoặc tên nhân viên" value={employeeSearch} onChange={(e) => { setEmployeeSearch(e.target.value); setEmployeePage(1); }} style={{ width: 300 }} />
        <Button onClick={() => setEmployeePicker((s) => ({ ...s, selected: employeeChoices.map((e) => Number(e.id)) }))}>Chọn tất cả</Button>
        <Button onClick={() => setEmployeePicker((s) => ({ ...s, selected: [] }))}>Bỏ chọn</Button>
      </Space>
      <Table size="small" rowKey="id" dataSource={visibleEmployees} pagination={{ current: employeePage, pageSize: employeePageSize, total: employeeChoices.length, onChange: setEmployeePage }} rowSelection={{ selectedRowKeys: employeePicker.selected, preserveSelectedRowKeys: true, onChange: (keys) => setEmployeePicker((s) => ({ ...s, selected: keys })) }} columns={[
        { title: "Mã nhân viên", dataIndex: "code", width: 130 },
        { title: "Tên nhân viên", render: (_, e) => employeeLabel(e) },
        { title: "Chức vụ", render: (_, e) => e.Position?.name || e.position?.name || "-" },
        { title: "Tay nghề", render: (_, e) => e.skillLevel?.name || e.skillLevel?.title || "-" },
      ]} />
    </Modal>
  </Spin>;
};

ctx.render(<App />);
