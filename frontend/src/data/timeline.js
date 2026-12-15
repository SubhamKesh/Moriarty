const EVIDENCE_KINDS = [
  "parchment",
  // torn, burnt-edge note
  "gazette",
  // newspaper clipping
  "envelope",
  // sealed envelope with a tag
  "polaroid",
  // photograph with a handwritten note
  "telegram",
  // typed telegram
  "certificate"
  // ornate certificate
];
const timeline = [
  {
    id: "t0",
    title: "Registration opens",
    date: "TBA",
    description: "Placeholder: replace with the real opening date and how to sign up.",
    kind: "parchment",
    label: "Exhibit A",
    placeholder: true
  },
  {
    id: "t1",
    title: "Registration & kickoff",
    date: "Day 1, 09:00",
    description: "Check in, meet your team, hear the brief.",
    kind: "envelope",
    label: "Exhibit B"
  },
  {
    id: "t2",
    title: "Hacking begins",
    date: "Day 1, 11:00",
    description: "The clock starts. Build something worth investigating.",
    kind: "polaroid",
    label: "Exhibit C"
  },
  {
    id: "t3",
    title: "Mentor review",
    date: "Day 2, 10:00",
    description: "Short check-ins with mentors.",
    kind: "gazette",
    label: "Exhibit D"
  },
  {
    id: "t4",
    title: "Final presentations",
    date: "Day 2, 16:00",
    description: "Present your solution to the judges.",
    kind: "telegram",
    label: "Exhibit E"
  },
  {
    id: "t5",
    title: "Results announced",
    date: "TBA",
    description: "Placeholder: replace with the real announcement time.",
    kind: "certificate",
    label: "Exhibit F",
    placeholder: true
  }
];
export {
  EVIDENCE_KINDS,
  timeline
};
