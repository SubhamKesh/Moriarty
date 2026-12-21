import { Link } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/sections/Footer";
import Container from "@/components/ui/Container";

export default function NotFoundPage() {
  return (
    <>
      <Navbar />
      <main className="flex min-h-screen items-center bg-ink pt-24 pb-20 text-chalk">
        <Container className="max-w-xl text-center">
          <p className="font-display text-xs uppercase tracking-[0.28em] text-[#c8b183]">
            Case File 404 · Missing Dossier
          </p>
          <h1 className="mt-3 font-serif text-4xl font-bold text-[#f3ead8] md:text-5xl">
            Page Not Found
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            The page you requested does not exist on MORIARTY 2K27. Return to the main dossier or head straight to registration.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="rounded-sm border border-[#c8b183] bg-[#7a1118] px-5 py-2.5 font-display text-xs uppercase tracking-[0.2em] text-[#f3ead8] transition hover:bg-[#9c1721]"
            >
              Back to Home
            </Link>
            <Link
              to="/register"
              className="rounded-sm border border-[#c8b183]/35 bg-board px-5 py-2.5 font-display text-xs uppercase tracking-[0.2em] text-[#c8b183] transition hover:border-[#c8b183]"
            >
              Register Now
            </Link>
          </div>
        </Container>
      </main>
      <Footer />
    </>
  );
}
