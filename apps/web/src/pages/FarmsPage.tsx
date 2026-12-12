import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api/client";
import { DEMO_FARMS } from "../api/farms";
import { FARM_STATUS_LABELS } from "../api/labels";
import type { CreateFarmInput, Farm, PageResponse } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { farmStatusTone } from "../components/badges";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";

export function FarmsPage() {
  const { token, user } = useAuth();
  const isDemo = token === "demo";
  const canWrite = !isDemo && (user?.roles.some((role) => role === "ADMIN" || role === "FARM_MANAGER") ?? false);

  const [farms, setFarms] = useState<Farm[]>(isDemo ? DEMO_FARMS : []);
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [showForm, setShowForm] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isDemo) return;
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
  }, [isDemo, reloadKey]);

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
    <div className="cine-page space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">Trang trại</h1>
          {isDemo ? (
            <p className="mt-1 text-sm text-muted-foreground">Đang xem dữ liệu mẫu (mô phỏng) — không kết nối backend.</p>
          ) : null}
        </div>
        {canWrite ? (
          <Button variant={showForm ? "outline" : "default"} onClick={() => setShowForm((v) => !v)}>
            {showForm ? "Đóng" : "Thêm trang trại"}
          </Button>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical">
          {error}
        </div>
      ) : null}

      {showForm ? (
        <Card className="cine-panel p-4">
          <form className="flex flex-wrap gap-2" onSubmit={(event) => void handleCreate(event)}>
            <input
              placeholder="Mã (vd FARM_02)"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
              className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring"
            />
            <input
              placeholder="Tên trại"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring"
            />
            <input
              placeholder="Địa chỉ"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring"
            />
            <Button type="submit" disabled={saving}>
              {saving ? "Đang lưu…" : "Tạo"}
            </Button>
          </form>
        </Card>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          Đang tải…
        </div>
      ) : farms.length === 0 ? (
        <div className="rounded-md border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Chưa có trang trại nào. Hãy tạo trang trại đầu tiên để bắt đầu.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Mã</th>
                <th className="px-4 py-3">Tên</th>
                <th className="px-4 py-3">Địa chỉ</th>
                <th className="px-4 py-3">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="cine-rows divide-y divide-border">
              {farms.map((farm) => (
                <tr key={farm.id} className="transition-colors duration-150 hover:bg-secondary/40">
                  <td className="px-4 py-3">
                    <a
                      href={`#/houses?farmId=${encodeURIComponent(farm.id)}`}
                      className="font-semibold text-primary-text underline-offset-4 hover:underline"
                    >
                      {farm.code}
                    </a>
                  </td>
                  <td className="px-4 py-3">{farm.name}</td>
                  <td className="px-4 py-3">{farm.address ?? "—"}</td>
                  <td className="px-4 py-3">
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
