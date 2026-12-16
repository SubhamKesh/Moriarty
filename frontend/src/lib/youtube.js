export function parseYouTubeUrl(url = "") {
  const match = String(url).match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  if (!match) return null;
  const videoId = match[1];
  return {
    videoId,
    embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`,
    defaultThumb: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  };
}
