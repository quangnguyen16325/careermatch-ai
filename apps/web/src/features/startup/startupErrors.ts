import { ApiError } from "../../shared/api/apiError";

export function startupFailureMessage(error: unknown, tx: (en: string, vi: string) => string): string {
  if (error instanceof ApiError) {
    if (error.status === 0) return tx("Cannot connect. Check your connection and try again.", "Không thể kết nối. Hãy kiểm tra mạng và thử lại.");
    if (error.status === 401) return tx("Your session has expired. Please sign in again.", "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    if (error.status === 403) return tx("You do not have permission to perform this action.", "Bạn không có quyền thực hiện thao tác này.");
    if (error.status === 404) return tx("The project or role is no longer available. Refresh and try again.", "Dự án hoặc vị trí không còn khả dụng. Hãy tải lại và thử lại.");
    if (error.status === 409) return tx("This request conflicts with the current state. Refresh and try again.", "Yêu cầu xung đột với trạng thái hiện tại. Hãy tải lại và thử lại.");
  }
  return tx("Could not complete the request. Please try again.", "Không thể hoàn tất yêu cầu. Vui lòng thử lại.");
}
