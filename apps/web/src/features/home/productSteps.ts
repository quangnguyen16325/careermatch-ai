export type ProductPhase = 0 | 1 | 2;
export const previewSteps = [
  {
    label: "Your CV",
    title: "Your experience, in focus.",
    copy: "Start with your own story. A readable PDF or DOCX becomes the starting point for a clearer career profile.",
  },
  {
    label: "Your skills",
    title: "See the skills behind the words.",
    copy: "Review extracted skills alongside the evidence from your CV. You decide what belongs in your profile.",
  },
  {
    label: "Your next role",
    title: "Bring your next move into view.",
    copy: "Explore published opportunities, compare the requirements, and make an informed next move.",
  },
] as const;
