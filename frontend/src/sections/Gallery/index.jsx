import { useState } from "react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import Modal from "@/components/ui/Modal";
import { useBootstrap } from "@/context/BootstrapContext";

export default function GallerySection() {
  const { gallery } = useBootstrap();
  const [selected, setSelected] = useState(null);

  if (!gallery || gallery.length === 0) return null;

  return (
    <section id="gallery" className="bg-board py-24">
      <Container>
        <SectionHeading
          eyebrow="Evidence Locker"
          title="Event Gallery"
          subtitle="Moments captured from past editions and campus build nights."
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {gallery.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item)}
              className="group relative overflow-hidden rounded-sm border border-[#c8b183]/20 bg-ink text-left focus-visible:outline-2 focus-visible:outline-tape"
            >
              <img
                src={item.imageUrl || item.image_url || item.url}
                alt={item.caption || "Event photo"}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-105"
              />
              {item.caption && (
                <div className="bg-ink/90 px-4 py-2.5 text-xs text-muted group-hover:text-chalk">
                  {item.caption}
                </div>
              )}
            </button>
          ))}
        </div>
      </Container>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.caption || "Event Photo"}
        maxWidth="max-w-3xl"
      >
        {selected && (
          <img
            src={selected.imageUrl || selected.image_url || selected.url}
            alt={selected.caption || "Event photo"}
            className="max-h-[70vh] w-full rounded-sm object-contain"
          />
        )}
      </Modal>
    </section>
  );
}
