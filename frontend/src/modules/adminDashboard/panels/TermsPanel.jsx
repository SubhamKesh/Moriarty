import { useEffect, useState } from "react";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function TermsPanel() {
  const toast = useToast();
  const [bodyText, setBodyText] = useState("");
  const [version, setVersion] = useState("1.0");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get("/public/terms")
      .then((res) => {
        if (res?.bodyText) setBodyText(res.bodyText);
        if (res?.version) setVersion(res.version);
      })
      .catch(() => {});
  }, []);

  const handlePublish = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put("/admin/terms", { bodyText, version });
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
      <input
        placeholder="Version (e.g. 1.1)"
        value={version}
        onChange={(e) => setVersion(e.target.value)}
        className="w-40 rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
      />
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
