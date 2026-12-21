import { useEffect, useMemo, useState } from "react";
import { Play } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/sections/Footer";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import Modal from "@/components/ui/Modal";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { parseYouTubeUrl } from "@/lib/youtube";

export default function GalleryPage() {
  const { gallery: fallbackGallery } = useBootstrap();
  const [items, setItems] = useState(fallbackGallery || []);
  const [filter, setFilter] = useState("ALL"); // ALL | PHOTO | VIDEO
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    api
      .get("/public/gallery", { skipAuthRedirect: true })
      .then((res) => {
        const list = res?.items || (Array.isArray(res) ? res : []);
        if (list.length > 0) setItems(list);
      })
      .catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const type = String(item.mediaType || (item.youtubeUrl ? "VIDEO" : "PHOTO")).toUpperCase();
      return filter === "ALL" || type === filter;
    });
  }, [items, filter]);

  const selectedYt = selected?.youtubeUrl ? parseYouTubeUrl(selected.youtubeUrl) : null;

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-ink pt-28 pb-20">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Evidence Locker"
            title="Event Gallery"
            subtitle="Photos and highlight videos from Moriarty Hackathon."
          />

          <div className="mb-8 flex justify-center gap-2">
            {[
              { key: "ALL", label: "All" },
              { key: "PHOTO", label: "Photos" },
              { key: "VIDEO", label: "Videos" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-sm border px-4 py-1.5 font-display text-xs transition ${
                  filter === tab.key
                    ? "border-evidence bg-evidence text-chalk"
                    : "border-chalk/15 bg-board text-muted hover:text-chalk"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-sm border border-chalk/10 bg-board p-12 text-center text-sm text-muted">
              No gallery posts uploaded yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((item) => {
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
                    className="group overflow-hidden rounded-sm border border-[#c8b183]/20 bg-board text-left transition hover:border-tape/60 focus-visible:outline-2 focus-visible:outline-tape"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-ink">
                      {thumb && (
                        <img
                          src={thumb}
                          alt={item.title || item.caption || "Gallery item"}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      )}
                      {isVideo && (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                          <span className="grid size-12 place-items-center rounded-full bg-evidence text-chalk shadow-lg transition group-hover:scale-110">
                            <Play className="ml-0.5 size-5 fill-current" />
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="p-4">
                      {item.title && (
                        <p className="font-display text-base text-chalk">{item.title}</p>
                      )}
                      {item.caption && (
                        <p className="mt-1 line-clamp-2 text-xs text-muted">{item.caption}</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Container>
      </main>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || selected?.caption || "Gallery Item"}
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
            {selected.caption && <p className="text-sm text-muted">{selected.caption}</p>}
          </div>
        )}
      </Modal>

      <Footer />
    </>
  );
}
