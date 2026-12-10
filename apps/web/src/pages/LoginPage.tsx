import { useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthContext";
import { navigate } from "../hooks/useHashRoute";
import { Button } from "../components/ui/button";
import { Spinner } from "../components/ui/spinner";
import { Logo } from "../components/Logo";

export function LoginPage() {
  const { login, demoLogin } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <form
        className="w-full max-w-sm rounded-md border border-border bg-card p-6"
        onSubmit={(event) => void handleSubmit(event)}
      >
        <div className="mb-6 flex items-center gap-3">
          <Logo className="h-10 w-10" />
          <div className="leading-tight">
            <div className="text-base font-bold text-foreground">Smart Poultry</div>
            <div className="text-xs text-muted-foreground">Hệ thống quản lý trang trại gà thông minh</div>
          </div>
        </div>
        <h1 className="mb-4 text-lg font-bold text-foreground">Đăng nhập</h1>
        {error ? (
          <div
            role="alert"
            className="mb-4 rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical"
          >
            {error}
          </div>
        ) : null}
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-foreground">Tên đăng nhập</span>
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              autoFocus
              required
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring"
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
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring"
            />
          </label>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Spinner /> : null}
            {loading ? "Đang đăng nhập…" : "Đăng nhập"}
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            hoặc
            <span className="h-px flex-1 bg-border" />
          </div>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => {
              demoLogin();
              navigate("/");
            }}
          >
            Xem bản demo (không cần backend)
          </Button>
        </div>
      </form>
    </div>
  );
}
