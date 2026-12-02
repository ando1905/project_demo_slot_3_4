import { describe, expect, it } from "vitest";
import { mapRpcError } from "../errors";

describe("mapRpcError", () => {
  it("maps PostgreSQL exclusion violation 23P01 and PostgREST PT409 to 409 Conflict", () => {
    const mapped = mapRpcError({
      code: "23P01",
      message: "conflicting key value violates exclusion constraint",
    });
    expect(mapped.status).toBe(409);
    expect(mapped.code).toBe("23P01");
    expect(mapped.message).toMatch(/trùng/i);

    const mappedPt = mapRpcError({
      code: "PT409",
      message: "Khung giờ này đã trùng với một lịch đang hoạt động khác.",
    });
    expect(mappedPt.status).toBe(409);
    expect(mappedPt.code).toBe("PT409");
    expect(mappedPt.message).toMatch(/trùng/i);
  });

  it("maps insufficient privilege 42501 to 403 Forbidden", () => {
    const mapped = mapRpcError({
      code: "42501",
      message: "Bạn không có quyền hủy lịch đặt của người khác.",
    });
    expect(mapped.status).toBe(403);
    expect(mapped.message).toContain("không có quyền");
  });

  it("maps invalid parameter value 22023 to 400 Bad Request keeping server message", () => {
    const mapped = mapRpcError({
      code: "22023",
      message: "Chỉ hỗ trợ đặt theo khung giờ chẵn 1 giờ (ví dụ 09:00–11:00).",
    });
    expect(mapped.status).toBe(400);
    expect(mapped.message).toContain("khung giờ chẵn");
  });

  it("maps no data found P0002 and PostgREST PT404 to 404 Not Found", () => {
    const mapped = mapRpcError({
      code: "P0002",
      message: "Không tìm thấy lịch đặt phòng.",
    });
    expect(mapped.status).toBe(404);

    const mappedPt = mapRpcError({
      code: "PT404",
      message: "Không tìm thấy lịch đặt phòng.",
    });
    expect(mappedPt.status).toBe(404);
  });

  it("maps unauthenticated JWT/session errors to 401 Unauthorized", () => {
    const mapped = mapRpcError({
      status: 401,
      message: "JWT expired",
    });
    expect(mapped.status).toBe(401);
    expect(mapped.message).toMatch(/đăng nhập/i);
  });

  it("maps unconfirmed email login errors to actionable Vietnamese message", () => {
    const mapped = mapRpcError({
      status: 400,
      message: "Email not confirmed",
    });
    expect(mapped.status).toBe(401);
    expect(mapped.message).toMatch(/xác nhận email/i);
  });
});
