/*
  Theme data helpers for the Themes section.

  Shape of one theme (what the backend / Superadmin Dashboard sends):
    {
      id?:          number | string
      track:        "HARDWARE" | "SOFTWARE" | "BOTH"  (case-insensitive)
      title:        string
      subtitle?:    string
      description?: string                             ("desc" also accepted)
      photoUrl?:    string                             (Cloudinary secure_url; "photo" / "imageUrl" also accepted)
      refCode?:     string                             (e.g. "MOR-PE-01"; "ref" or auto-generated fallback)
      sceneKey?:    string                             (optional built-in backdrop key)
      focus?:       string[]                           (optional focus chips)
    }

  If the backend is unreachable (themes prop missing), DEFAULT_THEMES is used.
  If the API sends a list, the API list is the source of truth; images uploaded
  in the Superadmin Dashboard (photoUrl) override the built-in theme placeholders automatically.
*/

export const TRACKS = [
  { key: "HARDWARE", label: "Themes for Hardware", kicker: "Track 01" },
  { key: "SOFTWARE", label: "Themes for Software", kicker: "Track 02" }
];

export const BOOK_ASSETS = {
  cover: "/themes/book/cover.webp",
  pages: [
    "/themes/book/page-1.webp",
    "/themes/book/page-2.webp",
    "/themes/book/page-3.webp",
    "/themes/book/page-12.webp",
    "/themes/book/page-13.webp"
  ]
};

export const DEFAULT_THEMES = [
  {
    track: "HARDWARE",
    ref: "MOR-PE-01",
    title: "Power Electronics, EVs & Energy Systems",
    subtitle: "Power Conversion · Electric Mobility · Energy Management",
    focus: ["Power Conversion", "Electric Mobility", "Charging Systems", "Energy Management"],
    photo: "",
    desc: "Focuses on power conversion, electric vehicles, battery technologies, charging infrastructure, renewable energy integration and efficient energy management."
  },
  {
    track: "HARDWARE",
    ref: "MOR-RM-02",
    title: "Robotics, Mechatronics & Control Systems",
    subtitle: "Robotics · Automation · Control Mechanisms",
    focus: ["Robotics", "Automation", "Mechanical Intelligence", "Control Mechanisms"],
    photo: "",
    desc: "Covers the design of intelligent machines, robotic mechanisms, automated systems, motion control and the integration of mechanical, electrical and computational technologies."
  },
  {
    track: "HARDWARE",
    ref: "MOR-ES-03",
    title: "Embedded Systems & Industrial Automation",
    subtitle: "Microcontrollers · Industrial Monitoring",
    focus: ["Microcontrollers", "Embedded Devices", "Industrial Monitoring", "Automation"],
    photo: "",
    desc: "Involves microcontrollers, embedded hardware, sensor-based systems, industrial controllers and automated solutions for monitoring and improving industrial processes."
  },
  {
    track: "HARDWARE",
    ref: "MOR-AT-04",
    title: "Agri-Tech & Rural Engineering Hardware",
    subtitle: "Smart Irrigation · Rural Innovation",
    focus: ["Agricultural Equipment", "Smart Irrigation", "Rural Innovation", "Farm Automation"],
    photo: "",
    desc: "Encourages engineering solutions for agriculture and rural communities, including smart irrigation, agricultural machinery, crop monitoring, post-harvest systems and affordable farm automation."
  },
  {
    track: "HARDWARE",
    ref: "MOR-BA-05",
    title: "Biomedical & Assistive Hardware",
    subtitle: "Healthcare Devices · Assistive Tech",
    focus: ["Healthcare Devices", "Accessibility Solutions", "Assistive Technologies"],
    photo: "",
    desc: "Focuses on healthcare-oriented devices, rehabilitation equipment, patient-monitoring systems, accessibility technologies and assistive solutions that improve quality of life."
  },
  {
    track: "HARDWARE",
    ref: "MOR-RW-06",
    title: "RF, Wireless Communication & Defense Hardware",
    subtitle: "Radio-Frequency · Signal Technologies",
    focus: ["Radio-Frequency Systems", "Wireless Communication", "Signal Technologies"],
    photo: "",
    desc: "Explores radio-frequency circuits, antennas, wireless communication systems, signal transmission, communication reliability and hardware for safety and defense applications."
  },
  {
    track: "HARDWARE",
    ref: "MOR-SI-07",
    title: "Smart Infrastructure & Safety Hardware",
    subtitle: "Infrastructure Monitoring · Public Safety",
    focus: ["Infrastructure Monitoring", "Public Safety", "Intelligent Warning Systems"],
    photo: "",
    desc: "Covers intelligent monitoring and protection systems for buildings, roads and public spaces, including structural health monitoring, hazard detection, emergency alerts and safety automation."
  },
  {
    track: "HARDWARE",
    ref: "MOR-AD-08",
    title: "Aerospace, Drones & UAV Hardware",
    subtitle: "Drone Systems · Unmanned Aerial Tech",
    focus: ["Drone Systems", "Aerospace Engineering", "Unmanned Aerial Technologies"],
    photo: "",
    desc: "Involves unmanned aerial vehicles, flight-control systems, navigation, propulsion, aerial sensing and hardware innovations for aerospace and drone applications."
  },
  {
    track: "HARDWARE",
    ref: "MOR-AS-09",
    title: "Automotive & Smart Mobility Hardware",
    subtitle: "Vehicle Electronics · Intelligent Transport",
    focus: ["Vehicle Electronics", "Mobility Systems", "Intelligent Transportation"],
    photo: "",
    desc: "Focuses on vehicle electronics, intelligent transportation, driver-assistance systems, mobility sensors, vehicle safety and technologies that improve transportation efficiency."
  },
  {
    track: "HARDWARE",
    ref: "MOR-EC-10",
    title: "Environmental, Climate & Water Tech",
    subtitle: "Environmental Monitoring · Water Management",
    focus: ["Environmental Monitoring", "Water Management", "Climate Devices"],
    photo: "",
    desc: "Encourages hardware solutions for environmental monitoring, water-quality assessment, pollution detection, resource conservation, climate observation and sustainable water management."
  },
  {
    track: "HARDWARE",
    ref: "MOR-AA-11",
    title: "Audio, Acoustics & Signal Instrumentation",
    subtitle: "Sound Measurement · Signal Processing",
    focus: ["Sound Measurement", "Acoustic Systems", "Signal Instrumentation"],
    photo: "",
    desc: "Covers sound measurement, noise monitoring, acoustic design, audio electronics, signal acquisition and instrumentation for analysing real-world physical signals."
  },
  {
    track: "HARDWARE",
    ref: "MOR-VF-12",
    title: "VLSI, FPGA & Digital Hardware Design",
    subtitle: "Digital Circuits · Programmable Logic",
    focus: ["Digital Circuits", "Programmable Logic", "Hardware Architecture"],
    photo: "",
    desc: "Focuses on digital circuit design, semiconductor systems, programmable logic, FPGA-based applications, hardware architecture and efficient electronic computing systems."
  },
  {
    track: "HARDWARE",
    ref: "MOR-SM-13",
    title: "Smart Manufacturing, 3D Printing & Rapid Prototyping",
    subtitle: "Additive Manufacturing · Rapid Prototyping",
    focus: ["Manufacturing Automation", "Additive Manufacturing", "Rapid Prototyping"],
    photo: "",
    desc: "Explores intelligent manufacturing, additive manufacturing, 3D printing, automated production, precision systems and rapid development of functional engineering prototypes."
  },
  {
    track: "HARDWARE",
    ref: "MOR-MU-14",
    title: "Marine, Underwater & Disaster-Response Hardware",
    subtitle: "Underwater Systems · Rescue Equipment",
    focus: ["Underwater Systems", "Rescue Equipment", "Disaster-Response Devices"],
    photo: "",
    desc: "Covers underwater sensing, marine monitoring, aquatic robotics, flood detection, rescue equipment and engineering systems designed for emergency and disaster-response situations."
  },
  {
    track: "HARDWARE",
    ref: "MOR-CE-15",
    title: "Consumer Electronics, Wearables & Smart Living",
    subtitle: "Smart Devices · Wearable Technology",
    focus: ["Smart Devices", "Wearable Technology", "Connected Electronics"],
    photo: "",
    desc: "Focuses on connected everyday devices, wearable technology, smart-home systems, personal electronics and user-friendly hardware that improves convenience, safety and daily living."
  },
  {
    track: "SOFTWARE",
    ref: "MOR-HE-01",
    title: "Human Experience & Productivity",
    subtitle: "Productivity · Wellbeing · Accessibility",
    focus: ["Productivity", "Wellbeing", "Accessibility", "Assistive Tech"],
    photo: "/themes/software/brain.webp",
    desc: "Explore solutions that improve everyday life through productivity tools, habit management, mental wellbeing, accessibility, assistive technology and personalised digital experiences."
  },
  {
    track: "SOFTWARE",
    ref: "MOR-CS-02",
    title: "Climate & Sustainability Systems",
    subtitle: "Climate Analytics · Renewable Energy",
    focus: ["Climate Analytics", "Renewable Energy", "Waste Management", "Water Conservation"],
    photo: "/themes/software/sustain.webp",
    desc: "Develop technology for environmental protection through climate monitoring, renewable energy management, waste reduction, water conservation and sustainable resource utilisation."
  },
  {
    track: "SOFTWARE",
    ref: "MOR-HB-03",
    title: "HealthTech & Bio Platforms",
    subtitle: "Digital Healthcare · Diagnostics",
    focus: ["Digital Healthcare", "Medical Records", "Diagnostics", "Preventive Health"],
    photo: "/themes/software/health.webp",
    desc: "Innovate in healthcare through digital health records, medical diagnostics, telemedicine, preventive care, health monitoring and technology-enabled medical research."
  },
  {
    track: "SOFTWARE",
    ref: "MOR-LK-04",
    title: "Learning & Knowledge Systems",
    subtitle: "AI Tutors · Skill Development",
    focus: ["Online Education", "AI-Powered Learning", "Skill Development", "Knowledge Access"],
    photo: "/themes/software/learning.webp",
    desc: "Transform education and knowledge sharing through intelligent learning platforms, AI-powered tutors, skill development, personalised learning pathways and accessible educational resources."
  },
  {
    track: "SOFTWARE",
    ref: "MOR-WF-05",
    title: "Work, Finance & Digital Economy",
    subtitle: "FinTech · Digital Payments · Creator Economy",
    focus: ["FinTech", "Digital Payments", "Financial Inclusion", "Creator Economy"],
    photo: "/themes/software/fintech.webp",
    desc: "Build solutions that empower individuals and businesses through financial technology, digital payments, financial inclusion, business automation, collaboration tools and digital marketplaces."
  },
  {
    track: "SOFTWARE",
    ref: "MOR-IM-06",
    title: "Infrastructure, Mobility & Smart Systems",
    subtitle: "Smart Cities · Logistics · IoT",
    focus: ["Smart Cities", "Transport", "Logistics", "IoT Management"],
    photo: "/themes/software/smartsys.webp",
    desc: "Reimagine connected infrastructure through smart-city solutions, intelligent transportation, logistics optimisation, IoT applications and efficient infrastructure management."
  },
  {
    track: "SOFTWARE",
    ref: "MOR-TI-07",
    title: "Trust, Identity & Security",
    subtitle: "Cybersecurity · Authentication · Privacy",
    focus: ["Cybersecurity", "Authentication", "Privacy", "Fraud Detection"],
    photo: "/themes/software/security.webp",
    desc: "Strengthen digital trust through cybersecurity, secure authentication, privacy protection, fraud detection, identity verification and responsible data management."
  },
  {
    track: "SOFTWARE",
    ref: "MOR-MS-08",
    title: "Media, Social & Interactive Platforms",
    subtitle: "Communities · Content · Gaming",
    focus: ["Digital Communities", "Social Networking", "Content Creation", "Gaming"],
    photo: "/themes/software/media.webp",
    desc: "Create engaging digital experiences through online communities, social networking, content creation, gaming, interactive platforms and immersive technologies."
  },
  {
    track: "SOFTWARE",
    ref: "MOR-PS-09",
    title: "Public Systems, Governance & Civic Tech",
    subtitle: "Citizen Services · Civic Engagement",
    focus: ["Citizen Services", "Public Infrastructure", "Civic Engagement", "Disaster Response"],
    photo: "/themes/software/publicsys.webp",
    desc: "Improve public services and civic participation through digital governance, citizen-service platforms, public infrastructure solutions, transparent reporting and disaster-response systems."
  },
  {
    track: "SOFTWARE",
    ref: "MOR-DT-10",
    title: "Developer Tools & Software Infrastructure",
    subtitle: "APIs · Cloud Platforms · Automation",
    focus: ["APIs", "Cloud Platforms", "Databases", "Developer Productivity"],
    photo: "/themes/software/devtools.webp",
    desc: "Advance software development through innovative APIs, cloud platforms, database systems, testing frameworks, deployment solutions, automation and developer productivity tools."
  }
];

export const autoRef = (title) => {
  const letters = String(title || "")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
  return `MOR-${letters || "XX"}`;
};

export function normalizeThemes(list) {
  if (!Array.isArray(list)) return [];
  return list.flatMap((t, i) => {
    const track = String(t?.track ?? "").toUpperCase();
    const title = String(t?.title ?? "").trim();
    if (!title || (track !== "HARDWARE" && track !== "SOFTWARE" && track !== "BOTH")) return [];

    const subtitle = t.subtitle ? String(t.subtitle).trim() : "";
    const focus = Array.isArray(t.focus)
      ? t.focus.filter(Boolean)
      : subtitle
        ? subtitle.split(/[·,|]/).map((s) => s.trim()).filter(Boolean)
        : [];

    const base = {
      subtitle,
      focus,
      desc: t.description ?? t.desc ?? "",
      ref: t.refCode || t.ref || autoRef(title),
      scene: t.sceneKey ?? t.scene ?? "",
      photo: t.photoUrl ?? t.photo ?? t.imageUrl ?? ""
    };

    const tracks = track === "BOTH" ? ["HARDWARE", "SOFTWARE"] : [track];
    return tracks.map((tr) => ({
      key: `${t.id ?? `${title}-${i}`}-${tr}`,
      track: tr,
      title,
      ...base
    }));
  });
}
