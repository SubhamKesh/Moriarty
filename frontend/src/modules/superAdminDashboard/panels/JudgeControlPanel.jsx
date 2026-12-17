import { useCallback, useEffect, useState } from "react";
import { Upload, Download, Trash, ExternalLink } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadPdfDocument } from "@/lib/cloudinaryUpload";
import { downloadCsv } from "@/lib/textFormat";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function JudgeControlPanel() {
  const toast = useToast();
  const [refs, setRefs] = useState([]);
  const [refTitle, setRefTitle] = useState("");
  const [refUrl, setRefUrl] = useState("");

  const [scores, setScores] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [roundModal, setRoundModal] = useState(null); // "SECOND_ROUND_SELECTED" | "SECOND_ROUND_NOT_SELECTED"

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

  const handleUploadRef = async (file) => {
    if (!file) return;
    try {
      const up = await uploadPdfDocument(file, { scope: "superadmin", purpose: "judge_reference" });
      setRefUrl(up.url);
      toast.success("Reference PDF uploaded.");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const addReference = async (e) => {
    e.preventDefault();
    if (!refTitle.trim() || !refUrl) return toast.error("Provide a title and upload a PDF.");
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
    }
  };

  const deleteReference = async (id) => {
    try {
      await api.delete(`/superadmin/judge-references/${id}`);
      toast.success("Judge reference deleted.");
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const applyRoundStage = async () => {
    if (!roundModal || selectedIds.length === 0) return;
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
    }
  };

  const exportCsv = () => {
    downloadCsv(
      "moriarty-ppt-scores.csv",
      ["Team", "Code", "Track", "Avg Score", "Judges Count", "Stage"],
      scores.map((s) => [s.teamName, s.teamCode, s.track, s.avgScore, s.judgesCount, s.roundStage])
    );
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
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-chalk/20 bg-board px-3 py-2 text-xs text-tape">
          <Upload className="size-4" /> {refUrl ? "PDF Ready" : "Upload Reference PDF"}
          <input type="file" accept="application/pdf,.pdf" onChange={(e) => handleUploadRef(e.target.files?.[0])} className="hidden" />
        </label>
        <button type="submit" className={buttonClasses("primary", "text-xs")}>
          Add Judge Reference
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
                  onClick={() => deleteReference(r.id)}
                  className="text-evidence-glow"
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
              disabled={selectedIds.length === 0}
              onClick={() => setRoundModal("SECOND_ROUND_SELECTED")}
              className={buttonClasses("primary", "text-xs disabled:opacity-40")}
            >
              Advance to Second Round ({selectedIds.length})
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => setRoundModal("SECOND_ROUND_NOT_SELECTED")}
              className={buttonClasses("ghost", "text-xs disabled:opacity-40")}
            >
              Mark Not Selected ({selectedIds.length})
            </button>
          </div>
          <button type="button" onClick={exportCsv} className={buttonClasses("ghost", "gap-1.5 text-xs")}>
            <Download className="size-3.5" /> Export Scores CSV
          </button>
        </div>

        <div className="overflow-x-auto rounded-sm border border-chalk/15">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-chalk/15 bg-ink font-display uppercase text-tape">
              <tr>
                <th className="px-4 py-3">Select</th>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">Avg Score</th>
                <th className="px-4 py-3">Judges</th>
                <th className="px-4 py-3">Round Stage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-chalk/10 bg-board">
              {scores.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted">No scored PPTs yet.</td>
                </tr>
              ) : (
                scores.map((s) => (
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
                        {s.pptFileUrl && (
                          <>
                            {" · "}
                            <a href={s.pptFileUrl} target="_blank" rel="noreferrer" className="text-tape hover:underline">
                              PPT
                            </a>
                          </>
                        )}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-display text-sm text-tape">{s.avgScore ?? "—"}</td>
                    <td className="px-4 py-3 text-muted">{s.judgesCount ?? 0}</td>
                    <td className="px-4 py-3 text-chalk">{s.roundStage || "FIRST_ROUND"}</td>
                  </tr>
                ))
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

      <Modal open={Boolean(roundModal)} onClose={() => setRoundModal(null)} title="Confirm Round Update & Email Notice">
        <div className="space-y-4 text-sm">
          <p>
            Update <strong>{selectedIds.length}</strong> selected team(s) to{" "}
            <strong className="text-tape">{roundModal}</strong> and send email notifications?
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRoundModal(null)} className={buttonClasses("ghost", "text-xs")}>Cancel</button>
            <button type="button" onClick={applyRoundStage} className={buttonClasses("primary", "text-xs")}>Confirm & Notify</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
