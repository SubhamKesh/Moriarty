import { useEffect, useState } from "react";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import RichContentEditor from "@/components/ui/RichContentEditor";
import { stripHtmlToText } from "@/lib/richContent";

export default function TermsPanel() {
  const toast = useToast();
  const [title, setTitle] = useState("Terms & Conditions");
  const [docVersion, setDocVersion] = useState("1.0");
  const [bodyText, setBodyText] = useState("");
  const [lockVersion, setLockVersion] = useState(1);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get("/admin/terms")
      .then((res) => {
        if (!res) return;
        if (res.title) setTitle(res.title);
        if (res.docVersion) setDocVersion(res.docVersion);
        if (res.bodyText !== undefined) setBodyText(res.bodyText || "");
        if (Number.isInteger(res.version)) setLockVersion(res.version);
      })
      .catch((err) => {
        toast.error(err.message || "Could not load terms.");
      });
  }, [toast]);

  const handlePublish = async (e) => {
    e.preventDefault();
    if (!stripHtmlToText(bodyText)) {
      return toast.error("Please enter Terms & Conditions content.");
    }
    setSaving(true);
    try {
      const res = await api.put("/admin/terms", {
        title: title.trim() || "Terms & Conditions",
        docVersion: docVersion.trim() || "1.0",
        bodyText,
        version: lockVersion,
      });
      if (Number.isInteger(res?.version)) setLockVersion(res.version);
      toast.success("Terms & Conditions published.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handlePublish} className="space-y-4">
      <h2 className="font-display text-2xl text-chalk">Terms & Conditions</h2>
      <p className="text-xs text-muted">
        Format your Terms & Conditions visually (headings, fonts, colors, lists) or toggle Raw HTML. Rendered safely on /terms.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          placeholder="Document Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
        />
        <input
          placeholder="Version Label (e.g. 1.1)"
          value={docVersion}
          onChange={(e) => setDocVersion(e.target.value)}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
        />
      </div>
      <RichContentEditor
        label="Terms & Conditions Body"
        required
        value={bodyText}
        onChange={setBodyText}
        placeholder="Write your Terms & Conditions using the toolbar or switch to Raw HTML..."
        minHeight={260}
        defaultPreview
        splitPreview
        previewTitle="Live /terms Preview"
      />
      <button type="submit" disabled={saving} className={buttonClasses("primary", "text-xs")}>
        {saving ? "Publishing..." : "Publish Terms"}
      </button>
    </form>
  );
}
