import Navbar from "@/components/layout/Navbar";
import Hero from "@/sections/Hero";
import About from "@/sections/About";
import Theme from "@/sections/Theme";
import Timeline from "@/sections/Timeline";
import Prizes from "@/sections/Prizes";
import Registration from "@/sections/Registration";
import Sponsors from "@/sections/Sponsors";
import FAQ from "@/sections/FAQ";
import Organisers from "@/sections/Organisers";
import Footer from "@/sections/Footer";

// Section ids must match the Navbar links.
export default function Landing() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <About />
        <Theme />
        <Timeline />
        <Prizes />
        <Registration />
        <Sponsors />
        <Organisers />
        <FAQ />
      </main>
      <Footer />
    </>
  );
}