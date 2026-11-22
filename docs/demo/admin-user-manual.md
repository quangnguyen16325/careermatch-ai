# Admin user manual — CM-080

Cập nhật ngày 2026-11-22. Các mục **Company verification**, **Job moderation**, **Skills**, **Career categories** dùng API thật. Dashboard, Users, Employers và Reports còn phần dữ liệu/thao tác preview; không dùng chúng để chứng minh khóa tài khoản, lưu báo cáo hay analytics trên server.

## 1. Mở Admin workspace

1. Chạy và seed stack thử theo [sample-data.md](sample-data.md).
2. Mở `http://localhost:5173/docs` qua cổng frontend; gọi `POST /api/v1/auth/login` với tài khoản Admin mẫu, rồi mở `/admin.html` trong cùng trình duyệt.
3. Chưa có login form frontend riêng. Sai vai trò bị chặn. Nếu dùng cổng khác, dùng cùng cổng frontend cho Swagger và các trang.

## 2. Xác minh công ty thật

1. Chọn **Company verification** (khác với mục Employers preview).
2. Tìm tên/tax code; lọc Pending, Verified, Rejected; phân trang nếu cần.
3. Chọn **View details** để xem thông tin API cung cấp.
4. Với Pending, chọn **Approve** hoặc **Reject**, kiểm tra đúng công ty rồi xác nhận. Rejection yêu cầu reason sau trim 10–1.000 ký tự.
5. Với Verified có thể **Revoke verification** kèm reason; với Rejected có thể **Verify again**. Không lặp lại cùng trạng thái.
6. Sau lưu, queue được tải lại. Reload để xác nhận persistence; lỗi tải lại sau lưu phải được phân biệt với quyết định chưa lưu.

Ảnh: [desktop](screenshots/company-verification-desktop.png), [mobile](screenshots/company-verification-mobile.png).

## 3. Duyệt tin tuyển dụng

1. Chọn **Job moderation**. Tìm title/company; lọc status; mở **View details**.
2. Xem nội dung, kỹ năng, công ty và số application. Chỉ dùng các hành động hợp lệ với trạng thái hiện tại.
3. Với Pending approval, chọn **Approve and publish** hoặc **Reject** và nhập reason theo validation. Xác nhận trong dialog.
4. Tin Published có thể đóng bằng **Close listing**. Tải lại/filter Published hoặc Closed để xem trạng thái server.
5. Khi UI báo chưa xác nhận được kết quả do mạng, không coi là thành công. Đọc lại queue trước quyết định tiếp; hệ thống không tự lặp một quyết định chưa rõ kết quả.

Ảnh: [desktop](screenshots/job-moderation-desktop.png), [mobile](screenshots/job-moderation-mobile.png).

## 4. Skill và career-category catalog

1. **Skills:** search; **Add skill**; tên 1–100 ký tự và duy nhất sau chuẩn hóa. Duplicate được báo ngay từ API.
2. Chọn **Edit** để đổi tên; **Delete** mở xác nhận. Kỹ năng đang gắn với job, profile hoặc CV analysis không được xóa; các liên kết được giữ nguyên.
3. **Career categories:** xem/tìm danh sách; thêm/sửa name/description; xóa mục chưa được job sử dụng. UI hiển thị lỗi duplicate/in-use khi server từ chối.
4. Tải lại để xác nhận thay đổi đã lưu. Lỗi mạng không được xem là một lần ghi thành công.

Ảnh: [skill catalog](screenshots/skill-catalog-desktop.png), [categories](screenshots/career-categories-desktop.png).

## 5. Các màn hình preview

**Users** dùng fixture và state demo cho thao tác tài khoản. **Reports** có lọc/triage/analytics preview; không phải dữ liệu tổng hợp hoặc xử lý report đã lưu trên server. **Dashboard** và danh sách **Employers** cũ cũng chưa phải bằng chứng vận hành thật. Khi demo các phần này, ghi rõ “preview” và không dùng reload để tuyên bố persistence.

Ảnh: [accounts preview](screenshots/accounts-preview-desktop.png), [reports preview](screenshots/reports-preview-desktop.png). Các test utility cho chúng được tách rõ với workflow API thật trong [CM-079 report](../qa/cm-079-test-execution-report.md).
