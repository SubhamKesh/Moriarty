import { useState } from "react";
import { Send } from "lucide-react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { FieldError, inputBorderClass } from "@/components/ui/FieldError";
import { api } from "@/lib/apiClient";
import { validateEmail, validateRequired } from "@/lib/validation";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function ContactSection() {
  const toast = useToast();
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const update = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => (prev[field] ? { ...prev, [field]: "" } : prev));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {
      name: validateRequired(form.name, "Your name", 2),
      email: validateEmail(form.email),
      subject: validateRequired(form.subject, "Subject", 3),
      message: validateRequired(form.message, "Message", 10),
    };
    if (nextErrors.name || nextErrors.email || nextErrors.subject || nextErrors.message) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await api.post(
        "/public/inquiries",
        {
          senderName: form.name.trim(),
          senderEmail: form.email.trim(),
          subject: form.subject.trim(),
          message: form.message.trim(),
        },
        { skipAuthRedirect: true }
      );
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
          noValidate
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
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
                className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.name))} bg-ink px-3.5 py-2.5 text-sm text-chalk focus:outline-none`}
                placeholder="Sherlock Holmes"
              />
              <FieldError message={errors.name} />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                Email Address *
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.email))} bg-ink px-3.5 py-2.5 text-sm text-chalk focus:outline-none`}
                placeholder="you@example.com"
              />
              <FieldError message={errors.email} />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
              Subject *
            </label>
            <input
              type="text"
              value={form.subject}
              onChange={(e) => update("subject", e.target.value)}
              className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.subject))} bg-ink px-3.5 py-2.5 text-sm text-chalk focus:outline-none`}
              placeholder="Registration / Sponsorship / General query"
            />
            <FieldError message={errors.subject} />
          </div>

          <div>
            <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
              Message *
            </label>
            <textarea
              rows={4}
              value={form.message}
              onChange={(e) => update("message", e.target.value)}
              className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.message))} bg-ink px-3.5 py-2.5 text-sm text-chalk focus:outline-none`}
              placeholder="Write your question here (at least 10 characters)..."
            />
            <FieldError message={errors.message} />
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
