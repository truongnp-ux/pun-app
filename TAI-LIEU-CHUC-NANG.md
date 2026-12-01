# Tài liệu chức năng hệ thống quản lý thi công

## 1. Mục đích và phạm vi

Tài liệu này mô tả bộ mã nguồn trong repository: các JS Block/JS Field/JS Item chạy trong NocoBase, các trang nghiệp vụ, dashboard, tiện ích nhập liệu và 14 truy vấn SQL dùng làm collection/view. Đây là mô tả theo source hiện có; quyền truy cập, cấu hình menu, workflow, lịch chạy và hành vi phía máy chủ còn phụ thuộc cấu hình NocoBase ngoài repository.

Các màn hình JSX chủ yếu gọi API NocoBase qua `ctx.request`, đọc và cập nhật collection, hiển thị bằng React/Ant Design có sẵn trong `ctx.libs`. Một số thao tác xác nhận/bàn giao gọi workflow. SQL định nghĩa tập dữ liệu tổng hợp; các truy vấn không tự ghi dữ liệu.

## 2. Bản đồ chức năng

| Nhóm | Chức năng |
|---|---|
| Danh mục và dự án | Quản lý khu vực, hạng mục/master data, nhóm sản phẩm, định mức và tỷ trọng; quản lý dự án và SM dự án. |
| Kế hoạch thi công | Tạo/chỉnh sửa kế hoạch gốc, kế hoạch thi công, phân bổ khối lượng theo khu vực và quản lý thời hạn khu vực. |
| Khai báo sản lượng | Khai báo BOQ và NON-BOQ, sửa khai báo, phân công người thực hiện và xác nhận khối lượng. |
| Nhân sự và thời gian | Quản lý đội thi công/thầu phụ; chấm công, checkout, xem ngày công và dữ liệu công việc theo ngày. |
| Bàn giao | Theo dõi/xác nhận bàn giao khu vực và hiển thị trạng thái bàn giao. |
| Báo cáo | Dashboard tiến độ, sản lượng, kế hoạch ngày và hiệu suất/lương công nhân; xuất dữ liệu bảng ra Excel ở các màn hình có chức năng export. |
| Tích hợp dữ liệu | Import IPO, báo cáo BOQ và phân bổ KVLĐ; cập nhật hàng loạt; SQL collections cho báo cáo và danh sách nghiệp vụ. |

## 3. Mô tả theo màn hình và module

### 3.1. Trang tổng hợp, thẻ và cột tùy biến

- `index.jsx`: JS Field tổng hợp người tham gia execution plan item. Đọc `PUN_Execution_Plan_Participants` theo bản ghi hiện tại, sau đó tra thông tin nhân viên và render danh sách thành viên.
- `ngay-cong-cua-toi-card.jsx`: thẻ cá nhân về ngày công/thu nhập, định dạng số liệu tiền tệ để hiển thị.
- `js_column/hang-muc/nhom-sp.jsx`: cột hiển thị/tra cứu nhóm sản phẩm của hạng mục.
- `js_column/kh-san-luong/nhan-vien-thuc-hien.jsx`: hiển thị nhân viên thực hiện cho kế hoạch/sản lượng BOQ.
- `js_column/kh-san-luong/nhan-vien-thuc-hien-non-boq.jsx`: biến thể nhân viên thực hiện cho NON-BOQ.
- `js_field/hang-muc/cong-doan.jsx`: field công đoạn của hạng mục.
- `js_field/phan-bo-kvld/ten-du-an.jsx`: field tên dự án trong phân bổ KVLĐ.
- `js_item/khao-bao-san-luong/detail-nv-thuc-hien.jsx`: phần chi tiết nhân viên tham gia khai báo sản lượng BOQ.
- `js_item/khao-bao-san-luong/detail-nv-thuc-hien-non-boq.jsx`: phần chi tiết tương ứng cho khai báo NON-BOQ.
- `tien-do-cong-viec.jsx`: hiển thị/tra cứu tiến độ công việc từ dữ liệu kế hoạch và khai báo.

### 3.2. Kế hoạch, khối lượng và khu vực

- `ke-hoach-goc.jsx`: lập kế hoạch gốc, chọn dự án/hạng mục và thông tin khối lượng kế hoạch.
- `kh-non-boq-goc.jsx`: lập/quản lý kế hoạch gốc cho các hạng mục ngoài BOQ.
- `edit-kh-thi-cong-goc.jsx`: chỉnh sửa kế hoạch thi công gốc.
- `chinh-sua-ke-hoach.jsx`: chỉnh sửa kế hoạch thi công và các thông tin liên quan.
- `khoi-luong-cong-viec.jsx`: tra cứu/quản lý khối lượng công việc.
- `them-phan-bo-kvld.jsx`: tạo phân bổ khối lượng lắp đặt (KVLĐ) cho dự án/khu vực/hạng mục.
- `import-phan-bo-kvld-check-trung-va-ton-tai.jsx`: nhập phân bổ KVLĐ, kiểm tra dữ liệu tham chiếu và phát hiện dòng trùng trước/đang xử lý import.
- `them-tu-report-boq-goc.jsx`: tạo dữ liệu/kế hoạch từ báo cáo BOQ gốc.
- `import-report-boq-goc.jsx`: nhập báo cáo BOQ gốc.
- `import-ipo-goc.jsx`: nhập dữ liệu IPO gốc.
- `edit-ty-trong-goc.jsx`: chỉnh sửa tỷ trọng gốc.
- `chỉnh-sửa-hang-load-ty-trong-goc.jsx`: chỉnh sửa hàng loạt tỷ trọng gốc.
- `cap-nhat-nhom-san-pham-hang-loat.jsx`: cập nhật nhóm sản phẩm cho nhiều hạng mục.
- `nhap-dmtt-tren-don-vi.jsx`: nhập/cập nhật định mức tiêu thụ trên đơn vị; chọn dự án và master data, đọc bảng tính và cập nhật theo lô, có theo dõi tiến độ/kết quả.
- `them-thoi-han-khu-vuc.jsx`: chọn dự án và nhiều khu vực, đặt ngày bắt đầu/kết thúc; kiểm tra ngày hợp lệ và xác nhận trước khi gửi workflow cập nhật thời hạn.
- `khu-vuc.jsx`: quản lý/tra cứu cấu trúc khu vực dự án.
- `xuat-hang-muc-chinh.jsx`: xuất/đưa hạng mục chính vào luồng nghiệp vụ theo dữ liệu dự án.
- `khai-bao-thi-cong-mat-dinh.jsx`: khai báo thi công mặc định, dùng dữ liệu dự án/khu vực và hạng mục để tạo/cập nhật nội dung khai báo.

### 3.3. Khai báo, sửa và xác nhận sản lượng

- `cap-nhat-kb.jsx`: cập nhật khai báo thi công/sản lượng.
- `edit-kb-non-goc.jsx`: chỉnh sửa khai báo NON-BOQ.
- `xac-nhan-khai-bao/xac-nhan-khai-bao-boq.jsx`: rà soát và xác nhận khai báo BOQ, bao gồm dữ liệu khối lượng và người thực hiện.
- `xac-nhan-khai-bao/xac-nhan-khai-bao-non-boq.jsx`: rà soát và xác nhận khai báo NON-BOQ.
- `xac-nhan-khai-bao/xac-nhan-ban-giao.jsx`: xác nhận bàn giao, cập nhật trạng thái bàn giao theo khu vực.
- `diem-danh/cham-cong-goc.jsx`: ghi nhận/chấm công gốc.
- `diem-danh/checkout-time.jsx`: checkout/ghi nhận thời gian kết thúc công việc.

### 3.4. Đội thi công, thầu phụ và SM dự án

- `doi-thi-cong/them-doi-thi-cong.jsx`: tạo đội thi công.
- `doi-thi-cong/edit-doi-thi-cong.jsx`: chỉnh sửa đội thi công.
- `doi-thi-cong/jsField_thanh-vien.jsx`: đọc và hiển thị thành viên đội từ `PUN_Employee_MDProjects`.
- `chinh-sua-doi-thi-cong.jsx`: màn hình chỉnh sửa thông tin/nhân sự đội thi công.
- `ThauPhu/list.jsx`: danh sách thầu phụ, tra cứu và thao tác trên bản ghi.
- `ThauPhu/create.jsx`: tạo thầu phụ.
- `ThauPhu/filter.jsx`: bộ lọc phục vụ danh sách thầu phụ.
- `sm-du-an/them-sm-du-an.jsx`: thêm liên kết SM/nhân sự với dự án.
- `sm-du-an/edit-sm-du-an.jsx`: chỉnh sửa liên kết SM/nhân sự với dự án.

### 3.5. Dashboard và phân tích

Các dashboard lấy dữ liệu từ collection/API, áp dụng bộ lọc theo kỳ/dự án/khu vực tùy màn hình, tổng hợp chỉ số và hiển thị bảng/biểu đồ. Một số bảng hỗ trợ xuất Excel.

- `dashboard/tong-san-luong-du-an.jsx`: tổng hợp sản lượng theo dự án; có bảng tổng hợp theo mã/công đoạn, biểu đồ treemap và chi tiết BOQ/NON-BOQ theo khu vực.
- `dashboard/tong-tien-do-thi-cong.jsx`: tổng quan tiến độ thi công.
- `dashboard/tong-san-luong-con-lai.jsx`: khối lượng/sản lượng còn lại.
- `dashboard/tien-do-theo-khu-vuc.jsx`: tiến độ phân theo khu vực.
- `dashboard/san-luong-hang-ngay.jsx`: sản lượng theo ngày.
- `dashboard/san-luong-hang-ngay-thau-phu.jsx`: sản lượng hàng ngày của thầu phụ.
- `dashboard/ke-hoach-hang-ngay.jsx`: kế hoạch thi công theo ngày.
- `dashboard/hieu-suat-va-luong-cong-nhan.jsx`: hiệu suất và thu nhập công nhân; ghép khai báo BOQ/NON-BOQ với ngày công và bảng giá lương. Mã nguồn tính lương chuẩn = ngày công × đơn giá; giá trị vượt năng suất = max(0, trị giá lắp đặt − lương chuẩn); thu nhập sau thưởng = lương chuẩn khi không vượt, nếu vượt thì lương chuẩn + 1,5 × phần vượt. Khai báo chờ duyệt được hiển thị riêng và loại khỏi tổng sản lượng đã xác nhận. Có bảng xếp hạng, biểu đồ so sánh và chi tiết công nhân.

### 3.6. Hỗ trợ

- `text.txt`: tệp văn bản hỗ trợ; không phải màn hình React độc lập.
- `skills/rules/nocobase-runjs.md`: quy ước phát triển JS Block/Field trong NocoBase, gồm truy cập thư viện qua `ctx.libs` và các giới hạn RunJS.

## 4. Các SQL collection

| Tệp | Dữ liệu trả về / mục đích |
|---|---|
| `sql_collections/PUN_Allocated_Areas.sql` | Khu vực đã được phân bổ BOQ, kèm dự án. Gom theo khu vực và lấy một ID mapping đại diện. |
| `sql_collections/PUN_Allocated_Areas_With_Project.sql` | Khu vực có BOQ, dự án, nhân viên SM và trạng thái/xác nhận bàn giao. Ghép theo SM dự án. |
| `sql_collections/PUN_Allocated_Areas_With_Project_Not_SM.sql` | Khu vực có BOQ và dự án, kèm bản ghi bàn giao ưu tiên HANDED_OVER rồi mới đến bản ghi mới nhất; không yêu cầu liên kết SM. |
| `sql_collections/PUN_Allocated_Master_Data_V2.sql` | Master data cấp con có tỷ trọng dương, khu vực phân bổ và nhóm sản phẩm từ danh mục nội bộ hoặc SAP. |
| `sql_collections/PUN_Allocated_Master_Data_V2_Not_Product_Group.sql` | Tương tự master data đã phân bổ nhưng không ghép nhóm sản phẩm; có ngày tạo. |
| `sql_collections/PUN_BOQ_Area_Mapping_Not_Construction_Declaration.sql` | Dòng phân bổ BOQ chưa có khai báo cấp cha; tính giá trị BOQ = số lượng × cost price. |
| `sql_collections/PUN_Construction_Declaration_Confirms_Not_SM.sql` | Khai báo BOQ cấp con, thông tin khu vực/hạng mục/công đoạn và nhân viên SM; chọn một liên kết SM theo ID lớn nhất. |
| `sql_collections/PUN_Employee_Assigned_Works.sql` | Người được phân công, hạng mục kế hoạch, kỳ kế hoạch, dự án và khu vực từ execution plan. |
| `sql_collections/PUN_Employee_Daily_Work_Detail_Data.sql` | Hợp nhất chi tiết ngày công BOQ và NON-BOQ, gồm ngày công, dự án, khu vực, hạng mục, sản lượng thực tế. |
| `sql_collections/PUN_Master_Data_Construction_Declaration_V2.sql` | Master data cấp con đã có khai báo BOQ, khu vực, loại và nhóm sản phẩm. |
| `sql_collections/PUN_Master_Data_Construction_Declaration_V2_Not_Product_Group.sql` | Biến thể dữ liệu đã khai báo không ghép nhóm sản phẩm; có ngày khai báo. |
| `sql_collections/PUN_Master_Data_Product_Groups_V2.sql` | Master data cấp cha với nhóm sản phẩm từ danh mục nội bộ/SAP và loại hạng mục. |
| `sql_collections/PUN_Master_Data_Types_V2.sql` | Danh sách loại master data khác nhau theo dự án. |
| `sql_collections/PUN_PUN_Master_Data_App_Not_BOQ_Area_Mapping.sql` | Hạng mục master cấp cha còn khối lượng chưa phân bổ; tính giá trị BOQ còn lại. |

## 5. Luồng nghiệp vụ tổng quát

1. Khởi tạo/nhập dữ liệu dự án, IPO/BOQ, master data, nhóm sản phẩm, khu vực và định mức.
2. Tạo kế hoạch gốc/kế hoạch thi công, phân bổ khối lượng vào khu vực và thiết lập thời hạn.
3. Gán đội/nhân viên/SM hoặc thầu phụ vào dự án, hạng mục và kế hoạch.
4. Ghi nhận chấm công, khai báo sản lượng BOQ hoặc NON-BOQ, sau đó cập nhật hoặc xác nhận khai báo.
5. Xác nhận bàn giao khu vực khi hoàn tất theo quy trình cấu hình.
6. Theo dõi sản lượng, tiến độ, khối lượng còn lại và hiệu suất/lương trên dashboard; một số bảng hỗ trợ xuất Excel.

## 6. Dữ liệu và quy ước đáng chú ý

- BOQ và NON-BOQ là hai luồng dữ liệu riêng ở khai báo, người thực hiện và báo cáo; một số dashboard ghép chúng khi tổng hợp.
- Nhiều màn hình dùng các collection có tiền tố `PUN_`; dự án tham chiếu `MD_Project`, nhân sự tham chiếu `PUN_Employees`, danh mục SAP tham chiếu `MD_Material_SAP`.
- Trạng thái bàn giao trong SQL được chuẩn hóa thành `PENDING` (Chưa bàn giao) và `HANDED_OVER` (Đã bàn giao); nguồn không có bản ghi bàn giao sẽ được coi là PENDING.
- Một số màn hình tải dữ liệu theo trang hoặc theo lô để xử lý danh sách lớn; cần kiểm tra cấu hình giới hạn API/collection khi triển khai.
- Tệp nguồn không khai báo tập kiểm thử hay cấu hình đóng gói ứng dụng; các đoạn JSX được thiết kế cho môi trường NocoBase RunJS với `ctx` được cung cấp sẵn.

## 7. Giới hạn của tài liệu

Tên file và xử lý phía trình duyệt cho biết các chức năng được triển khai ở lớp giao diện/tích hợp API. Repository không kèm định nghĩa đầy đủ schema các collection, ACL, workflow, cấu hình route/menu, hay quy trình phê duyệt phía máy chủ. Vì vậy tài liệu không khẳng định vai trò người dùng, quy tắc phân quyền, tác động workflow ngoài các chỗ gọi được nêu trong mã, hoặc các validation do server áp dụng.
