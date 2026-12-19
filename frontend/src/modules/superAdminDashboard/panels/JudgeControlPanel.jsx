import { useCallback, useEffect, useMemo, useState } from "react";
import { Upload, Download, Trash, Trash2, ExternalLink, Search } from "lucide-react";
import { api, buildUrl } from "@/lib/apiClient";
import { uploadPdfDocument } from "@/lib/cloudinaryUpload";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function JudgeControlPanel() {
  const toast = useToast();
  const [refs, setRefs] = useState([]);
  const [refTitle, setRefTitle] = useState("");
  const [refUrl, setRefUrl] = useState("");
  const [uploadingRef, setUploadingRef] = useState(false);
  const [addingRef, setAddingRef] = useState(false);
  const [deletingRefId, setDeletingRefId] = useState(null);

  const [scores, setScores] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [trackFilter, setTrackFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [roundModal, setRoundModal] = useState(null); // "SECOND_ROUND_SELECTED" | "SECOND_ROUND_NOT_SELECTED"
  const [applyingRound, setApplyingRound] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [deletePptTarget, setDeletePptTarget] = useState(null);
  const [deletingPpt, setDeletingPpt] = useState(false);

  const load = useCallback(async () => {
    try {
      const [rRes, sRes] = await Promise.all([
        api.get("/superadmin/judge-references"),
        api.get("/superadmin/ppt-scores", { query: { page, limit: 25 } }),
      ]);
      setRefs(rRes?.items || (Array.isArray(rRes) ? rRes : []));
      setScores(sRes?.items || (Array.isArray(sRes) ? sRes : []));
      setTotalPages(Math.max(1, sRes?.totalPages || sRes?.meta?.totalPages || 1));
    } catch (err) {
      toast.error(err.message);
    }
  }, [page, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredScores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scores.filter((s) => {
      if (trackFilter && String(s.track || "").toUpperCase() !== trackFilter) return false;
      if (stageFilter && String(s.roundStage || "FIRST_ROUND").toUpperCase() !== stageFilter) return false;
      if (q) {
        const hay = `${s.teamName || ""} ${s.teamCode || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scores, searchQuery, trackFilter, stageFilter]);

  const visibleIds = useMemo(
    () => filteredScores.map((s) => s.teamId || s.id),
    [filteredScores]
  );
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleUploadRef = async (file) => {
    if (!file || uploadingRef) return;
    setUploadingRef(true);
    try {
      const up = await uploadPdfDocument(file, { scope: "superadmin", purpose: "judge_reference" });
      setRefUrl(up.url);
      toast.success("Reference PDF uploaded.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingRef(false);
    }
  };

  const addReference = async (e) => {
    e.preventDefault();
    if (addingRef) return;
    if (!refTitle.trim() || !refUrl) return toast.error("Provide a title and upload a PDF.");
    setAddingRef(true);
    try {
      await api.post("/superadmin/judge-references", {
        title: refTitle.trim(),
        resourceUrl: refUrl,
      });
      toast.success("Judge reference added.");
      setRefTitle("");
      setRefUrl("");
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAddingRef(false);
    }
  };

  const deleteReference = async (id) => {
    if (deletingRefId) return;
    setDeletingRefId(id);
    try {
      await api.delete(`/superadmin/judge-references/${id}`);
      toast.success("Judge reference deleted.");
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeletingRefId(null);
    }
  };

  const confirmDeletePpt = async () => {
    if (!deletePptTarget || deletingPpt) return;
    setDeletingPpt(true);
    try {
      const teamId = deletePptTarget.teamId || deletePptTarget.id;
      await api.delete(`/superadmin/ppt-submissions/${teamId}`);
      toast.success(`Deleted PPT submission & scores for ${deletePptTarget.teamName || deletePptTarget.teamCode}.`);
      setSelectedIds((prev) => prev.filter((x) => x !== teamId));
      setDeletePptTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message || "Could not delete PPT submission.");
    } finally {
      setDeletingPpt(false);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const applyRoundStage = async () => {
    if (!roundModal || selectedIds.length === 0 || applyingRound) return;
    setApplyingRound(true);
    try {
      await api.post("/superadmin/rounds/advance", {
        teamIds: selectedIds,
        roundStage: roundModal,
        notifyByEmail: true,
      });
      toast.success(`Updated ${selectedIds.length} team(s) and queued email notifications.`);
      setSelectedIds([]);
      setRoundModal(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setApplyingRound(false);
    }
  };

  const exportCsv = async () => {
    if (exportingCsv) return;
    setExportingCsv(true);
    try {
      const res = await fetch(buildUrl("/superadmin/ppt-scores", { format: "csv" }), {
        method: "GET",
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`Could not export scores CSV (${res.status}).`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "moriarty_ppt_scores.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Full scores CSV downloaded.");
    } catch (err) {
      toast.error(err.message || "Could not export scores CSV.");
    } finally {
      setExportingCsv(false);
    }
  };

  return (
    <div className="space-y-8">
      <h2 className="font-display text-2xl text-chalk">Judge References, Aggregated Scores & Round Control</h2>

      <form onSubmit={addReference} className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-3">
        <input
          required
          placeholder="Reference Title (e.g. Judging Rubric) *"
          value={refTitle}
          onChange={(e) => setRefTitle(e.target.value)}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        />
        <label className={`flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-chalk/20 bg-board px-3 py-2 text-xs text-tape ${uploadingRef ? "opacity-50 pointer-events-none" : ""}`}>
          <Upload className="size-4" />
          {uploadingRef ? "Uploading PDF..." : refUrl ? "PDF Ready" : "Upload Reference PDF"}
          <input
            type="file"
            accept="application/pdf,.pdf"
            disabled={uploadingRef}
            onChange={(e) => {
              handleUploadRef(e.target.files?.[0]);
              e.target.value = "";
            }}
            className="hidden"
          />
        </label>
        <button
          type="submit"
          disabled={addingRef || uploadingRef}
          className={buttonClasses("primary", "text-xs disabled:opacity-50")}
        >
          {addingRef ? "Adding..." : "Add Judge Reference"}
        </button>
      </form>

      {refs.length > 0 && (
        <div className="space-y-2">
          {refs.map((r) => {
            const url = r.resourceUrl || r.fileUrl;
            return (
              <div key={r.id} className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink px-4 py-2.5 text-sm">
                <div className="flex items-center gap-3">
                  <span>{r.title}</span>
                  {url && (
                    <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-tape hover:underline">
                      Open PDF <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>
                <button
                  type="button"
                  disabled={deletingRefId === r.id}
                  onClick={() => deleteReference(r.id)}
                  className="text-evidence-glow disabled:opacity-40"
                >
                  <Trash className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={selectedIds.length === 0 || applyingRound}
              onClick={() => setRoundModal("SECOND_ROUND_SELECTED")}
              className={buttonClasses("primary", "text-xs disabled:opacity-40")}
            >
              Advance to Second Round ({selectedIds.length})
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0 || applyingRound}
              onClick={() => setRoundModal("SECOND_ROUND_NOT_SELECTED")}
              className={buttonClasses("ghost", "text-xs disabled:opacity-40")}
            >
              Mark Not Selected ({selectedIds.length})
            </button>
          </div>
          <button
            type="button"
            disabled={exportingCsv}
            onClick={exportCsv}
            className={buttonClasses("ghost", "gap-1.5 text-xs disabled:opacity-50")}
          >
            <Download className="size-3.5" /> {exportingCsv ? "Exporting..." : "Export Scores CSV"}
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 size-3.5 text-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter teams on page..."
              className="w-full rounded-sm border border-chalk/20 bg-ink py-2 pl-8 pr-3 text-xs text-chalk"
            />
          </div>
          <select
            value={trackFilter}
            onChange={(e) => setTrackFilter(e.target.value)}
            className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-xs text-chalk"
          >
            <option value="">All Tracks</option>
            <option value="SOFTWARE">Software</option>
            <option value="HARDWARE">Hardware</option>
          </select>
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-xs text-chalk"
          >
            <option value="">All Stages</option>
            <option value="FIRST_ROUND">First Round</option>
            <option value="SECOND_ROUND_SELECTED">Round 2 Selected</option>
            <option value="SECOND_ROUND_NOT_SELECTED">Not Selected</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-sm border border-chalk/15">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-chalk/15 bg-ink font-display uppercase text-tape">
              <tr>
                <th className="px-4 py-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      className="accent-evidence"
                    />
                    <span>Select</span>
                  </label>
                </th>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">Avg Score</th>
                <th className="px-4 py-3">Judges</th>
                <th className="px-4 py-3">Round Stage</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-chalk/10 bg-board">
              {filteredScores.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted">No matching scored PPTs found.</td>
                </tr>
              ) : (
                filteredScores.map((s) => {
                  const pptUrl = s.fileUrl || s.pptFileUrl || null;
                  return (
                    <tr key={s.teamId || s.id}>
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(s.teamId || s.id)}
                          onChange={() => toggleSelect(s.teamId || s.id)}
                          className="accent-evidence"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-chalk">{s.teamName}</p>
                        <p className="text-muted">
                          {s.teamCode} · {s.track}
                          {pptUrl && (
                            <>
                              {" · "}
                              <a href={pptUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-tape hover:underline">
                                PPT <ExternalLink className="size-3" />
                              </a>
                            </>
                          )}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-display text-sm text-tape">{s.avgScore ?? "—"}</td>
                      <td className="px-4 py-3 text-muted">{s.judgesCount ?? 0}</td>
                      <td className="px-4 py-3 text-chalk">{s.roundStage || "FIRST_ROUND"}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          title="Delete PPT submission & judge scores from database"
                          onClick={() => setDeletePptTarget(s)}
                          className="inline-flex items-center gap-1 rounded-sm border border-evidence/40 bg-evidence/10 px-2 py-1 text-[11px] text-evidence-glow transition hover:border-evidence hover:bg-evidence/20"
                        >
                          <Trash2 className="size-3.5" /> Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex justify-center gap-3 text-xs">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-sm border border-chalk/20 px-3 py-1 disabled:opacity-40">Prev</button>
            <span className="py-1 text-muted">Page {page} / {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-sm border border-chalk/20 px-3 py-1 disabled:opacity-40">Next</button>
          </div>
        )}
      </div>

      <Modal open={Boolean(roundModal)} onClose={() => !applyingRound && setRoundModal(null)} title="Confirm Round Update & Email Notice">
        <div className="space-y-4 text-sm">
          <p>
            Update <strong>{selectedIds.length}</strong> selected team(s) to{" "}
            <strong className="text-tape">{roundModal}</strong> and send email notifications?
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" disabled={applyingRound} onClick={() => setRoundModal(null)} className={buttonClasses("ghost", "text-xs disabled:opacity-50")}>Cancel</button>
            <button type="button" disabled={applyingRound} onClick={applyRoundStage} className={buttonClasses("primary", "text-xs disabled:opacity-50")}>
              {applyingRound ? "Updating..." : "Confirm & Notify"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(deletePptTarget)}
        onClose={() => !deletingPpt && setDeletePptTarget(null)}
        title="Delete PPT Submission & Scores"
      >
        {deletePptTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-chalk/90">
              Permanently delete the PPT submission and all judge scores for{" "}
              <strong className="text-chalk">{deletePptTarget.teamName}</strong>{" "}
              (<span className="font-mono text-xs text-tape">{deletePptTarget.teamCode}</span>)?
            </p>
            <p className="rounded-sm border border-evidence/40 bg-evidence/10 p-3 text-xs text-muted">
              The team&apos;s stage will reset to <strong className="text-chalk">REGISTERED</strong> so they can re-upload a fresh PPT if needed.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingPpt}
                onClick={() => setDeletePptTarget(null)}
                className={buttonClasses("ghost", "text-xs disabled:opacity-50")}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingPpt}
                onClick={confirmDeletePpt}
                className={buttonClasses("primary", "gap-1.5 text-xs disabled:opacity-50")}
              >
                <Trash2 className="size-3.5" /> {deletingPpt ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
