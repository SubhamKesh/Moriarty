// Owner: Person 2. Put logo files in src/assets/sponsors and import them here.
export type Sponsor = { id: string; name: string; logo?: string; url?: string };

export const sponsors: Sponsor[] = [
  { id: "s1", name: "Sponsor One" },
  { id: "s2", name: "Sponsor Two" },
  { id: "s3", name: "Sponsor Three" },
  { id: "s4", name: "Sponsor Four" },
  { id: "s5", name: "Sponsor Five" },
];
