export type Organiser = {
  id: string;
  name: string;
  role: string;
  /** Path/URL to a photo, e.g. "/organisers/aarav.jpg" (put files in /public/organisers). Optional. */
  photo?: string;
  /** Optional profile link (LinkedIn, GitHub...). */
  url?: string;
};

// Add / remove / edit organisers here. The section updates automatically.
export const organisers: Organiser[] = [
  { id: "1", name: "Organiser One", role: "Lead Organiser" },
  { id: "2", name: "Organiser Two", role: "Technical Lead" },
  { id: "3", name: "Organiser Three", role: "Design Lead" },
  { id: "4", name: "Organiser Four", role: "Outreach Lead" },
];
