import { StrictMode } from "react";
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

  it("executes single-use callback exchange only once across re-renders and StrictMode remounts (Critical #1)", async () => {
    let resolveExchange: ((res: { ok: boolean }) => void) | undefined;
    const onExchange = vi.fn(
      () =>
        new Promise<{ ok: boolean }>((resolve) => {
          resolveExchange = resolve;
        })
    );
    const onSuccess1 = vi.fn();
    const onSuccess2 = vi.fn();

    const { rerender } = render(
      <StrictMode>
        <AuthCallbackView
          callbackUrl="https://roombook.vercel.app/auth/callback?code=single-use-123"
          onExchange={onExchange}
          onSuccess={onSuccess1}
          onOpenLogin={vi.fn()}
        />
      </StrictMode>
    );

    // Simulate parent re-render passing a brand-new onSuccess callback while exchange is in-flight
    rerender(
      <StrictMode>
        <AuthCallbackView
          callbackUrl="https://roombook.vercel.app/auth/callback?code=single-use-123"
          onExchange={onExchange}
          onSuccess={onSuccess2}
          onOpenLogin={vi.fn()}
        />
      </StrictMode>
    );

    expect(onExchange).toHaveBeenCalledTimes(1);

    resolveExchange?.({ ok: true });
    await waitFor(() => {
      expect(
        screen.getByText(/Xác nhận email thành công/i)
      ).toBeInTheDocument();
    });
    expect(onSuccess2).toHaveBeenCalledTimes(1);
  });
});
