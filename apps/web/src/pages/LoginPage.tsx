import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, X } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { navigate } from "../hooks/useHashRoute";
import { Button } from "../components/ui/button";
import { Spinner } from "../components/ui/spinner";
import { Logo } from "../components/Logo";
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

export function LoginPage({ onEnterApp }: { onEnterApp?: () => void }) {
  const { login, demoLogin } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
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
      if (!prefersReducedMotion()) {
        onEnterApp?.();
      }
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
      demoLogin();
      navigate("/");
      return;
    }
    setExiting(true);
    exitTimerRef.current = window.setTimeout(() => {
      onEnterApp?.();
      demoLogin();
      navigate("/");
    }, 240);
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
      {/* Cảnh đêm toàn màn hình; khi mở bảng thì lùi nhẹ sang trái và tối đi */}
      <div
        className={cn(
          "login-scene absolute inset-0",
          revealed && "login-scene--open",
          (revealed || tabHidden) && "scene--paused",
        )}
      >
        <FarmScene className="h-full w-full" />
        <span className="ember ember-1" aria-hidden="true" />
        <span className="ember ember-2" aria-hidden="true" />
        <span className="ember ember-3" aria-hidden="true" />
        <span className="ember ember-4" aria-hidden="true" />
      </div>

      {/* Thương hiệu + tagline đứng yên, mờ dần và rời khỏi tab order khi mở bảng */}
      <div
        aria-hidden={revealed}
        style={hiddenWhenRevealed}
        className={cn(
          "scene-brand pointer-events-none absolute left-0 top-0 z-10 flex w-max items-center gap-3 px-5 py-3.5 transition-opacity duration-200",
          revealed ? "opacity-30" : "opacity-100",
        )}
      >
        <Logo className="h-11 w-11" />
        <div className="leading-tight">
          <div className="text-[15px] font-semibold text-[color:var(--scene-ink)]">
            Smart Poultry
          </div>
          <div className="text-[13px] text-[color:var(--scene-ink-soft)]">Trang trại Đức Hoà</div>
        </div>
      </div>

      {/* Lời mời vào bảng điều khiển — desktop neo góc trái để không che gà, mobile neo giữa */}
      <div
        aria-hidden={revealed}
        style={hiddenWhenRevealed}
        className={cn(
          "absolute inset-x-0 bottom-0 z-10 px-6 pb-8 transition-opacity duration-200 sm:px-8",
          revealed && "pointer-events-none opacity-0",
        )}
      >
        <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 text-center lg:mx-0 lg:items-start lg:text-left">
          <p className="max-w-xs text-sm leading-relaxed text-[color:var(--scene-ink-muted)]">
            Từ gà con đến xuất chuồng — nhiệt độ, độ ẩm và NH₃ theo từng giai đoạn của đàn.
          </p>
          <div className="flex flex-col items-center gap-2 lg:flex-row lg:gap-4">
            <button
              ref={ctaRef}
              type="button"
              onClick={() => setRevealed(true)}
              className="group inline-flex h-12 items-center gap-3 rounded-full border border-[color:var(--scene-glass-border)] bg-[color:var(--scene-glass)] px-7 text-base font-semibold text-[color:var(--scene-ink)] shadow-lg transition-colors duration-200 hover:bg-[color:var(--scene-glass-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]"
            >
              Đăng nhập
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
            <button
              type="button"
              onClick={enterDemo}
              className="min-h-11 rounded-md px-3 py-2.5 text-xs text-[color:var(--scene-ink-muted)] underline-offset-4 transition-colors duration-200 hover:text-[color:var(--scene-ink)]"
            >
              Xem bản demo (không cần backend)
            </button>
          </div>
        </div>
      </div>

      {/* Lớp phủ tối, bấm ra ngoài để quay lại cảnh */}
      <div
        aria-hidden="true"
        onClick={() => setRevealed(false)}
        className={cn(
          "fixed inset-0 z-20 bg-[color:var(--scene-scrim)] transition-opacity duration-200",
          revealed ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      {/* Bảng đăng nhập: desktop trượt từ phải, mobile trượt từ đáy */}
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
        aria-hidden={!revealed}
        className={cn(
          "login-panel fixed inset-x-0 bottom-0 z-30 max-h-[92dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-background px-6 pb-8 shadow-2xl",
          "lg:inset-y-0 lg:left-auto lg:right-0 lg:flex lg:h-full lg:w-[440px] lg:max-h-none lg:flex-col lg:justify-center lg:rounded-none lg:border-l lg:border-t-0 lg:px-10",
          revealed ? "login-panel--open" : "pointer-events-none",
        )}
      >
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setRevealed(false)}
            aria-label="Đóng bảng đăng nhập"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-secondary hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-auto w-full max-w-sm">
          <div className="mb-6 mt-4 flex items-center gap-3">
            <Logo className="h-9 w-9" />
            <div className="text-[13px] font-semibold uppercase tracking-wide text-foreground/80">
              Smart Poultry
            </div>
          </div>
          <h1 id="login-title" className="text-2xl font-bold text-foreground">
            Đăng nhập
          </h1>
          <p className="mb-6 mt-1 text-sm text-muted-foreground">
            Truy cập bảng điều khiển trang trại của bạn.
          </p>

          {error ? (
            <div
              role="alert"
              className="mb-4 rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical"
            >
              {error}
            </div>
          ) : null}

          <form onSubmit={(event) => void handleSubmit(event)}>
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-foreground">
                  Tên đăng nhập
                </span>
                <input
                  ref={usernameRef}
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  required
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-foreground">Mật khẩu</span>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground"
                />
              </label>
              <Button type="submit" className="w-full" disabled={loading || exiting}>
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
              className="w-full"
              disabled={loading || exiting}
              onClick={enterDemo}
            >
              Xem bản demo (không cần backend)
            </Button>
          </form>

          <div className="mt-8 border-t border-border pt-4 text-xs text-muted-foreground">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Chỉ số theo dõi
                </dt>
                <dd className="mt-0.5 text-foreground/80">Nhiệt độ · Độ ẩm · NH₃</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Đối tượng</dt>
                <dd className="mt-0.5 text-foreground/80">Gà thịt, theo lứa</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Phiên bản</dt>
                <dd className="mt-0.5 text-foreground/80">0.1.0</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Phím tắt</dt>
                <dd className="mt-0.5 text-foreground/80">Esc quay lại cảnh</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>
    </main>
  );
}
