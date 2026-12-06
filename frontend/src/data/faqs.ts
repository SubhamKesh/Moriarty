// Owner: Person 3. Single source of truth for the FAQ case file (read by sections/FAQ).
// Edit the copy here, not in the components.

export type FaqCategoryId = "general" | "registration" | "rules" | "judging" | "support";

export type FaqCategory = {
  id: FaqCategoryId;
  /** Short name shown on the index tabs. */
  label: string;
  /** Full heading shown on the document page. */
  title: string;
};

export type Faq = {
  id: string;
  /** 1-based question number across the whole file. */
  number: number;
  category: FaqCategoryId;
  question: string;
  answer: string;
};

export const faqCategories: FaqCategory[] = [
  { id: "general", label: "GENERAL INFORMATION", title: "GENERAL INFORMATION" },
  { id: "registration", label: "REGISTRATION & TEAMS", title: "REGISTRATION & TEAMS" },
  { id: "rules", label: "RULES & GUIDELINES", title: "HACKATHON RULES & GUIDELINES" },
  { id: "judging", label: "JUDGING & PRIZES", title: "JUDGING & PRIZES" },
  { id: "support", label: "EVENT & SUPPORT", title: "EVENT & SUPPORT" },
];

export const faqs: Faq[] = [
  // CATEGORY 01 — GENERAL INFORMATION
  {
    id: "q01",
    number: 1,
    category: "general",
    question: "What is the TechFest Hackathon?",
    answer:
      "TechFest Hackathon is an exciting platform where students, developers, designers, and innovators come together to build creative solutions, solve real-world problems, and showcase their technical skills.",
  },
  {
    id: "q02",
    number: 2,
    category: "general",
    question: "Who can participate in the hackathon?",
    answer:
      "Any college student with an interest in technology, coding, design, or innovation can participate. Beginners are also welcome!",
  },
  {
    id: "q03",
    number: 3,
    category: "general",
    question: "Is participation open to students from other colleges?",
    answer:
      "Yes! Students from different colleges and universities can participate, subject to the event's eligibility guidelines.",
  },
  {
    id: "q04",
    number: 4,
    category: "general",
    question: "Do I need prior hackathon experience?",
    answer:
      "Not at all! Whether you're a beginner or an experienced developer, everyone is welcome to participate and learn.",
  },

  // CATEGORY 02 — REGISTRATION & TEAMS
  {
    id: "q05",
    number: 5,
    category: "registration",
    question: "How can I register for the hackathon?",
    answer:
      "You can register through our official website by filling out the registration form and submitting the required details.",
  },
  {
    id: "q06",
    number: 6,
    category: "registration",
    question: "Can I participate individually?",
    answer:
      "Yes, if individual participation is permitted by the event rules. Otherwise, you must register as part of a team.",
  },
  {
    id: "q07",
    number: 7,
    category: "registration",
    question: "How many members can a team have?",
    answer: "Each team can consist of 2–4 members. All members must complete their registration.",
  },
  {
    id: "q08",
    number: 8,
    category: "registration",
    question: "Can I change my team members after registration?",
    answer:
      "Team changes may be allowed before the registration deadline, subject to approval from the organizing committee.",
  },

  // CATEGORY 03 — HACKATHON RULES & GUIDELINES
  {
    id: "q09",
    number: 9,
    category: "rules",
    question: "What should we build during the hackathon?",
    answer:
      "Participants must develop a project based on one of the announced problem statements or themes. Your project should demonstrate creativity, innovation, and practical impact.",
  },
  {
    id: "q10",
    number: 10,
    category: "rules",
    question: "Can we use existing projects?",
    answer:
      "No. Projects should be developed during the hackathon. However, you may use existing libraries, frameworks, and open-source tools.",
  },
  {
    id: "q11",
    number: 11,
    category: "rules",
    question: "Do we need to bring our own laptops?",
    answer:
      "Yes! Participants should bring their own laptops, chargers, and any additional equipment required for development.",
  },
  {
    id: "q12",
    number: 12,
    category: "rules",
    question: "Will internet access be provided?",
    answer:
      "Internet availability will depend on the event arrangements. Participants are encouraged to have backup internet access.",
  },

  // CATEGORY 04 — JUDGING & PRIZES
  {
    id: "q13",
    number: 13,
    category: "judging",
    question: "How will projects be evaluated?",
    answer:
      "Projects will be evaluated based on innovation, technical implementation, creativity, problem-solving approach, usability, and real-world impact.",
  },
  {
    id: "q14",
    number: 14,
    category: "judging",
    question: "Are there any prizes for winners?",
    answer:
      "Absolutely! Exciting prizes, certificates, goodies, and recognition await the top-performing teams.",
  },
  {
    id: "q15",
    number: 15,
    category: "judging",
    question: "Will all participants receive certificates?",
    answer:
      "Yes, participation certificates will be provided to eligible participants who successfully complete the event requirements.",
  },
  {
    id: "q16",
    number: 16,
    category: "judging",
    question: "Who will judge the projects?",
    answer:
      "Projects will be evaluated by a panel of experienced professionals, industry experts, faculty members, and technical mentors.",
  },

  // CATEGORY 05 — EVENT & SUPPORT
  {
    id: "q17",
    number: 17,
    category: "support",
    question: "Is accommodation or food provided?",
    answer:
      "Food and accommodation arrangements, if available, will be communicated by the organizing committee before the event.",
  },
  {
    id: "q18",
    number: 18,
    category: "support",
    question: "Will mentors be available during the hackathon?",
    answer:
      "Yes! Mentors will be available to guide participants, provide technical suggestions, and help teams overcome challenges.",
  },
  {
    id: "q19",
    number: 19,
    category: "support",
    question: "What happens if we face technical difficulties?",
    answer:
      "Our organizing and technical support teams will be available to assist participants throughout the event.",
  },
  {
    id: "q20",
    number: 20,
    category: "support",
    question: "Where can I get updates about the event?",
    answer:
      "Stay connected through our official website and social media channels for announcements, schedules, updates, and important notifications.",
  },
];
