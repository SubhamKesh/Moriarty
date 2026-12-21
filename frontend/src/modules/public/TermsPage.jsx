import { useEffect, useState } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/sections/Footer";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { api } from "@/lib/apiClient";
import { ParagraphText } from "@/lib/textFormat";

const FALLBACK_TERMS = `All participants must register with accurate personal and academic details. Teams may consist of 1 (solo) to 5 members within the same track (Hardware or Software).

Registration fees are non-refundable once verified. Payment verification takes approximately 1 week, and a confirmation email will be dispatched upon approval.

All PPT submissions must be original work, up to 15 MB (.pdf, .ppt, or .pptx) and up to 6 pages. Judges' decisions are final and binding.`;

export default function TermsPage() {
  const [terms, setTerms] = useState({ bodyText: FALLBACK_TERMS, version: "1.0", updatedAt: "" });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/public/terms", { skipAuthRedirect: true })
      .then((res) => {
        if (res?.bodyText || res?.body_text || res?.content) {
          setTerms({
            bodyText: res.bodyText || res.body_text || res.content,
            version: res.version || "1.0",
            updatedAt: res.updatedAt || res.updated_at || "",
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-ink pt-28 pb-20">
        <Container className="max-w-3xl">
          <SectionHeading
            as="h1"
            eyebrow={`Version ${terms.version}`}
            title="Terms & Conditions"
            subtitle={terms.updatedAt ? `Last updated: ${terms.updatedAt}` : "Official hackathon rules and participant agreement."}
          />
          <div className="rounded-sm border border-[#c8b183]/25 bg-board/80 p-6 text-sm text-chalk/85 md:p-8">
            {loading ? (
              <p className="font-display text-muted">Loading terms...</p>
            ) : (
              <ParagraphText text={terms.bodyText} />
            )}
          </div>
        </Container>
      </main>
      <Footer />
    </>
  );
}
