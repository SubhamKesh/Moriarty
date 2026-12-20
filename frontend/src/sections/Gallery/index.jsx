import { useState } from "react";
import { Link } from "react-router-dom";
import { Play } from "lucide-react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import Modal from "@/components/ui/Modal";
import { useBootstrap } from "@/context/BootstrapContext";
import { parseYouTubeUrl } from "@/lib/youtube";
import { RichContent } from "@/lib/textFormat";
import { stripHtmlToText } from "@/lib/richContent";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function GallerySection() {
  const { gallery } = useBootstrap();
  const [selected, setSelected] = useState(null);

  if (!gallery || gallery.length === 0) return null;

  const selectedYt = selected?.youtubeUrl ? parseYouTubeUrl(selected.youtubeUrl) : null;

  return (
    <section id="gallery" className="overflow-x-clip bg-board py-24">
      <Container>
        <SectionHeading
          eyebrow="Evidence Locker"
          title="Event Gallery"
          subtitle="Photos and highlight videos captured from Moriarty Hackathon."
        />

        {gallery.length > 1 && (
          <p className="mb-3 text-right font-display text-[10px] uppercase tracking-[0.2em] text-[#c8b183]/70 sm:hidden">
            Swipe →
          </p>
        )}

        <div className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-5 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
          {gallery.slice(0, 6).map((item) => {
            const isVideo =
              String(item.mediaType || "").toUpperCase() === "VIDEO" || Boolean(item.youtubeUrl);
            const yt = isVideo ? parseYouTubeUrl(item.youtubeUrl) : null;
            const thumb =
              item.thumbnailUrl || item.imageUrl || item.image_url || item.url || yt?.defaultThumb || "";

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className="group relative w-[80vw] max-w-[320px] shrink-0 snap-center overflow-hidden rounded-sm border border-[#c8b183]/20 bg-ink text-left focus-visible:outline-2 focus-visible:outline-tape sm:w-auto sm:max-w-none"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  {thumb && (
                    <img
                      src={thumb}
                      alt={item.title || item.caption || "Event media"}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  )}
                  {isVideo && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                      <span className="grid size-11 place-items-center rounded-full bg-evidence text-chalk shadow-lg">
                        <Play className="ml-0.5 size-5 fill-current" />
                      </span>
                    </span>
                  )}
                </div>
                {(item.title || item.caption) && (
                  <div className="bg-ink/90 px-4 py-3">
                    {item.title && <p className="font-display text-sm text-chalk">{item.title}</p>}
                    {item.caption && <p className="mt-0.5 line-clamp-2 text-xs text-muted">{stripHtmlToText(item.caption)}</p>}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-10 text-center">
          <Link to="/gallery" className={buttonClasses("ghost", "text-xs")}>
            Open Full Gallery
          </Link>
        </div>
      </Container>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || selected?.caption || "Event Media"}
        maxWidth="max-w-3xl"
      >
        {selected && (
          <div className="space-y-3">
            {selectedYt ? (
              <div className="aspect-video w-full overflow-hidden rounded-sm bg-black">
                <iframe
                  src={selectedYt.embedUrl}
                  title={selected.title || "YouTube video"}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            ) : (
              <img
                src={selected.imageUrl || selected.image_url || selected.url}
                alt={selected.title || selected.caption || "Event photo"}
                className="max-h-[70vh] w-full rounded-sm object-contain"
              />
            )}
            {selected.caption && <RichContent text={selected.caption} className="text-sm text-muted" />}
          </div>
        )}
      </Modal>
    </section>
  );
}
