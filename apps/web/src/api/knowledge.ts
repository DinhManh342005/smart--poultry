import { api } from "./client";
import type {
  CreateKnowledgeArticleInput,
  KnowledgeArticle,
  KnowledgeCategory,
  PageResponse,
  UpdateKnowledgeArticleInput,
} from "./types";

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export const DEMO_KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    id: "demo-kb-1",
    title: "Quy trình nhiệt ẩm úm gà thịt Ross 308 trong 14 ngày đầu",
    slug: "quy-trinh-nhiet-am-um-ga-thit-14-ngay-dau",
    category: "HUSBANDRY",
    applicableStages: ["BROODING"],
    sourceType: "OFFICIAL_GUIDELINE",
    sourceReference: "Sổ tay kỹ thuật Ross 308 Broiler Management Handbook (2025)",
    tags: ["úm gà", "nhiệt độ", "Ross 308", "đệm lót"],
    published: true,
    referenceOnly: true,
    publishedAt: daysAgoIso(24),
    updatedAt: daysAgoIso(5),
    content:
      "1. Chuẩn bị chuồng trước nhập đàn 24 giờ: sưởi ấm nền trấu đạt 30–32°C, độ ẩm tương đối 60–70%.\n" +
      "2. Quan sát phân bố gà dưới chụp sưởi: gà tản đều là nhiệt vừa đủ; tụm sát đèn là thiếu nhiệt; dạt ra vách là quá nóng; tụm một góc là có gió lùa.\n" +
      "3. Hạ nhiệt có kiểm soát khoảng 0,3–0,4°C mỗi ngày từ ngày thứ 4 để đạt 26–27°C vào cuối tuần 2.\n" +
      "4. Kiểm tra diều sau 8 giờ và 24 giờ nhập chuồng: tối thiểu 95% gà con có diều mềm chứa cả cám và nước.",
  },
  {
    id: "demo-kb-2",
    title: "Lịch tham khảo vắc-xin phòng Newcastle, IB và Gumboro cho gà thịt 42 ngày",
    slug: "lich-tham-khao-vac-xin-ga-thit-42-ngay",
    category: "DISEASE_PREVENTION",
    applicableStages: ["BROODING", "GROWING"],
    sourceType: "OFFICIAL_GUIDELINE",
    sourceReference: "Hướng dẫn phòng bệnh gia cầm — Cục Thú y",
    tags: ["vắc-xin", "Gumboro", "Newcastle", "IB"],
    published: true,
    referenceOnly: true,
    publishedAt: daysAgoIso(30),
    updatedAt: daysAgoIso(8),
    content:
      "Lịch tham khảo cho đàn gà thịt thương phẩm (cần điều chỉnh theo dịch tễ địa phương và chỉ định bác sĩ thú y):\n" +
      "• Ngày 1 (tại lò ấp / nhập chuồng): Marek + ND-IB phun sương.\n" +
      "• Ngày 5–7: Nhỏ mắt/mũi vắc-xin ND-IB (Lasota + H120).\n" +
      "• Ngày 10–12: Vắc-xin Gumboro lần 1 (nhỏ miệng hoặc pha nước sạch không clo).\n" +
      "• Ngày 18–21: Nhắc lại Gumboro hoặc Newcastle Lasota pha nước uống.\n" +
      "Lưu ý: Ngưng thuốc sát trùng trong đường ống nước 24–48 giờ trước và sau khi pha vắc-xin sống.",
  },
  {
    id: "demo-kb-3",
    title: "Kiểm soát khí độc NH₃ và thông gió tối thiểu trong chuồng kín",
    slug: "kiem-soat-khi-nh3-va-thong-gio-chuong-kin",
    category: "VENTILATION",
    applicableStages: ["BROODING", "GROWING", "FINISHING"],
    sourceType: "INTERNAL_PROCEDURE",
    sourceReference: "SOP Vận hành chuồng kín Trang trại Gia cầm Thông minh — Phiên bản 2.1",
    tags: ["NH3", "thông gió", "độ ẩm", "quạt hút"],
    published: true,
    referenceOnly: true,
    publishedAt: daysAgoIso(18),
    updatedAt: daysAgoIso(3),
    content:
      "• Ngưỡng NH₃ mục tiêu: dưới 15 ppm. Từ 15–25 ppm gây kích ứng niêm mạc hô hấp, giảm tăng trọng. Trên 25 ppm phải xử lý thông gió ngay.\n" +
      "• Nguyên nhân NH₃ tăng cao: đệm lót ẩm (>75%), rò rỉ núm uống hoặc chu kỳ quạt thông gió tối thiểu quá ngắn.\n" +
      "• Biện pháp vận hành: xả cặn và chỉnh áp lực núm uống theo chiều cao lưng gà; thay trấu ướt cục bộ; tăng chu kỳ quạt thông gió theo chế độ Thủ công hoặc duyệt đề xuất AI hỗ trợ.",
  },
  {
    id: "demo-kb-4",
    title: "Quản lý chuyển đổi khẩu phần cám và tỷ lệ Nước : Thức ăn theo giai đoạn",
    slug: "quan-ly-chuyen-doi-cam-va-ty-le-nuoc-thuc-an",
    category: "NUTRITION",
    applicableStages: ["BROODING", "GROWING", "FINISHING"],
    sourceType: "EXPERT_OPINION",
    sourceReference: "Tài liệu dinh dưỡng gia cầm thịt nhiệt đới (2025)",
    tags: ["FCR", "cám", "nước uống", "tăng trưởng"],
    published: true,
    referenceOnly: true,
    publishedAt: daysAgoIso(15),
    updatedAt: daysAgoIso(2),
    content:
      "• Khi chuyển từ Cám úm (0–14 ngày) sang Cám sinh trưởng (15–28 ngày) và Cám vỗ béo (29–42 ngày), nên trộn chuyển tiếp 3 ngày theo tỷ lệ 75/25 → 50/50 → 25/75 để tránh rối loạn tiêu hoá.\n" +
      "• Tỷ lệ Nước : Thức ăn bình thường ở 25–27°C dao động quanh 1,8 – 2,0 lít nước cho mỗi kg cám.\n" +
      "• Nếu lượng nước uống giảm đột ngột >15% trong 24 giờ, cần kiểm tra ngay tắc đường ống, nhiệt độ nước hoặc dấu hiệu sức khoẻ bất thường của đàn.",
  },
  {
    id: "demo-kb-5",
    title: "Ứng phó khẩn cấp khi nhiệt độ chuồng vượt ngưỡng 32°C hoặc mất điện",
    slug: "ung-pho-khan-cap-stress-nhiet-va-mat-dien",
    category: "EMERGENCY",
    applicableStages: ["GROWING", "FINISHING"],
    sourceType: "INTERNAL_PROCEDURE",
    sourceReference: "Quy trình ứng cứu sự cố chuồng trại — Trang trại Gia cầm Thông minh",
    tags: ["stress nhiệt", "khẩn cấp", "máy phát", "điện giải"],
    published: true,
    referenceOnly: true,
    publishedAt: daysAgoIso(10),
    updatedAt: daysAgoIso(1),
    content:
      "1. Kiểm tra ngay nguồn điện tủ quạt và máy phát dự phòng nếu cảnh báo DEVICE_OFFLINE hoặc nhiệt độ tăng >1,5°C trong 15 phút.\n" +
      "2. Ở giai đoạn vỗ béo (>28 ngày), stress nhiệt xảy ra rất nhanh khi nhiệt độ >31°C kèm độ ẩm >75%: ưu tiên tốc độ gió qua lưng gà, tạm ngưng cho ăn vào khung giờ nóng đỉnh điểm 12:00–15:00.\n" +
      "3. Bổ sung nước mát sạch và điện giải / Vitamin C theo hướng dẫn kỹ thuật trại.",
  },
];

export interface KnowledgeQuery {
  category?: KnowledgeCategory | "";
  q?: string;
  publishedOnly?: boolean;
  page?: number;
  size?: number;
}

export function buildKnowledgeQuery(query: KnowledgeQuery = {}): string {
  const params = new URLSearchParams();
  if (query.category) {
    params.set("category", query.category);
  }
  if (query.q && query.q.trim()) {
    params.set("q", query.q.trim());
  }
  if (query.publishedOnly !== undefined) {
    params.set("publishedOnly", String(query.publishedOnly));
  }
  if (query.page !== undefined) {
    params.set("page", String(query.page));
  }
  if (query.size !== undefined) {
    params.set("size", String(query.size));
  }
  const search = params.toString();
  return search ? `/knowledge-articles?${search}` : "/knowledge-articles";
}

export function fetchKnowledgeArticles(
  query: KnowledgeQuery = { publishedOnly: true, page: 0, size: 50 },
): Promise<PageResponse<KnowledgeArticle>> {
  return api.get<PageResponse<KnowledgeArticle>>(buildKnowledgeQuery(query));
}

export function fetchKnowledgeArticle(idOrSlug: string): Promise<KnowledgeArticle> {
  return api.get<KnowledgeArticle>(`/knowledge-articles/${encodeURIComponent(idOrSlug)}`);
}

export function createKnowledgeArticle(
  input: CreateKnowledgeArticleInput,
): Promise<KnowledgeArticle> {
  return api.post<KnowledgeArticle>("/knowledge-articles", input);
}

export function updateKnowledgeArticle(
  articleId: string,
  input: UpdateKnowledgeArticleInput,
): Promise<KnowledgeArticle> {
  return api.patch<KnowledgeArticle>(`/knowledge-articles/${articleId}`, input);
}
