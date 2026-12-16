export function IeeeLogo({ className = "h-16 w-auto" }) {
  return (
    <svg
      viewBox="0 0 220 76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Classic IEEE diamond + lightning/kite emblem */}
      <g transform="translate(8, 8)">
        <polygon
          points="30,2 58,30 30,58 2,30"
          stroke="#c8b183"
          strokeWidth="2.2"
          fill="rgba(47, 116, 181, 0.16)"
        />
        <polygon
          points="30,10 50,30 30,50 10,30"
          stroke="#ece3d6"
          strokeWidth="1.2"
          strokeOpacity="0.55"
        />
        <line x1="30" y1="6" x2="30" y2="54" stroke="#c8b183" strokeWidth="1.5" />
        <line x1="12" y1="30" x2="48" y2="30" stroke="#c8b183" strokeWidth="1.5" />
        <circle cx="30" cy="30" r="4.5" fill="#d51e2a" />
      </g>
      <text
        x="78"
        y="37"
        fill="#ece3d6"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="700"
        fontSize="26"
        letterSpacing="2.5"
      >
        IEEE
      </text>
      <text
        x="79"
        y="55"
        fill="#c8b183"
        fontFamily="'Special Elite', 'Courier New', monospace"
        fontSize="11.5"
        letterSpacing="3.2"
      >
        GCETTB CHAPTER
      </text>
    </svg>
  );
}

export function GdgLogo({ className = "h-16 w-auto" }) {
  return (
    <svg
      viewBox="0 0 220 76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* GDG interlocking chevron brackets */}
      <g transform="translate(6, 14)">
        <path
          d="M24 6 L8 24 L24 42"
          stroke="#ea4335"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M24 6 L16 15"
          stroke="#4285f4"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          d="M36 6 L52 24 L36 42"
          stroke="#34a853"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M44 15 L52 24"
          stroke="#fbbc04"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
      </g>
      <text
        x="74"
        y="37"
        fill="#ece3d6"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="700"
        fontSize="26"
        letterSpacing="2.5"
      >
        GDG
      </text>
      <text
        x="75"
        y="55"
        fill="#c8b183"
        fontFamily="'Special Elite', 'Courier New', monospace"
        fontSize="11.5"
        letterSpacing="3.2"
      >
        GCETTB CHAPTER
      </text>
    </svg>
  );
}