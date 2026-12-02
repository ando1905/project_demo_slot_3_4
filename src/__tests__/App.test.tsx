import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/scheduleService", () => ({
  fetchRooms: vi.fn().mockResolvedValue([
    { id: "a", name: "Phòng A", capacity: 6, location: "Tầng 2", area: "Khu A, Tầng 2", sort_order: 1 },
  ]),
  fetchPublicBookingsByDate: vi.fn().mockResolvedValue([]),
}));

vi.mock("../services/authService", () => ({
  handleAuthCallbackUrl: vi.fn().mockResolvedValue({
    ok: false,
    errorMessage: "Liên kết xác nhận email đã hết hạn.",
  }),
  getCurrentProfile: vi.fn().mockResolvedValue({ user: null, profile: null }),
  signInWithEmail: vi.fn(),
  signUpWithEmail: vi.fn(),
  signOut: vi.fn(),
  fetchProfileForUser: vi.fn(),
}));

import App from "../App";

describe("App navigation from /auth/callback (Important #3)", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/auth/callback?error=expired");
    window.scrollTo = vi.fn();
  });

  it("exits AuthCallbackView when clicking header navigation link", async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/hết hạn/i);
    });

    const navScheduleBtn = screen.getAllByRole("button", {
      name: /^Lịch phòng$/i,
    })[0];
    fireEvent.click(navScheduleBtn);

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /Lịch phòng học/i })
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("heading", { name: /Xác thực email RoomBook/i })
    ).not.toBeInTheDocument();
  });
});
