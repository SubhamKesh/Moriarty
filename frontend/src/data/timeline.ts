// Owner: Person 3. Replace with the real schedule.
export type TimelineItem = {
  id: string;
  time: string;
  title: string;
  description: string;
};

export const timeline: TimelineItem[] = [
  {
    id: "t1",
    time: "Day 1, 09:00",
    title: "Registration & kickoff",
    description: "Check in, meet your team, hear the brief.",
  },
  {
    id: "t2",
    time: "Day 1, 11:00",
    title: "Hacking begins",
    description: "The clock starts. Build something worth investigating.",
  },
  {
    id: "t3",
    time: "Day 2, 10:00",
    title: "Mentor review",
    description: "Short check-ins with mentors.",
  },
  {
    id: "t4",
    time: "Day 2, 16:00",
    title: "Final presentations",
    description: "Present your solution to the judges.",
  },
];
