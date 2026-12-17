# CareerMatch AI Mobile (React Native + Expo)

Ứng dụng di động đa nền tảng (**Android & iOS**) cho vai trò **Sinh viên (Student)** của CareerMatch AI, xây dựng bằng **React Native + Expo + Expo Router** và kết nối trực tiếp tới NestJS Backend API (`apps/api`).

Thư mục `mobile/` được tách độc lập khỏi `pnpm-workspace.yaml` (`apps/*`) để Expo Metro bundler không gặp lỗi symlink và không ảnh hưởng tới CI/Docker của `apps/api` và `apps/web`.

## Tính năng Phase 1 (Student MVP)

- **Xác thực Mobile an toàn:** Đăng nhập (`/auth/mobile/login`), đăng ký, quên mật khẩu, lưu token trong **Keychain/Keystore (`expo-secure-store`)** và tự động xoay vòng refresh token khi gặp `401`.
- **Tab Việc làm (`/(tabs)/jobs` + `/jobs/[id]`):** Tìm kiếm, lọc theo `workMode`, chuyển nhanh sang **Việc đã lưu**, xem chi tiết công việc và nộp đơn ứng tuyển (kèm đính kèm CV).
- **Tab Gợi ý AI (`/(tabs)/recommendations` + `/compare`):** Xem danh sách gợi ý việc làm kèm điểm match, kỹ năng khớp/thiếu, **AI Fit Advice**, và chọn 2–3 việc làm mở màn hình **AI So sánh công việc**.
- **Tab Hoạt động (`/(tabs)/activity`):** Theo dõi đơn ứng tuyển, rút đơn, chấp nhận/từ chối lịch phỏng vấn và hộp thư thông báo.
- **Tab Hồ sơ & CV (`/(tabs)/profile` + `/cvs`):** Cập nhật hồ sơ & `careerGoal`, xem kỹ năng, upload CV (PDF/DOCX qua `expo-document-picker`) & kích hoạt phân tích AI, chuyển nhanh **VI/EN** và **Light/Dark Mode**.

## Hướng dẫn chạy nhanh

```bash
cd mobile
cp .env.example .env
npm install
npx expo start
```

### Cấu hình `mobile/.env`
- **Chạy trực tiếp với EC2 Staging (nhanh nhất trên điện thoại thật qua Expo Go):**
  ```env
  EXPO_PUBLIC_API_URL=http://13.239.194.25/api/v1
  ```
- **Chạy với Backend Local trên máy tính (cùng Wi-Fi LAN):**
  ```env
  EXPO_PUBLIC_API_URL=http://<LAN_IP_MAY_TINH>:3000/api/v1
  ```

## Kiểm thử & Kiểm tra kiểu dữ liệu

```bash
cd mobile
npm run typecheck
npm test
```
