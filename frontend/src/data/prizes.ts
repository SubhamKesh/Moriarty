// Owner: Person 2. x / y are board coordinates (0-1000 / 0-440) for the thread layout.
export type Prize = {
  id: string;
  title: string;
  amount: string;
  x: number;
  y: number;
  rotate: number;
};

export const prizes: Prize[] = [
  { id: "p2", title: "Runner-up", amount: "₹00,000", x: 160, y: 120, rotate: -3 },
  { id: "p1", title: "Winner", amount: "₹00,000", x: 500, y: 280, rotate: 2 },
  { id: "p3", title: "Second runner-up", amount: "₹00,000", x: 840, y: 120, rotate: -2 },
];
