import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Profile } from "../../types/roombook";
import { AuthModal } from "../AuthModal";

const studentProfile: Profile = {
  id: "u-1",
  full_name: "Nguyễn Văn A",
  role: "student",
  created_at: "2026-12-02T00:00:00Z",
};

describe("AuthModal", () => {
  it("shows email confirmation instruction after signup when Confirm email = ON", async () => {
    const onSignUp = vi.fn().mockResolvedValue({ needsEmailConfirmation: true });
    const onSignIn = vi.fn();
    const onSignedIn = vi.fn();
    const onClose = vi.fn();

    render(
      <AuthModal
        open
        initialMode="signup"
        onClose={onClose}
        onSignIn={onSignIn}
        onSignUp={onSignUp}
        onSignedIn={onSignedIn}
      />
    );

    fireEvent.change(screen.getByLabelText(/Họ và tên/i), {
      target: { value: "Nguyễn Văn A" },
    });
    fireEvent.change(screen.getByLabelText(/Email/i), {
      target: { value: "a@student.edu.vn" },
    });
    fireEvent.change(screen.getByLabelText(/Mật khẩu/i), {
      target: { value: "Secret123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Tạo tài khoản/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/kiểm tra email để xác nhận tài khoản/i)
      ).toBeInTheDocument();
    });
    expect(onSignedIn).not.toHaveBeenCalled();
  });

  it("displays unconfirmed email error on sign in", async () => {
    const onSignIn = vi.fn().mockRejectedValue({
      status: 401,
      code: "EMAIL_NOT_CONFIRMED",
      message: "Tài khoản chưa xác nhận email. Vui lòng mở hộp thư.",
    });

    render(
      <AuthModal
        open
        initialMode="signin"
        onClose={vi.fn()}
        onSignIn={onSignIn}
        onSignUp={vi.fn()}
        onSignedIn={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText(/Email/i), {
      target: { value: "unconfirmed@student.edu.vn" },
    });
    fireEvent.change(screen.getByLabelText(/Mật khẩu/i), {
      target: { value: "Secret123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Đăng nhập$/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/chưa xác nhận email/i);
    });
  });

  it("calls onSignedIn and closes on valid sign in", async () => {
    const onSignIn = vi.fn().mockResolvedValue(studentProfile);
    const onSignedIn = vi.fn();
    const onClose = vi.fn();

    render(
      <AuthModal
        open
        initialMode="signin"
        onClose={onClose}
        onSignIn={onSignIn}
        onSignUp={vi.fn()}
        onSignedIn={onSignedIn}
      />
    );

    fireEvent.change(screen.getByLabelText(/Email/i), {
      target: { value: "a@student.edu.vn" },
    });
    fireEvent.change(screen.getByLabelText(/Mật khẩu/i), {
      target: { value: "Secret123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Đăng nhập$/i }));

    await waitFor(() => {
      expect(onSignedIn).toHaveBeenCalledWith(studentProfile);
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("closes modal when pressing Escape", () => {
    const onClose = vi.fn();
    render(
      <AuthModal
        open
        onClose={onClose}
        onSignIn={vi.fn()}
        onSignUp={vi.fn()}
        onSignedIn={vi.fn()}
      />
    );

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("clears previous email and password when closed and reopened (Important #4)", () => {
    const { rerender } = render(
      <AuthModal
        open
        onClose={vi.fn()}
        onSignIn={vi.fn()}
        onSignUp={vi.fn()}
        onSignedIn={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText(/Email/i), {
      target: { value: "prev-user@student.edu.vn" },
    });
    fireEvent.change(screen.getByLabelText(/Mật khẩu/i), {
      target: { value: "PreviousPass123!" },
    });

    rerender(
      <AuthModal
        open={false}
        onClose={vi.fn()}
        onSignIn={vi.fn()}
        onSignUp={vi.fn()}
        onSignedIn={vi.fn()}
      />
    );

    rerender(
      <AuthModal
        open
        onClose={vi.fn()}
        onSignIn={vi.fn()}
        onSignUp={vi.fn()}
        onSignedIn={vi.fn()}
      />
    );

    expect(screen.getByLabelText(/Email/i)).toHaveValue("");
    expect(screen.getByLabelText(/Mật khẩu/i)).toHaveValue("");
  });
});
