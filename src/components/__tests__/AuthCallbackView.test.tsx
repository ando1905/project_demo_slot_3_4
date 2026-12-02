import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthCallbackView } from "../AuthCallbackView";

describe("AuthCallbackView", () => {
  it("shows clear error and back-to-login action for expired/missing callback token (Review Focus #2)", async () => {
    const onExchange = vi.fn().mockResolvedValue({
      ok: false,
      errorMessage: "Liên kết xác nhận email đã hết hạn hoặc không hợp lệ.",
    });
    const onOpenLogin = vi.fn();
    const onSuccess = vi.fn();

    render(
      <AuthCallbackView
        callbackUrl="https://roombook.vercel.app/auth/callback?error=access_denied"
        onExchange={onExchange}
        onSuccess={onSuccess}
        onOpenLogin={onOpenLogin}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/hết hạn/i);
    });
    expect(onSuccess).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Quay lại đăng nhập/i }));
    expect(onOpenLogin).toHaveBeenCalledTimes(1);
  });

  it("invokes onSuccess after valid email confirmation exchange", async () => {
    const onExchange = vi.fn().mockResolvedValue({ ok: true });
    const onSuccess = vi.fn();

    render(
      <AuthCallbackView
        callbackUrl="https://roombook.vercel.app/auth/callback?code=valid-code"
        onExchange={onExchange}
        onSuccess={onSuccess}
        onOpenLogin={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Xác nhận email thành công/i)
      ).toBeInTheDocument();
    });
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });
});
