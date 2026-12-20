import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { site } from "@/data/site";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import "./Registration.css";

// true while the stage is on screen, false once it has been scrolled away, so the reveal can play and rewind
function useInView(ref) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), {
      // only counts as "in view" once it is inside the middle part of the screen
      rootMargin: "-20% 0px -20% 0px",
      threshold: 0,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return inView;
}

function Registration() {
  const stageRef = useRef(null);
  const on = useInView(stageRef);
  const label = (
    <>
      Register now <span aria-hidden="true">↗</span>
    </>
  );
  // the button: a blurry real label, plus a decorative layer holding the magnifying glass and its sharp, enlarged copy of the label
  const content = (
    <>
      <span className="reg-label">{label}</span>
      <span className="reg-scan" aria-hidden="true">
        <span className="reg-sharp">
          <span className="reg-sharp-in">
            <span className="reg-label">{label}</span>
          </span>
        </span>
        <span className="reg-lens">
          <span className="reg-handle" />
        </span>
      </span>
    </>
  );
  return (
    <section id="register" className="bg-board py-20 md:py-28">
      <Container className="text-center">
        <SectionHeading
          title="Join the investigation"
          subtitle="Registrations are open. Grab your spot."
        />
        <div ref={stageRef} className={`reg-stage${on ? " is-on" : ""}`}>
          <div className="reg-glow" aria-hidden="true" />
          {site.registerUrl ? (
            <a
              href={site.registerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="reg-button"
            >
              {content}
            </a>
          ) : (
            <Link to="/register" className="reg-button">
              {content}
            </Link>
          )}
        </div>
      </Container>
    </section>
  );
}
export {
  Registration as default
};