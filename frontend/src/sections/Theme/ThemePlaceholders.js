/*
  Modular dark-noir exhibit placeholder SVGs for Moriarty 2K27 Hackathon Themes.
  Used automatically inside the left-page Polaroid frame whenever a theme has no
  Superadmin Dashboard photoUrl (or if the remote image fails to load).
*/

function wrapExhibitSvg(ref, innerMarkup) {
  return `
    <svg viewBox="0 0 400 340" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <radialGradient id="g-${ref}" cx="50%" cy="46%" r="58%">
          <stop offset="0%" stop-color="#d51e2a" stop-opacity="0.3"/>
          <stop offset="70%" stop-color="#3c0c10" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#120d0e" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="400" height="340" fill="url(#g-${ref})"/>
      <g stroke="#d51e2a" stroke-opacity="0.14" stroke-width="1" fill="none">
        <line x1="20" y1="60" x2="380" y2="60"/>
        <line x1="20" y1="280" x2="380" y2="280"/>
        <line x1="60" y1="20" x2="60" y2="320"/>
        <line x1="340" y1="20" x2="340" y2="320"/>
        <rect x="26" y="26" width="348" height="288" stroke-dasharray="4 6"/>
      </g>
      ${innerMarkup}
    </svg>
  `;
}

const THEME_PLACEHOLDERS = {
  // --- TRACK 01: HARDWARE (15 Bespoke Exhibits) ---
  "MOR-PE-01": wrapExhibitSvg("MOR-PE-01", `
    <g stroke="#e8dfd0" stroke-width="2.4" fill="none" stroke-linejoin="round">
      <rect x="108" y="102" width="176" height="136" rx="14" fill="rgba(20,12,13,0.72)" stroke="#d51e2a" stroke-width="2.6"/>
      <rect x="284" y="146" width="18" height="48" rx="4" fill="#d51e2a" stroke="none"/>
      <polygon points="205,118 164,176 196,176 184,222 232,162 198,162" fill="#d51e2a" stroke="#e8dfd0" stroke-width="1.8"/>
      <path d="M52 170 H108 M302 170 H348" stroke-dasharray="5 4" stroke="#e8dfd0" stroke-opacity="0.65"/>
    </g>`),

  "MOR-RM-02": wrapExhibitSvg("MOR-RM-02", `
    <g stroke="#d51e2a" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <rect x="115" y="246" width="170" height="24" rx="5" fill="rgba(213,30,42,0.2)"/>
      <line x1="165" y1="246" x2="145" y2="164" stroke="#e8dfd0" stroke-width="7"/>
      <line x1="145" y1="164" x2="225" y2="108" stroke="#e8dfd0" stroke-width="6"/>
      <line x1="225" y1="108" x2="278" y2="138" stroke="#d51e2a" stroke-width="4.5"/>
      <circle cx="145" cy="164" r="14" fill="#181011" stroke="#d51e2a" stroke-width="3"/>
      <circle cx="225" cy="108" r="12" fill="#181011" stroke="#d51e2a" stroke-width="3"/>
      <path d="M278 138 L302 122 M278 138 L298 158" stroke="#e8dfd0" stroke-width="3"/>
      <circle cx="165" cy="246" r="10" fill="#d51e2a"/>
    </g>`),

  "MOR-ES-03": wrapExhibitSvg("MOR-ES-03", `
    <g stroke="#d51e2a" stroke-width="2.2" fill="none">
      <rect x="132" y="102" width="136" height="136" rx="10" fill="rgba(20,12,13,0.78)" stroke="#e8dfd0" stroke-width="2.6"/>
      <rect x="160" y="130" width="80" height="80" rx="5" fill="rgba(213,30,42,0.2)" stroke="#d51e2a"/>
      <circle cx="200" cy="170" r="16" stroke="#e8dfd0" stroke-dasharray="4 3"/>
      <path d="M156 102 V72 M186 102 V72 M214 102 V72 M244 102 V72 M156 238 V268 M186 238 V268 M214 238 V268 M244 238 V268"/>
      <path d="M132 128 H96 M132 156 H96 M132 184 H96 M132 212 H96 M268 128 H304 M268 156 H304 M268 184 H304 M268 212 H304"/>
    </g>`),

  "MOR-AT-04": wrapExhibitSvg("MOR-AT-04", `
    <g stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M84 248 Q200 220 316 248" stroke="#e8dfd0" stroke-width="2.5"/>
      <path d="M200 236 V112" stroke="#e8dfd0" stroke-width="3"/>
      <path d="M200 185 C160 180 144 148 154 128 C178 134 196 154 200 185 Z" fill="rgba(213,30,42,0.25)" stroke="#d51e2a" stroke-width="2.4"/>
      <path d="M200 158 C242 152 258 120 246 98 C220 106 204 126 200 158 Z" fill="rgba(213,30,42,0.25)" stroke="#d51e2a" stroke-width="2.4"/>
      <circle cx="200" cy="90" r="12" stroke="#e8dfd0" stroke-width="2"/>
      <path d="M168 82 A38 38 0 0 1 232 82 M150 68 A60 60 0 0 1 250 68" stroke="#d51e2a" stroke-width="2" stroke-dasharray="4 4"/>
    </g>`),

  "MOR-BA-05": wrapExhibitSvg("MOR-BA-05", `
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M200 256 C138 212 98 176 98 132 C98 98 126 78 154 78 C176 78 192 92 200 108 C208 92 224 78 246 78 C274 78 302 98 302 132 C302 176 262 212 200 256 Z" fill="rgba(213,30,42,0.18)" stroke="#d51e2a" stroke-width="2.8"/>
      <polyline points="72,168 140,168 160,126 184,206 206,144 224,168 328,168" stroke="#e8dfd0" stroke-width="3.2"/>
    </g>`),

  "MOR-RW-06": wrapExhibitSvg("MOR-RW-06", `
    <g fill="none" stroke-linecap="round">
      <circle cx="200" cy="170" r="96" stroke="#d51e2a" stroke-opacity="0.38" stroke-width="1.8" stroke-dasharray="6 5"/>
      <circle cx="200" cy="170" r="64" stroke="#d51e2a" stroke-opacity="0.58" stroke-width="1.8"/>
      <circle cx="200" cy="170" r="32" stroke="#e8dfd0" stroke-opacity="0.7" stroke-width="1.8"/>
      <line x1="200" y1="170" x2="274" y2="108" stroke="#e8dfd0" stroke-width="3"/>
      <path d="M200 170 L274 108 A96 96 0 0 1 296 170 Z" fill="rgba(213,30,42,0.22)" stroke="none"/>
      <circle cx="200" cy="170" r="6" fill="#d51e2a"/>
      <circle cx="246" cy="142" r="4.5" fill="#e8dfd0"/>
    </g>`),

  "MOR-SI-07": wrapExhibitSvg("MOR-SI-07", `
    <g fill="none" stroke-linejoin="round">
      <path d="M68 238 H332" stroke="#e8dfd0" stroke-width="3"/>
      <path d="M114 238 V116 M286 238 V116" stroke="#e8dfd0" stroke-width="4"/>
      <path d="M68 214 Q114 134 200 186 Q286 134 332 214" stroke="#d51e2a" stroke-width="2.8"/>
      <path d="M148 164 V238 M174 176 V238 M200 186 V238 M226 176 V238 M252 164 V238" stroke="#e8dfd0" stroke-opacity="0.55" stroke-width="1.6"/>
      <polygon points="200,72 228,118 172,118" fill="rgba(213,30,42,0.28)" stroke="#d51e2a" stroke-width="2.4"/>
      <line x1="200" y1="88" x2="200" y2="104" stroke="#e8dfd0" stroke-width="2.4"/>
      <circle cx="200" cy="111" r="2" fill="#e8dfd0"/>
    </g>`),

  "MOR-AD-08": wrapExhibitSvg("MOR-AD-08", `
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <line x1="112" y1="120" x2="288" y2="220" stroke="#e8dfd0" stroke-width="4"/>
      <line x1="288" y1="120" x2="112" y2="220" stroke="#e8dfd0" stroke-width="4"/>
      <rect x="170" y="144" width="60" height="52" rx="10" fill="#181011" stroke="#d51e2a" stroke-width="3"/>
      <circle cx="200" cy="170" r="10" fill="#d51e2a"/>
      <circle cx="112" cy="120" r="32" stroke="#d51e2a" stroke-width="2.4" stroke-dasharray="10 6"/>
      <circle cx="288" cy="120" r="32" stroke="#d51e2a" stroke-width="2.4" stroke-dasharray="10 6"/>
      <circle cx="112" cy="220" r="32" stroke="#d51e2a" stroke-width="2.4" stroke-dasharray="10 6"/>
      <circle cx="288" cy="220" r="32" stroke="#d51e2a" stroke-width="2.4" stroke-dasharray="10 6"/>
    </g>`),

  "MOR-AS-09": wrapExhibitSvg("MOR-AS-09", `
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="M92 204 L116 146 H266 L306 184 V216 H92 Z" fill="rgba(213,30,42,0.18)" stroke="#e8dfd0" stroke-width="2.8"/>
      <circle cx="144" cy="218" r="22" fill="#160f10" stroke="#d51e2a" stroke-width="3.2"/>
      <circle cx="258" cy="218" r="22" fill="#160f10" stroke="#d51e2a" stroke-width="3.2"/>
      <path d="M160 112 A54 54 0 0 1 240 112 M140 94 A78 78 0 0 1 260 94" stroke="#d51e2a" stroke-width="2.4" stroke-dasharray="5 4"/>
      <line x1="64" y1="242" x2="336" y2="242" stroke="#e8dfd0" stroke-opacity="0.45" stroke-width="2"/>
    </g>`),

  "MOR-EC-10": wrapExhibitSvg("MOR-EC-10", `
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="M200 76 C200 76 132 162 132 206 A68 68 0 0 0 268 206 C268 162 200 76 200 76 Z" fill="rgba(213,30,42,0.18)" stroke="#d51e2a" stroke-width="3"/>
      <path d="M156 212 Q178 194 200 212 T244 212" stroke="#e8dfd0" stroke-width="2.6"/>
      <path d="M168 232 Q188 220 208 232 T236 232" stroke="#e8dfd0" stroke-opacity="0.65" stroke-width="2"/>
      <circle cx="200" cy="170" r="14" stroke="#e8dfd0" stroke-width="2" stroke-dasharray="3 3"/>
    </g>`),

  "MOR-AA-11": wrapExhibitSvg("MOR-AA-11", `
    <g fill="none" stroke-linecap="round">
      <line x1="62" y1="170" x2="338" y2="170" stroke="#e8dfd0" stroke-opacity="0.3" stroke-width="1.5"/>
      <path d="M68 170 L94 170 L108 134 L126 212 L146 96 L168 248 L192 78 L216 254 L238 106 L258 218 L276 142 L292 184 L308 170 L332 170" stroke="#d51e2a" stroke-width="3.2" stroke-linejoin="round"/>
      <circle cx="192" cy="78" r="4" fill="#e8dfd0"/>
      <circle cx="216" cy="254" r="4" fill="#e8dfd0"/>
    </g>`),

  "MOR-VF-12": wrapExhibitSvg("MOR-VF-12", `
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <rect x="116" y="88" width="168" height="164" rx="8" fill="rgba(20,12,13,0.75)" stroke="#d51e2a" stroke-width="2.6"/>
      <g stroke="#e8dfd0" stroke-width="1.8" stroke-opacity="0.82">
        <rect x="136" y="108" width="36" height="36"/><rect x="182" y="108" width="36" height="36"/><rect x="228" y="108" width="36" height="36"/>
        <rect x="136" y="154" width="36" height="36"/><rect x="182" y="154" width="36" height="36" fill="rgba(213,30,42,0.35)" stroke="#d51e2a"/><rect x="228" y="154" width="36" height="36"/>
        <rect x="136" y="200" width="36" height="36"/><rect x="182" y="200" width="36" height="36"/><rect x="228" y="200" width="36" height="36"/>
      </g>
    </g>`),

  "MOR-SM-13": wrapExhibitSvg("MOR-SM-13", `
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="M98 92 H302 M148 92 V136 H252 V92" stroke="#e8dfd0" stroke-width="2.6"/>
      <polygon points="184,136 216,136 206,166 194,166" fill="#d51e2a" stroke="#e8dfd0" stroke-width="1.8"/>
      <polygon points="200,174 260,202 200,230 140,202" fill="rgba(213,30,42,0.24)" stroke="#d51e2a" stroke-width="2.4"/>
      <polygon points="140,202 200,230 200,264 140,236" stroke="#e8dfd0" stroke-width="2"/>
      <polygon points="260,202 200,230 200,264 260,236" stroke="#e8dfd0" stroke-width="2"/>
    </g>`),

  "MOR-MU-14": wrapExhibitSvg("MOR-MU-14", `
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M68 122 Q102 104 136 122 T204 122 T272 122 T332 122" stroke="#e8dfd0" stroke-width="2.4"/>
      <ellipse cx="200" cy="204" rx="76" ry="34" fill="rgba(213,30,42,0.22)" stroke="#d51e2a" stroke-width="2.8"/>
      <path d="M180 170 V148 H212 V170" stroke="#e8dfd0" stroke-width="2.6"/>
      <circle cx="242" cy="204" r="10" stroke="#e8dfd0" stroke-width="2.4"/>
      <circle cx="196" cy="204" r="8" stroke="#e8dfd0" stroke-width="2"/>
      <path d="M108 190 V218 M108 204 H124" stroke="#e8dfd0" stroke-width="3"/>
    </g>`),

  "MOR-CE-15": wrapExhibitSvg("MOR-CE-15", `
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <rect x="168" y="68" width="64" height="44" rx="6" stroke="#e8dfd0" stroke-opacity="0.6" stroke-width="2.2"/>
      <rect x="168" y="228" width="64" height="44" rx="6" stroke="#e8dfd0" stroke-opacity="0.6" stroke-width="2.2"/>
      <rect x="144" y="108" width="112" height="124" rx="22" fill="rgba(20,12,13,0.82)" stroke="#d51e2a" stroke-width="3"/>
      <circle cx="200" cy="170" r="34" stroke="#e8dfd0" stroke-width="2.2" stroke-dasharray="14 6"/>
      <polyline points="200,152 200,170 216,178" stroke="#d51e2a" stroke-width="3"/>
    </g>`),

  // --- TRACK 02: SOFTWARE (10 Bespoke Exhibits) ---
  "MOR-HE-01": wrapExhibitSvg("MOR-HE-01", `
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="200" cy="166" r="72" fill="rgba(213,30,42,0.16)" stroke="#d51e2a" stroke-width="2.6"/>
      <path d="M168 156 C168 134 186 122 200 122 C214 122 232 134 232 156 C232 174 218 182 214 198 H186 C182 182 168 174 168 156 Z" stroke="#e8dfd0" stroke-width="2.6"/>
      <line x1="188" y1="212" x2="212" y2="212" stroke="#e8dfd0" stroke-width="2.6"/>
      <circle cx="200" cy="156" r="8" fill="#d51e2a"/>
    </g>`),

  "MOR-CS-02": wrapExhibitSvg("MOR-CS-02", `
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="200" cy="170" r="78" fill="rgba(20,12,13,0.72)" stroke="#e8dfd0" stroke-width="2.4"/>
      <ellipse cx="200" cy="170" rx="38" ry="78" stroke="#d51e2a" stroke-opacity="0.65" stroke-width="1.8"/>
      <line x1="122" y1="170" x2="278" y2="170" stroke="#d51e2a" stroke-opacity="0.65" stroke-width="1.8"/>
      <path d="M166 210 C172 156 210 124 252 124 C244 172 214 206 166 210 Z" fill="rgba(213,30,42,0.28)" stroke="#e8dfd0" stroke-width="2.4"/>
    </g>`),

  "MOR-HB-03": wrapExhibitSvg("MOR-HB-03", `
    <g fill="none" stroke-linecap="round">
      <path d="M148 82 C252 120 252 220 148 258" stroke="#d51e2a" stroke-width="3.2"/>
      <path d="M252 82 C148 120 148 220 252 258" stroke="#e8dfd0" stroke-width="3.2"/>
      <line x1="166" y1="108" x2="234" y2="108" stroke="#e8dfd0" stroke-opacity="0.7" stroke-width="2"/>
      <line x1="182" y1="140" x2="218" y2="140" stroke="#d51e2a" stroke-width="2"/>
      <line x1="182" y1="200" x2="218" y2="200" stroke="#d51e2a" stroke-width="2"/>
      <line x1="166" y1="232" x2="234" y2="232" stroke="#e8dfd0" stroke-opacity="0.7" stroke-width="2"/>
    </g>`),

  "MOR-LK-04": wrapExhibitSvg("MOR-LK-04", `
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="M200 126 C168 108 122 108 92 122 V234 C122 220 168 220 200 238 C232 220 278 220 308 234 V122 C278 108 232 108 200 126 Z" fill="rgba(213,30,42,0.16)" stroke="#e8dfd0" stroke-width="2.6"/>
      <line x1="200" y1="126" x2="200" y2="238" stroke="#d51e2a" stroke-width="2.6"/>
      <circle cx="200" cy="86" r="10" fill="#d51e2a"/>
      <path d="M164 96 L200 86 L236 96" stroke="#d51e2a" stroke-width="2" stroke-dasharray="4 3"/>
    </g>`),

  "MOR-WF-05": wrapExhibitSvg("MOR-WF-05", `
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <rect x="96" y="220" width="28" height="36" fill="rgba(213,30,42,0.24)" stroke="#d51e2a" stroke-width="2"/>
      <rect x="148" y="186" width="28" height="70" fill="rgba(213,30,42,0.24)" stroke="#d51e2a" stroke-width="2"/>
      <rect x="200" y="152" width="28" height="104" fill="rgba(213,30,42,0.24)" stroke="#d51e2a" stroke-width="2"/>
      <rect x="252" y="114" width="28" height="142" fill="rgba(213,30,42,0.34)" stroke="#e8dfd0" stroke-width="2.4"/>
      <polyline points="92,190 156,154 214,132 288,82" stroke="#e8dfd0" stroke-width="3"/>
      <polygon points="288,82 268,84 282,102" fill="#e8dfd0"/>
    </g>`),

  "MOR-IM-06": wrapExhibitSvg("MOR-IM-06", `
    <g fill="none" stroke-linejoin="round">
      <rect x="96" y="154" width="44" height="102" fill="rgba(20,12,13,0.75)" stroke="#e8dfd0" stroke-width="2.2"/>
      <rect x="156" y="102" width="56" height="154" fill="rgba(213,30,42,0.22)" stroke="#d51e2a" stroke-width="2.6"/>
      <rect x="228" y="136" width="48" height="120" fill="rgba(20,12,13,0.75)" stroke="#e8dfd0" stroke-width="2.2"/>
      <path d="M80 256 H320" stroke="#e8dfd0" stroke-width="2.6"/>
      <path d="M118 154 Q184 64 252 136" stroke="#d51e2a" stroke-width="2" stroke-dasharray="5 4"/>
      <circle cx="184" cy="84" r="6" fill="#e8dfd0"/>
    </g>`),

  "MOR-TI-07": wrapExhibitSvg("MOR-TI-07", `
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="M200 72 L286 106 V174 C286 226 248 258 200 274 C152 258 114 226 114 174 V106 Z" fill="rgba(213,30,42,0.18)" stroke="#d51e2a" stroke-width="3"/>
      <rect x="172" y="160" width="56" height="46" rx="6" fill="#181011" stroke="#e8dfd0" stroke-width="2.6"/>
      <path d="M182 160 V142 A18 18 0 0 1 218 142 V160" stroke="#e8dfd0" stroke-width="2.6"/>
      <circle cx="200" cy="182" r="5" fill="#d51e2a"/>
    </g>`),

  "MOR-MS-08": wrapExhibitSvg("MOR-MS-08", `
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="200" cy="170" r="68" fill="rgba(213,30,42,0.18)" stroke="#d51e2a" stroke-width="2.6"/>
      <polygon points="184,138 238,170 184,202" fill="#e8dfd0"/>
      <circle cx="102" cy="112" r="14" stroke="#e8dfd0" stroke-width="2"/>
      <circle cx="298" cy="112" r="14" stroke="#e8dfd0" stroke-width="2"/>
      <circle cx="298" cy="228" r="14" stroke="#e8dfd0" stroke-width="2"/>
      <path d="M114 120 L146 138 M286 120 L254 138 M286 220 L254 202" stroke="#d51e2a" stroke-width="2" stroke-dasharray="4 3"/>
    </g>`),

  "MOR-PS-09": wrapExhibitSvg("MOR-PS-09", `
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <polygon points="200,82 296,130 104,130" fill="rgba(213,30,42,0.22)" stroke="#d51e2a" stroke-width="2.8"/>
      <line x1="126" y1="130" x2="126" y2="226" stroke="#e8dfd0" stroke-width="4"/>
      <line x1="174" y1="130" x2="174" y2="226" stroke="#e8dfd0" stroke-width="4"/>
      <line x1="226" y1="130" x2="226" y2="226" stroke="#e8dfd0" stroke-width="4"/>
      <line x1="274" y1="130" x2="274" y2="226" stroke="#e8dfd0" stroke-width="4"/>
      <rect x="96" y="226" width="208" height="22" rx="3" stroke="#e8dfd0" stroke-width="2.6"/>
    </g>`),

  "MOR-DT-10": wrapExhibitSvg("MOR-DT-10", `
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <rect x="86" y="96" width="228" height="154" rx="10" fill="rgba(20,12,13,0.82)" stroke="#d51e2a" stroke-width="2.6"/>
      <line x1="86" y1="126" x2="314" y2="126" stroke="#d51e2a" stroke-opacity="0.55" stroke-width="1.8"/>
      <circle cx="106" cy="111" r="4" fill="#d51e2a"/><circle cx="122" cy="111" r="4" fill="#e8dfd0" fill-opacity="0.5"/>
      <polyline points="154,162 126,188 154,214" stroke="#e8dfd0" stroke-width="3.6"/>
      <polyline points="246,162 274,188 246,214" stroke="#e8dfd0" stroke-width="3.6"/>
      <line x1="214" y1="154" x2="186" y2="222" stroke="#d51e2a" stroke-width="3.6"/>
    </g>`)
};

/* Aliases for shorter refCodes used in offline DEFAULT_THEMES or custom Superadmin entries */
const REF_ALIASES = {
  "MOR-HX": "MOR-HE-01",
  "MOR-CS": "MOR-CS-02",
  "MOR-HB": "MOR-HB-03",
  "MOR-LK": "MOR-LK-04",
  "MOR-WF": "MOR-WF-05",
  "MOR-IM": "MOR-IM-06",
  "MOR-TI": "MOR-TI-07",
  "MOR-MS": "MOR-MS-08",
  "MOR-PG": "MOR-PS-09",
  "MOR-DT": "MOR-DT-10",
};

/* Keyword fallback so new themes added in the Superadmin Dashboard still match a fitting exhibit */
const KEYWORD_MAP = [
  [/power|ev|battery|energy|charging/i, "MOR-PE-01"],
  [/robot|mechatron|control/i, "MOR-RM-02"],
  [/embed|microcontroller|industrial/i, "MOR-ES-03"],
  [/agri|rural|farm|irrigat/i, "MOR-AT-04"],
  [/biomed|assistive|rehab/i, "MOR-BA-05"],
  [/rf|wireless|defense|antenna|radio/i, "MOR-RW-06"],
  [/safety|hazard|structural/i, "MOR-SI-07"],
  [/aero|drone|uav|flight/i, "MOR-AD-08"],
  [/auto|vehicle|adas/i, "MOR-AS-09"],
  [/water|pollution|env/i, "MOR-EC-10"],
  [/audio|acoustic|sound|signal/i, "MOR-AA-11"],
  [/vlsi|fpga|chip|semiconductor/i, "MOR-VF-12"],
  [/manufactur|3d|print|prototyp/i, "MOR-SM-13"],
  [/marine|underwater|disaster|rescue|flood/i, "MOR-MU-14"],
  [/consumer|wearable|smart living|smart-home/i, "MOR-CE-15"],
  [/human|productivity|wellbeing|habit/i, "MOR-HE-01"],
  [/climate|sustain|carbon|waste/i, "MOR-CS-02"],
  [/health|bio|telemed|diagnos/i, "MOR-HB-03"],
  [/learn|knowledge|educat|tutor/i, "MOR-LK-04"],
  [/finance|fintech|work|economy|payment/i, "MOR-WF-05"],
  [/infra|mobility|smart city|iot|logistic/i, "MOR-IM-06"],
  [/trust|identity|security|cyber|privacy|fraud/i, "MOR-TI-07"],
  [/media|social|gaming|creator|stream/i, "MOR-MS-08"],
  [/public|governance|civic|citizen/i, "MOR-PS-09"],
  [/developer|devtools|api|cloud|database/i, "MOR-DT-10"],
];

export { THEME_PLACEHOLDERS };

export function getThemePlaceholderSvg(theme) {
  const ref = String(theme?.ref || theme?.refCode || "").toUpperCase().trim();
  if (THEME_PLACEHOLDERS[ref]) return THEME_PLACEHOLDERS[ref];
  if (REF_ALIASES[ref] && THEME_PLACEHOLDERS[REF_ALIASES[ref]]) {
    return THEME_PLACEHOLDERS[REF_ALIASES[ref]];
  }
  const haystack = `${theme?.title || ""} ${theme?.subtitle || ""} ${theme?.scene || ""}`;
  for (const [pattern, key] of KEYWORD_MAP) {
    if (pattern.test(haystack) && THEME_PLACEHOLDERS[key]) {
      return THEME_PLACEHOLDERS[key];
    }
  }
  return wrapExhibitSvg(
    ref || "EXH",
    `<circle cx="190" cy="155" r="46" fill="none" stroke="#e8dfd0" stroke-width="2.6"/>
     <line x1="224" y1="189" x2="266" y2="231" stroke="#d51e2a" stroke-width="5" stroke-linecap="round"/>
     <circle cx="190" cy="155" r="18" fill="none" stroke="#d51e2a" stroke-width="2" stroke-dasharray="4 3"/>`
  );
}
