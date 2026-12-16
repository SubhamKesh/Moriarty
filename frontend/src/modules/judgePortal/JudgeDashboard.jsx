import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  ExternalLink,
  Search,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  LogOut,
  BookOpen,
} from "lucide-react";
import Container from "@/components/ui/Container";
import { api } from "@/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { FieldError, inputBorderClass } from "@/components/ui/FieldError";
import { validatePositiveScore } from "@/lib/validation";

const PAGE_SIZE = 25;

export default function JudgeDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [tab, setTab] = useState("PPTS"); // PPTS | REFERENCES
  const [references, setReferences] = useState([]);
  const [ppts, setPpts] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL"); // ALL | SCORED | UNSCORED
  const [loading, setLoading] = useState(true);

  const [draftScores, setDraftScores] = useState({});
  const [draftRemarks, setDraftRemarks] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [savedIds, setSavedIds] = useState({});
  const [scoreErrors, setScoreErrors] = useState({});

  const loadPpts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/judge/ppts", {
        query: {
          page,
          limit: PAGE_SIZE,
          search: search.trim(),
          status: filter === "ALL" ? "" : filter,
        },
      });
      const rows = res?.items || res?.submissions || (Array.isArray(res) ? res : []);
      setPpts(rows);
      setTotalPages(Math.max(1, res?.totalPages || res?.total_pages || 1));
      setTotalCount(res?.total || rows.length);

      const nextScores = {};
      const nextRemarks = {};
      rows.forEach((r) => {
        nextScores[r.id] = r.myScore === null || r.myScore === undefined ? "" : String(r.myScore);
        nextRemarks[r.id] = r.myRemarks || "";
      });
      setDraftScores(nextScores);
      setDraftRemarks(nextRemarks);
    } catch (err) {
      toast.error(err.message || "Could not load PPT submissions.");
    } finally {
      setLoading(false);
    }
  }, [page, search, filter, toast]);

  useEffect(() => {
    loadPpts();
  }, [loadPpts]);

  useEffect(() => {
    api
      .get("/judge/references")
      .then((res) => setReferences(res?.items || (Array.isArray(res) ? res : [])))
      .catch(() => {});
  }, []);

  const handleSaveScore = async (submissionId) => {
    const raw = draftScores[submissionId];
    const err = validatePositiveScore(raw);
    if (err) {
      setScoreErrors((prev) => ({ ...prev, [submissionId]: err }));
      return;
    }
    setScoreErrors((prev) => ({ ...prev, [submissionId]: "" }));
    const num = Number(raw);
    setSavingId(submissionId);
    try {
      await api.post(`/judge/ppts/${submissionId}/score`, {
        score: num,
        remarks: (draftRemarks[submissionId] || "").trim(),
      });
      setSavedIds((prev) => ({ ...prev, [submissionId]: true }));
      toast.success("Score saved!");
    } catch (err) {
      toast.error(err.message || "Could not save score.");
    } finally {
      setSavingId(null);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-ink text-chalk">
      <header className="border-b border-chalk/10 bg-board">
        <Container className="flex h-16 items-center justify-between">
          <div>
            <p className="font-display text-lg text-chalk">Moriarty Judge Portal</p>
            <p className="text-[11px] text-muted">{user?.email}</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setTab("PPTS")}
              className={`rounded-sm px-3 py-1.5 font-display text-xs ${
                tab === "PPTS" ? "bg-evidence text-chalk" : "text-muted hover:text-chalk"
              }`}
            >
              Submitted PPTs ({totalCount})
            </button>
            <button
              type="button"
              onClick={() => setTab("REFERENCES")}
              className={`rounded-sm px-3 py-1.5 font-display text-xs ${
                tab === "REFERENCES" ? "bg-evidence text-chalk" : "text-muted hover:text-chalk"
              }`}
            >
              Reference Materials ({references.length})
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1.5 text-xs text-muted hover:text-chalk"
            >
              <LogOut className="size-3.5" /> Logout
            </button>
          </div>
        </Container>
      </header>

      <main className="py-10">
        <Container>
          {tab === "REFERENCES" ? (
            <div className="space-y-4">
              <h1 className="font-display text-2xl text-chalk">Judging Guidelines & Reference Materials</h1>
              {references.length === 0 ? (
                <div className="rounded-sm border border-chalk/10 bg-board p-8 text-center text-sm text-muted">
                  No reference documents uploaded yet.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {references.map((ref) => (
                    <a
                      key={ref.id}
                      href={ref.fileUrl || ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-sm border border-[#c8b183]/25 bg-board p-5 transition hover:border-tape"
                    >
                      <div className="flex items-center gap-3">
                        <BookOpen className="size-5 text-tape" />
                        <div>
                          <p className="font-display text-base text-chalk">{ref.title}</p>
                          {ref.description && <p className="text-xs text-muted">{ref.description}</p>}
                        </div>
                      </div>
                      <ExternalLink className="size-4 text-tape" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="relative w-full max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search by team name or 8-char code..."
                    className="w-full rounded-sm border border-chalk/20 bg-board py-2 pl-9 pr-3 text-sm text-chalk"
                  />
                </div>
                <div className="flex gap-2">
                  {["ALL", "UNSCORED", "SCORED"].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => {
                        setFilter(f);
                        setPage(1);
                      }}
                      className={`rounded-sm border px-3 py-1.5 font-display text-xs ${
                        filter === f
                          ? "border-evidence bg-evidence text-chalk"
                          : "border-chalk/15 bg-board text-muted"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <p className="py-12 text-center font-display text-sm text-muted">Loading submissions...</p>
              ) : ppts.length === 0 ? (
                <div className="rounded-sm border border-chalk/10 bg-board p-10 text-center text-muted">
                  No PPT submissions found for this filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {ppts.map((item) => (
                    <div
                      key={item.id}
                      className="grid gap-4 rounded-sm border border-[#c8b183]/20 bg-board p-4 lg:grid-cols-[1.4fr_auto_1fr_auto] lg:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display text-base text-chalk">
                            {item.teamName || item.team?.name}
                          </span>
                          <span className="rounded-sm bg-ink px-2 py-0.5 font-display text-[11px] text-tape">
                            {item.teamCode || item.team?.code}
                          </span>
                          {item.track && (
                            <span className="text-[11px] uppercase text-muted">{item.track}</span>
                          )}
                        </div>
                        <a
                          href={item.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-tape hover:underline"
                        >
                          <FileText className="size-3.5" />
                          Open PPT ({item.declaredPageCount || "?"} pages)
                          <ExternalLink className="size-3" />
                        </a>
                      </div>

                      <div className="w-36">
                        <label className="mb-1 block text-[10px] uppercase text-muted">
                          Score (&gt; 0, no cap)
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0.01"
                          placeholder="Blank"
                          value={draftScores[item.id] ?? ""}
                          onChange={(e) => {
                            setDraftScores((prev) => ({ ...prev, [item.id]: e.target.value }));
                            setScoreErrors((prev) => ({ ...prev, [item.id]: "" }));
                          }}
                          className={`w-full rounded-sm border ${inputBorderClass(Boolean(scoreErrors[item.id]))} bg-ink px-3 py-1.5 text-sm text-chalk focus:outline-none`}
                        />
                        <FieldError message={scoreErrors[item.id]} />
                      </div>

                      <div>
                        <label className="mb-1 block text-[10px] uppercase text-muted">
                          Remarks (optional)
                        </label>
                        <input
                          type="text"
                          placeholder="Short judging note..."
                          value={draftRemarks[item.id] ?? ""}
                          onChange={(e) =>
                            setDraftRemarks((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-1.5 text-sm text-chalk"
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingId === item.id}
                          onClick={() => handleSaveScore(item.id)}
                          className={buttonClasses("primary", "px-4 py-2 text-xs")}
                        >
                          {savingId === item.id ? "Saving..." : "Save"}
                        </button>
                        {(savedIds[item.id] || item.myScore !== null && item.myScore !== undefined) && (
                          <CircleCheck className="size-4 text-emerald-400" aria-label="Saved" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-4 pt-4">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1.5 text-xs disabled:opacity-40"
                  >
                    <ChevronLeft className="size-4" /> Prev
                  </button>
                  <span className="font-display text-xs text-muted">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1.5 text-xs disabled:opacity-40"
                  >
                    Next <ChevronRight className="size-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </Container>
      </main>
    </div>
  );
}
