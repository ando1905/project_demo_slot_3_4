import { useEffect, useRef, useState } from "react";

interface AuthCallbackViewProps {
  callbackUrl: string;
  onExchange: (url: string) => Promise<{ ok: boolean; errorMessage?: string }>;
  onSuccess: () => void;
  onOpenLogin: () => void;
}

const inflightExchanges = new Map<
  string,
  Promise<{ ok: boolean; errorMessage?: string }>
>();

export function AuthCallbackView({
  callbackUrl,
  onExchange,
  onSuccess,
  onOpenLogin,
}: AuthCallbackViewProps) {
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading"
  );
  const [errorMessage, setErrorMessage] = useState("");

  const onExchangeRef = useRef(onExchange);
  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onExchangeRef.current = onExchange;
    onSuccessRef.current = onSuccess;
  });

  useEffect(() => {
    let active = true;
    let promise = inflightExchanges.get(callbackUrl);
    if (!promise) {
      promise = onExchangeRef.current(callbackUrl);
      inflightExchanges.set(callbackUrl, promise);
      void promise.finally(() => {
        setTimeout(() => {
          inflightExchanges.delete(callbackUrl);
        }, 0);
      });
    }

    void promise.then((res) => {
      if (!active) return;
      if (res.ok) {
        setStatus("success");
        onSuccessRef.current();
      } else {
        setStatus("error");
        setErrorMessage(
          res.errorMessage ||
            "Liên kết xác nhận email không hợp lệ hoặc đã hết hạn."
        );
      }
    });

    return () => {
      active = false;
    };
  }, [callbackUrl]);

  return (
    <section className="rb-callback-card">
      <span className="rb-tag">Xác nhận tài khoản</span>
      <h1>Xác thực email RoomBook</h1>

      {status === "loading" && (
        <p className="rb-lead">Đang xác minh liên kết xác nhận email của bạn...</p>
      )}

      {status === "success" && (
        <div className="rb-alert-success" role="status">
          <strong>Xác nhận email thành công!</strong>
          <p>
            Tài khoản sinh viên của bạn đã được kích hoạt. Bạn có thể xem lịch
            và đặt phòng ngay bây giờ.
          </p>
        </div>
      )}

      {status === "error" && (
        <div className="rb-alert-error" role="alert">
          <p>{errorMessage}</p>
          <button
            type="button"
            className="rb-btn rb-btn-navy"
            onClick={onOpenLogin}
          >
            Quay lại đăng nhập
          </button>
        </div>
      )}
    </section>
  );
}
