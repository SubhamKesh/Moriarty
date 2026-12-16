import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, FileUp, ExternalLink, CircleCheck } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import { FieldError, inputBorderClass } from "@/components/ui/FieldError";
import { api } from "@/lib/apiClient";
import { uploadPptFile } from "@/lib/cloudinaryUpload";
import { UPLOAD_LIMITS } from "@/lib/constants";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function SubmitPptPage() {
  const toast = useToast();
  const [existing, setExisting] = useState(null);
  const [file, setFile] = useState(null);
  const [declaredPageCount, setDeclaredPageCount] = useState("6");
  const [errors, setErrors] = useState({});
  const [progress, setProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get("/submissions/ppt")
      .then((res) => setExisting(res))
      .catch(() => {});
  }, []);

  const validateFile = (selectedFile) => {
    if (!selectedFile) return "Please select a presentation file (.pdf, .ppt, or .pptx).";
    const lower = selectedFile.name.toLowerCase();
    if (!lower.endsWith(".pdf") && !lower.endsWith(".ppt") && !lower.endsWith(".pptx")) {
      return "Unsupported file format. Only .pdf, .ppt, or .pptx files are accepted.";
    }
    if (selectedFile.size > UPLOAD_LIMITS.MAX_PPT_BYTES) {
      return `File is ${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB—maximum allowed size is 15 MB.`;
    }
    return "";
  };

  const validatePages = (val) => {
    const num = Number(val);
    if (!String(val).trim() || !Number.isInteger(num) || num < 1 || num > UPLOAD_LIMITS.MAX_PPT_PAGES) {
      return `Page count must be a whole number between 1 and ${UPLOAD_LIMITS.MAX_PPT_PAGES}.`;
    }
    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {
      file: validateFile(file),
      declaredPageCount: validatePages(declaredPageCount),
    };
    if (nextErrors.file || nextErrors.declaredPageCount) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    setProgress(5);
    try {
      const uploaded = await uploadPptFile(file, { declaredPageCount, onProgress: setProgress });
      const saved = await api.post("/submissions/ppt", {
        fileUrl: uploaded.url,
        fileName: file.name,
        fileSizeBytes: file.size,
        declaredPageCount: Number(declaredPageCount),
      });
      setExisting(saved || { fileUrl: uploaded.url, fileName: file.name, declaredPageCount });
      setFile(null);
      toast.success("PPT submitted successfully!");
    } catch (err) {
      toast.error(err.message || "PPT submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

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
            Accepted formats: <strong>.pdf, .ppt, .pptx</strong> · Max size: <strong>15 MB</strong> · Max pages:{" "}
            <strong>{UPLOAD_LIMITS.MAX_PPT_PAGES}</strong>. No fixed template or file-naming format is required—clearly state your chosen theme inside the PPT.
          </p>

          {existing?.fileUrl && (
            <div className="mt-6 flex items-center justify-between rounded-sm border border-emerald-500/40 bg-emerald-950/25 p-4 text-sm">
              <div className="flex items-center gap-2.5 text-emerald-200">
                <CircleCheck className="size-5 shrink-0" />
                <div>
                  <p className="font-medium">{existing.fileName || "Submitted Presentation"}</p>
                  <p className="text-xs text-emerald-300/80">Declared pages: {existing.declaredPageCount}</p>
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
                Presentation File (.pdf, .ppt, .pptx · Max 15 MB) *
              </label>
              <label className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-sm border border-dashed ${inputBorderClass(Boolean(errors.file))} bg-ink px-4 py-8 text-center text-sm text-chalk`}>
                <FileUp className="size-6 text-tape" />
                <span>{file ? `${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB)` : "Click to choose presentation file"}</span>
                <input
                  type="file"
                  accept=".pdf,.ppt,.pptx"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setFile(f);
                    setErrors((prev) => ({ ...prev, file: f ? validateFile(f) : "" }));
                  }}
                  className="hidden"
                />
              </label>
              <FieldError message={errors.file} />
            </div>

            <div>
              <label className="mb-1 block text-xs uppercase text-muted">
                Confirm Total Slide / Page Count (1 to 6) *
              </label>
              <input
                type="number"
                min={1}
                max={UPLOAD_LIMITS.MAX_PPT_PAGES}
                value={declaredPageCount}
                onChange={(e) => {
                  setDeclaredPageCount(e.target.value);
                  setErrors((prev) => ({ ...prev, declaredPageCount: "" }));
                }}
                className={`w-32 rounded-sm border ${inputBorderClass(Boolean(errors.declaredPageCount))} bg-ink px-3.5 py-2 text-sm text-chalk focus:outline-none`}
              />
              <FieldError message={errors.declaredPageCount} />
            </div>

            {submitting && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-ink">
                <div className="h-full bg-evidence transition-all" style={{ width: `${progress}%` }} />
              </div>
            )}

            <button type="submit" disabled={submitting} className={buttonClasses("primary", "w-full text-xs disabled:opacity-60")}>
              {submitting ? `Uploading (${progress}%)...` : existing?.fileUrl ? "Replace PPT Submission" : "Upload & Submit PPT"}
            </button>
          </form>
        </Container>
      </main>
    </>
  );
}
