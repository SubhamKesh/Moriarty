import Navbar from "@/components/layout/Navbar";
import Hero from "@/sections/Hero";
import About from "@/sections/About";
import Theme from "@/sections/Theme";
import NoticesSection from "@/sections/Notices";
import Timeline from "@/sections/Timeline";
import Prizes from "@/sections/Prizes";
import Swags from "@/sections/Swags";
import Registration from "@/sections/Registration";
import Sponsors from "@/sections/Sponsors";
import Collaborators from "@/sections/Collaborators";
import GallerySection from "@/sections/Gallery";
import Organisers from "@/sections/Organisers";
import HowToReachSection from "@/sections/HowToReach";
import ContactSection from "@/sections/Contact";
import Footer from "@/sections/Footer";
import { useBootstrap } from "@/context/BootstrapContext";

const SECTION_MAP = {
  hero: Hero,
  about: About,
  themes: Theme,
  notices: NoticesSection,
  timeline: Timeline,
  prizes: Prizes,
  swags: Swags,
  registration: Registration,
  sponsors: Sponsors,
  collaborators: Collaborators,
  gallery: GallerySection,
  organisers: Organisers,
  how_to_reach: HowToReachSection,
  contact: ContactSection,
};

export default function Landing() {
  const { siteSections, themes } = useBootstrap();
  const ordered = [...(siteSections || [])]
    .filter((s) => s.visible !== false)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  return (
    <>
      <Navbar />
      <main className="overflow-x-clip">
        {ordered.map((sec) => {
          const Component = SECTION_MAP[sec.key];
          if (!Component) return null;
          const props = sec.key === "themes" ? { themes } : {};
          return <Component key={sec.key} {...props} />;
        })}
      </main>
      <Footer />
    </>
  );
}
