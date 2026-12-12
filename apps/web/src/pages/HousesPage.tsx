import { useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { DEMO_FARMS, DEMO_HOUSES } from "../api/farms";
import { HOUSE_STATUS_LABELS, ORIENTATION_LABELS } from "../api/labels";
import type { Farm, House, PageResponse } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { houseStatusTone } from "../components/badges";
import { StatusBadge } from "../components/StatusBadge";
import { Spinner } from "../components/ui/spinner";

export function HousesPage({ farmId }: { farmId: string | null }) {
  const { token } = useAuth();
  const isDemo = token === "demo";

  const [houses, setHouses] = useState<House[]>(isDemo ? DEMO_HOUSES : []);
  const [farms, setFarms] = useState<Farm[]>(isDemo ? DEMO_FARMS : []);
  const [filterFarmId, setFilterFarmId] = useState<string>(farmId ?? "");
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    const query = filterFarmId
      ? `?farmId=${encodeURIComponent(filterFarmId)}&page=0&size=100`
      : "?page=0&size=100";
    api
      .get<PageResponse<House>>(`/houses${query}`)
      .then((page) => {
        if (!cancelled) {
          setHouses(page.content);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được danh sách chuồng");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, filterFarmId]);

  useEffect(() => {
    if (isDemo) return;
    api
      .get<PageResponse<Farm>>("/farms?page=0&size=100")
      .then((page) => setFarms(page.content))
      .catch(() => setFarms([]));
  }, [isDemo]);

  const visibleHouses = useMemo(() => {
    if (!isDemo) return houses;
    return filterFarmId ? DEMO_HOUSES.filter((house) => house.farmId === filterFarmId) : DEMO_HOUSES;
  }, [isDemo, houses, filterFarmId]);

  return (
    <div className="cine-page space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">Chuồng trại</h1>
          {isDemo ? (
            <p className="mt-1 text-sm text-muted-foreground">Đang xem dữ liệu mẫu (mô phỏng) — không kết nối backend.</p>
          ) : null}
        </div>
        <select
          aria-label="Lọc theo trang trại"
          value={filterFarmId}
          onChange={(event) => {
            if (!isDemo) setLoading(true);
            setFilterFarmId(event.target.value);
          }}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus:border-ring"
        >
          <option value="">Tất cả trang trại</option>
          {farms.map((farm) => (
            <option key={farm.id} value={farm.id}>
              {farm.code} — {farm.name}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <div role="alert" className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          Đang tải…
        </div>
      ) : visibleHouses.length === 0 ? (
        <div className="rounded-md border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Chưa có chuồng nào. Hãy tạo chuồng cho trang trại.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Mã</th>
                <th className="px-4 py-3">Tên</th>
                <th className="px-4 py-3">Trang trại</th>
                <th className="px-4 py-3">Sức chứa</th>
                <th className="px-4 py-3">Hướng</th>
                <th className="px-4 py-3">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="cine-rows divide-y divide-border">
              {visibleHouses.map((house) => (
                <tr key={house.id} className="transition-colors duration-150 hover:bg-secondary/40">
                  <td className="px-4 py-3">
                    <a
                      href={`#/houses/${house.id}`}
                      className="font-semibold text-primary-text underline-offset-4 hover:underline"
                    >
                      {house.code}
                    </a>
                  </td>
                  <td className="px-4 py-3">{house.name}</td>
                  <td className="px-4 py-3">{house.farmName ?? house.farmCode ?? "—"}</td>
                  <td className="px-4 py-3 tabular">{house.capacity.toLocaleString("vi-VN")}</td>
                  <td className="px-4 py-3">{house.orientation ? ORIENTATION_LABELS[house.orientation] : "—"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={houseStatusTone(house.status)}>
                      {HOUSE_STATUS_LABELS[house.status]}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
