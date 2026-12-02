import { useEffect, useState, type FormEvent } from "react";
import { mapRpcError } from "../lib/errors";
import type { SignUpInput } from "../services/authService";
import type { Profile } from "../types/roombook";

interface AuthModalProps {
  open: boolean;
  initialMode?: "signin" | "signup";
  contextMessage?: string;
  onClose: () => void;
  onSignIn: (email: string, password: string) => Promise<Profile>;
  onSignUp: (input: SignUpInput) => Promise<{ needsEmailConfirmation: boolean }>;
  onSignedIn: (profile: Profile) => void;
}

export function AuthModal({
  open,
  initialMode = "signin",
  contextMessage,
  onClose,
  onSignIn,
  onSignUp,
  onSignedIn,
}: AuthModalProps) {
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmationSent, setConfirmationSent] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setErrorMessage("");
    setConfirmationSent(false);
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setErrorMessage("");

    if (!email.trim() || !password) {
      setErrorMessage("Vui lòng nhập đầy đủ email và mật khẩu.");
      return;
    }

    if (mode === "signup") {
      if (fullName.trim().length < 2) {
        setErrorMessage("Vui lòng nhập họ và tên (tối thiểu 2 ký tự).");
        return;
      }
      if (password.length < 6) {
        setErrorMessage("Mật khẩu phải có ít nhất 6 ký tự.");
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === "signin") {
        const profile = await onSignIn(email, password);
        onSignedIn(profile);
        onClose();
      } else {
        const result = await onSignUp({
          email,
          password,
          fullName,
        });
        if (result.needsEmailConfirmation) {
          setConfirmationSent(true);
        } else {
          const profile = await onSignIn(email, password);
          onSignedIn(profile);
          onClose();
        }
      }
    } catch (err) {
      setErrorMessage(mapRpcError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="rb-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rb-auth-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="rb-modal">
        <div className="rb-modal-head">
          <div>
            <span className="rb-tag">Tài khoản RoomBook</span>
            <h2 id="rb-auth-title">
              {mode === "signin" ? "Đăng nhập" : "Đăng ký tài khoản sinh viên"}
            </h2>
          </div>
          <button
            type="button"
            className="rb-modal-close"
            aria-label="Đóng hộp thoại đăng nhập"
            onClick={onClose}
            disabled={submitting}
          >
            ×
          </button>
        </div>

        {contextMessage && (
          <p className="rb-modal-context">{contextMessage}</p>
        )}

        <div className="rb-mode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            className={`rb-chip ${mode === "signin" ? "active" : ""}`}
            onClick={() => {
              setMode("signin");
              setErrorMessage("");
              setConfirmationSent(false);
            }}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            className={`rb-chip ${mode === "signup" ? "active" : ""}`}
            onClick={() => {
              setMode("signup");
              setErrorMessage("");
              setConfirmationSent(false);
            }}
          >
            Đăng ký mới
          </button>
        </div>

        {confirmationSent ? (
          <div className="rb-alert-success" role="status">
            <strong>Đăng ký thành công!</strong>
            <p>
              Vui lòng kiểm tra email để xác nhận tài khoản trước khi đăng nhập
              và đặt phòng.
            </p>
            <button
              type="button"
              className="rb-btn rb-btn-navy"
              onClick={() => {
                setMode("signin");
                setConfirmationSent(false);
              }}
            >
              Chuyển sang đăng nhập
            </button>
          </div>
        ) : (
          <form className="rb-form" onSubmit={handleSubmit}>
            {mode === "signup" && (
              <label className="rb-field">
                <span>Họ và tên</span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Minh An"
                  autoComplete="name"
                  required
                />
              </label>
            )}

            <label className="rb-field">
              <span>Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@truong.edu.vn"
                autoComplete="email"
                required
              />
            </label>

            <label className="rb-field">
              <span>Mật khẩu</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                required
              />
            </label>

            {errorMessage && (
              <div className="rb-alert-error" role="alert">
                {errorMessage}
              </div>
            )}

            <div className="rb-modal-actions">
              <button
                type="button"
                className="rb-btn rb-btn-ghost"
                onClick={onClose}
                disabled={submitting}
              >
                Đóng
              </button>
              <button
                type="submit"
                className="rb-btn rb-btn-navy"
                disabled={submitting}
              >
                {submitting
                  ? "Đang xử lý..."
                  : mode === "signin"
                    ? "Đăng nhập"
                    : "Tạo tài khoản"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
