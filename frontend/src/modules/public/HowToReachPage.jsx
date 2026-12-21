import Navbar from "@/components/layout/Navbar";
import Footer from "@/sections/Footer";
import HowToReachSection from "@/sections/HowToReach";

export default function HowToReachPage() {
  return (
    <>
      <Navbar />
      <main><HowToReachSection standalone /></main>
      <Footer />
    </>
  );
}
