export const samplePaper = {
  canonicalVersion: 1,
  metadata: {
    title: "PaperForge Sample Paper",
    exam: "JEE Main",
    category: "JEE Main",
    language: "English",
    durationMinutes: 30,
    totalMarks: 8,
  },
  configuration: {
    defaultMarking: {
      single: { correct: 4, wrong: -1 },
      numerical: { correct: 4, wrong: -1 },
    },
  },
  sections: [
    { id: "physics", name: "Physics", subject: "Physics" },
  ],
  questions: [
    {
      id: "PHY-001",
      sectionId: "physics",
      type: "single",
      answerType: "single",
      statement: "Which quantity is a vector?",
      options: ["Mass", "Speed", "Displacement", "Time"],
    },
    {
      id: "PHY-002",
      sectionId: "physics",
      type: "numerical",
      answerType: "numerical",
      statement: "A body travels 20 m in 4 s at constant speed. Enter its speed in m/s.",
      tolerance: 0,
    },
  ],
  answerKey: {
    "PHY-001": { kind: "single", answer: "C" },
    "PHY-002": { kind: "numerical", answer: 5 },
  },
  solutions: {
    "PHY-001": "Displacement has both magnitude and direction, so it is a vector.",
    "PHY-002": "Speed = distance / time = 20 / 4 = 5 m/s.",
  },
} as const;
