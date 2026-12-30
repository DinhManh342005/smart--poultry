import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, X } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { navigate } from "../hooks/useHashRoute";
import { Button } from "../components/ui/button";
import { Spinner } from "../components/ui/spinner";
import { Logo } from "../components/Logo";
import { MotionToggle } from "../components/MotionToggle";
import { DesktopWindowControls } from "../components/DesktopWindowControls";
import { FarmScene } from "../components/FarmScene";
import { useDesktopWindowState } from "../lib/desktop";
import { captureBrandLogoRect, type LogoMorphSnapshot } from "../lib/logoMorph";
import { useTheme } from "../theme/ThemeProvider";
import { cn } from "../lib/utils";

export function LoginPage({
  onBeforeEnterApp,
}: {
  onBeforeEnterApp?: (snapshot: LogoMorphSnapshot | null) => void;
}) {
  const { login, demoLogin, sessionNotice, clearSessionNotice } = useAuth();
  const { theme } = useTheme();
  const { isDesktop, maximized } = useDesktopWindowState();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [revealed, setRevealed] = useState(() => Boolean(sessionNotice));
  const [tabHidden, setTabHidden] = useState(false);
  const usernameRef = useRef<HTMLInputElement>(null);
  const ctaRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const everRevealed = useRef(false);

  // Đảm bảo viền kính Acrylic của Windows khớp nền đêm khi ở màn Đăng nhập (không ghi đè lựa chọn Sáng/Tối của người dùng)
  useEffect(() => {
    if (!isDesktop) return;
    void window.smartPoultryDesktop?.setTheme?.("dark", { persist: false, broadcast: false });
    return () => {
      void window.smartPoultryDesktop?.setTheme?.(theme, { persist: false, broadcast: false });
    };
  }, [isDesktop, theme]);

  // Dừng chuyển động khi tab ẩn để không đốt CPU nền.
  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Mở bảng: đưa focus vào ô đầu tiên sau khi panel trượt xong; đóng thì trả focus về CTA.
  useEffect(() => {
    if (revealed) {
      everRevealed.current = true;
      const timer = window.setTimeout(() => usernameRef.current?.focus(), 320);
      return () => window.clearTimeout(timer);
    }
    if (everRevealed.current) {
      ctaRef.current?.focus();
    }
  }, [revealed]);

  // Esc đóng bảng, quay lại cảnh; Tab quẩn trong bảng (aria-modal).
  useEffect(() => {
    if (!revealed) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setRevealed(false);
        return;
      }
      if (event.key !== "Tab") {
        return;
      }
      const panel = panelRef.current;
      if (!panel) {
        return;
      }
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select, textarea, a[href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) {
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealed]);

  const buildMorphSnapshot = (): LogoMorphSnapshot | null => {
    const fromRect = captureBrandLogoRect();
    if (!fromRect) return null;
    const panelWidth =
      revealed && typeof window !== "undefined" && window.innerWidth >= 1024 && panelRef.current
        ? panelRef.current.getBoundingClientRect().width
        : null;
    return { direction: "to-app", fromRect, panelWidth };
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    clearSessionNotice();
    setLoading(true);
    const snapshot = buildMorphSnapshot();
    try {
      onBeforeEnterApp?.(snapshot);
      await login(username.trim(), password);
      navigate("/");
    } catch (err) {
      onBeforeEnterApp?.(null);
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại");
    } finally {
      setLoading(false);
    }
  };

  const enterDemo = () => {
    const snapshot = buildMorphSnapshot();
    onBeforeEnterApp?.(snapshot);
    demoLogin();
    navigate("/");
  };

  // Ẩn hẳn phần hero khỏi trình đọc màn hình + tab order khi bảng mở (React 18 chưa có `inert`).
  const hiddenWhenRevealed = revealed ? ({ visibility: "hidden" } as const) : undefined;

  const sceneMain = (
    <main
      className={cn(
        "dark login-enter relative overflow-hidden bg-background text-foreground",
        isDesktop
          ? "desktop-shell-surface h-full w-full rounded-xl border border-white/16 shadow-[0_20px_50px_-16px_rgb(0_0_0_/_0.72)]"
          : "min-h-[100dvh]",
      )}
    >
      {/* Dải kéo cửa sổ vô hình trên bầu trời (chỉ bật trên Desktop, không double-click phóng to) */}
      {isDesktop ? (
        <div
          aria-hidden="true"
          className="desktop-drag-region absolute inset-x-0 top-0 z-[15] h-16"
        />
      ) : null}

      {/* Cảnh đêm toàn màn hình; khi mở bảng bên trái thì dịch nhẹ sang phải để không che 3 chú gà */}
      <div
        className={cn(
          "login-scene absolute inset-0",
          revealed && "login-scene--open",
          tabHidden && "scene--paused",
        )}
      >
        <FarmScene className="h-full w-full" />
      </div>

      {/* Lớp dải tối mềm 2 góc dưới trái & dưới phải giúp chữ và nút sắc nét mà không che 3 chú gà */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[5] bg-[radial-gradient(56%_52%_at_12%_90%,rgb(5_8_13_/_0.78),transparent_72%),radial-gradient(46%_44%_at_90%_90%,rgb(5_8_13_/_0.68),transparent_72%)]"
      />

      {/* Thương hiệu duy nhất góc trên trái (z-40) — đứng yên tuyệt đối làm mỏ neo FLIP morph (0px lệch frame) */}
      <div
        className={cn(
          "pointer-events-none left-0 top-0 z-40 flex w-max items-center gap-3.5 px-6 py-4 lg:px-8 lg:py-6",
          isDesktop ? "absolute" : "fixed",
        )}
      >
        <span data-brand-logo="true" className="inline-flex shrink-0">
          <Logo className="h-11 w-11 sm:h-12 sm:w-12 lg:h-[52px] lg:w-[52px]" />
        </span>
        <div className="leading-tight">
          <div className="text-base font-bold tracking-tight text-[color:var(--scene-ink)] sm:text-lg lg:text-[20px]">
            Smart Poultry
          </div>
          <div className="mt-0.5 text-xs text-[color:var(--scene-ink-soft)] sm:text-sm">
            Trang trại Gia cầm Thông minh
          </div>
        </div>
      </div>

      {/* Góc trên phải: Giảm chuyển động (ẩn khi mở bảng) + cụm nút cửa sổ nổi kiểu Launcher (luôn bấm được trên Desktop) */}
      <div className="absolute right-4 top-4 z-40 flex items-center gap-2 sm:right-6 sm:top-5 lg:right-8 lg:top-6">
        <div
          aria-hidden={revealed}
          style={hiddenWhenRevealed}
          className={cn(
            "login-hero-enter desktop-no-drag transition-opacity duration-200",
            revealed && "pointer-events-none opacity-0",
          )}
        >
          <MotionToggle variant="scene" />
        </div>
        {isDesktop ? <DesktopWindowControls variant="scene" maximized={maximized} /> : null}
      </div>

      {/* Thanh đáy biên tập cân 2 cánh: trái = nội dung giới thiệu căn lề chuẩn, phải = hành động Đăng nhập / Demo */}
      <div
        aria-hidden={revealed}
        style={hiddenWhenRevealed}
        className={cn(
          "login-hero-enter absolute inset-x-0 bottom-0 z-10 px-5 pb-6 transition-opacity duration-200 sm:px-8 lg:px-10 lg:pb-11",
          revealed && "pointer-events-none opacity-0",
        )}
      >
        <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3.5 text-center lg:mx-0 lg:max-w-none lg:flex-row lg:items-end lg:justify-between lg:gap-8 lg:text-left">
          {/* Cánh trái: 3 pill + tiêu đề + mô tả hạ sát căn lề trái chuẩn */}
          <div className="flex flex-col items-center gap-2.5 lg:max-w-[430px] lg:items-start lg:gap-3.5">
            <div className="hidden flex-wrap items-center gap-2 lg:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[rgb(16_20_28_/_0.72)] px-2.5 py-1 text-xs font-medium text-[color:var(--scene-ink-soft)]">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />
                Nhiệt độ °C
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[rgb(16_20_28_/_0.72)] px-2.5 py-1 text-xs font-medium text-[color:var(--scene-ink-soft)]">
                <span className="h-1.5 w-1.5 rounded-full bg-cold" aria-hidden />
                Độ ẩm %
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[rgb(16_20_28_/_0.72)] px-2.5 py-1 text-xs font-medium text-[color:var(--scene-ink-soft)]">
                <span className="h-1.5 w-1.5 rounded-full bg-normal" aria-hidden />
                Khí NH₃
              </span>
            </div>

            <h1 className="max-w-[320px] text-xl font-bold leading-[1.18] tracking-tight text-[color:var(--scene-ink)] sm:max-w-md sm:text-2xl lg:max-w-[430px] lg:text-[38px] lg:leading-[1.14]">
              Giám sát chuồng úm{" "}
              <span className="text-[color:var(--scene-ember)] lg:block">
                theo nhịp từng lứa gà
              </span>
            </h1>

            <p className="max-w-[310px] text-pretty text-xs leading-relaxed text-[color:var(--scene-ink-soft)] sm:max-w-sm sm:text-sm lg:max-w-[410px] lg:text-[15px]">
              Cảnh báo sớm môi trường, theo dõi tăng trưởng và hỗ trợ điều khiển an toàn suốt lứa
              nuôi.
            </p>
          </div>

          {/* Cánh phải: nút Đăng nhập (nền đặc bán trong suốt, bỏ backdrop-blur để hết vệt sọc GPU) + Xem bản demo */}
          <div className="flex flex-col items-center gap-2 lg:items-end lg:gap-2.5">
            <button
              ref={ctaRef}
              type="button"
              onClick={() => setRevealed(true)}
              className="group inline-flex h-11 shrink-0 items-center gap-3 whitespace-nowrap rounded-full border border-white/20 bg-[rgb(22_27_36_/_0.88)] px-7 text-sm font-semibold text-[color:var(--scene-ink)] shadow-[inset_0_1px_0_rgb(255_255_255_/_0.12),0_10px_28px_rgb(0_0_0_/_0.42)] transition-[background-color,border-color,box-shadow,transform] duration-200 hover:border-primary/65 hover:bg-[rgb(30_36_48_/_0.94)] hover:shadow-[inset_0_1px_0_rgb(255_255_255_/_0.16),0_0_28px_rgb(245_158_11_/_0.26)] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)] lg:h-[52px] lg:px-8 lg:text-base"
            >
              Đăng nhập
              <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
            <button
              type="button"
              onClick={enterDemo}
              className="min-h-10 shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium text-[color:var(--scene-ink-soft)] underline-offset-4 transition-colors duration-200 hover:bg-white/10 hover:text-[color:var(--scene-ink)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)] lg:text-sm"
            >
              Xem bản demo (không cần backend)
            </button>
          </div>
        </div>
      </div>

      {/* Lớp phủ tối nhẹ có chiều sâu, bấm ra ngoài để quay lại cảnh */}
      <div
        aria-hidden="true"
        onClick={() => setRevealed(false)}
        className={cn(
          "inset-0 z-20 bg-[color:var(--scene-scrim)] transition-opacity duration-250",
          isDesktop ? "absolute" : "fixed",
          revealed ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      {/* Bảng đăng nhập dạng thẻ kính nổi bo tròn tách mép nhẹ (đồng bộ Spatial Glass, giữ nguyên FLIP morph Logo) */}
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
        aria-hidden={!revealed}
        className={cn(
          "login-panel inset-x-0 bottom-0 z-30 max-h-[92dvh] overflow-y-auto rounded-t-2xl border-t border-white/12 bg-background/92 px-6 pb-8 shadow-2xl backdrop-blur-xl",
          isDesktop ? "absolute" : "fixed",
          "lg:inset-y-4 lg:left-4 lg:right-auto lg:flex lg:h-[calc(100%-2rem)] lg:w-[436px] lg:max-h-none lg:flex-col lg:justify-center lg:rounded-2xl lg:border lg:border-white/14 lg:px-9 lg:pt-24 lg:shadow-[0_24px_64px_-16px_rgb(0_0_0_/_0.72)]",
          revealed ? "login-panel--open" : "pointer-events-none",
        )}
      >
        {/* Vầng sáng hổ phách rất dịu phía đỉnh panel kết nối với ánh đèn úm */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(85%_100%_at_50%_0%,rgb(245_158_11_/_0.14),transparent_72%)]"
        />

        <div className="login-panel-close relative flex justify-end pt-4 lg:absolute lg:right-5 lg:top-6 lg:pt-0">
          <button
            type="button"
            onClick={() => setRevealed(false)}
            aria-label="Đóng bảng đăng nhập"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-secondary hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative mx-auto w-full max-w-sm">
          <div className="login-panel-item mb-6">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary-text">
              Phòng giám sát chuồng trại
            </div>
            <h2 id="login-title" className="text-2xl font-bold tracking-tight text-foreground">
              Đăng nhập
            </h2>
            <p className="mt-1 text-pretty text-sm text-muted-foreground">
              Truy cập dữ liệu cảm biến và điều khiển trang trại của bạn.
            </p>
          </div>

          {sessionNotice && !error ? (
            <div
              role="status"
              className="mb-4 rounded-md border border-attention/45 bg-attention/12 px-3 py-2 text-sm text-attention"
            >
              {sessionNotice}
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="mb-4 rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical"
            >
              {error}
            </div>
          ) : null}

          <form className="login-panel-item" onSubmit={(event) => void handleSubmit(event)}>
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-foreground">
                  Tên đăng nhập
                </span>
                <input
                  ref={usernameRef}
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  placeholder="Nhập tên tài khoản (vd. admin)"
                  required
                  className="h-10 w-full rounded-md border border-input bg-card/80 px-3 text-sm text-foreground placeholder:text-muted-foreground/70 transition-colors duration-150 focus-visible:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-foreground">Mật khẩu</span>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    required
                    className="h-10 w-full rounded-md border border-input bg-card/80 pl-3 pr-10 text-sm text-foreground placeholder:text-muted-foreground/70 transition-colors duration-150 focus-visible:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden />
                    )}
                  </button>
                </div>
              </label>
              <Button
                type="submit"
                className="h-10 w-full shadow-[0_6px_20px_rgb(245_158_11_/_0.24)] transition-shadow duration-200 hover:shadow-[0_8px_24px_rgb(245_158_11_/_0.36)]"
                disabled={loading}
              >
                {loading ? <Spinner /> : null}
                {loading ? "Đang đăng nhập…" : "Đăng nhập"}
              </Button>
            </div>

            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              hoặc
              <span className="h-px flex-1 bg-border" />
            </div>

            <Button
              type="button"
              variant="outline"
              className="h-10 w-full border-border/80 bg-card/50 hover:bg-secondary/70"
              disabled={loading}
              onClick={enterDemo}
            >
              Xem bản demo (không cần backend)
            </Button>

            {import.meta.env.DEV ? (
              <div className="mt-4 rounded-md border border-dashed border-border/70 bg-card/35 p-2.5">
                <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Điền nhanh tài khoản test (Dev)
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { label: "Admin", u: "admin", p: "admin" },
                      { label: "Manager", u: "manager", p: "manager" },
                      { label: "Staff", u: "staff", p: "staff" },
                    ] as const
                  ).map((acc) => (
                    <button
                      key={acc.u}
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setUsername(acc.u);
                        setPassword(acc.p);
                        setError(null);
                      }}
                      className="rounded border border-border/70 bg-card/70 px-2 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-secondary/70"
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </form>

          <div className="login-panel-item mt-7 rounded-md border border-border/60 bg-card/45 p-3.5 text-xs text-muted-foreground">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Chỉ số theo dõi
                </dt>
                <dd className="mt-0.5 font-medium text-foreground/85">Nhiệt độ · Độ ẩm · NH₃</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Đối tượng
                </dt>
                <dd className="mt-0.5 font-medium text-foreground/85">Gà thịt, theo lứa</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Phiên bản
                </dt>
                <dd className="mt-0.5 font-medium text-foreground/85 tabular">0.1.0</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Phím tắt
                </dt>
                <dd className="mt-0.5 font-medium text-foreground/85">Esc quay lại cảnh</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>
    </main>
  );

  if (isDesktop) {
    return (
      <div className="h-screen w-screen overflow-hidden bg-[linear-gradient(150deg,rgb(10_28_64_/_0.22)_0%,rgb(12_32_72_/_0.18)_55%,rgb(8_22_52_/_0.22)_100%)] p-2">
        {sceneMain}
      </div>
    );
  }

  return sceneMain;
}
