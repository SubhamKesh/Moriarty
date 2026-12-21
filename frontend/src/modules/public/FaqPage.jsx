import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Search, ChevronLeft, ChevronRight } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/sections/Footer";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { RichContent } from "@/lib/textFormat";
import { stripHtmlToText } from "@/lib/richContent";

const PAGE_SIZE = 8;
const ALL_CATEGORY = { id: "ALL", label: "All" };

function normalizeCategory(cat) {
  if (!cat) return null;
  if (typeof cat === "string") {
    const trimmed = cat.trim();
    return trimmed ? { id: trimmed, label: trimmed } : null;
  }
  if (typeof cat === "object") {
    const id = String(cat.id ?? cat.label ?? cat.title ?? "").trim();
    const label = String(cat.label ?? cat.title ?? cat.name ?? cat.id ?? "").trim();
    return id ? { id, label: label || id } : null;
  }
  return null;
}

export default function FaqPage() {
  const { faqs: fallbackFaqs } = useBootstrap();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([ALL_CATEGORY]);
  const [category, setCategory] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [openId, setOpenId] = useState(null);
  const [loading, setLoading] = useState(true);

  const flattenedFallback = useMemo(() => {
    if (!Array.isArray(fallbackFaqs)) return [];
    const list = [];
    fallbackFaqs.forEach((entry, idx) => {
      if (entry.questions && Array.isArray(entry.questions)) {
        entry.questions.forEach((q, qi) =>
          list.push({
            id: q.id || `${idx}-${qi}`,
            categoryId: entry.id || entry.category || entry.title || "General",
            categoryLabel: entry.label || entry.category || entry.title || "General",
            question: q.question || q.q,
            answer: q.answer || q.a,
          })
        );
      } else {
        list.push({
          id: entry.id || `faq-${idx}`,
          categoryId: entry.categoryId || entry.category || "General",
          categoryLabel: entry.categoryLabel || entry.category || "General",
          question: entry.question || entry.q,
          answer: entry.answer || entry.a,
        });
      }
    });
    return list;
  }, [fallbackFaqs]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get("/public/faqs", {
        query: {
          page,
          limit: PAGE_SIZE,
          category: category === "ALL" ? "" : category,
          q: search.trim(),
        },
        skipAuthRedirect: true,
      })
      .then((res) => {
        if (cancelled) return;
        const rows = res?.items || res?.faqs || (Array.isArray(res) ? res : []);
        setItems(rows);
        setTotalPages(Math.max(1, res?.meta?.totalPages || res?.totalPages || res?.total_pages || 1));
        if (Array.isArray(res?.categories) && res.categories.length > 0) {
          const normalized = res.categories.map(normalizeCategory).filter(Boolean);
          setCategories([ALL_CATEGORY, ...normalized]);
        }
      })
      .catch(() => {
        if (cancelled) return;
        const catMap = new Map();
        flattenedFallback.forEach((f) => {
          if (f.categoryId && !catMap.has(f.categoryId)) {
            catMap.set(f.categoryId, { id: f.categoryId, label: f.categoryLabel || f.categoryId });
          }
        });
        setCategories([ALL_CATEGORY, ...Array.from(catMap.values())]);
        const filtered = flattenedFallback.filter((f) => {
          if (category !== "ALL" && f.categoryId !== category && f.categoryLabel !== category) return false;
          if (search.trim()) {
            const q = search.toLowerCase();
            return (
              String(f.question || "").toLowerCase().includes(q) ||
              stripHtmlToText(f.answer || "").toLowerCase().includes(q)
            );
          }
          return true;
        });
        setTotalPages(Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
        setItems(filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, category, search, flattenedFallback]);

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-ink pt-28 pb-20">
        <Container className="max-w-4xl">
          <SectionHeading
            as="h1"
            eyebrow="Case Archive"
            title="Frequently Asked Questions"
            subtitle="Search by keyword or filter by category."
          />

          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategory(cat.id);
                    setPage(1);
                  }}
                  className={`rounded-sm border px-3 py-1.5 font-display text-xs transition ${
                    category === cat.id
                      ? "border-evidence bg-evidence text-chalk"
                      : "border-chalk/15 bg-board text-muted hover:text-chalk"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search FAQs..."
                className="w-full rounded-sm border border-chalk/20 bg-board py-2 pl-9 pr-3 text-sm text-chalk focus:border-tape focus:outline-none"
              />
            </div>
          </div>

          {loading ? (
            <p className="py-12 text-center font-display text-sm text-muted">Loading FAQs...</p>
          ) : items.length === 0 ? (
            <div className="rounded-sm border border-chalk/10 bg-board p-10 text-center text-muted">
              No FAQs found matching your search.
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const isOpen = openId === item.id;
                const categoryBadge =
                  item.categoryLabel ||
                  item.categoryTitle ||
                  (typeof item.category === "string" ? item.category : item.category?.label || item.category?.title) ||
                  item.categoryId;
                return (
                  <div
                    key={item.id}
                    className="rounded-sm border border-[#c8b183]/20 bg-board/80"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenId(isOpen ? null : item.id)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                    >
                      <div>
                        {categoryBadge && (
                          <span className="block font-display text-[10px] uppercase tracking-widest text-tape">
                            {categoryBadge}
                          </span>
                        )}
                        <span className="mt-0.5 block font-display text-base text-chalk">
                          {item.question}
                        </span>
                      </div>
                      <ChevronDown
                        className={`size-5 shrink-0 text-muted transition ${isOpen ? "rotate-180 text-tape" : ""}`}
                      />
                    </button>
                    {isOpen && (
                      <div className="border-t border-chalk/10 px-5 py-4 text-sm leading-relaxed text-muted">
                        <RichContent text={item.answer} className="text-sm text-chalk/85" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1.5 text-xs text-chalk disabled:opacity-40"
              >
                <ChevronLeft className="size-4" /> Previous
              </button>
              <span className="font-display text-xs text-muted">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1.5 text-xs text-chalk disabled:opacity-40"
              >
                Next <ChevronRight className="size-4" />
              </button>
            </div>
          )}
        </Container>
      </main>
      <Footer />
    </>
  );
}
