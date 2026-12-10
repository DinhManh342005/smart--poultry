import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, X } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { navigate } from "../hooks/useHashRoute";
import { Button } from "../components/ui/button";
import { Spinner } from "../components/ui/spinner";
import { Logo } from "../components/Logo";
import { FarmScene } from "../components/FarmScene";
import { cn } from "../lib/utils";

export function LoginPage() {
  const { login, demoLogin } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const usernameRef = useRef<HTMLInputElement>(null);

  // Mở bảng: đưa focus vào ô đầu tiên sau khi panel trượt xong.
  useEffect(() => {
    if (!revealed) return;
    const timer = window.setTimeout(() => usernameRef.current?.focus(), 320);
    return () => window.clearTimeout(timer);
  }, [revealed]);

  // Esc đóng bảng, quay lại cảnh.
  useEffect(() => {
    if (!revealed) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setRevealed(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealed]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(username.trim(), password);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại");
    } finally {
      setLoading(false);
    }
  };

  const enterDemo = () => {
    demoLogin();
    navigate("/");
  };

  return (
    <main className="dark relative min-h-[100dvh] overflow-hidden bg-background text-foreground">
      {/* Cảnh đêm toàn màn hình; khi mở bảng thì lùi nhẹ sang trái và tối đi */}
      <div className={cn("login-scene absolute inset-0", revealed && "login-scene--open")}>
        <FarmScene className="h-full w-full" />
        <span className="ember ember-1" aria-hidden="true" />
        <span className="ember ember-2" aria-hidden="true" />
        <span className="ember ember-3" aria-hidden="true" />
        <span className="ember ember-4" aria-hidden="true" />
      </div>

      {/* Thương hiệu + tagline đứng yên, mờ dần khi mở bảng */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center gap-3 p-6 transition-opacity duration-200 sm:p-8",
          revealed ? "opacity-30" : "opacity-100",
        )}
      >
        <Logo className="h-10 w-10" />
        <div className="leading-tight">
          <div className="text-base font-bold text-white">Smart Poultry</div>
          <div className="text-xs text-white/60">Trang trại Đức Hoà</div>
        </div>
      </div>

      {/* Lời mời vào bảng điều khiển — desktop neo góc trái để không che gà, mobile neo giữa */}
      <div
        className={cn(
          "absolute inset-x-0 bottom-0 z-10 px-6 pb-8 transition-opacity duration-200 sm:px-8",
          revealed && "pointer-events-none opacity-0",
        )}
      >
        <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 text-center lg:mx-0 lg:items-start lg:text-left">
          <p className="max-w-xs text-sm leading-relaxed text-white/55">
            Giám sát chuồng trại gà thông minh — sưởi ấm đúng lúc, cảnh báo kịp thời.
          </p>
          <div className="flex flex-col items-center gap-2 lg:flex-row lg:gap-4">
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="group inline-flex h-12 items-center gap-3 rounded-full border border-white/15 bg-white/10 px-7 text-base font-semibold text-white shadow-lg outline-none transition-colors duration-200 hover:bg-white/15"
            >
              Đăng nhập
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
            <button
              type="button"
              onClick={enterDemo}
              className="rounded-md px-2 py-1 text-xs text-white/55 underline-offset-4 transition-colors duration-200 hover:text-white/85"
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
          "fixed inset-0 z-20 bg-black/45 transition-opacity duration-200",
          revealed ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      {/* Bảng đăng nhập: desktop trượt từ phải, mobile trượt từ đáy */}
      <section
        aria-label="Đăng nhập"
        aria-hidden={!revealed}
        className={cn(
          "login-panel fixed inset-x-0 bottom-0 z-30 max-h-[92dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-background px-6 pb-8 pt-10 shadow-2xl",
          "lg:inset-y-0 lg:left-auto lg:right-0 lg:flex lg:h-full lg:w-[440px] lg:max-h-none lg:flex-col lg:justify-center lg:rounded-none lg:border-l lg:border-t-0 lg:px-10",
          revealed
            ? "login-panel--open translate-y-0 lg:translate-x-0"
            : "pointer-events-none translate-y-full lg:translate-x-full",
        )}
      >
        <button
          type="button"
          onClick={() => setRevealed(false)}
          aria-label="Đóng bảng đăng nhập"
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-secondary hover:text-foreground"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mx-auto w-full max-w-sm">
          <div className="mb-6 flex items-center gap-3">
            <Logo className="h-9 w-9" />
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Smart Poultry
            </div>
          </div>
          <h1 className="text-xl font-bold text-foreground">Đăng nhập</h1>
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
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring"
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
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring"
                />
              </label>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? <Spinner /> : null}
                {loading ? "Đang đăng nhập…" : "Đăng nhập"}
              </Button>
            </div>

            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              hoặc
              <span className="h-px flex-1 bg-border" />
            </div>

            <Button type="button" variant="outline" className="w-full" onClick={enterDemo}>
              Xem bản demo (không cần backend)
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Nhấn Esc để quay lại cảnh trang trại.
          </p>
        </div>
      </section>
    </main>
  );
}
