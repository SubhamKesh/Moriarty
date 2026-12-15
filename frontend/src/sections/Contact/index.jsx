import { useState } from "react";
import { Send } from "lucide-react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function ContactSection() {
  const toast = useToast();
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      toast.error("Please fill in your name, email, and message.");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/public/contact", form, { skipAuthRedirect: true });
      toast.success("Message dispatched! The organising team will reply via email.");
      setForm({ name: "", email: "", subject: "", message: "" });
    } catch (err) {
      toast.error(err.message || "Could not send message. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="bg-ink py-24">
      <Container>
        <SectionHeading
          eyebrow="Send a Dispatch"
          title="Contact Us"
          subtitle="Have a question about tracks, teams, or sponsorships? Drop us a message below."
        />

        <form
          onSubmit={onSubmit}
          className="mx-auto max-w-2xl space-y-4 rounded-sm border border-[#c8b183]/25 bg-board/80 p-6 md:p-8"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                Your Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 text-sm text-chalk focus:border-tape focus:outline-none"
                placeholder="Sherlock Holmes"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 text-sm text-chalk focus:border-tape focus:outline-none"
                placeholder="you@example.com"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
              Subject
            </label>
            <input
              type="text"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 text-sm text-chalk focus:border-tape focus:outline-none"
              placeholder="Registration / Sponsorship / General query"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
              Message *
            </label>
            <textarea
              required
              rows={4}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 text-sm text-chalk focus:border-tape focus:outline-none"
              placeholder="Write your question here..."
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={buttonClasses("primary", "w-full gap-2 disabled:opacity-60")}
          >
            <Send className="size-4" aria-hidden="true" />
            {submitting ? "Sending..." : "Send Message"}
          </button>
        </form>
      </Container>
    </section>
  );
}
