import { useCallback, useEffect, useState } from "react";
import { Plus, Trash } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import RichContentEditor from "@/components/ui/RichContentEditor";
import { stripHtmlToText } from "@/lib/richContent";

const EMPTY = { categoryId: "", question: "", answer: "" };

function toCategorySlug(label) {
  const slug = String(label || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  return slug.length >= 2 ? slug : `cat_${Date.now().toString(36)}`;
}

export default function FaqsPanel() {
  const toast = useToast();
  const { refresh } = useBootstrap();
  const [categories, setCategories] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    try {
      const [catRes, faqRes] = await Promise.all([
        api.get("/admin/faq-categories"),
        api.get("/admin/faqs"),
      ]);
      const catList = catRes?.items || (Array.isArray(catRes) ? catRes : []);
      setCategories(catList);
      setItems(faqRes?.items || (Array.isArray(faqRes) ? faqRes : []));
      setForm((prev) => {
        if (!prev.categoryId && catList.length > 0) {
          return { ...prev, categoryId: String(catList[0].id) };
        }
        return prev;
      });
    } catch (err) {
      toast.error(err.message);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddCategory = async (e) => {
    e.preventDefault();
    const label = newCategoryName.trim();
    if (!label) return;
    const id = toCategorySlug(label);
    try {
      const created = await api.post("/admin/faq-categories", {
        id,
        label,
        title: label,
        sortOrder: categories.length + 1,
      });
      toast.success(`Category "${label}" added.`);
      setNewCategoryName("");
      if (created?.id) {
        setForm((prev) => ({ ...prev, categoryId: String(created.id) }));
      }
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteCategory = async (id) => {
    try {
      await api.delete(`/admin/faq-categories/${encodeURIComponent(id)}`);
      toast.success("Category deleted.");
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.categoryId) {
      return toast.error("Please create and select an FAQ category first.");
    }
    if (!stripHtmlToText(form.answer)) {
      return toast.error("Please enter an answer.");
    }
    try {
      await api.post("/admin/faqs", {
        categoryId: String(form.categoryId).trim(),
        question: form.question.trim(),
        answer: form.answer.trim(),
      });
      toast.success("FAQ saved.");
      setForm((prev) => ({ ...EMPTY, categoryId: prev.categoryId }));
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteFaq = async (id) => {
    try {
      await api.delete(`/admin/faqs/${id}`);
      toast.success("FAQ deleted.");
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const categoryNameById = Object.fromEntries(
    categories.map((c) => [String(c.id), c.label || c.title || c.name || String(c.id)])
  );

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl text-chalk">FAQs & Categories (/faq)</h2>

      <div className="space-y-3 rounded-sm border border-chalk/15 bg-ink p-5">
        <p className="font-display text-xs uppercase text-tape">FAQ Categories</p>
        <form onSubmit={handleAddCategory} className="flex flex-wrap gap-2">
          <input
            required
            placeholder="New Category Name (e.g. Registration, Payments)"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            className="flex-1 min-w-[200px] rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />
          <button type="submit" className={buttonClasses("ghost", "gap-1 text-xs")}>
            <Plus className="size-3.5" /> Add Category
          </button>
        </form>
        {categories.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {categories.map((c) => (
              <span
                key={c.id}
                className="inline-flex items-center gap-1.5 rounded-sm border border-chalk/15 bg-board px-2.5 py-1 text-xs text-chalk"
              >
                {c.label || c.title || c.name || c.id}
                <button
                  type="button"
                  title="Delete category"
                  onClick={() => handleDeleteCategory(c.id)}
                  className="text-evidence-glow hover:opacity-80"
                >
                  <Trash className="size-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={handleAdd} className="space-y-3 rounded-sm border border-chalk/15 bg-ink p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <select
            required
            value={form.categoryId}
            onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          >
            <option value="">Select Category *</option>
            {categories.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.label || c.title || c.name || c.id}
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Question *"
            value={form.question}
            onChange={(e) => setForm({ ...form, question: e.target.value })}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />
        </div>
        <RichContentEditor
          label="Answer"
          required
          value={form.answer}
          onChange={(val) => setForm((prev) => ({ ...prev, answer: val }))}
          placeholder="Write the formatted FAQ answer or switch to Raw HTML..."
          minHeight={120}
          defaultPreview
          previewTitle="Live FAQ Answer Preview"
        />
        <button type="submit" className={buttonClasses("primary", "text-xs")}>
          Add FAQ
        </button>
      </form>

      <div className="space-y-2">
        {items.map((f) => (
          <div key={f.id} className="flex items-start justify-between gap-4 rounded-sm border border-chalk/15 bg-ink p-3.5">
            <div>
              <span className="font-display text-[10px] uppercase text-tape">
                {f.categoryLabel || f.categoryTitle || f.categoryName || f.category || categoryNameById[String(f.categoryId)] || "General"}
              </span>
              <p className="text-sm font-medium text-chalk">{f.question}</p>
            </div>
            <button
              type="button"
              onClick={() => handleDeleteFaq(f.id)}
              className="text-evidence-glow"
            >
              <Trash className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
