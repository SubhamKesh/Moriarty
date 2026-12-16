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
  { id: "t1", sortOrder: 1, title: "Registration Opens", date: "Wed, Dec 16, 2026 at 7:00 PM", description: "" },
  { id: "t2", sortOrder: 2, title: "Team Formation Opens", date: "Wed, Dec 16, 2026 at 7:00 PM", description: "" },
  { id: "t3", sortOrder: 3, title: "Round 1 PPT Submission Opens", date: "Fri, Jan 1, 2027 at 10:00 PM", description: "" },
  { id: "t4", sortOrder: 4, title: "Registration Closes", date: "Sat, Feb 13, 2027 at 11:59 PM", description: "" },
  { id: "t5", sortOrder: 5, title: "Team Formation Closes", date: "Sat, Feb 13, 2027 at 11:59 PM", description: "" },
  { id: "t6", sortOrder: 6, title: "Round 1 PPT Submission Closes", date: "Sat, Feb 13, 2027 at 11:59 PM", description: "" },
  { id: "t7", sortOrder: 7, title: "Results Announcement Deadline of Round 1", date: "Sun, Feb 21, 2027 at 11:59 PM", description: "" },
  { id: "t8", sortOrder: 8, title: "Preparation for Round 2 Starts", date: "Mon, Feb 22, 2027 at 11:59 PM", description: "" },
  { id: "t9", sortOrder: 9, title: "Round 2 Virtual Hackathon", date: "Mon, March 1, 2027", description: "" },
  { id: "t10", sortOrder: 10, title: "Results Announcement Deadline of Round 2", date: "Wed, March 3, 2027 at 11:59 PM", description: "" },
  { id: "t11", sortOrder: 11, title: "Round 3 Final Boss (Offline 24hr Hackathon)", date: "16th and 17th March, 2027", description: "" },
];
export {
  EVIDENCE_KINDS,
  timeline
};