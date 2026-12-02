import type { MappedApiError } from "../types/roombook";

interface RawErrorLike {
  code?: string;
  status?: number;
  message?: string;
  error_description?: string;
}

export class RoomBookApiError extends Error {
  readonly status: MappedApiError["status"];
  readonly code: string;

  constructor(mapped: MappedApiError) {
    super(mapped.message);
    this.name = "RoomBookApiError";
    this.status = mapped.status;
    this.code = mapped.code;
  }
}

export function mapRpcError(error: unknown): MappedApiError {
  if (error instanceof RoomBookApiError) {
    return { status: error.status, code: error.code, message: error.message };
  }

  const raw = (error ?? {}) as RawErrorLike;
  const code = String(raw.code ?? "");
  const message = String(raw.message ?? raw.error_description ?? "").trim();
  const lower = message.toLowerCase();

  if (code === "23P01" || code === "PT409" || raw.status === 409) {
    return {
      status: 409,
      code: code || "PT409",
      message:
        "Khung giờ này đã trùng với một lịch đang hoạt động khác. Vui lòng chọn khung giờ hoặc phòng khác.",
    };
  }

  if (
    code === "EMAIL_NOT_CONFIRMED" ||
    lower.includes("email not confirmed") ||
    lower.includes("confirm your email") ||
    lower.includes("xác nhận email")
  ) {
    return {
      status: 401,
      code: code || "EMAIL_NOT_CONFIRMED",
      message:
        "Tài khoản chưa xác nhận email. Vui lòng mở hộp thư và bấm vào liên kết kích hoạt trước khi đăng nhập.",
    };
  }

  if (
    code === "INVALID_CREDENTIALS" ||
    lower.includes("invalid login credentials") ||
    lower.includes("invalid_credentials")
  ) {
    return {
      status: 401,
      code: code || "INVALID_CREDENTIALS",
      message: "Email hoặc mật khẩu không đúng.",
    };
  }

  if (
    raw.status === 401 ||
    lower.includes("jwt") ||
    lower.includes("not authenticated") ||
    lower.includes("vui lòng đăng nhập")
  ) {
    return {
      status: 401,
      code: code || "UNAUTHENTICATED",
      message: lower.includes("đăng nhập")
        ? message
        : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    };
  }

  if (code === "42501" || raw.status === 403) {
    return {
      status: 403,
      code: code || "42501",
      message: message || "Bạn không có quyền thực hiện thao tác này.",
    };
  }

  if (code === "P0002" || code === "PT404" || raw.status === 404) {
    return {
      status: 404,
      code: code || "PT404",
      message: message || "Không tìm thấy dữ liệu yêu cầu.",
    };
  }

  if (code === "22023" || code === "22P02" || raw.status === 400) {
    return {
      status: 400,
      code: code || "22023",
      message: message || "Dữ liệu gửi lên không hợp lệ. Vui lòng kiểm tra lại.",
    };
  }

  return {
    status: 500,
    code: code || "UNKNOWN",
    message: message || "Đã xảy ra lỗi kết nối máy chủ. Vui lòng thử lại.",
  };
}
