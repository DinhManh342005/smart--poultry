import type { ReactNode } from "react";
import { ROLE_LABELS } from "../api/labels";
import { useAuth } from "../auth/AuthContext";
import { navigate, useHashRoute } from "../hooks/useHashRoute";

const NAV_ITEMS = [
  { path: "/farms", label: "Trang trại" },
  { path: "/houses", label: "Chuồng trại" },
  { path: "/devices", label: "Thiết bị" },
] as const;

export function Layout({ children }: { children: ReactNode }) {
  const route = useHashRoute();
  const { user, logout } = useAuth();

  const isActive = (path: string) => route === path || route.startsWith(`${path}/`);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">🐔 Smart Poultry</div>
        <nav className="nav">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.path}
              href={`#${item.path}`}
              className={isActive(item.path) ? "nav-item active" : "nav-item"}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="spacer" />
          {user ? (
            <div className="user">
              <span className="user-name">{user.username}</span>
              <span className="user-role">{user.roles.map((r) => ROLE_LABELS[r]).join(", ")}</span>
              <button type="button" className="btn btn-ghost" onClick={handleLogout}>
                Đăng xuất
              </button>
            </div>
          ) : null}
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
