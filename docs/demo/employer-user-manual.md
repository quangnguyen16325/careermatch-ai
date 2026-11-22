# Hướng dẫn Employer

> **Phạm vi:** Hướng dẫn này phản ánh frontend trên base CM-080 (`a5000ff`). Company Profile, Job Management và Candidate Management hiển thị dữ liệu preview cục bộ. Các thao tác trong những màn hình này không được xem là đã lưu vào backend.

## 1. Mở Employer Workspace

1. Khởi động web và API theo [hướng dẫn phát triển](../development.md) hoặc [Docker setup](../docker.md).
2. Mở `http://localhost:5173/employer.html`.
3. Workspace chờ `POST /api/v1/auth/refresh` và `GET /api/v1/auth/me`; phiên phải xác định role `EMPLOYER`.
4. Nếu chưa có session, UI báo cần đăng nhập. Frontend không có trang login. Role khác nhận trạng thái không đủ quyền; lỗi mạng/API xác minh session cho trạng thái workspace unavailable.

**Kết quả:** nội dung Employer chỉ hiện sau khi role được xác minh. Đây là bảo vệ hiển thị/navigation; API vẫn cần tự thực thi quyền và ownership.

## 2. Company Profile preview

**Mục đích:** xem và chỉnh sửa bản preview hồ sơ công ty.

**Điều kiện:** Employer Workspace đã mở. Dữ liệu ban đầu lấy từ `mockCompanyProfile` trong `apps/web/src/features/employer/data/mockEmployerData.ts`.

1. Mở phần Company Profile trong `/employer.html`.
2. Chọn chỉnh sửa, cập nhật thông tin, rồi lưu hoặc hủy.
3. Các trường bắt buộc theo form preview: tên công ty, email liên hệ, địa chỉ, ngành và quy mô.
4. Website (nếu nhập) phải là HTTP/HTTPS URL hợp lệ. Email liên hệ phải đúng dạng email.
5. Mô tả tối đa 600 ký tự. Thông báo lỗi xuất hiện ở trường tương ứng.

**Expected:** khi hợp lệ, preview trong workspace đổi theo state frontend; không có bằng chứng dữ liệu được POST/PATCH lên server trên base này.

**Failure/limits:** bỏ trống trường bắt buộc, email sai hoặc URL sai sẽ bị chặn ở form. Không có API retry/error cho việc lưu vì chưa tích hợp Company API tại màn hình này. Ba trạng thái xác minh của Admin không thay đổi từ form Employer.

## 3. Tạo và chỉnh sửa Job preview

**Mục đích:** chuẩn bị tin tuyển dụng và xem các tin fixture trong Job Management.

1. Trong `/employer.html`, mở Job Management.
2. Tìm tin theo title hoặc lọc Published, Draft, Closed, Expired.
3. Chọn Create job để mở Job Editor; chọn View details rồi Edit để chỉnh sửa fixture hiện có.
4. Save Draft yêu cầu Job title. Publish yêu cầu title, department, location, salary, description, requirements và deadline; deadline không được ở quá khứ và description cần tối thiểu 30 ký tự.
5. Sửa validation ở các trường được đánh dấu rồi gửi lại; nút Cancel đóng editor mà không gọi API.

**Expected:** trạng thái và dữ liệu được phản ánh trong frontend preview. Có thể xem chi tiết và đóng một tin thông qua các thao tác UI được hiển thị.

**Failure/limits:** form validation không chứng minh backend chấp nhận dữ liệu. Lưu nháp, publish, edit và close trên trang là state demo, không gọi các API `/jobs` trên base này. Required Skill Selector chưa có trong Job Editor tại snapshot này. Không demo như một luồng publish thật.

## 4. Candidate list và details preview

**Route:** `http://localhost:5173/candidates.html` (Employer role).

1. Dùng ô search để tìm theo tên.
2. Chọn vị trí và application status để lọc.
3. Dùng nút newest/oldest để đổi thứ tự; chuyển trang bằng pagination.
4. Chọn ứng viên để mở Candidate Details, xem summary, skills, experience, education, resume label và status history.
5. Có thể nhập ghi chú hoặc chọn các hành động trạng thái được UI preview hỗ trợ; đọc dialog/xác nhận trước khi xác nhận.

Dữ liệu ở `mockCandidates.ts` là fixture phát triển. Search/filter/sort/pagination và status/notes là frontend-only.

**Validation/error:** danh sách có loading/error/empty props ở mức UI, nhưng nguồn hiện là mock. Notes và xác nhận chỉ có ý nghĩa theo UI preview; không được báo đã cập nhật hồ sơ thật.

**Chưa có trên base:** applicant ranking từ API, match score/evidence, shortlist persistence, interview scheduling/invitation, candidate response và hiring outcomes. Candidate preview status `Interview` không phải bằng chứng đã tích hợp lịch phỏng vấn.

## 5. Dữ liệu preview an toàn

Các fixture dùng domain `.example` và số liên hệ giả. Chỉ dùng nội dung [sample data](./sample-data.md) khi trình diễn; không thay bằng hồ sơ thật. Các module khởi tạo state từ fixtures riêng nên thay đổi không đồng bộ sang Admin Workspace.

## 6. Checklist demo Employer

- [ ] Mở route bằng session Employer đã được xác minh.
- [ ] Thử Company Profile với email/website sai rồi sửa hợp lệ.
- [ ] Mở Job Editor, lưu Draft preview; thử Publish thiếu thông tin để xem validation.
- [ ] Tìm/lọc tin và mở chi tiết.
- [ ] Tìm ứng viên, đổi filter/sort, mở chi tiết và xem history.
- [ ] Nói rõ mọi thay đổi nghiệp vụ trên các màn hình này là preview/local state.
- [ ] Không tuyên bố đã tích hợp ranking, shortlist API, interview hoặc hiring outcome.
