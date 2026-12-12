import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, X } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { navigate } from "../hooks/useHashRoute";
import { Button } from "../components/ui/button";
import { Spinner } from "../components/ui/spinner";
import { Logo } from "../components/Logo";
import { MotionToggle } from "../components/MotionToggle";
import { FarmScene } from "../components/FarmScene";
import { isMotionReduced } from "../lib/motion";
import { cn } from "../lib/utils";

function prefersReducedMotion(): boolean {
  return (
    isMotionReduced() ||
    (typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  );
}

export function LoginPage({
  onEnterApp,
  fromLogout = false,
}: {
  onEnterApp?: () => void;
  fromLogout?: boolean;
}) {
  const { login, demoLogin } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const usernameRef = useRef<HTMLInputElement>(null);
  const ctaRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const everRevealed = useRef(false);
  const exitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  // Tàn lửa dừng khi bảng mở hoặc tab bị ẩn — animation không chạy khi người dùng không nhìn.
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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (exiting) return;
    setError(null);
    setLoading(true);
    try {
      await login(username.trim(), password);
      onEnterApp?.();
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại");
    } finally {
      setLoading(false);
    }
  };

  const enterDemo = () => {
    if (exiting) return;
    if (prefersReducedMotion()) {
      onEnterApp?.();
      demoLogin();
      navigate("/");
      return;
    }
    setExiting(true);
    exitTimerRef.current = window.setTimeout(() => {
      onEnterApp?.();
      demoLogin();
      navigate("/");
    }, 265);
  };

  // Ẩn hẳn khỏi trình đọc màn hình + tab order khi bảng mở (React 18 chưa có `inert`).
  const hiddenWhenRevealed = revealed ? ({ visibility: "hidden" } as const) : undefined;

  return (
    <main
      className={cn(
        "dark login-enter relative min-h-[100dvh] overflow-hidden bg-background text-foreground",
        exiting && "login-exiting",
      )}
    >
      {/* Cảnh đêm toàn màn hình; đốm lửa nằm trong SVG để giữ đúng tỷ lệ mọi mức zoom */}
      <div
        className={cn(
          "login-scene absolute inset-0",
          revealed && "login-scene--open",
          tabHidden && "scene--paused",
        )}
      >
        <FarmScene className="h-full w-full" />
      </div>

      {/* Lớp dải tối mềm góc trái dưới giúp khối chữ hero nổi rõ mà không che 3 chú gà */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[5] bg-[radial-gradient(62%_56%_at_14%_88%,rgb(5_8_13_/_0.78),transparent_72%)]"
      />

      {/* Thương hiệu góc trên trái — nâng cỡ rõ ràng ở 100% zoom desktop */}
      <div
        aria-hidden={revealed}
        style={hiddenWhenRevealed}
        className={cn(
          "scene-brand login-hero-enter pointer-events-none absolute left-0 top-0 z-10 flex w-max items-center gap-3.5 px-6 py-4 transition-opacity duration-200 lg:px-8 lg:py-6",
          revealed ? "opacity-30" : "opacity-100",
        )}
      >
        <Logo className="h-11 w-11 sm:h-12 sm:w-12 lg:h-[52px] lg:w-[52px]" />
        <div className="leading-tight">
          <div className="text-base font-bold tracking-tight text-[color:var(--scene-ink)] sm:text-lg lg:text-[20px]">
            Smart Poultry
          </div>
          <div className="mt-0.5 text-xs text-[color:var(--scene-ink-soft)] sm:text-sm">
            Trang trại Đức Hoà
          </div>
        </div>
      </div>

      {/* Công tắc giảm chuyển động góc trên phải — đồng bộ trạng thái với Dashboard */}
      <div
        aria-hidden={revealed}
        style={hiddenWhenRevealed}
        className={cn(
          "login-hero-enter absolute right-4 top-4 z-10 transition-opacity duration-200 sm:right-6 sm:top-5 lg:right-8 lg:top-6",
          revealed && "pointer-events-none opacity-0",
        )}
      >
        <MotionToggle variant="scene" />
      </div>

      {/* Cụm hero góc dưới trái — desktop hiện đủ cụm lớn bên trái, mobile gọn dưới chân gà */}
      <div
        aria-hidden={revealed}
        style={hiddenWhenRevealed}
        className={cn(
          "login-hero-enter absolute inset-x-0 bottom-0 z-10 px-5 pb-6 transition-opacity duration-200 sm:px-8 lg:px-10 lg:pb-11",
          revealed && "pointer-events-none opacity-0",
        )}
      >
        <div className="mx-auto flex w-full max-w-md flex-col items-center gap-2.5 text-center lg:mx-0 lg:max-w-[500px] lg:items-start lg:gap-4 lg:text-left">
          <div className="hidden flex-wrap items-center gap-2 lg:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-1 text-xs font-medium text-[color:var(--scene-ink-soft)] backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />
              Nhiệt độ °C
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-1 text-xs font-medium text-[color:var(--scene-ink-soft)] backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-cold" aria-hidden />
              Độ ẩm %
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-1 text-xs font-medium text-[color:var(--scene-ink-soft)] backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-normal" aria-hidden />
              Khí NH₃
            </span>
          </div>

          <h1 className="max-w-[320px] text-xl font-bold leading-[1.18] tracking-tight text-[color:var(--scene-ink)] sm:max-w-md sm:text-2xl lg:max-w-[440px] lg:text-[38px] lg:leading-[1.14]">
            Giám sát chuồng úm{" "}
            <span className="text-[color:var(--scene-ember)] lg:block">theo nhịp từng lứa gà</span>
          </h1>

          <p className="max-w-[310px] text-pretty text-xs leading-relaxed text-[color:var(--scene-ink-soft)] sm:max-w-sm sm:text-sm lg:max-w-[420px] lg:text-[15px]">
            Cảnh báo sớm môi trường, theo dõi tăng trưởng và hỗ trợ điều khiển an toàn suốt lứa
            nuôi.
          </p>

          <div className="mt-1 flex flex-col items-center gap-2 sm:flex-row sm:gap-4">
            <button
              ref={ctaRef}
              type="button"
              onClick={() => setRevealed(true)}
              className="group inline-flex h-11 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full border border-[color:var(--scene-glass-border)] bg-[color:var(--scene-glass)] px-7 text-sm font-semibold text-[color:var(--scene-ink)] shadow-lg backdrop-blur-md transition-[background-color,border-color,box-shadow,transform] duration-200 hover:border-primary/55 hover:bg-[color:var(--scene-glass-hover)] hover:shadow-[0_0_28px_rgb(245_165_36_/_0.22)] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)] lg:h-[52px] lg:px-8 lg:text-base"
            >
              Đăng nhập
              <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
            <button
              type="button"
              onClick={enterDemo}
              className="min-h-10 shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium text-[color:var(--scene-ink-soft)] underline-offset-4 transition-colors duration-200 hover:text-[color:var(--scene-ink)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)] lg:min-h-11 lg:text-sm"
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
          "fixed inset-0 z-20 bg-[color:var(--scene-scrim)] transition-opacity duration-250",
          revealed ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      {/* Bảng đăng nhập kính tối ánh ấm: desktop trượt từ phải, mobile trượt từ đáy */}
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
        aria-hidden={!revealed}
        className={cn(
          "login-panel fixed inset-x-0 bottom-0 z-30 max-h-[92dvh] overflow-y-auto rounded-t-2xl border-t border-white/10 bg-background/92 px-6 pb-8 shadow-2xl backdrop-blur-xl",
          "lg:inset-y-0 lg:left-auto lg:right-0 lg:flex lg:h-full lg:w-[448px] lg:max-h-none lg:flex-col lg:justify-center lg:rounded-none lg:border-l lg:border-t-0 lg:px-10",
          revealed ? "login-panel--open" : "pointer-events-none",
        )}
      >
        {/* Vầng sáng hổ phách rất dịu phía đỉnh panel kết nối với ánh đèn úm */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(85%_100%_at_50%_0%,rgb(245_165_36_/_0.14),transparent_72%)]"
        />

        <div className="relative flex justify-end pt-4 lg:pt-0">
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
          <div className="login-panel-item mb-5 mt-2 flex items-center gap-3">
            <Logo className="h-10 w-10" />
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                Smart Poultry
              </div>
              <div className="text-xs text-muted-foreground">Phòng giám sát chuồng trại</div>
            </div>
          </div>

          <div className="login-panel-item mb-6">
            <h2 id="login-title" className="text-2xl font-bold tracking-tight text-foreground">
              Đăng nhập
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Truy cập dữ liệu cảm biến và điều khiển trang trại của bạn.
            </p>
          </div>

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
                className="h-10 w-full shadow-[0_6px_20px_rgb(245_165_36_/_0.2)] transition-shadow duration-200 hover:shadow-[0_8px_24px_rgb(245_165_36_/_0.32)]"
                disabled={loading || exiting}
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
              disabled={loading || exiting}
              onClick={enterDemo}
            >
              Xem bản demo (không cần backend)
            </Button>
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

      {/* Màn trượt viền hổ phách (Kiểu 1) quét gọn từ phải sang trái trước khi mở Dashboard */}
      {exiting ? (
        <div
          aria-hidden="true"
          className="login-wipe-curtain pointer-events-none fixed inset-0 z-50"
        />
      ) : null}

      {/* Rèm tan nhẹ khi vừa đăng xuất quay về màn Đăng nhập */}
      {fromLogout ? (
        <div
          aria-hidden="true"
          className="login-logout-veil pointer-events-none fixed inset-0 z-40"
        />
      ) : null}
    </main>
  );
}
