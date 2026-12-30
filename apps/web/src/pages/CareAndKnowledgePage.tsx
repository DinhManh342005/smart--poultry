import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  HeartPulse,
  Info,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Syringe,
  Tag,
} from "lucide-react";
import { DEMO_HOUSE_NAMES } from "../api/devices";
import { DEMO_FLOCK_LIST, fetchFlocks } from "../api/flocks";
import {
  createKnowledgeArticle,
  DEMO_KNOWLEDGE_ARTICLES,
  fetchKnowledgeArticles,
  updateKnowledgeArticle,
} from "../api/knowledge";
import {
  FLOCK_STAGE_LABELS,
  FLOCK_STATUS_LABELS,
  KNOWLEDGE_CATEGORY_LABELS,
  KNOWLEDGE_SOURCE_LABELS,
} from "../api/labels";
import type {
  Flock,
  FlockStage,
  KnowledgeArticle,
  KnowledgeCategory,
  KnowledgeSourceType,
} from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { flockStageTone, flockStatusTone } from "../components/badges";
import { FlockCarePanel } from "../components/FlockCarePanel";
import { TimelineAccentBar } from "../components/MotionPrimitives";
import { SlidingTabs } from "../components/SlidingTabs";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { formatDateOnly } from "../lib/format";
import { cn } from "../lib/utils";

type CareKnowledgeTab = "care" | "knowledge";

const CATEGORIES: KnowledgeCategory[] = [
  "HUSBANDRY",
  "DISEASE_PREVENTION",
  "VENTILATION",
  "NUTRITION",
  "BIOSECURITY",
  "EMERGENCY",
];

const SOURCE_TYPES: KnowledgeSourceType[] = [
  "OFFICIAL_GUIDELINE",
  "INTERNAL_PROCEDURE",
  "EXPERT_OPINION",
  "RESEARCH_PAPER",
];

const STAGES: FlockStage[] = ["BROODING", "GROWING", "FINISHING"];

const STANDARD_VACCINE_TIMELINE: Array<{
  dayRange: string;
  minDay: number;
  maxDay: number;
  vaccine: string;
  route: string;
}> = [
  { dayRange: "Ngày 1", minDay: 0, maxDay: 2, vaccine: "Marek + ND-IB", route: "Phun sương" },
  { dayRange: "Ngày 5–7", minDay: 5, maxDay: 7, vaccine: "ND-IB (Lasota)", route: "Nhỏ mắt/mũi" },
  {
    dayRange: "Ngày 10–12",
    minDay: 10,
    maxDay: 12,
    vaccine: "Gumboro lần 1",
    route: "Nhỏ miệng / Nước",
  },
  {
    dayRange: "Ngày 18–20",
    minDay: 18,
    maxDay: 20,
    vaccine: "Gumboro lần 2",
    route: "Pha nước uống",
  },
  {
    dayRange: "Ngày 21–24",
    minDay: 21,
    maxDay: 24,
    vaccine: "Newcastle nhắc lại",
    route: "Pha nước uống",
  },
];

const inputClass =
  "h-9 rounded-xl border border-input bg-card/70 px-3 text-sm text-foreground placeholder:text-muted-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60";

function slugifyVi(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export function CareAndKnowledgePage() {
  const { user, isDemo, isStaffOnly, canAccessHouse } = useAuth();
  const canManageArticles =
    isDemo || (user?.roles.some((role) => role === "ADMIN" || role === "FARM_MANAGER") ?? false);
  const hasCareRole =
    isDemo ||
    (user?.roles.some((role) => role === "ADMIN" || role === "FARM_MANAGER" || role === "STAFF") ??
      false);

  const [tab, setTab] = useState<CareKnowledgeTab>("care");

  // Flocks for Care tab
  const [flocks, setFlocks] = useState<Flock[]>(() => (isDemo ? DEMO_FLOCK_LIST : []));
  const [selectedFlockId, setSelectedFlockId] = useState<string>(
    isDemo ? (DEMO_FLOCK_LIST[0]?.id ?? "") : "",
  );
  const [loadingFlocks, setLoadingFlocks] = useState(!isDemo);

  // Knowledge library state
  const [demoArticles, setDemoArticles] = useState<KnowledgeArticle[]>(() =>
    DEMO_KNOWLEDGE_ARTICLES.map((item) => ({ ...item })),
  );
  const [liveArticles, setLiveArticles] = useState<KnowledgeArticle[]>([]);
  const [category, setCategory] = useState<KnowledgeCategory | "">("");
  const [stageFilter, setStageFilter] = useState<FlockStage | "">("");
  const [searchQuery, setSearchQuery] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(isDemo ? "demo" : null);
  const [selectedArticleId, setSelectedArticleId] = useState<string>(
    DEMO_KNOWLEDGE_ARTICLES[0]?.id ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Form Tạo / Sửa bài viết
  const [formMode, setFormMode] = useState<"closed" | "create" | "edit">("closed");
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [savingArticle, setSavingArticle] = useState(false);
  const [articleForm, setArticleForm] = useState({
    title: "",
    category: "HUSBANDRY" as KnowledgeCategory,
    sourceType: "INTERNAL_PROCEDURE" as KnowledgeSourceType,
    sourceReference: "",
    stages: ["BROODING", "GROWING"] as FlockStage[],
    tagsText: "",
    content: "",
    published: true,
  });

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    fetchFlocks({ page: 0, size: 100 })
      .then((list) => {
        if (cancelled) return;
        const scoped = isStaffOnly ? list.filter((f) => canAccessHouse(f.houseId)) : list;
        setFlocks(scoped);
        const preferred = scoped.find((f) => f.status === "ACTIVE") ?? scoped[0];
        if (preferred) {
          setSelectedFlockId((prev) => (scoped.some((f) => f.id === prev) ? prev : preferred.id));
        } else {
          setSelectedFlockId("");
        }
      })
      .catch(() => {
        if (!cancelled) setFlocks([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingFlocks(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, isStaffOnly, canAccessHouse]);

  const articleQueryKey = `${category}|${searchQuery.trim()}|${reloadKey}`;
  const loadingArticles = !isDemo && loadedKey !== articleQueryKey;

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    fetchKnowledgeArticles({
      ...(category ? { category } : {}),
      ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
      publishedOnly: !canManageArticles,
      page: 0,
      size: 50,
    })
      .then((page) => {
        if (cancelled) return;
        setLiveArticles(page.content);
        setError(null);
        const first = page.content[0];
        if (first) {
          setSelectedArticleId((prev) =>
            page.content.some((a) => a.id === prev) ? prev : first.id,
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được thư viện kiến thức");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(articleQueryKey);
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, articleQueryKey, category, searchQuery, canManageArticles]);

  const rawArticles = isDemo ? demoArticles : liveArticles;
  const visibleArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rawArticles.filter((article) => {
      if (category && article.category !== category) return false;
      if (
        stageFilter &&
        article.applicableStages.length > 0 &&
        !article.applicableStages.includes(stageFilter)
      ) {
        return false;
      }
      if (isDemo && q) {
        const hay =
          `${article.title} ${article.content} ${article.tags.join(" ")} ${article.sourceReference}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rawArticles, category, stageFilter, isDemo, searchQuery]);

  const activeArticle =
    visibleArticles.find((a) => a.id === selectedArticleId) ?? visibleArticles[0] ?? null;

  const selectedFlock = flocks.find((f) => f.id === selectedFlockId) ?? flocks[0] ?? null;
  const canRecordCare = hasCareRole && (!selectedFlock || canAccessHouse(selectedFlock.houseId));

  const toggleStage = (stage: FlockStage) => {
    setArticleForm((prev) => ({
      ...prev,
      stages: prev.stages.includes(stage)
        ? prev.stages.filter((item) => item !== stage)
        : [...prev.stages, stage],
    }));
  };

  const openCreateArticle = () => {
    setEditingArticleId(null);
    setArticleForm({
      title: "",
      category: "HUSBANDRY",
      sourceType: "INTERNAL_PROCEDURE",
      sourceReference: "SOP Nội bộ Trang trại Gia cầm Thông minh",
      stages: ["BROODING", "GROWING"],
      tagsText: "chăn nuôi, quy trình",
      content: "",
      published: true,
    });
    setFormMode("create");
    setNotice(null);
  };

  const openEditArticle = (article: KnowledgeArticle) => {
    setEditingArticleId(article.id);
    setArticleForm({
      title: article.title,
      category: article.category,
      sourceType: article.sourceType,
      sourceReference: article.sourceReference,
      stages: [...article.applicableStages],
      tagsText: article.tags.join(", "),
      content: article.content,
      published: article.published,
    });
    setFormMode("edit");
    setNotice(null);
  };

  const handleSaveArticle = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = articleForm.title.trim();
    const sourceReference = articleForm.sourceReference.trim();
    const content = articleForm.content.trim();
    if (!title || !sourceReference || !content) {
      setError("Vui lòng nhập đầy đủ Tiêu đề, Nguồn tham khảo và Nội dung bài viết.");
      return;
    }
    setSavingArticle(true);
    setError(null);
    setNotice(null);
    const tags = articleForm.tagsText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    try {
      if (isDemo) {
        const nowIso = new Date().toISOString();
        if (formMode === "edit" && editingArticleId) {
          setDemoArticles((prev) =>
            prev.map((item) =>
              item.id === editingArticleId
                ? {
                    ...item,
                    title: articleForm.title.trim(),
                    category: articleForm.category,
                    sourceType: articleForm.sourceType,
                    sourceReference: articleForm.sourceReference.trim(),
                    applicableStages: articleForm.stages,
                    tags,
                    content: articleForm.content.trim(),
                    published: articleForm.published,
                    updatedAt: nowIso,
                  }
                : item,
            ),
          );
          setNotice("Đã cập nhật bài viết kiến thức (dữ liệu mẫu Demo).");
        } else {
          const created: KnowledgeArticle = {
            id: `demo-kb-${Date.now()}`,
            title: articleForm.title.trim(),
            slug: slugifyVi(articleForm.title.trim()) || `bai-viet-${Date.now()}`,
            category: articleForm.category,
            sourceType: articleForm.sourceType,
            sourceReference: articleForm.sourceReference.trim(),
            applicableStages: articleForm.stages,
            tags,
            content: articleForm.content.trim(),
            published: articleForm.published,
            referenceOnly: true,
            publishedAt: nowIso,
            updatedAt: nowIso,
          };
          setDemoArticles((prev) => [created, ...prev]);
          setSelectedArticleId(created.id);
          setNotice("Đã đăng bài viết kiến thức mới (dữ liệu mẫu Demo).");
        }
        setFormMode("closed");
        return;
      }

      if (formMode === "edit" && editingArticleId) {
        const updated = await updateKnowledgeArticle(editingArticleId, {
          title: articleForm.title.trim(),
          category: articleForm.category,
          sourceType: articleForm.sourceType,
          sourceReference: articleForm.sourceReference.trim(),
          applicableStages: articleForm.stages,
          tags,
          content: articleForm.content.trim(),
          published: articleForm.published,
        });
        setSelectedArticleId(updated.id);
        setNotice("Đã cập nhật bài viết kiến thức.");
      } else {
        const generatedSlug = slugifyVi(title);
        const created = await createKnowledgeArticle({
          title,
          ...(generatedSlug ? { slug: generatedSlug } : {}),
          category: articleForm.category,
          sourceType: articleForm.sourceType,
          sourceReference,
          applicableStages: articleForm.stages,
          tags,
          content,
          published: articleForm.published,
        });
        setSelectedArticleId(created.id);
        setNotice("Đã thêm bài viết vào thư viện kiến thức.");
      }
      setFormMode("closed");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được bài viết kiến thức");
    } finally {
      setSavingArticle(false);
    }
  };

  return (
    <div className="cine-page space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">
            Chăm sóc & Kiến thức
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Quản lý nhật ký cám/nước, lịch công việc, lịch tiêm phòng theo đàn và thư viện quy trình
            kỹ thuật chăn nuôi.
          </p>
        </div>
        <SlidingTabs
          ariaLabel="Chọn phân hệ Chăm sóc hoặc Thư viện kiến thức"
          value={tab}
          onChange={setTab}
          items={[
            {
              value: "care" as const,
              label: "Chăm sóc & Tiêm phòng",
              icon: HeartPulse,
            },
            {
              value: "knowledge" as const,
              label: `Thư viện kiến thức (${rawArticles.length})`,
              icon: BookOpen,
            },
          ]}
        />
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical"
        >
          {error}
        </div>
      ) : null}

      {notice ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-normal/40 bg-normal/10 px-3 py-2 text-sm text-normal"
        >
          <Check className="size-4 shrink-0" aria-hidden />
          <span>{notice}</span>
        </div>
      ) : null}

      {tab === "care" ? (
        <div key="care-pane" className="cine-panel space-y-5">
          {/* Lịch tham khảo vaccine 42 ngày */}
          <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Syringe className="size-4 text-primary-text" aria-hidden />
                <h2 className="text-sm font-semibold text-foreground">
                  Khung lịch tiêm phòng tham khảo (Gà thịt 42 ngày)
                </h2>
              </div>
              <span className="text-xs text-muted-foreground">
                Đối chiếu theo tuổi đàn đang chọn
              </span>
            </div>
            <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {STANDARD_VACCINE_TIMELINE.map((slot, slotIdx) => {
                const age = selectedFlock?.ageInDays ?? -1;
                const dueNow = age >= slot.minDay && age <= slot.maxDay;
                const passed = age > slot.maxDay;
                return (
                  <li
                    key={slot.dayRange}
                    className={cn(
                      "relative overflow-hidden rounded-xl border px-2.5 pb-2.5 pt-2.5 text-xs transition-colors duration-300",
                      dueNow
                        ? "border-primary/35 bg-primary/12 text-foreground"
                        : passed
                          ? "border-normal/30 bg-normal/10 text-foreground"
                          : "border-border/80 bg-secondary/75 text-muted-foreground",
                    )}
                  >
                    <TimelineAccentBar
                      filled={dueNow || passed}
                      delayMs={slotIdx * 115}
                      barClassName={dueNow ? "bg-primary" : "bg-normal"}
                    />
                    <div className="flex items-center justify-between gap-1 font-semibold">
                      <span>{slot.dayRange}</span>
                      {dueNow ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/20 px-1.5 py-0.5 text-[11px] font-bold text-primary-text">
                          <span
                            aria-hidden
                            className="timeline-due-dot h-1.5 w-1.5 rounded-full bg-primary"
                          />
                          Đến cữ
                        </span>
                      ) : passed ? (
                        <span className="text-[11px] font-medium text-normal">Đã qua mốc</span>
                      ) : null}
                    </div>
                    <div className="mt-1 font-medium text-foreground">{slot.vaccine}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{slot.route}</div>
                  </li>
                );
              })}
            </ol>
          </Card>

          {/* Chọn đàn & FlockCarePanel */}
          {loadingFlocks ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner />
              Đang tải danh sách đàn…
            </div>
          ) : !selectedFlock ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Chưa có đàn gà nào để ghi nhận chăm sóc. Hãy tạo đàn tại mục{" "}
              <a href="#/flocks" className="font-semibold text-primary-text hover:underline">
                Đàn gà & Lứa nuôi
              </a>
              .
            </Card>
          ) : (
            <div className="space-y-4">
              <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                    <span className="shrink-0 whitespace-nowrap">Đàn theo dõi:</span>
                    <select
                      className={cn(inputClass, "font-semibold")}
                      value={selectedFlock.id}
                      onChange={(e) => setSelectedFlockId(e.target.value)}
                    >
                      {flocks.map((flock) => (
                        <option key={flock.id} value={flock.id}>
                          {`${flock.code} (${flock.ageInDays} ngày — ${FLOCK_STATUS_LABELS[flock.status]})`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <StatusBadge tone={flockStageTone(selectedFlock.developmentStage)}>
                    {FLOCK_STAGE_LABELS[selectedFlock.developmentStage]}
                  </StatusBadge>
                  <StatusBadge tone={flockStatusTone(selectedFlock.status)}>
                    {FLOCK_STATUS_LABELS[selectedFlock.status]}
                  </StatusBadge>
                  {isDemo ? (
                    <span className="text-xs text-muted-foreground">
                      {DEMO_HOUSE_NAMES[selectedFlock.houseId] ?? selectedFlock.houseId}
                    </span>
                  ) : null}
                </div>
                <a
                  href={`#/flocks/${selectedFlock.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary-text underline-offset-4 hover:underline"
                >
                  Hồ sơ đàn chi tiết
                  <ArrowRight className="size-3.5" aria-hidden />
                </a>
              </Card>

              <FlockCarePanel
                key={selectedFlock.id}
                flockId={selectedFlock.id}
                isDemo={isDemo}
                canRecord={canRecordCare}
                flockActive={selectedFlock.status === "ACTIVE"}
              />
            </div>
          )}
        </div>
      ) : (
        <div key="kb-pane" className="cine-panel space-y-4">
          {/* Domain Safety Rule disclaimer — đồng bộ Phương án 1: Thẻ kính .glass-surface + Xanh Sky sáng */}
          <div className="glass-surface flex items-start gap-3 rounded-xl border border-l-[3px] border-l-cold px-4 py-3 text-xs">
            <span
              aria-hidden
              className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-cold/35 bg-cold/14 text-cold"
            >
              <Info className="size-4" />
            </span>
            <div className="leading-relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">Tài liệu tham khảo kỹ thuật:</span>{" "}
              Các quy trình trong thư viện dùng để hỗ trợ vận hành chuồng trại, không phải chẩn đoán
              thú y tự động và không thay thế chỉ định điều trị của bác sĩ thú y.
            </div>
          </div>

          {/* Filter & Action bar */}
          <Card className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground"
                  aria-hidden
                />
                <input
                  aria-label="Tìm kiếm bài viết kiến thức"
                  placeholder="Tìm quy trình, từ khoá…"
                  className={cn(inputClass, "w-56 pl-8")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </label>
              <select
                aria-label="Lọc theo chuyên mục"
                className={inputClass}
                value={category}
                onChange={(e) => setCategory(e.target.value as KnowledgeCategory | "")}
              >
                <option value="">Mọi chuyên mục</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {KNOWLEDGE_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
              <select
                aria-label="Lọc theo giai đoạn nuôi"
                className={inputClass}
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as FlockStage | "")}
              >
                <option value="">Mọi giai đoạn</option>
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    Giai đoạn {FLOCK_STAGE_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              {!isDemo ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={loadingArticles}
                  onClick={() => setReloadKey((k) => k + 1)}
                >
                  <RefreshCw
                    className={cn("size-4", loadingArticles && "animate-spin")}
                    aria-hidden
                  />
                  Làm mới
                </Button>
              ) : null}
              {canManageArticles ? (
                <Button size="sm" onClick={openCreateArticle}>
                  <Plus className="size-4" aria-hidden />
                  Thêm bài viết
                </Button>
              ) : null}
            </div>
          </Card>

          {/* Create / Edit Knowledge Article Form */}
          {formMode !== "closed" ? (
            <Card className="cine-panel p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">
                  {formMode === "edit"
                    ? "Chỉnh sửa bài viết kiến thức"
                    : "Đăng bài viết kiến thức mới"}
                </h2>
                <Button variant="ghost" size="sm" onClick={() => setFormMode("closed")}>
                  Đóng
                </Button>
              </div>
              <form
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
                onSubmit={(event) => void handleSaveArticle(event)}
              >
                <label className="text-xs font-semibold text-muted-foreground sm:col-span-2">
                  <span className="mb-1 block">Tiêu đề bài viết *</span>
                  <input
                    required
                    maxLength={500}
                    className={cn(inputClass, "w-full")}
                    placeholder="Ví dụ: Quy trình kiểm soát ẩm độ đệm lót mùa mưa"
                    value={articleForm.title}
                    onChange={(e) => setArticleForm((c) => ({ ...c, title: e.target.value }))}
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Chuyên mục *</span>
                  <select
                    className={cn(inputClass, "w-full")}
                    value={articleForm.category}
                    onChange={(e) =>
                      setArticleForm((c) => ({
                        ...c,
                        category: e.target.value as KnowledgeCategory,
                      }))
                    }
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {KNOWLEDGE_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Loại nguồn tài liệu *</span>
                  <select
                    className={cn(inputClass, "w-full")}
                    value={articleForm.sourceType}
                    onChange={(e) =>
                      setArticleForm((c) => ({
                        ...c,
                        sourceType: e.target.value as KnowledgeSourceType,
                      }))
                    }
                  >
                    {SOURCE_TYPES.map((st) => (
                      <option key={st} value={st}>
                        {KNOWLEDGE_SOURCE_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-muted-foreground sm:col-span-2">
                  <span className="mb-1 block">Trích dẫn nguồn tham khảo (bắt buộc) *</span>
                  <input
                    required
                    maxLength={500}
                    className={cn(inputClass, "w-full")}
                    placeholder="Tên tài liệu, SOP hoặc hướng dẫn kỹ thuật"
                    value={articleForm.sourceReference}
                    onChange={(e) =>
                      setArticleForm((c) => ({ ...c, sourceReference: e.target.value }))
                    }
                  />
                </label>
                <div className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1.5 block">Giai đoạn áp dụng</span>
                  <div className="flex flex-wrap gap-2">
                    {STAGES.map((st) => {
                      const checked = articleForm.stages.includes(st);
                      return (
                        <button
                          key={st}
                          type="button"
                          aria-pressed={checked}
                          onClick={() => toggleStage(st)}
                          className={cn(
                            "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                            checked
                              ? "border-primary/60 bg-primary/15 text-primary-text"
                              : "border-border bg-background/70 text-muted-foreground",
                          )}
                        >
                          {FLOCK_STAGE_LABELS[st]}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <label className="text-xs font-semibold text-muted-foreground sm:col-span-2">
                  <span className="mb-1 block">Thẻ từ khoá (phân cách bằng dấu phẩy)</span>
                  <input
                    className={cn(inputClass, "w-full")}
                    placeholder="úm gà, NH3, thông gió"
                    value={articleForm.tagsText}
                    onChange={(e) => setArticleForm((c) => ({ ...c, tagsText: e.target.value }))}
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground sm:col-span-2 lg:col-span-3">
                  <span className="mb-1 block">Nội dung hướng dẫn *</span>
                  <textarea
                    required
                    rows={5}
                    className="w-full rounded-xl border border-input bg-card/70 p-3 text-sm text-foreground placeholder:text-muted-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                    placeholder="Trình bày các bước kiểm tra, ngưỡng tham khảo và lưu ý an toàn…"
                    value={articleForm.content}
                    onChange={(e) => setArticleForm((c) => ({ ...c, content: e.target.value }))}
                  />
                </label>
                <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-3">
                  <Button type="submit" size="sm" disabled={savingArticle}>
                    {savingArticle ? "Đang lưu…" : "Lưu bài viết"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setFormMode("closed")}
                  >
                    Huỷ
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          {/* Danh sách bài viết + Khung đọc chi tiết */}
          {loadingArticles ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner />
              Đang tải bài viết kiến thức…
            </div>
          ) : visibleArticles.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Không tìm thấy bài viết kiến thức phù hợp với bộ lọc hiện tại.
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-[1fr_1.35fr]">
              <ul className="space-y-2.5" aria-label="Danh sách bài viết">
                {visibleArticles.map((article) => {
                  const selected = activeArticle?.id === article.id;
                  return (
                    <li key={article.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedArticleId(article.id)}
                        className={cn(
                          "glass-surface w-full rounded-2xl border p-4 text-left transition-colors duration-150",
                          selected
                            ? "border-primary/60 ring-1 ring-primary/40"
                            : "hover:bg-secondary/50",
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <StatusBadge tone="default">
                            {KNOWLEDGE_CATEGORY_LABELS[article.category]}
                          </StatusBadge>
                          <span className="text-[11px] text-muted-foreground">
                            {KNOWLEDGE_SOURCE_LABELS[article.sourceType]}
                          </span>
                        </div>
                        <div className="mt-2 text-sm font-semibold text-foreground">
                          {article.title}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {article.content}
                        </p>
                        {article.applicableStages.length > 0 ? (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {article.applicableStages.map((st) => (
                              <StatusBadge key={st} tone={flockStageTone(st)}>
                                {FLOCK_STAGE_LABELS[st]}
                              </StatusBadge>
                            ))}
                          </div>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>

              {activeArticle ? (
                <Card className="flex flex-col justify-between p-5">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone="default">
                          {KNOWLEDGE_CATEGORY_LABELS[activeArticle.category]}
                        </StatusBadge>
                        <StatusBadge tone="secondary">Tham khảo kỹ thuật</StatusBadge>
                        {activeArticle.applicableStages.map((st) => (
                          <StatusBadge key={st} tone={flockStageTone(st)}>
                            {FLOCK_STAGE_LABELS[st]}
                          </StatusBadge>
                        ))}
                      </div>
                      {canManageArticles ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditArticle(activeArticle)}
                        >
                          <Pencil className="size-3.5" aria-hidden />
                          Chỉnh sửa
                        </Button>
                      ) : null}
                    </div>

                    <div>
                      <h2 className="text-lg font-bold leading-snug text-foreground">
                        {activeArticle.title}
                      </h2>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Nguồn:{" "}
                        <span className="font-medium text-foreground">
                          {activeArticle.sourceReference}
                        </span>
                        {" · "}
                        {KNOWLEDGE_SOURCE_LABELS[activeArticle.sourceType]}
                        {activeArticle.updatedAt
                          ? ` · Cập nhật ${formatDateOnly(activeArticle.updatedAt)}`
                          : ""}
                      </p>
                    </div>

                    <div className="whitespace-pre-line border-t border-border/60 pt-4 text-sm leading-relaxed text-foreground">
                      {activeArticle.content}
                    </div>

                    {activeArticle.tags.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <Tag className="size-3.5 text-muted-foreground" aria-hidden />
                        {activeArticle.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-border/70 bg-secondary/60 px-2.5 py-0.5 text-xs text-muted-foreground"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </Card>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
