import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AuthCallbackView } from "./components/AuthCallbackView";
import { AuthModal } from "./components/AuthModal";
import { BookingModal } from "./components/BookingModal";
import { DisplayView } from "./components/DisplayView";
import { MyBookingsView } from "./components/MyBookingsView";
import { ScheduleView } from "./components/ScheduleView";
import { features } from "./data";
import { useAuth } from "./hooks/useAuth";
import { mapRpcError } from "./lib/errors";
import { getTodayVnDate } from "./lib/time";
import { handleAuthCallbackUrl } from "./services/authService";
import { fetchRooms } from "./services/scheduleService";
import type { AppView, BookingPrefill, Room } from "./types/roombook";
import "./App.css";

gsap.registerPlugin(ScrollTrigger);

type View = AppView;

const IMAGES = {
  hero: "https://lh3.googleusercontent.com/aida-public/AB6AXuAOLWpCFHlZLUoxLjS0zyOxuOeXZxPej026bb4IA6PcAOryU6m2H4kJjM-aT9_KoznVlDY0L3E4Uu9fyXBfC6pQkO6T2i7f4HjA_03j0PxdSIrfqIPDizlJXoi1sl5j8U8DpTZ7c6TMi9Q0wk39D78P-RQtWdCA2CsfKipu1vSD8jttmHfNFh1N3wqG5Vm47tpu0Iaz9kcSH10igi9l0ke6CSgZTBLjy7nLAb0TRNrrXJI_aPFwkSUWIRVejpsnazw",
  roomA:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuBNYg1_Rv_fvEEGvBaBj3V1-thJ1UPgoNN9EgYaH4UTI3pJiDNb-yRaRrazj5XA3e6mvsDydKpT7YHX1Lt08sNTsMGelGC2d1l7iKdmHcWB6XkjpAqn3AFF7gXvJMcgK9tJ9XVWvJkPxpM_puj90j6pXQC76Ks07UbNw4dc3NsHwe5oFKMKklrEyR-iWh51nAzCpjuH_8U2Qc-bMk-D8D8bQKqvZmmZWtr-dbWTIna1DxC4v9FZEGuf_6I9scfUYDo",
  roomC:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuBCz79fMT4crxP8MwUSQCQrbvD3gkR5zXRedHWDmo9GOzQlA40kNjxX908a2VLuDKeb4R8qaLH3avTBqNERk3thETibZ2r1LaIJ0-88y6repB6HBtgiRtBhOxH8leyu4X5uCEuXQZyOgZcixLOi3oL5261SKlEKytecNUslG8NcY98wwnuvdlPvSLgYJteMqqhaRCQ9dB_5umWTyKE0LbS-vpxX5nE-fDSv04wZjAgXbubBsfZU_b2me7tcf_Uir1A",
};

const ROOM_IMAGES: Record<string, string> = {
  a: IMAGES.roomA,
  b: IMAGES.hero,
  c: IMAGES.roomC,
};

const OVERVIEW_FALLBACK_ROOMS: Room[] = [
  { id: "a", name: "Phòng A", capacity: 6, location: "Tầng 2", area: "Khu A, Tầng 2", sort_order: 1 },
  { id: "b", name: "Phòng B", capacity: 10, location: "Tầng 2", area: "Khu Thư viện, Tầng 2", sort_order: 2 },
  { id: "c", name: "Phòng C", capacity: 4, location: "Tầng 3", area: "Khu Yên tĩnh, Tầng 3", sort_order: 3 },
];

function Icon({
  name,
  size = 20,
}: {
  name:
    | "search"
    | "arrow"
    | "compass"
    | "calendar"
    | "shield"
    | "room"
    | "grid"
    | "clock"
    | "pin"
    | "chevron-left"
    | "chevron-right"
    | "route"
    | "bookmark"
    | "user-check";
  size?: number;
}) {
  const props = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (name) {
    case "search":
      return (
        <svg {...props}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      );
    case "arrow":
      return (
        <svg {...props}>
          <path d="M5 12h14" />
          <path d="m13 6 6 6-6 6" />
        </svg>
      );
    case "compass":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="17" rx="3" />
          <path d="M8 2v4M16 2v4M3 10h18" />
        </svg>
      );
    case "shield":
      return (
        <svg {...props}>
          <path d="M12 3 4 6v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10V6l-8-3Z" />
          <path d="m9.5 12 1.8 1.8 3.7-3.8" />
        </svg>
      );
    case "room":
      return (
        <svg {...props}>
          <path d="M4 20V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v15" />
          <path d="M16 11h2a2 2 0 0 1 2 2v7" />
          <path d="M2 20h20" />
          <path d="M11 11h.01" />
        </svg>
      );
    case "grid":
      return (
        <svg {...props}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "clock":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case "pin":
      return (
        <svg {...props}>
          <path d="M12 21s6-5.4 6-10a6 6 0 1 0-12 0c0 4.6 6 10 6 10Z" />
          <circle cx="12" cy="11" r="2" />
        </svg>
      );
    case "chevron-left":
      return (
        <svg {...props}>
          <path d="m15 18-6-6 6-6" />
        </svg>
      );
    case "chevron-right":
      return (
        <svg {...props}>
          <path d="m9 18 6-6-6-6" />
        </svg>
      );
    case "route":
      return (
        <svg {...props}>
          <circle cx="6" cy="18" r="2.5" />
          <circle cx="18" cy="6" r="2.5" />
          <path d="M8.5 18H14a3 3 0 0 0 0-6H10a3 3 0 0 1 0-6h5.5" />
        </svg>
      );
    case "bookmark":
      return (
        <svg {...props}>
          <path d="M6 4h12v17l-6-4-6 4V4Z" />
        </svg>
      );
    case "user-check":
      return (
        <svg {...props}>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M3 19a6 6 0 0 1 12 0" />
          <path d="m16 11 2 2 4-4" />
        </svg>
      );
  }
}

function App() {
  const [isAuthCallback, setIsAuthCallback] = useState(
    () => window.location.pathname === "/auth/callback"
  );
  const [initialCallbackUrl] = useState(() => window.location.href);
  const [view, setView] = useState<View>(() =>
    window.location.pathname === "/display" ? "display" : "overview"
  );
  const [displayFullscreen, setDisplayFullscreen] = useState(false);
  const [room, setRoom] = useState("all");
  const [selectedDate, setSelectedDate] = useState(() => getTodayVnDate());
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomsError, setRoomsError] = useState("");
  const [roomsRetryTick, setRoomsRetryTick] = useState(0);
  const [scheduleRefresh, setScheduleRefresh] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [activeCardOffset, setActiveCardOffset] = useState(0);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authContextMessage, setAuthContextMessage] = useState("");
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingPrefill, setBookingPrefill] = useState<BookingPrefill | null>(null);
  const [pendingPrefill, setPendingPrefill] = useState<BookingPrefill | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const auth = useAuth();

  useEffect(() => {
    let cancelled = false;
    void fetchRooms()
      .then((list) => {
        if (!cancelled) {
          setRooms(list);
          setRoomsError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRooms([]);
          setRoomsError(mapRpcError(err).message);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [roomsRetryTick]);

  const handleRequestBook = useCallback(
    (prefill: BookingPrefill) => {
      if (!auth.isAuthenticated) {
        setPendingPrefill(prefill);
        setAuthContextMessage(
          `Đăng nhập để đặt phòng lúc ${String(prefill.startHour).padStart(2, "0")}:00 ngày ${prefill.date}.`
        );
        setAuthModalOpen(true);
        return;
      }
      setBookingPrefill(prefill);
      setBookingModalOpen(true);
    },
    [auth.isAuthenticated]
  );

  const handleCallbackSuccess = useCallback(() => {
    void auth.refreshProfile();
    window.history.replaceState({}, "", "/");
    setTimeout(() => {
      setIsAuthCallback(false);
      setView("schedule");
    }, 800);
  }, [auth.refreshProfile]);

  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (view === "overview") {
          const heroTl = gsap.timeline({ defaults: { ease: "power3.out" } });
          heroTl
            .from(".js-hero-bg", { scale: 1.08, duration: 1.2 })
            .from(
              ".js-hero-item",
              { y: 28, opacity: 0, duration: 0.75, stagger: 0.1 },
              "-=0.9",
            );
        }

        gsap.utils.toArray<HTMLElement>(".js-reveal").forEach((el) => {
          gsap.from(el, {
            y: 34,
            opacity: 0,
            duration: 0.75,
            ease: "power2.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: el,
              start: "top 86%",
              once: true,
            },
          });
        });

        gsap.utils.toArray<HTMLElement>(".js-stagger-group").forEach((group) => {
          const items = group.querySelectorAll(".js-stagger-item");
          if (!items.length) return;
          gsap.from(items, {
            y: 38,
            opacity: 0,
            scale: 0.97,
            duration: 0.7,
            stagger: 0.12,
            ease: "power2.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: group,
              start: "top 84%",
              once: true,
            },
          });
        });
      });
    }, rootRef);

    return () => {
      ctx.revert();
      mm.revert();
    };
  }, [view]);

  function navigateTo(nextView: View, roomFilter = "all") {
    setIsAuthCallback(false);
    setView(nextView);
    setRoom(roomFilter);
    setNotice("");
    if (nextView !== "display") {
      setDisplayFullscreen(false);
    }
    const targetPath = nextView === "display" ? "/display" : "/";
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, "", targetPath);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleDisplayFullscreen() {
    setDisplayFullscreen((prev) => {
      const next = !prev;
      if (next && document.documentElement.requestFullscreen) {
        void document.documentElement.requestFullscreen().catch(() => {});
      } else if (!next && document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
      return next;
    });
  }

  function scrollToSection(id: string) {
    setIsAuthCallback(false);
    if (view !== "overview") {
      setView("overview");
      if (window.location.pathname !== "/") {
        window.history.pushState({}, "", "/");
      }
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
      }, 60);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  const overviewRooms = rooms.length > 0 ? rooms : OVERVIEW_FALLBACK_ROOMS;
  const featuredCards = [
    ...overviewRooms.map((item) => ({
      id: item.id,
      badge: `${item.location} · ${item.capacity} chỗ`,
      title: item.name,
      subtitle: "Khung giờ 07:00 – 21:00",
      location: item.area,
      image: ROOM_IMAGES[item.id] ?? IMAGES.roomA,
    })),
    {
      id: "all",
      badge: "Trực tiếp",
      title: "Lịch phòng học",
      subtitle: "Đặt theo slot chẵn 1 giờ",
      location: "Tất cả phòng học",
      image: IMAGES.roomA,
    },
  ];

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleFeatured = featuredCards.filter(
    (card) =>
      !normalizedQuery ||
      card.title.toLowerCase().includes(normalizedQuery) ||
      card.subtitle.toLowerCase().includes(normalizedQuery) ||
      card.location.toLowerCase().includes(normalizedQuery) ||
      card.badge.toLowerCase().includes(normalizedQuery),
  );

  const orderedFeatured =
    visibleFeatured.length > 1 && activeCardOffset > 0
      ? [
          ...visibleFeatured.slice(activeCardOffset % visibleFeatured.length),
          ...visibleFeatured.slice(0, activeCardOffset % visibleFeatured.length),
        ]
      : visibleFeatured;

  return (
    <div className="rb-page" ref={rootRef}>
      {!(view === "display" && displayFullscreen) && (
      <header className="rb-header">
        <div className="rb-container rb-header-inner">
          <div className="rb-header-left">
            <button
              type="button"
              className="rb-logo"
              onClick={() => navigateTo("overview")}
            >
              RoomBook<span>.</span>
            </button>
            <nav className="rb-nav" aria-label="Điều hướng chính">
              <button
                type="button"
                className={`rb-nav-link ${view === "overview" ? "active" : ""}`}
                onClick={() => navigateTo("overview")}
              >
                Tổng quan
              </button>
              <button
                type="button"
                className="rb-nav-link"
                onClick={() => scrollToSection("rooms-showcase")}
              >
                Phòng học
              </button>
              <button
                type="button"
                className={`rb-nav-link ${view === "schedule" ? "active" : ""}`}
                onClick={() => navigateTo("schedule")}
              >
                Lịch phòng
              </button>
              <button
                type="button"
                className={`rb-nav-link ${view === "my-bookings" ? "active" : ""}`}
                onClick={() => navigateTo("my-bookings")}
              >
                Lịch của tôi
              </button>
              <button
                type="button"
                className={`rb-nav-link ${view === "display" ? "active" : ""}`}
                onClick={() => navigateTo("display")}
              >
                Display
              </button>
              <button
                type="button"
                className={`rb-nav-link ${view === "learning" ? "active" : ""}`}
                onClick={() => navigateTo("learning")}
              >
                Lộ trình
              </button>
            </nav>
          </div>

          <div className="rb-header-right">
            <label className="rb-search" aria-label="Tìm kiếm phòng học">
              <Icon name="search" size={16} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setIsAuthCallback(false);
                  setSearchQuery(e.target.value);
                  if (view !== "overview") setView("overview");
                }}
                placeholder="Tìm phòng học, tầng, sức chứa..."
              />
            </label>
            <button
              type="button"
              className="rb-btn rb-btn-navy"
              onClick={() => navigateTo("schedule")}
            >
              Đặt phòng ngay
            </button>
            {auth.isAuthenticated && auth.profile ? (
              <div className="rb-user-chip">
                <span className="rb-user-name">
                  {auth.profile.full_name}
                  {auth.isAdmin && <span className="rb-role-badge">Admin</span>}
                </span>
                <button
                  type="button"
                  className="rb-btn-link"
                  onClick={() => {
                    void auth.signOut();
                  }}
                >
                  Đăng xuất
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="rb-btn rb-btn-ghost"
                onClick={() => {
                  setAuthContextMessage("");
                  setAuthModalOpen(true);
                }}
              >
                Đăng nhập
              </button>
            )}
          </div>
        </div>
      </header>
      )}

      {!(view === "display" && displayFullscreen) && (
        <nav className="rb-mobile-nav" aria-label="Điều hướng di động">
          {(
            [
              ["overview", "Tổng quan"],
              ["schedule", "Lịch phòng"],
              ["my-bookings", "Lịch của tôi"],
              ["display", "Display"],
              ["learning", "Lộ trình"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`rb-chip ${view === id ? "active" : ""}`}
              onClick={() => navigateTo(id)}
            >
              {label}
            </button>
          ))}
        </nav>
      )}

      <main className="rb-main">
        <div className="rb-container">
          {isAuthCallback && (
            <AuthCallbackView
              callbackUrl={initialCallbackUrl}
              onExchange={handleAuthCallbackUrl}
              onSuccess={handleCallbackSuccess}
              onOpenLogin={() => {
                window.history.replaceState({}, "", "/");
                setIsAuthCallback(false);
                setAuthModalOpen(true);
              }}
            />
          )}

          {!isAuthCallback && view === "overview" && (
            <div className="rb-stack">
              {/* 1. Hero Section */}
              <section className="rb-hero">
                <div
                  className="rb-hero-bg js-hero-bg"
                  style={{ backgroundImage: `url(${IMAGES.hero})` }}
                />
                <div className="rb-hero-overlay" />
                <div className="rb-hero-content">
                  <div className="rb-hero-pill js-hero-item">
                    <span className="rb-hero-dot" />
                    <span>Campus Edition · Slot 3 &amp; 4</span>
                  </div>
                  <div className="rb-hero-title-row js-hero-item">
                    <h1 className="rb-hero-title">ROOMBOOK</h1>
                    <span className="rb-hero-badge">Khuôn viên số</span>
                  </div>
                  <p className="rb-hero-sub js-hero-item">
                    Đúng phòng. Đúng giờ. Sẵn sàng cộng tác. RoomBook giúp sinh
                    viên tìm phòng, xem lịch và đặt không gian cho buổi học nhóm
                    tiếp theo.
                  </p>
                  <div className="rb-hero-actions js-hero-item">
                    <button
                      type="button"
                      className="rb-btn rb-btn-white"
                      onClick={() => navigateTo("schedule")}
                    >
                      <span>Đặt phòng ngay</span>
                      <Icon name="arrow" size={16} />
                    </button>
                    <button
                      type="button"
                      className="rb-btn rb-btn-glass"
                      onClick={() => scrollToSection("rooms-showcase")}
                    >
                      Khám phá phòng học
                    </button>
                  </div>
                </div>
              </section>

              {/* 2. Value Proposition & Stacked Feature Cards */}
              <section className="rb-split">
                <div className="js-reveal">
                  <div className="rb-eyebrow">
                    <span className="rb-eyebrow-line" />
                    <span>Tiện ích tối ưu</span>
                  </div>
                  <h2 className="rb-h2">
                    Tại sao sinh viên chọn RoomBook cho mỗi buổi học nhóm
                  </h2>
                  <p className="rb-lead">
                    Từ không gian yên tĩnh đến phòng thảo luận nhóm, RoomBook
                    giúp tìm phòng theo nhu cầu, kiểm tra lịch trống và ngăn
                    trùng giờ chính xác đến từng phút.
                  </p>
                  <div className="rb-icon-pills" aria-hidden="true">
                    <span className="rb-icon-circle">
                      <Icon name="compass" size={18} />
                    </span>
                    <span className="rb-icon-circle">
                      <Icon name="calendar" size={18} />
                    </span>
                    <span className="rb-icon-circle">
                      <Icon name="shield" size={18} />
                    </span>
                  </div>
                  <div className="rb-stats">
                    <div>
                      <span className="rb-stat-icon">
                        <Icon name="room" size={16} />
                      </span>
                      <div className="rb-stat-val">3 Phòng</div>
                      <div className="rb-stat-label">Tầng 2 &amp; Tầng 3</div>
                    </div>
                    <div>
                      <span className="rb-stat-icon">
                        <Icon name="grid" size={16} />
                      </span>
                      <div className="rb-stat-val">6 Mô-đun</div>
                      <div className="rb-stat-label">Phạm vi MVP UI</div>
                    </div>
                    <div>
                      <span className="rb-stat-icon">
                        <Icon name="clock" size={16} />
                      </span>
                      <div className="rb-stat-val">08–12h</div>
                      <div className="rb-stat-label">Lịch mẫu 02/12</div>
                    </div>
                  </div>
                </div>

                <div className="rb-feature-stack js-stagger-group">
                  {features.slice(0, 3).map((item, idx) => (
                    <article
                      key={item.title}
                      className="rb-slate-card js-stagger-item"
                    >
                      <div className="rb-slate-icon-box">
                        <Icon
                          name={
                            idx === 0
                              ? "search"
                              : idx === 1
                                ? "calendar"
                                : "clock"
                          }
                          size={24}
                        />
                      </div>
                      <div>
                        <h3>{item.title}</h3>
                        <p>{item.description}</p>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              {/* 3. Featured Rooms Showcase */}
              <section id="rooms-showcase" className="rb-showcase js-reveal">
                <div className="rb-showcase-head">
                  <div>
                    <div className="rb-eyebrow">
                      <span>Không gian học tập</span>
                    </div>
                    <h2 className="rb-h2" style={{ marginBottom: 0 }}>
                      Không gian học nổi bật
                    </h2>
                  </div>
                  <p>
                    Từ phòng cá nhân yên tĩnh đến phòng họp nhóm lớn, chọn nơi
                    phù hợp nhất cho nhu cầu trao đổi chuyên đề của bạn.
                  </p>
                </div>

                <div className="rb-room-grid js-stagger-group">
                  {orderedFeatured.length > 0 ? (
                    orderedFeatured.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        className="rb-room-card js-stagger-item"
                        onClick={() => navigateTo("schedule", card.id)}
                      >
                        <div
                          className="rb-room-card-bg"
                          style={{ backgroundImage: `url(${card.image})` }}
                        />
                        <div className="rb-room-card-grad" />
                        <div className="rb-room-card-top">
                          <span className="rb-room-pill">{card.badge}</span>
                        </div>
                        <div className="rb-room-card-bottom">
                          <h3>{card.title}</h3>
                          <p>{card.subtitle}</p>
                          <span className="rb-room-loc">
                            <Icon name="pin" size={14} />
                            <span>{card.location}</span>
                          </span>
                        </div>
                      </button>
                    ))
                  ) : (
                    <p style={{ gridColumn: "1 / -1", color: "var(--slate)" }}>
                      Không tìm thấy phòng phù hợp với từ khóa "{searchQuery}".
                    </p>
                  )}
                </div>

                <div className="rb-showcase-foot">
                  <button
                    type="button"
                    className="rb-btn rb-btn-navy"
                    onClick={() => navigateTo("schedule")}
                  >
                    Xem lịch phòng
                  </button>
                  <div className="rb-arrow-group">
                    <button
                      type="button"
                      className="rb-circle-arrow"
                      aria-label="Xoay thẻ phòng sang trái"
                      onClick={() =>
                        setActiveCardOffset((prev) =>
                          prev === 0 ? featuredCards.length - 1 : prev - 1,
                        )
                      }
                    >
                      <Icon name="chevron-left" size={18} />
                    </button>
                    <button
                      type="button"
                      className="rb-circle-arrow"
                      aria-label="Xoay thẻ phòng sang phải"
                      onClick={() =>
                        setActiveCardOffset(
                          (prev) => (prev + 1) % featuredCards.length,
                        )
                      }
                    >
                      <Icon name="chevron-right" size={18} />
                    </button>
                  </div>
                </div>
              </section>

              {/* 4. Capabilities & Roadmap Bento */}
              <section
                id="bento-features"
                className="rb-bento js-stagger-group"
              >
                <div className="rb-bento-slate js-stagger-item">
                  <div>
                    <span className="rb-bento-icon-soft">
                      <Icon name="route" size={20} />
                    </span>
                    <h3>Chức năng &amp; Lộ trình</h3>
                    <p>
                      Từ bản starter React tinh gọn đến luồng tương tác
                      UI–API–database hoàn chỉnh trong lộ trình học tập Slot 3
                      &amp; Slot 4.
                    </p>
                  </div>
                  <div style={{ paddingTop: 24 }}>
                    <button
                      type="button"
                      className="rb-btn rb-btn-navy"
                      onClick={() => navigateTo("learning")}
                    >
                      Xem tất cả chức năng
                    </button>
                  </div>
                </div>

                <article className="rb-bento-photo js-stagger-item">
                  <div
                    className="rb-bento-photo-bg"
                    style={{ backgroundImage: `url(${IMAGES.roomA})` }}
                  />
                  <div className="rb-bento-photo-grad" />
                  <span className="rb-bento-badge">
                    <Icon name="clock" size={20} />
                  </span>
                  <div className="rb-bento-photo-text">
                    <h4>{features[2].title}</h4>
                    <p>{features[2].description}</p>
                  </div>
                </article>

                <article className="rb-bento-photo js-stagger-item">
                  <div
                    className="rb-bento-photo-bg"
                    style={{ backgroundImage: `url(${IMAGES.roomC})` }}
                  />
                  <div className="rb-bento-photo-grad" />
                  <span className="rb-bento-badge">
                    <Icon name="bookmark" size={20} />
                  </span>
                  <div className="rb-bento-photo-text">
                    <h4>Quản lý &amp; Lưu lịch</h4>
                    <p>
                      Xem lại các lịch đã đặt, hủy khi kế hoạch thay đổi và kết
                      nối API/database để lưu dữ liệu bền vững.
                    </p>
                  </div>
                </article>
              </section>

              {/* 5. 3-Step Booking */}
              <section className="rb-steps-section js-reveal">
                <div className="rb-eyebrow" style={{ justifyContent: "center" }}>
                  <span>Quy trình đơn giản</span>
                </div>
                <h2 className="rb-h2">Đặt phòng dễ dàng chỉ với 3 bước.</h2>

                <div className="rb-steps-grid js-stagger-group">
                  <div className="rb-step-item js-stagger-item">
                    <span className="rb-step-circle">
                      <Icon name="search" size={26} />
                    </span>
                    <h3>1. Tìm không gian</h3>
                    <p>Xem phòng theo nhu cầu, sức chứa và vị trí tầng học.</p>
                  </div>
                  <div className="rb-step-item js-stagger-item">
                    <span className="rb-step-circle">
                      <Icon name="calendar" size={26} />
                    </span>
                    <h3>2. Chọn thời gian</h3>
                    <p>Kiểm tra lịch trống trước khi đặt để tránh chồng chéo.</p>
                  </div>
                  <div className="rb-step-item js-stagger-item">
                    <span className="rb-step-circle">
                      <Icon name="user-check" size={26} />
                    </span>
                    <h3>3. Quản lý lịch hẹn</h3>
                    <p>Xem và hủy lịch của mình linh hoạt khi cần thiết.</p>
                  </div>
                </div>
              </section>
            </div>
          )}

          {!isAuthCallback && view === "schedule" && (
            <ScheduleView
              rooms={rooms}
              roomsError={roomsError}
              onRetryRooms={() => setRoomsRetryTick((t) => t + 1)}
              selectedRoom={room}
              onSelectRoom={setRoom}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              refreshSignal={scheduleRefresh}
              notice={notice}
              onDismissNotice={() => setNotice("")}
              onRequestBook={handleRequestBook}
            />
          )}

          {!isAuthCallback && view === "my-bookings" && (
            auth.isAuthenticated ? (
              <MyBookingsView
                rooms={rooms}
                isAdmin={auth.isAdmin}
                onBookingChanged={() => setScheduleRefresh((n) => n + 1)}
              />
            ) : (
              <section className="rb-callback-card">
                <span className="rb-tag">Yêu cầu đăng nhập</span>
                <h1>Lịch đặt phòng của bạn</h1>
                <p className="rb-lead">
                  Vui lòng đăng nhập bằng tài khoản sinh viên (hoặc Admin) để
                  xem và quản lý các lịch đặt phòng.
                </p>
                <div>
                  <button
                    type="button"
                    className="rb-btn rb-btn-navy"
                    onClick={() => {
                      setAuthContextMessage(
                        "Đăng nhập để xem Lịch của tôi và hủy lịch khi kế hoạch thay đổi."
                      );
                      setAuthModalOpen(true);
                    }}
                  >
                    Đăng nhập ngay
                  </button>
                </div>
              </section>
            )
          )}

          {!isAuthCallback && view === "display" && (
            <DisplayView
              rooms={rooms}
              roomsError={roomsError}
              isFullscreen={displayFullscreen}
              onToggleFullscreen={toggleDisplayFullscreen}
            />
          )}

          {!isAuthCallback && view === "learning" && (
            <div className="rb-stack" style={{ gap: 48 }}>
              <div className="rb-subpage-head js-reveal">
                <div className="rb-eyebrow">
                  <span className="rb-eyebrow-line" />
                  <span>Learn by building</span>
                </div>
                <h1>Từ bản giới thiệu đến chức năng chạy thật.</h1>
                <p>
                  Dùng chính RoomBook để thực hành theo slide, với đầu ra rõ
                  ràng ở mỗi chặng.
                </p>
              </div>

              <section className="rb-grid-3 js-stagger-group">
                <article className="rb-card-white js-stagger-item">
                  <span className="rb-tag">Điểm xuất phát</span>
                  <h2>React starter</h2>
                  <p>Trang giới thiệu và lịch minh họa có bộ lọc.</p>
                  <ul>
                    <li>Dữ liệu mẫu trong src/data.ts</li>
                    <li>Chưa có đăng nhập, API, database</li>
                    <li>Chưa có nghiệp vụ đặt và hủy phòng</li>
                  </ul>
                </article>
                <article className="rb-card-white js-stagger-item">
                  <span className="rb-tag">Slot 3 · Spec-v1</span>
                  <h2>Làm rõ và thiết kế</h2>
                  <p>Rà soát yêu cầu với AI trước khi triển khai.</p>
                  <ul>
                    <li>PRD, user story, tiêu chí nghiệm thu</li>
                    <li>Quy tắc trùng giờ và quyền sở hữu</li>
                    <li>Luồng UI / API / dữ liệu, quyết định thiết kế</li>
                  </ul>
                </article>
                <article className="rb-card-white js-stagger-item">
                  <span className="rb-tag">Slot 4 · MVP-v1</span>
                  <h2>Triển khai và xác minh</h2>
                  <p>Hoàn thành một luồng xuyên suốt bằng AI agent.</p>
                  <ul>
                    <li>UI kết nối API và dữ liệu thật</li>
                    <li>Review diff, kiểm tra và lưu bằng chứng</li>
                    <li>Tái sử dụng Skill, dùng Plugin và MCP</li>
                  </ul>
                </article>
              </section>

              <section className="js-reveal">
                <div className="rb-eyebrow">
                  <span className="rb-eyebrow-line" />
                  <span>Phạm vi sản phẩm</span>
                </div>
                <h2 className="rb-h2">6 chức năng dự kiến.</h2>
                <div className="rb-grid-3 js-stagger-group">
                  {features.map((item) => (
                    <article
                      key={item.title}
                      className="rb-card-white js-stagger-item"
                    >
                      <span className="rb-tag">{item.icon}</span>
                      <h3>{item.title}</h3>
                      <p>{item.description}</p>
                      <div className="rb-rule-foot">{item.rule}</div>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </main>

      {!(view === "display" && displayFullscreen) && (
      <footer className="rb-footer">
        <div className="rb-container">
          <div className="rb-footer-grid">
            <div>
              <div className="rb-logo" style={{ marginBottom: 10 }}>
                RoomBook<span>.</span>
              </div>
              <p style={{ fontSize: 13.5, color: "var(--slate-muted)" }}>
                Không gian tốt, ý tưởng hay. Nền tảng tra cứu và đặt phòng học
                nhóm cho sinh viên — React starter cho Slot 3 &amp; 4.
              </p>
            </div>
            <div>
              <h4>Phòng học mẫu</h4>
              <ul>
                <li>Phòng A · 6 chỗ · Tầng 2</li>
                <li>Phòng B · 10 chỗ · Tầng 2</li>
                <li>Phòng C · 4 chỗ · Tầng 3</li>
              </ul>
            </div>
            <div>
              <h4>Điều hướng</h4>
              <ul>
                <li>
                  <button
                    type="button"
                    className="rb-nav-link"
                    onClick={() => navigateTo("overview")}
                  >
                    Tổng quan
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="rb-nav-link"
                    onClick={() => navigateTo("schedule")}
                  >
                    Lịch phòng mẫu
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="rb-nav-link"
                    onClick={() => navigateTo("learning")}
                  >
                    Hành trình phát triển
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <h4>Phạm vi bài thực hành</h4>
              <ul>
                <li>Slot 3 · Spec-v1</li>
                <li>Slot 4 · MVP-v1</li>
                <li>6 chức năng dự kiến</li>
              </ul>
            </div>
          </div>
          <div className="rb-footer-bottom">
            <span>© 2026 RoomBook. React starter · Slot 3 &amp; 4.</span>
            <span>Thiết kế trên Google Stitch · Hiệu ứng GSAP ScrollTrigger</span>
          </div>
        </div>
      </footer>
      )}
      <AuthModal
        open={authModalOpen}
        contextMessage={authContextMessage}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthContextMessage("");
          setPendingPrefill(null);
        }}
        onSignIn={auth.signIn}
        onSignUp={auth.signUp}
        onSignedIn={() => {
          setIsAuthCallback(false);
          if (window.location.pathname === "/auth/callback") {
            window.history.replaceState({}, "", "/");
          }
          setScheduleRefresh((n) => n + 1);
          if (pendingPrefill) {
            setBookingPrefill(pendingPrefill);
            setPendingPrefill(null);
            setView("schedule");
            setBookingModalOpen(true);
          } else {
            setNotice("Đăng nhập thành công.");
          }
        }}
      />

      <BookingModal
        open={bookingModalOpen}
        rooms={rooms}
        prefill={bookingPrefill}
        onClose={() => {
          setBookingModalOpen(false);
          setBookingPrefill(null);
        }}
        onCreated={(booking) => {
          setScheduleRefresh((n) => n + 1);
          setNotice(`Đặt phòng thành công: "${booking.title}".`);
        }}
      />
    </div>
  );
}

export default App;
