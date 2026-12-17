import { useEffect, useState } from "react";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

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
        Separate paragraphs with a blank line (plain text; rendered safely as paragraphs on /terms).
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
      <textarea
        rows={12}
        required
        value={bodyText}
        onChange={(e) => setBodyText(e.target.value)}
        className="w-full rounded-sm border border-chalk/20 bg-ink p-4 text-sm text-chalk"
      />
      <button type="submit" disabled={saving} className={buttonClasses("primary", "text-xs")}>
        {saving ? "Publishing..." : "Publish Terms"}
      </button>
    </form>
  );
}
