const {
    React,
    antd,
    antdIcons,
} = ctx.libs;

const {
    Button,
    Typography,
    Select,
    message,
    Spin,
} = antd;

const {
    SaveOutlined,
} = antdIcons;

const {
    useState,
    useEffect,
    useRef,
} = React;


// =========================================================
// CONFIG
// =========================================================

const SM_PROJECT_COLLECTION = 'PUN_SM_MDProjects';
const EMPLOYEE_COLLECTION = 'PUN_Employees';
const PROJECT_COLLECTION = 'MD_Project';

const SEARCH_LIMIT = 10000;
const SEARCH_DEBOUNCE = 300;


// =========================================================
// APP - EDIT SM DỰ ÁN (FIX LOAD DỰ ÁN BAN ĐẦU)
// =========================================================

const App = () => {

    // =====================================================
    // STATE
    // =====================================================

    const [recordId, setRecordId] = useState(null);

    const [projects, setProjects] = useState([]);
    const [employees, setEmployees] = useState([]);

    const [selectedProject, setSelectedProject] = useState(null);
    const [selectedEmployee, setSelectedEmployee] = useState(null);

    const [loadingDetail, setLoadingDetail] = useState(true);
    const [loadingProjects, setLoadingProjects] = useState(false);
    const [loadingEmployees, setLoadingEmployees] = useState(false);
    const [saving, setSaving] = useState(false);

    const [errors, setErrors] = useState({});


    // =====================================================
    // SEARCH TIMER & RETRY TIMER
    // =====================================================

    const projectSearchTimer = useRef(null);
    const employeeSearchTimer = useRef(null);
    const retryFetchTimer = useRef(null);


    // =====================================================
    // HELPER - NORMALIZE ID & RELATIONS
    // =====================================================

    const normalizeId = (value) => {
        if (value === null || value === undefined || value === '') {
            return null;
        }
        return String(value);
    };

    const getRelationObject = (value) => {
        if (value && typeof value === 'object') {
            return value;
        }
        return null;
    };

    const getRelationId = (value) => {
        if (value === null || value === undefined) {
            return null;
        }
        if (typeof value === 'object') {
            if (value.id !== undefined && value.id !== null) {
                return value.id;
            }
            return null;
        }
        return value;
    };

    const getRecordIdFromCtx = () => {
        const rawId = ctx?.popup?.resource?.filterByTk || ctx?.record?.id || ctx?.data?.id;
        if (rawId !== null && rawId !== undefined && rawId !== '') {
            const num = Number(rawId);
            return isNaN(num) ? rawId : num;
        }
        return null;
    };


    // =====================================================
    // LABELS HELPER
    // =====================================================

    const getProjectLabel = (project) => {
        if (!project) return '';
        return [
            project?.Project_definition,
            project?.Name,
        ]
            .filter(v => v !== null && v !== undefined && String(v).trim() !== '')
            .join(' - ');
    };

    const getEmployeeLabel = (employee) => {
        if (!employee) return '';
        const code = employee.code || employee.Employee_ID || '';
        const name = employee.name || employee.fullName || employee.Full_Name || employee.Name || '';

        return [code, name]
            .filter(v => v !== null && v !== undefined && String(v).trim() !== '')
            .join(' - ');
    };


    // =====================================================
    // FETCH SINGLE PROJECT BY ID (FALLBACK)
    // =====================================================

    const fetchSingleProject = async (projId) => {
        if (!projId) return null;
        try {
            const response = await ctx.request({
                url: `${PROJECT_COLLECTION}:get`,
                method: 'get',
                params: {
                    filterByTk: projId,
                },
            });
            return response?.data?.data || null;
        } catch (err) {
            console.error('Fetch single project error:', err);
            return null;
        }
    };


    // =====================================================
    // LOAD PROJECTS
    // =====================================================

    const loadProjects = async (search = '', initialObj = null) => {
        try {
            setLoadingProjects(true);

            const params = {
                page: 1,
                pageSize: SEARCH_LIMIT,
                sort: ['-id'],
            };

            const keyword = String(search || '').trim();

            if (keyword !== '') {
                params.filter = JSON.stringify({
                    $or: [
                        { Name: { $ilike: `%${keyword}%` } },
                        { Project_definition: { $ilike: `%${keyword}%` } }
                    ]
                });
            }

            const response = await ctx.request({
                url: `${PROJECT_COLLECTION}:list`,
                method: 'get',
                params,
            });

            const data = response?.data?.data || [];
            let list = Array.isArray(data) ? data : [];

            // Nếu có initialObj từ detail mà chưa có trong list, ép chèn vào đầu danh sách
            if (initialObj && initialObj.id) {
                const exists = list.some(item => normalizeId(item.id) === normalizeId(initialObj.id));
                if (!exists) {
                    list = [initialObj, ...list];
                }
            }

            setProjects(list);

        } catch (error) {
            console.error('Load Projects error:', error);
            message.error('Không thể tải danh sách dự án.');
        } finally {
            setLoadingProjects(false);
        }
    };


    // =====================================================
    // LOAD EMPLOYEES
    // =====================================================

    const loadEmployees = async (search = '', initialObj = null) => {
        try {
            setLoadingEmployees(true);

            const filter = {
                $and: [
                    { deletedAt: { $empty: true } },
                    { status: { $eq: 'ACTIVE' } },
                    { idPosition: { $in: [7] } },
                ],
            };

            const keyword = String(search || '').trim();

            if (keyword !== '') {
                filter.$and.push({
                    $or: [
                        { code: { $ilike: `%${keyword}%` } },
                        { Employee_ID: { $ilike: `%${keyword}%` } },
                        { name: { $ilike: `%${keyword}%` } },
                        { fullName: { $ilike: `%${keyword}%` } },
                    ],
                });
            }

            const params = {
                filter: JSON.stringify(filter),
                page: 1,
                pageSize: SEARCH_LIMIT,
                sort: ['-id'],
                tree: false,
            };

            const response = await ctx.request({
                url: `${EMPLOYEE_COLLECTION}:list`,
                method: 'get',
                params,
            });

            const data = response?.data?.data || [];
            let list = Array.isArray(data) ? data : [];

            if (initialObj && initialObj.id) {
                const exists = list.some(item => normalizeId(item.id) === normalizeId(initialObj.id));
                if (!exists) {
                    list = [initialObj, ...list];
                }
            }

            setEmployees(list);

        } catch (error) {
            console.error('Load Employees error:', error);
            message.error('Không thể tải danh sách nhân viên.');
        } finally {
            setLoadingEmployees(false);
        }
    };


    // =====================================================
    // LOAD DETAIL RECORD
    // =====================================================

    const loadDetail = async (targetId, retryCount = 0) => {
        const idToUse = targetId || getRecordIdFromCtx();

        if (!idToUse) {
            if (retryCount < 5) {
                retryFetchTimer.current = setTimeout(() => {
                    loadDetail(null, retryCount + 1);
                }, 200);
                return;
            }

            setLoadingDetail(false);
            message.error('Không tìm thấy ID bản ghi cần chỉnh sửa.');
            return;
        }

        setRecordId(idToUse);

        try {
            setLoadingDetail(true);

            const response = await ctx.request({
                url: `${SM_PROJECT_COLLECTION}:get`,
                method: 'get',
                params: {
                    filter: JSON.stringify({ id: { $eq: idToUse } }),
                    append: ['project', 'employee'],
                },
            });

            const data = response?.data?.data;

            if (data) {
                const projId = getRelationId(data.projectId) || getRelationId(data.project);
                const empId = getRelationId(data.idEmployee) || getRelationId(data.employee);

                let projObj = getRelationObject(data.project) || getRelationObject(data.projectId);
                let empObj = getRelationObject(data.employee) || getRelationObject(data.idEmployee);

                // Nếu chưa lấy được object Dự án từ quan hệ, tự động query trực tiếp chi tiết Dự án
                if (!projObj && projId) {
                    projObj = await fetchSingleProject(projId);
                }

                setSelectedProject(projId);
                setSelectedEmployee(empId);

                // Load song song 2 danh sách với initialObj chuẩn xác
                await Promise.all([
                    loadProjects('', projObj),
                    loadEmployees('', empObj),
                ]);

            } else {
                message.error('Bản ghi không tồn tại hoặc đã bị xóa.');
            }

        } catch (error) {
            console.error('Load Detail error:', error);
            message.error('Không thể tải thông tin bản ghi.');
        } finally {
            setLoadingDetail(false);
        }
    };


    // =====================================================
    // INITIAL LOAD
    // =====================================================

    useEffect(() => {
        loadDetail();

        return () => {
            if (projectSearchTimer.current) clearTimeout(projectSearchTimer.current);
            if (employeeSearchTimer.current) clearTimeout(employeeSearchTimer.current);
            if (retryFetchTimer.current) clearTimeout(retryFetchTimer.current);
        };
    }, []);


    // =====================================================
    // SEARCH HANDLERS
    // =====================================================

    const handleProjectSearch = (value) => {
        if (projectSearchTimer.current) clearTimeout(projectSearchTimer.current);
        projectSearchTimer.current = setTimeout(() => {
            loadProjects(value);
        }, SEARCH_DEBOUNCE);
    };

    const handleEmployeeSearch = (value) => {
        if (employeeSearchTimer.current) clearTimeout(employeeSearchTimer.current);
        employeeSearchTimer.current = setTimeout(() => {
            loadEmployees(value);
        }, SEARCH_DEBOUNCE);
    };


    // =====================================================
    // CHANGE HANDLERS
    // =====================================================

    const handleProjectChange = (value) => {
        setSelectedProject(value);
        setErrors(prev => {
            const next = { ...prev };
            delete next.projectId;
            return next;
        });
    };

    const handleEmployeeChange = (value) => {
        setSelectedEmployee(value);
        setErrors(prev => {
            const next = { ...prev };
            delete next.idEmployee;
            return next;
        });
    };


    // =====================================================
    // VALIDATE FORM
    // =====================================================

    const validate = () => {
        const newErrors = {};
        let valid = true;

        if (!selectedProject) {
            newErrors.projectId = 'Vui lòng chọn Dự án.';
            valid = false;
        }

        if (!selectedEmployee) {
            newErrors.idEmployee = 'Vui lòng chọn Nhân viên SM.';
            valid = false;
        }

        setErrors(newErrors);
        return valid;
    };


    // =====================================================
    // CHECK EXISTING SM IN OTHER RECORD
    // =====================================================

    const checkExistSM = async () => {
        const filter = {
            $and: [
                { projectId: { $eq: selectedProject } },
                { idEmployee: { $eq: selectedEmployee } },
                { id: { $ne: recordId } }
            ]
        };

        const params = {
            filter: JSON.stringify(filter),
            page: 1,
            pageSize: 1,
        };

        const response = await ctx.request({
            url: `${SM_PROJECT_COLLECTION}:list`,
            method: 'get',
            params,
        });

        const data = response?.data?.data || [];
        return data.length > 0;
    };


    // =====================================================
    // UPDATE
    // =====================================================

    const handleSave = async () => {
        if (!validate()) return;

        if (!recordId) {
            message.error('Không tìm thấy ID bản ghi.');
            return;
        }

        try {
            setSaving(true);

            const isExist = await checkExistSM();

            if (isExist) {
                const empObj = employees.find(e => normalizeId(e.id) === normalizeId(selectedEmployee));
                const empName = getEmployeeLabel(empObj) || `ID: ${selectedEmployee}`;

                message.error(`Nhân viên ${empName} đã được phân công làm SM cho dự án này ở một bản ghi khác.`);
                return;
            }

            const payload = {
                id: recordId,
                projectId: selectedProject,
                idEmployee: selectedEmployee,
            };

            await ctx.request({
                url: `${SM_PROJECT_COLLECTION}:update`,
                method: 'post',
                data: payload,
                params: {
                    filterByTk: recordId
                }
            });

            message.success('Cập nhật SM Dự án thành công.');

            if (ctx?.view?.close) {
                ctx.view.close();
            }

            if (ctx?.refresh) {
                ctx.refresh();
            }

        } catch (error) {
            console.error('Update SM error:', error);
            message.error(
                error?.response?.data?.message || 'Cập nhật thất bại.'
            );
        } finally {
            setSaving(false);
        }
    };


    // =====================================================
    // RENDER
    // =====================================================

    if (loadingDetail) {
        return (
            <div style={{ padding: '32px 0', textAlign: 'center' }}>
                <Spin tip="Đang tải dữ liệu..." />
            </div>
        );
    }

    return (
        <div style={{ width: '100%', padding: '4px 0', boxSizing: 'border-box' }}>

            {/* DỰ ÁN */}
            <div style={{ marginBottom: 16 }}>
                <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
                    <span style={{ color: '#ff4d4f', marginRight: 4 }}>*</span>
                    Dự án
                </Typography.Text>

                <Select
                    style={{ width: '100%' }}
                    placeholder="Chọn Dự án"
                    showSearch
                    allowClear
                    filterOption={false}
                    loading={loadingProjects}
                    value={selectedProject}
                    status={errors.projectId ? 'error' : undefined}
                    onChange={handleProjectChange}
                    onSearch={handleProjectSearch}
                    options={projects.map(project => ({
                        value: project.id,
                        label: getProjectLabel(project),
                    }))}
                />

                {errors.projectId && (
                    <Typography.Text type="danger" style={{ display: 'block', marginTop: 4, fontSize: 12 }}>
                        {errors.projectId}
                    </Typography.Text>
                )}
            </div>

            {/* NHÂN VIÊN (SM) */}
            <div style={{ marginBottom: 24 }}>
                <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
                    <span style={{ color: '#ff4d4f', marginRight: 4 }}>*</span>
                    Nhân viên SM
                </Typography.Text>

                <Select
                    style={{ width: '100%' }}
                    placeholder="Chọn Nhân viên làm SM"
                    showSearch
                    allowClear
                    filterOption={false}
                    loading={loadingEmployees}
                    value={selectedEmployee}
                    status={errors.idEmployee ? 'error' : undefined}
                    onChange={handleEmployeeChange}
                    onSearch={handleEmployeeSearch}
                    options={employees.map(employee => ({
                        value: employee.id,
                        label: getEmployeeLabel(employee),
                    }))}
                />

                {errors.idEmployee && (
                    <Typography.Text type="danger" style={{ display: 'block', marginTop: 4, fontSize: 12 }}>
                        {errors.idEmployee}
                    </Typography.Text>
                )}
            </div>

            {/* FOOTER */}
            <div style={{ display: 'flex', justifyContent: 'flex-start', paddingTop: 12, borderTop: '1px solid #f0f0f0' }}>
                <Button
                    type="primary"
                    icon={<SaveOutlined />}
                    loading={saving}
                    onClick={handleSave}
                >
                    Cập nhật
                </Button>
            </div>

        </div>
    );
};


// =========================================================
// RENDER
// =========================================================

ctx.render(<App />);