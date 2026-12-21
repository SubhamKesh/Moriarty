import Navbar from "@/components/layout/Navbar";
import Footer from "@/sections/Footer";
import NoticesSection from "@/sections/Notices";

export default function NoticesPage() {
  return (
    <>
      <Navbar />
      <main><NoticesSection standalone /></main>
      <Footer />
    </>
  );
}
