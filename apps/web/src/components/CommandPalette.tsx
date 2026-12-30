import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BellRing,
  Bird,
  BookOpen,
  Camera,
  Cpu,
  FileText,
  LayoutDashboard,
  Moon,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserCog,
  Warehouse,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { DEMO_HOUSES, fetchHouses } from "../api/farms";
import type { House } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { navigate } from "../hooks/useHashRoute";
import { cn } from "../lib/utils";
import { useTheme } from "../theme/ThemeProvider";

interface PaletteEntry {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  keywords: string;
  icon: LucideIcon;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  return <CommandPaletteDialog onClose={onClose} />;
}

function CommandPaletteDialog({ onClose }: { onClose: () => void }) {
  const { isDemo, isStaffOnly, canAccessHouse } = useAuth();
  const { theme, toggle: toggleTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [houses, setHouses] = useState<House[]>(() => (isDemo ? DEMO_HOUSES : []));
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    fetchHouses({ page: 0, size: 50 })
      .then((list) => {
        if (cancelled) return;
        setHouses(isStaffOnly ? list.filter((h) => canAccessHouse(h.id)) : list);
      })
      .catch(() => {
        // Bỏ qua nếu backend tạm thời chưa phản hồi; danh sách trang vẫn hoạt động đầy đủ.
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, isStaffOnly, canAccessHouse]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const entries = useMemo<PaletteEntry[]>(() => {
    const go = (path: string) => () => {
      navigate(path);
      onClose();
    };

    const navEntries: PaletteEntry[] = [
      {
        id: "nav-dashboard",
        group: "Điều hướng nhanh",
        title: "Bảng điều khiển trung tâm",
        subtitle: "Tổng quan KPI, biểu đồ nhiệt 24h, sơ đồ chuồng & rủi ro",
        keywords: "dashboard tong quan bang dieu khien kpi nhiet do",
        icon: LayoutDashboard,
        onSelect: go("/"),
      },
      {
        id: "nav-control",
        group: "Điều hướng nhanh",
        title: "Điều khiển thiết bị (Quạt / Đèn sưởi)",
        subtitle: "Bật/tắt quạt, chỉnh tốc độ, chuyển chế độ Thủ công / AI hỗ trợ",
        keywords: "control dieu khien quat den suoi bat tat ai",
        icon: SlidersHorizontal,
        onSelect: go("/control"),
      },
      {
        id: "nav-iot",
        group: "Điều hướng nhanh",
        title: "Giám sát cảm biến IoT theo Zone",
        subtitle: "Xem nhiệt độ, độ ẩm, NH3 trực tiếp từ Wokwi / ESP32",
        keywords: "iot cam bien sensor zone nhiet do do am nh3 wokwi",
        icon: Cpu,
        onSelect: go("/iot"),
      },
      {
        id: "nav-camera",
        group: "Điều hướng nhanh",
        title: "Camera & AI Vision (YOLO11s)",
        subtitle: "Tải ảnh/video chuồng gà, đếm số lượng & phát hiện tụ đàn",
        keywords: "camera ai vision yolo dem ga anh video",
        icon: Camera,
        onSelect: go("/camera"),
      },
      {
        id: "nav-alerts",
        group: "Điều hướng nhanh",
        title: "Trung tâm Cảnh báo",
        subtitle: "Xác nhận & xử lý các cảnh báo quá nhiệt, mất kết nối",
        keywords: "alerts canh bao nguy hiem qua nhiet",
        icon: BellRing,
        onSelect: go("/alerts"),
      },
      {
        id: "nav-farms",
        group: "Quản lý trang trại",
        title: "Trang trại & Chuồng nuôi",
        subtitle: "Danh sách trang trại, cấu hình chuồng và ngưỡng cảnh báo",
        keywords: "farms houses trang trai chuong nguong",
        icon: Warehouse,
        onSelect: go("/farms"),
      },
      {
        id: "nav-flocks",
        group: "Quản lý trang trại",
        title: "Đàn gà & Lứa nuôi (Chu kỳ 42 ngày)",
        subtitle: "Theo dõi số lượng đàn, tỷ lệ sống và giai đoạn sinh trưởng",
        keywords: "flocks dan ga lua nuoi 42 ngay",
        icon: Bird,
        onSelect: go("/flocks"),
      },
      {
        id: "nav-care",
        group: "Quản lý trang trại",
        title: "Nhật ký chăm sóc & Kiến thức thú y",
        subtitle: "Ghi cám/nước/vắc-xin và tra cứu cẩm nang chăn nuôi",
        keywords: "care knowledge cham soc cam nuoc vac xin kien thuc",
        icon: BookOpen,
        onSelect: go("/care"),
      },
      {
        id: "nav-ai",
        group: "Phân tích & Hệ thống",
        title: "AI Insights & Phân tích rủi ro",
        subtitle: "Đánh giá xu hướng nhiệt, stress nhiệt và sức khỏe đàn",
        keywords: "ai insights phan tich rui ro",
        icon: Sparkles,
        onSelect: go("/ai"),
      },
      {
        id: "nav-reports",
        group: "Phân tích & Hệ thống",
        title: "Thống kê & Báo cáo xuất file",
        subtitle: "Báo cáo môi trường, lịch sử lệnh điều khiển và xuất CSV",
        keywords: "reports bao cao thong ke lich su csv",
        icon: FileText,
        onSelect: go("/reports"),
      },
      {
        id: "nav-settings",
        group: "Phân tích & Hệ thống",
        title: "Hồ sơ cá nhân & Quản trị phân quyền",
        subtitle: "Thông tin tài khoản, đổi mật khẩu và gán chuồng cho STAFF",
        keywords: "settings ho so quan tri staff tai khoan",
        icon: UserCog,
        onSelect: go("/settings"),
      },
    ];

    const houseEntries: PaletteEntry[] = houses.slice(0, 10).map((house) => {
      const codeUpper = house.code.trim().toUpperCase();
      const nameHasCode = house.name.toUpperCase().includes(codeUpper);
      const displayTitle = nameHasCode ? house.name : `Chuồng ${house.code} — ${house.name}`;
      return {
        id: `house-${house.id}`,
        group: "Đi thẳng tới chuồng",
        title: displayTitle,
        subtitle: `Mở cảm biến, ngưỡng cảnh báo và thiết bị của ${displayTitle}`,
        keywords: `chuong house ${house.code.toLowerCase()} ${house.name.toLowerCase()}`,
        icon: Warehouse,
        onSelect: go(`/houses/${house.id}`),
      };
    });

    const actionEntries: PaletteEntry[] = [
      {
        id: "act-theme",
        group: "Thao tác nhanh",
        title:
          theme === "dark"
            ? "Chuyển sang giao diện Sáng (Daylight Glass)"
            : "Chuyển sang giao diện Tối (Nocturne Glass)",
        subtitle: "Đổi ngay chế độ kính không gian Sáng / Tối",
        keywords: "theme sang toi dark light glass giao dien",
        icon: theme === "dark" ? Sun : Moon,
        onSelect: () => {
          toggleTheme();
          onClose();
        },
      },
    ];

    return [...houseEntries, ...navEntries, ...actionEntries];
  }, [houses, onClose, theme, toggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.includes(q),
    );
  }, [entries, query]);

  const clampedIndex = filtered.length === 0 ? 0 : Math.min(activeIndex, filtered.length - 1);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((prev) =>
          filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length,
        );
      } else if (event.key === "Enter" && filtered[clampedIndex]) {
        event.preventDefault();
        filtered[clampedIndex].onSelect();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filtered, clampedIndex, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh] sm:pt-[13vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Bảng tìm kiếm và điều hướng nhanh"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        aria-hidden="true"
        onClick={onClose}
      />
      <div className="glass-popover relative z-10 w-full max-w-xl overflow-hidden rounded-[26px] border motion-safe-fade">
        <div className="flex items-center gap-3 border-b border-border/70 px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-primary-text" aria-hidden />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            placeholder="Gõ tên chuồng, quạt, cảm biến, camera AI hoặc trang..."
            aria-label="Tìm kiếm nhanh trang hoặc chuồng"
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng tìm kiếm nhanh"
            className="inline-flex h-7 items-center gap-1 rounded-full border border-border/80 bg-secondary/70 px-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <span>ESC</span>
            <X className="h-3 w-3" aria-hidden />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Không tìm thấy mục nào khớp với &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <ul className="space-y-1" role="listbox" aria-label="Kết quả điều hướng nhanh">
              {filtered.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === clampedIndex;
                const showGroupHeader = idx === 0 || filtered[idx - 1]?.group !== item.group;
                return (
                  <li key={item.id}>
                    {showGroupHeader ? (
                      <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                        {item.group}
                      </div>
                    ) : null}
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={item.onSelect}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors duration-150",
                        active
                          ? "bg-primary/16 text-foreground ring-1 ring-inset ring-primary/35"
                          : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors",
                          active
                            ? "border-primary/40 bg-primary text-primary-foreground shadow-sm"
                            : "border-border/70 bg-secondary/70 text-foreground",
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-foreground">
                          {item.title}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {item.subtitle}
                        </div>
                      </div>
                      <ArrowRight
                        className={cn(
                          "h-4 w-4 shrink-0 transition-transform",
                          active ? "translate-x-0 text-primary-text" : "-translate-x-1 opacity-0",
                        )}
                        aria-hidden
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border/60 px-4 py-2 text-[11px] text-muted-foreground">
          <span>↑↓ để chọn · Enter để mở ngay</span>
          <span className="font-mono">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
}
