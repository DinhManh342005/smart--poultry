import { afterEach, describe, expect, it, vi } from "vitest";
import { setAuthToken } from "./client";
import {
  buildKnowledgeQuery,
  createKnowledgeArticle,
  DEMO_KNOWLEDGE_ARTICLES,
  fetchKnowledgeArticle,
  fetchKnowledgeArticles,
  updateKnowledgeArticle,
} from "./knowledge";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

afterEach(() => {
  setAuthToken(null);
  vi.unstubAllGlobals();
});

describe("knowledge articles api", () => {
  it("dựng query lọc danh mục và từ khoá tìm kiếm", () => {
    expect(buildKnowledgeQuery({})).toBe("/knowledge-articles");
    expect(
      buildKnowledgeQuery({
        category: "VENTILATION",
        q: "NH3",
        publishedOnly: true,
        page: 0,
        size: 20,
      }),
    ).toBe("/knowledge-articles?category=VENTILATION&q=NH3&publishedOnly=true&page=0&size=20");
  });

  it("gọi đúng các endpoint GET, POST và PATCH /knowledge-articles", async () => {
    const calls: Array<{ url: string; method: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        calls.push({ url, method: init?.method ?? "GET" });
        if (url.includes("/knowledge-articles?")) {
          return Promise.resolve(
            jsonResponse({ success: true, data: { content: DEMO_KNOWLEDGE_ARTICLES } }),
          );
        }
        return Promise.resolve(jsonResponse({ success: true, data: DEMO_KNOWLEDGE_ARTICLES[0] }));
      }),
    );

    const page = await fetchKnowledgeArticles({ category: "HUSBANDRY", page: 0, size: 10 });
    expect(page.content.length).toBe(DEMO_KNOWLEDGE_ARTICLES.length);

    await fetchKnowledgeArticle("quy-trinh-nhiet-am-um-ga-thit-14-ngay-dau");
    await createKnowledgeArticle({
      title: "Bài mới",
      content: "Nội dung tham khảo",
      category: "BIOSECURITY",
      sourceReference: "SOP Trại",
      sourceType: "INTERNAL_PROCEDURE",
    });
    await updateKnowledgeArticle("kb-1", { published: true });

    expect(calls).toEqual([
      {
        url: "/api/v1/knowledge-articles?category=HUSBANDRY&page=0&size=10",
        method: "GET",
      },
      {
        url: "/api/v1/knowledge-articles/quy-trinh-nhiet-am-um-ga-thit-14-ngay-dau",
        method: "GET",
      },
      { url: "/api/v1/knowledge-articles", method: "POST" },
      { url: "/api/v1/knowledge-articles/kb-1", method: "PATCH" },
    ]);
  });
});
