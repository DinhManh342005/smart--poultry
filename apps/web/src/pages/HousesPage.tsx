import { useEffect, useState } from "react";
import { api } from "../api/client";
import { HOUSE_STATUS_LABELS, ORIENTATION_LABELS } from "../api/labels";
import type { Farm, House, PageResponse } from "../api/types";
import { houseStatusTone } from "../components/badges";
import { StatusBadge } from "../components/StatusBadge";

export function HousesPage({ farmId }: { farmId: string | null }) {
  const [houses, setHouses] = useState<House[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [filterFarmId, setFilterFarmId] = useState<string>(farmId ?? "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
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
  }, [filterFarmId]);

  useEffect(() => {
    api
      .get<PageResponse<Farm>>("/farms?page=0&size=100")
      .then((page) => setFarms(page.content))
      .catch(() => setFarms([]));
  }, []);

  return (
    <div className="page">
      <div className="page-head">
        <h2>Chuồng trại</h2>
        <select
          className="select"
          value={filterFarmId}
          onChange={(event) => {
            setLoading(true);
            setFilterFarmId(event.target.value);
          }}
        >
          <option value="">Tất cả trang trại</option>
          {farms.map((farm) => (
            <option key={farm.id} value={farm.id}>
              {farm.code} — {farm.name}
            </option>
          ))}
        </select>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      {loading ? (
        <p className="muted">Đang tải…</p>
      ) : houses.length === 0 ? (
        <p className="muted">Chưa có chuồng nào.</p>
      ) : (
        <div className="card table-card">
          <table>
            <thead>
              <tr>
                <th>Mã</th>
                <th>Tên</th>
                <th>Trang trại</th>
                <th>Sức chứa</th>
                <th>Hướng</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {houses.map((house) => (
                <tr key={house.id}>
                  <td>
                    <a href={`#/houses/${house.id}`}>{house.code}</a>
                  </td>
                  <td>{house.name}</td>
                  <td>{house.farmName ?? house.farmCode ?? "—"}</td>
                  <td>{house.capacity.toLocaleString("vi-VN")}</td>
                  <td>{house.orientation ? ORIENTATION_LABELS[house.orientation] : "—"}</td>
                  <td>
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
