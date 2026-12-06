// Owner: Person 3. Replace with the real schedule.
//
// Each entry becomes one piece of evidence on the investigation board, in order.
// Add, remove or reorder entries freely: the board layout and the scroll animation
// adapt to however many items there are (5 to 8 look best).
//
// To change the look of one clue, set `kind`. If omitted, kinds cycle in the order of
// EVIDENCE_KINDS below.

export const EVIDENCE_KINDS = [
  "parchment", // torn, burnt-edge note
  "gazette", // newspaper clipping
  "envelope", // sealed envelope with a tag
  "polaroid", // photograph with a handwritten note
  "telegram", // typed telegram
  "certificate", // ornate certificate
] as const;

export type EvidenceKind = (typeof EVIDENCE_KINDS)[number];

export type TimelineItem = {
  id: string;
  title: string;
  /** Display text, shown exactly as written (e.g. "Day 1, 09:00" or "TBA"). */
  date: string;
  description: string;
  kind?: EvidenceKind;
  /** Small handwritten annotation on the evidence, e.g. "Exhibit A". */
  label?: string;
  /** Optional image URL, used by the "polaroid" kind instead of the default sketch. */
  image?: string;
  /** True while the entry is a stand-in that still needs real details. */
  placeholder?: boolean;
};

export const timeline: TimelineItem[] = [
  {
    id: "t0",
    title: "Registration opens",
    date: "TBA",
    description: "Placeholder: replace with the real opening date and how to sign up.",
    kind: "parchment",
    label: "Exhibit A",
    placeholder: true,
  },
  {
    id: "t1",
    title: "Registration & kickoff",
    date: "Day 1, 09:00",
    description: "Check in, meet your team, hear the brief.",
    kind: "envelope",
    label: "Exhibit B",
  },
  {
    id: "t2",
    title: "Hacking begins",
    date: "Day 1, 11:00",
    description: "The clock starts. Build something worth investigating.",
    kind: "polaroid",
    label: "Exhibit C",
  },
  {
    id: "t3",
    title: "Mentor review",
    date: "Day 2, 10:00",
    description: "Short check-ins with mentors.",
    kind: "gazette",
    label: "Exhibit D",
  },
  {
    id: "t4",
    title: "Final presentations",
    date: "Day 2, 16:00",
    description: "Present your solution to the judges.",
    kind: "telegram",
    label: "Exhibit E",
  },
  {
    id: "t5",
    title: "Results announced",
    date: "TBA",
    description: "Placeholder: replace with the real announcement time.",
    kind: "certificate",
    label: "Exhibit F",
    placeholder: true,
  },
];
