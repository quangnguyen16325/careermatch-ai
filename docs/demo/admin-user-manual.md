# Hướng dẫn Admin

> **Phạm vi:** Tài liệu này mô tả frontend trên snapshot CM-080 `a5000ff`. Dashboard và các thao tác quản trị bên dưới chủ yếu dùng mock data và state cục bộ. Chúng không xác nhận dữ liệu đã được lưu vào backend.

## 1. Mở Admin Workspace

1. Khởi động web và API theo [hướng dẫn phát triển](../development.md) hoặc [Docker setup](../docker.md).
2. Mở `http://localhost:5173/admin.html`.
3. `RoleProtectedLayout` làm mới phiên bằng `POST /api/v1/auth/refresh`, sau đó xác minh `GET /api/v1/auth/me`. Workspace yêu cầu role `ADMIN`.
4. Frontend không có màn hình đăng nhập. Khi chưa có phiên hợp lệ, hiển thị trạng thái chưa đăng nhập; role khác nhận trạng thái không đủ quyền; lỗi xác minh phiên được hiển thị là workspace không khả dụng.

Backend vẫn phải thực thi authorization cho mọi API. Guard giao diện không thay thế kiểm tra quyền phía server.

## 2. Điều hướng và Dashboard

Dashboard và các mục quản trị cùng nằm trên `/admin.html`. Dùng section navigation để chuyển giữa **Dashboard**, **Users**, **Employers**, **Job moderation** và **Reports**; đây là chuyển nội dung trong cùng trang, không phải các URL độc lập.

Dashboard tổng hợp KPI, hoạt động gần đây và các bản ghi từ fixtures `mockAdminData.ts`. Chọn liên kết điều hướng trên dashboard để mở section tương ứng. Các chỉ số phản ánh state preview trong phiên giao diện hiện tại.

## 3. Users — quản lý tài khoản preview

1. Mở **Users**.
2. Dùng ô tìm kiếm/bộ lọc hiện trên trang để thu hẹp danh sách fixture.
3. Chọn hành động trạng thái được hiển thị cho tài khoản và xác nhận trong dialog nếu giao diện yêu cầu.
4. Quan sát thông báo và Dashboard trong cùng phiên để thấy state preview được cập nhật.

Thay đổi trạng thái tài khoản là local state; trên snapshot này không có API account lock/unlock được tích hợp từ trang. Không dùng thông báo giao diện làm bằng chứng rằng tài khoản thật đã bị khóa hoặc mở khóa.

## 4. Employers — xác minh doanh nghiệp preview

1. Mở **Employers** để xem các doanh nghiệp và trạng thái trong fixture.
2. Dùng tìm kiếm hoặc bộ lọc có sẵn, rồi mở chi tiết doanh nghiệp nếu cần.
3. Thực hiện hành động xác minh được giao diện cung cấp. Từ chối yêu cầu dùng lý do theo validation của dialog: sau khi trim phải có ít nhất 10 ký tự; ô nhập giới hạn 500 ký tự.
4. Hủy dialog để giữ nguyên state. Khi xác nhận, trang cập nhật fixture trong state cục bộ và hiển thị thông báo preview.

Backend có Admin API đọc danh sách và cập nhật xác minh (`GET /api/v1/admin/companies`, `PATCH /api/v1/admin/companies/:id/verify`), nhưng giao diện Employers trên snapshot CM-080 không gọi các API này. Không diễn giải preview thành quyết định đã lưu trên server.

## 5. Job moderation preview

1. Mở **Job moderation** để xem các job fixture và trạng thái moderation.
2. Dùng tìm kiếm/bộ lọc có sẵn để tìm tin cần xem; mở chi tiết trước khi chọn hành động.
3. Các hành động được giao diện cung cấp cập nhật state preview. Khi dialog yêu cầu lý do, nhập nội dung hợp lệ trước khi xác nhận.

Backend có `GET /api/v1/admin/jobs` và `PATCH /api/v1/admin/jobs/:id/moderate`, nhưng giao diện trên snapshot này chưa tích hợp các endpoint. Không coi thay đổi preview là phê duyệt/từ chối thực tế.

## 6. Reports preview

Mở **Reports** để tìm, lọc, sắp xếp và xem chi tiết report fixtures. Các thao tác xử lý cập nhật lịch sử và trạng thái cục bộ trong workspace. Report API/analytics API chưa được tích hợp ở snapshot này; số liệu Dashboard cũng lấy từ fixtures, không phải dữ liệu vận hành.

## 7. Validation, dữ liệu rỗng và lỗi

- Dialog dùng lý do bắt buộc khi hành động tương ứng yêu cầu; validation hiện tại yêu cầu tối thiểu 10 ký tự sau trim và giới hạn 500 ký tự.
- Tìm kiếm/bộ lọc không có kết quả sẽ hiển thị trạng thái rỗng phù hợp với trang.
- Trạng thái loading/error ở lớp workspace chỉ phản ánh props được cấp cho layout; các trang quản trị trong snapshot này khởi tạo từ mock data, không thực hiện tải danh sách quản trị từ API.
- Thử lại hoặc tải lại trang không biến local preview thành dữ liệu đã lưu.

## 8. Dữ liệu an toàn và giới hạn

Chỉ trình diễn fixtures tổng hợp; xem [sample data](./sample-data.md). Không đưa thông tin cá nhân thật, token, cookie hoặc credentials vào màn hình/chụp ảnh. Fixtures ở Admin độc lập với fixtures Employer, nên hành động ở workspace này không đồng bộ sang Employer.

Admin Skill Catalog và Career Category chưa có màn hình trên snapshot này dù repository có một số API catalog. Authentication có xác minh session thật; dữ liệu Dashboard, tài khoản, doanh nghiệp, moderation và reports nêu trong hướng dẫn này vẫn là mock/preview.

## 9. Checklist demo Admin

- [ ] Mở `/admin.html` bằng session đã xác minh role `ADMIN`.
- [ ] Chuyển Dashboard → Users → Employers → Job moderation → Reports.
- [ ] Thử tìm kiếm/lọc và trạng thái không có kết quả.
- [ ] Mở dialog có lý do, thử nội dung rỗng/ngắn rồi nhập lý do hợp lệ.
- [ ] Hủy một dialog và xác nhận state không đổi; thực hiện một preview action khác để quan sát local feedback.
- [ ] Nêu rõ mọi thay đổi nghiệp vụ trong workspace là preview, chưa lưu qua Admin API.
- [ ] Không tuyên bố đã kiểm thử browser hoặc API workflow nếu chưa chạy thực tế.
