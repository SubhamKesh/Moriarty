import type { ReactNode, Ref } from "react";

type Props = {
  /** The element GSAP pins while the user scrolls. */
  stageRef: Ref<HTMLDivElement>;
  /** The window the camera looks through; its size drives the zoom maths. */
  viewportRef: Ref<HTMLDivElement>;
  /** Screen-space darkening at the edges. */
  vignette?: boolean;
  /** Warm lamp light in the lower-left corner of the screen. */
  lamp?: boolean;
  children: ReactNode;
};

/** A full-screen window onto the board. The board moves inside it; the window never does. */
export default function CameraViewport({
  stageRef,
  viewportRef,
  vignette,
  lamp,
  children,
}: Props) {
  const className = ["tl-stage", lamp && "tl-stage--lamp", vignette && "tl-stage--vignette"]
    .filter(Boolean)
    .join(" ");
  return (
    <div ref={stageRef} className={className}>
      <div ref={viewportRef} className="tl-viewport">
        {children}
      </div>
    </div>
  );
}
