import type { ReactElement } from "react";

// Chess-piece silhouettes (48 x 48 viewBox, fill = currentColor). Inline paths instead of Unicode
// glyphs: the glyphs turn into coloured emoji on some phones and depend on the installed fonts.
export const PIECE_PATHS = {
  pawn:
    "M24 6a6 6 0 0 1 3.4 10.9c2.6 1.6 4.2 4.4 4.6 7.6H16c.4-3.2 2-6 4.6-7.6A6 6 0 0 1 24 6zM15 25h18l-2 5c3 2.4 4.6 5.8 4.6 9.2V41H12.4v-1.8c0-3.4 1.6-6.8 4.6-9.2zM10 41h28v4H10z",
  rook:
    "M11 6h6v4h4V6h6v4h4V6h6v11l-5 4v13l5 5v3H11v-3l5-5V21l-5-4zM9 41h30v4H9z",
  bishop:
    "M24 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM24 11c6 3 10 8 10 14 0 3-1.2 5.4-3.2 7.2H17.2C15.2 30.4 14 28 14 25c0-6 4-11 10-14zM20 21v3h-3v3h3v3h3v-3h3v-3h-3v-3zM15 33h18l1 4H14zM11 38h26v7H11z",
  queen:
    "M24 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM8 10a2.6 2.6 0 1 1 0 5.2A2.6 2.6 0 0 1 8 10zM40 10a2.6 2.6 0 1 1 0 5.2A2.6 2.6 0 0 1 40 10zM16 6a2.6 2.6 0 1 1 0 5.2A2.6 2.6 0 0 1 16 6zM32 6a2.6 2.6 0 1 1 0 5.2A2.6 2.6 0 0 1 32 6zM24 12l5 10 3-10 4 14-3 9H15l-3-9 4-14 3 10zM13 36h22l1 4H12zM10 41h28v4H10z",
  king:
    "M22 2h4v5h5v4h-5v4h-4v-4h-5V7h5zM24 17c8 0 13 5 13 11 0 3-1 5.4-3 7H14c-2-1.6-3-4-3-7 0-6 5-11 13-11zM13 36h22l1 4H12zM10 41h28v4H10z",
  knight:
    "M12 45v-4c0-5 3-8 5-11-3 1-5 3-7 6l-4-3c3-6 7-12 11-17l-1-5 5 2c2-3 5-5 9-5 9 0 16 8 16 20 0 6-1 11-1 17zM21 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
} as const;

export type PieceName = keyof typeof PIECE_PATHS;

export function Piece({ name, className }: { name: PieceName; className?: string }): ReactElement {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="currentColor"
      fillRule="evenodd"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PIECE_PATHS[name]} />
    </svg>
  );
}
