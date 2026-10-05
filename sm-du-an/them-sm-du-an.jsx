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

const SM_PROJECT_COLLECTION =
    'PUN_SM_MDProjects';

const EMPLOYEE_COLLECTION =
    'PUN_Employees';

const PROJECT_COLLECTION =
    'MD_Project';

const SEARCH_LIMIT =
    500;

const SEARCH_DEBOUNCE =
    300;


// =========================================================
// APP - TẠO SM DỰ ÁN
// =========================================================

const App = () => {

    // =====================================================
    // STATE
    // =====================================================

    const [projects, setProjects] = useState([]);
    const [employees, setEmployees] = useState([]);

    const [selectedProject, setSelectedProject] = useState(null);
    const [selectedEmployee, setSelectedEmployee] = useState(null);

    const [loadingProjects, setLoadingProjects] = useState(false);
    const [loadingEmployees, setLoadingEmployees] = useState(false);
    const [saving, setSaving] = useState(false);

    const [errors, setErrors] = useState({});


    // =====================================================
    // SEARCH TIMER
    // =====================================================

    const projectSearchTimer = useRef(null);
    const employeeSearchTimer = useRef(null);


    // =====================================================
    // HELPER - NORMALIZE ID
    // =====================================================

    const normalizeId = (value) => {
        if (value === null || value === undefined || value === '') {
            return null;
        }
        return String(value);
    };


    // =====================================================
    // HELPER - GET RELATION ID
    // =====================================================

    const getRelationId = (value) => {
        if (value === null || value === undefined) {
            return null;
        }
        if (typeof value === 'object') {
            if (value.id !== undefined && value.id !== null) {
                return normalizeId(value.id);
            }
            return null;
        }
        return normalizeId(value);
    };


    // =====================================================
    // LABELS HELPER
    // =====================================================

    const getProjectLabel = (project) => {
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
    // LOAD PROJECTS
    // =====================================================

    const loadProjects = async (search = '') => {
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
                        { Project_definition: { $ilike: `%${keyword}%` } },
                    ],
                });
            }

            const response = await ctx.request({
                url: `${PROJECT_COLLECTION}:list`,
                method: 'get',
                params,
            });

            const data = response?.data?.data || [];
            setProjects(Array.isArray(data) ? data : []);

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

    const loadEmployees = async (search = '') => {
        try {
            setLoadingEmployees(true);

            const filter = {
                $and: [
                    { deletedAt: { $empty: true } },
                    { status: { $eq: 'ACTIVE' } },
                    { idPosition: { $in: [7] } }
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
            setEmployees(Array.isArray(data) ? data : []);

        } catch (error) {
            console.error('Load Employees error:', error);
            message.error('Không thể tải danh sách nhân viên.');
        } finally {
            setLoadingEmployees(false);
        }
    };


    // =====================================================
    // INITIAL LOAD
    // =====================================================

    useEffect(() => {
        loadProjects();
        loadEmployees();

        return () => {
            if (projectSearchTimer.current) clearTimeout(projectSearchTimer.current);
            if (employeeSearchTimer.current) clearTimeout(employeeSearchTimer.current);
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
    // CHECK EXISTING SM IN PROJECT
    // =====================================================

    const checkExistSM = async () => {
        const filter = {
            $and: [
                { projectId: { $eq: selectedProject } },
                { idEmployee: { $eq: selectedEmployee } }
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
    // RESET FORM
    // =====================================================

    const handleReset = () => {
        setSelectedProject(null);
        setSelectedEmployee(null);
        setErrors({});
    };


    // =====================================================
    // SAVE
    // =====================================================

    const handleSave = async () => {
        if (!validate()) return;

        try {
            setSaving(true);

            // 1. Kiểm tra xem nhân viên đã tồn tại làm SM trong dự án này chưa
            const isExist = await checkExistSM();

            if (isExist) {
                const empObj = employees.find(e => normalizeId(e.id) === normalizeId(selectedEmployee));
                const empName = getEmployeeLabel(empObj) || `ID: ${selectedEmployee}`;

                message.error(`Nhân viên ${empName} đã tồn tại trong dự án này.`);
                return;
            }

            // 2. Tạo mới bản ghi SM Dự án
            const payload = {
                projectId: selectedProject,
                idEmployee: selectedEmployee,
            };

            await ctx.request({
                url: `${SM_PROJECT_COLLECTION}:create`,
                method: 'post',
                data: payload,
            });

            message.success('Thêm SM cho dự án thành công.');

            handleReset();

            if (ctx?.view?.close) {
                ctx.view.close();
            }

        } catch (error) {
            console.error('Save SM error:', error);
            message.error(
                error?.response?.data?.message || 'Lưu dữ liệu thất bại.'
            );
        } finally {
            setSaving(false);
        }
    };


    // =====================================================
    // RENDER
    // =====================================================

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