import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, FileUp, ExternalLink, CircleCheck, Lock, TriangleAlert } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import Modal from "@/components/ui/Modal";
import { FieldError, inputBorderClass } from "@/components/ui/FieldError";
import { api } from "@/lib/apiClient";
import { uploadPptFile } from "@/lib/cloudinaryUpload";
import { UPLOAD_LIMITS } from "@/lib/constants";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const ALLOWED_EXTENSIONS = [".pdf", ".ppt", ".pptx"];
const MAX_PPT_MB = Math.round(UPLOAD_LIMITS.MAX_PPT_BYTES / (1024 * 1024));

export default function SubmitPptPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [existing, setExisting] = useState(null);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [progress, setProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [isRosterLocked, setIsRosterLocked] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [lockPopupOpen, setLockPopupOpen] = useState(false);
  const [lockAckChecked, setLockAckChecked] = useState(false);

  useEffect(() => {
    Promise.allSettled([api.get("/submissions/ppt"), api.get("/user/dashboard")]).then(
      ([pptRes, dashRes]) => {
        if (pptRes.status === "fulfilled") setExisting(pptRes.value);
        if (dashRes.status === "fulfilled" && dashRes.value?.team) {
          setIsRosterLocked(Boolean(dashRes.value.team.isRosterLocked));
          setTeamName(dashRes.value.team.name || "");
        }
      }
    );
  }, []);

  const validateFile = (selectedFile) => {
    if (!selectedFile) {
      return "Please select a presentation file (.pdf, .ppt, or .pptx).";
    }
    const lower = selectedFile.name.toLowerCase();
    const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!hasAllowedExt) {
      return "Unsupported file format. Only .pdf, .ppt, or .pptx files are accepted.";
    }
    if (selectedFile.size <= 0) {
      return "The selected file is empty. Please choose a valid presentation.";
    }
    if (selectedFile.size > UPLOAD_LIMITS.MAX_PPT_BYTES) {
      return `File size is ${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB—maximum allowed size is ${MAX_PPT_MB} MB.`;
    }
    return "";
  };

  const executeUploadAndSubmit = async () => {
    setFileError("");
    setSubmitting(true);
    setProgress(5);
    setStageLabel("Uploading...");
    try {
      const uploaded = await uploadPptFile(file, {
        onProgress: (pct) => {
          setProgress(Math.min(pct, 90));
          setStageLabel(`Uploading (${pct}%)...`);
        },
      });
      setProgress(95);
      setStageLabel("Verifying slide count...");
      const saved = await api.post("/submissions/ppt", {
        fileUrl: uploaded.url,
        fileAssetId: uploaded.assetId || undefined,
        fileName: file.name,
        mimeType: file.type || undefined,
        fileSizeBytes: file.size,
      });
      const verifiedPages = saved?.pageCount ?? saved?.declaredPageCount;
      const fileTypeLabel = file.name.toLowerCase().endsWith(".pdf") ? "PDF" : "PPT";
      setProgress(100);
      navigate("/dashboard", {
        replace: true,
        state: {
          pptSubmitted: {
            fileTypeLabel,
            fileName: saved?.fileName || file.name,
            pageCount: verifiedPages,
          },
        },
      });
    } catch (err) {
      const msg = err.message || "PPT submission failed.";
      setFileError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
      setStageLabel("");
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errMsg = validateFile(file);
    if (errMsg) {
      setFileError(errMsg);
      return;
    }
    if (!isRosterLocked) {
      setLockAckChecked(false);
      setLockPopupOpen(true);
      return;
    }
    void executeUploadAndSubmit();
  };

  const existingPages = existing?.pageCount ?? existing?.declaredPageCount;

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-ink pt-24 pb-20">
        <Container className="max-w-2xl">
          <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-chalk">
            <ArrowLeft className="size-3.5" /> Back to Dashboard
          </Link>
          <h1 className="mt-3 font-display text-3xl text-chalk">First Round PPT Submission</h1>
          <p className="mt-2 text-sm text-muted">
            Formats: <strong className="text-chalk">.pdf, .ppt, .pptx</strong> · Max size:{" "}
            <strong className="text-chalk">{MAX_PPT_MB} MB</strong> · Max pages:{" "}
            <strong className="text-chalk">{UPLOAD_LIMITS.MAX_PPT_PAGES}</strong>. No fixed template or naming format—mention your theme inside the PPT.
          </p>

          {existing?.fileUrl && (
            <div className="mt-6 flex items-center justify-between rounded-sm border border-emerald-500/40 bg-emerald-950/25 p-4 text-sm">
              <div className="flex items-center gap-2.5 text-emerald-200">
                <CircleCheck className="size-5 shrink-0" />
                <div>
                  <p className="font-medium">{existing.fileName || "Submitted Presentation"}</p>
                  {existingPages ? (
                    <p className="text-xs text-emerald-300/80">
                      Verified pages: {existingPages}
                    </p>
                  ) : null}
                </div>
              </div>
              <a href={existing.fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-tape hover:underline">
                Open File <ExternalLink className="size-3.5" />
              </a>
            </div>
          )}

          <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-5 rounded-sm border border-[#c8b183]/25 bg-board p-6">
            <div>
              <label className="mb-1.5 block text-xs uppercase text-muted">
                Presentation File (.pdf, .ppt, .pptx · Max {MAX_PPT_MB} MB) *
              </label>
              <label className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-sm border border-dashed ${inputBorderClass(Boolean(fileError))} bg-ink px-4 py-8 text-center text-sm text-chalk`}>
                <FileUp className="size-6 text-tape" />
                <span>{file ? `${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB)` : "Click to choose presentation file"}</span>
                <input
                  type="file"
                  accept=".pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setFile(f);
                    setFileError(f ? validateFile(f) : "");
                  }}
                  className="hidden"
                />
              </label>
              <FieldError message={fileError} />
            </div>

            {submitting && (
              <div className="space-y-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-ink">
                  <div className="h-full bg-evidence transition-all" style={{ width: `${progress}%` }} />
                </div>
                <p className="text-center text-xs text-muted">{stageLabel}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || Boolean(fileError)}
              className={buttonClasses("primary", "w-full text-xs disabled:opacity-60")}
            >
              {submitting ? stageLabel || `Uploading (${progress}%)...` : existing?.fileUrl ? "Replace PPT Submission" : "Upload & Submit PPT"}
            </button>
          </form>
        </Container>
      </main>

      <Modal
        open={lockPopupOpen}
        onClose={() => !submitting && setLockPopupOpen(false)}
        title="Permanently Lock Team & Submit PPT?"
      >
        <div className="space-y-4 text-sm text-chalk/85">
          <div className="flex items-start gap-2.5 rounded-sm border border-evidence/50 bg-[#240b0d] p-3.5 text-xs text-chalk">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-evidence-glow" />
            <p>
              <strong>Warning:</strong> Submitting your PPT will <strong>permanently lock your team</strong>
              {teamName ? ` ("${teamName}")` : ""}. Once locked, you <strong>cannot add or remove any team member</strong>.
            </p>
          </div>
          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-chalk">
            <input
              type="checkbox"
              checked={lockAckChecked}
              onChange={(e) => setLockAckChecked(e.target.checked)}
              className="mt-0.5 accent-evidence"
            />
            <span>
              I understand that submitting this PPT will permanently lock our team and we will not be able to add or remove any team member.
            </span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setLockPopupOpen(false)}
              className={buttonClasses("ghost", "text-xs")}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!lockAckChecked || submitting}
              onClick={() => {
                setLockPopupOpen(false);
                void executeUploadAndSubmit();
              }}
              className={buttonClasses("primary", "gap-1.5 text-xs disabled:opacity-50")}
            >
              <Lock className="size-3.5" /> Lock Team &amp; Submit PPT
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
