import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api/client";
import { FARM_STATUS_LABELS } from "../api/labels";
import type { CreateFarmInput, Farm, PageResponse } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { farmStatusTone } from "../components/badges";
import { StatusBadge } from "../components/StatusBadge";

export function FarmsPage() {
  const { user } = useAuth();
  const canWrite = user?.roles.some((role) => role === "ADMIN" || role === "FARM_MANAGER") ?? false;

  const [farms, setFarms] = useState<Farm[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [showForm, setShowForm] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get<PageResponse<Farm>>("/farms?page=0&size=100")
      .then((page) => {
        if (!cancelled) {
          setFarms(page.content);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được danh sách trang trại");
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
  }, [reloadKey]);

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const input: CreateFarmInput = {
        code: code.trim(),
        name: name.trim(),
        ...(address.trim() ? { address: address.trim() } : {}),
      };
      await api.post<Farm>("/farms", input);
      setCode("");
      setName("");
      setAddress("");
      setShowForm(false);
      setLoading(true);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tạo trang trại thất bại");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <h2>Trang trại</h2>
        {canWrite ? (
          <button type="button" className="btn btn-primary" onClick={() => setShowForm((v) => !v)}>
            {showForm ? "Đóng" : "Thêm trang trại"}
          </button>
        ) : null}
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      {showForm ? (
        <form className="card form-inline" onSubmit={(event) => void handleCreate(event)}>
          <input
            placeholder="Mã (vd FARM_02)"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
          />
          <input
            placeholder="Tên trại"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
          <input
            placeholder="Địa chỉ"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Đang lưu…" : "Tạo"}
          </button>
        </form>
      ) : null}

      {loading ? (
        <p className="muted">Đang tải…</p>
      ) : farms.length === 0 ? (
        <p className="muted">Chưa có trang trại nào.</p>
      ) : (
        <div className="card table-card">
          <table>
            <thead>
              <tr>
                <th>Mã</th>
                <th>Tên</th>
                <th>Địa chỉ</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {farms.map((farm) => (
                <tr key={farm.id}>
                  <td>
                    <a href={`#/houses?farmId=${encodeURIComponent(farm.id)}`}>{farm.code}</a>
                  </td>
                  <td>{farm.name}</td>
                  <td>{farm.address ?? "—"}</td>
                  <td>
                    <StatusBadge tone={farmStatusTone(farm.status)}>
                      {FARM_STATUS_LABELS[farm.status]}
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
