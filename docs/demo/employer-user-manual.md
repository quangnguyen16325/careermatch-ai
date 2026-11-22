# Employer user manual — CM-080

Cập nhật và kiểm tra ngày 2026-11-22 trên stack Docker cô lập. Company Profile, Jobs, Applicant ranking, Candidate detail và Interviews bên dưới dùng API thật. Màn hình `/candidates.html` vẫn là bản xem trước dữ liệu mẫu.

## 1. Mở workspace

1. Chạy dự án theo [Docker setup](../docker.md), sau đó seed dữ liệu thử theo [sample-data.md](sample-data.md).
2. Mở Swagger **qua cùng cổng frontend**: `http://localhost:5173/docs`. Gọi `POST /api/v1/auth/login` bằng tài khoản Employer mẫu. Cookie phiên được lưu trong trình duyệt; không cần chép access token vào URL.
3. Mở `http://localhost:5173/employer.html`. Frontend hiện chưa có form đăng nhập riêng. Nếu đổi `WEB_PORT`, dùng cổng đó cho cả Swagger lẫn frontend.
4. “Sign in required” nghĩa là thiếu phiên; “Access not permitted” nghĩa là sai vai trò; “Workspace unavailable” cho phép thử lại khi không xác minh được phiên. API vẫn tự kiểm tra quyền ở từng thao tác.

## 2. Hồ sơ công ty

1. Xem tên công ty, location, website, tax code, description và verification status.
2. Chọn **Edit profile**, sửa các trường API hỗ trợ, rồi lưu. Chỉ coi là đã lưu khi API xác nhận; tải lại trang để kiểm tra.
3. Nếu tài khoản chưa có công ty, dùng luồng tạo hồ sơ được hiển thị. Sửa hồ sơ không tự xác minh công ty.
4. Logo, cover, email liên hệ, phone, industry và company size chưa thuộc Company API; không trình bày chúng như dữ liệu đã lưu.

## 3. Tạo và quản lý tin tuyển dụng

1. Chọn **Create job**. Nhập title 3–255 ký tự và description 10–10.000 ký tự.
2. Chọn location, work mode, career category nếu cần. Tìm kỹ năng trong catalog, thêm vào danh sách, điều chỉnh required/weight theo form.
3. Chọn **Save draft**. Bản nháp được lưu qua API. Tải lại trang, chọn **Edit** để sửa đúng tin đã tạo.
4. Dùng search theo title, filter theo status và Previous/Next để xem danh sách từ server.
5. Với Draft, chọn **Submit for approval** và xác nhận. Công ty phải được VERIFIED. Admin mới quyết định xuất bản.
6. Tin Pending approval có thể **Withdraw to draft**; tin Published có thể **Close job**; Draft có thể **Delete draft** sau xác nhận. Các nút phụ thuộc trạng thái thực tế; không tự “Publish” bằng state frontend.
7. Nếu server báo trạng thái đã đổi, tải lại danh sách trước thao tác tiếp. Nếu kết quả lưu không rõ do mạng, đọc lại trạng thái để tránh gửi lặp.

Ảnh: [company/jobs desktop](screenshots/employer-company-jobs-desktop.png), [mobile](screenshots/employer-company-jobs-mobile.png), [editor validation](screenshots/job-editor-validation-desktop.png).

## 4. Ứng viên của một tin và match evidence

1. Chọn **Applicants** ở đúng tin, hoặc mở `/applicants.html` rồi chọn job.
2. Tìm theo tên/email; lọc application status, score band; đổi sort và chuyển trang. Danh sách được lấy từ application của công ty được cấp quyền.
3. Match score chỉ hiển thị khi có dữ liệu đã tính. “Not available” không có nghĩa là điểm 0. Xem matched skills, missing skills, explanation và engine version khi có.
4. Chọn **View candidate** để mở hồ sơ đúng application ID: profile, skill, lịch sử trạng thái và bằng chứng match.
5. Với application SUBMITTED/REVIEWING, chọn **Add to shortlist** rồi xác nhận sau khi xem hồ sơ. Tải lại để kiểm tra SHORTLISTED và history. Luồng hiện tại không hỗ trợ nút gỡ shortlist; trạng thái tiếp theo do workflow backend quyết định.
6. CV không tự lấy từ bản mới nhất của sinh viên. Hiện chưa có hợp đồng CV đính kèm riêng cho application, nên không có download CV trong luồng này.

AI chỉ cung cấp tham khảo; không tự shortlist hoặc quyết định tuyển dụng. `/candidates.html` là màn hình discovery xem trước, không thay thế danh sách application thật.

Ảnh: [ranking](screenshots/applicant-ranking-desktop.png), [candidate detail](screenshots/candidate-detail-desktop.png).

## 5. Lịch phỏng vấn và kết quả tuyển dụng

1. Mở **Interviews** hoặc `/interviews.html`. Xem lịch đã lưu và phản hồi của sinh viên.
2. Trong **Create interview invitation**, chọn application SHORTLISTED/INTERVIEW. Chọn ngày giờ theo múi giờ trình duyệt, ít nhất một giờ trong tương lai; duration 15–180 phút. Nhập meeting URL/location/instructions nếu cần.
3. Chọn **Send invitation**. Backend lưu invitation và thông báo trong ứng dụng. Đây không phải cam kết gửi email ra Internet.
4. Sinh viên trả lời qua tài khoản của họ bằng API interview accept/decline. Employer chỉ xem phản hồi, không xác nhận thay sinh viên.
5. Chọn **Record hiring outcome**, quyết định Accept hoặc Reject, nhập ghi chú, **Review hiring decision**, rồi xác nhận. Đây là quyết định cuối do con người nhập; kết quả được lưu và hiển thị lại sau reload.
6. Application đã có kết quả cuối không hiển thị thao tác ghi thêm kết quả. Khi có tranh chấp trạng thái hoặc lỗi mạng, tải lại trước khi thử lại.

Ảnh: [interviews desktop](screenshots/interviews-desktop.png), [mobile](screenshots/interviews-mobile.png). Bằng chứng thực thi: [CM-079 report](../qa/cm-079-test-execution-report.md).
