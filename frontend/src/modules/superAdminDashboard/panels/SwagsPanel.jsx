import { useEffect, useState } from "react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { useBootstrap } from "@/context/BootstrapContext";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function SwagsPanel() {
  const { refresh } = useBootstrap();
  const [items, setItems] = useState([]);
  const [name, setName] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (action) => {
    setBusy(true);
    setError("");
    try {
      await action?.();
      setItems(await api.get("/superadmin/swags"));
      if (action) await refresh();
    } catch (err) {
      setError(err.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    run();
  }, []);

  const add = (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!name.trim() || !file) return setError("Enter a name and choose an image.");
    run(async () => {
      const { url } = await uploadImageWebP(file, { scope: "superadmin", purpose: "swag_image" });
      await api.post("/superadmin/swags", { name: name.trim(), imageUrl: url });
      setName("");
      setFile(null);
      form.reset();
    });
  };

  return (
    <div className="max-w-3xl">
      <h2 className="font-display text-2xl">Swags</h2>
      <form onSubmit={add} className="mt-5 flex flex-wrap items-center gap-3">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          placeholder="Swag name"
          aria-label="Swag name"
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm"
        />
        <input type="file" accept="image/*" aria-label="Swag image" onChange={(e) => setFile(e.target.files[0] || null)} className="text-xs text-muted" />
        <button type="submit" disabled={busy} className={buttonClasses("primary", "px-4 py-2 text-xs")}>
          {busy ? "Working…" : "Add swag"}
        </button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-evidence-glow">{error}</p>}
      {items.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No swags yet. The website shows “Coming soon”.</p>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
          {items.map((s) => (
            <li key={s.id} className="border border-chalk/10 bg-board p-3">
              <img src={s.imageUrl} alt="" className="aspect-square w-full object-cover" />
              <p className="mt-2 truncate text-sm">{s.name}</p>
              <button
                type="button"
                disabled={busy}
                onClick={() => window.confirm(`Delete ${s.name}?`) && run(() => api.delete(`/superadmin/swags/${s.id}`))}
                className="mt-1 text-xs text-evidence-glow"
              >
                Delete swag
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
