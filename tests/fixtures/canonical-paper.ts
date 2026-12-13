export const canonicalPaperFixture = {
  canonicalVersion: 1,
  metadata: {
    title: "Canonical model fixture",
    exam: "JEE",
    category: "JEE Main",
    language: "English",
    durationMinutes: 30,
    totalMarks: 16,
  },
  configuration: {
    defaultMarking: {
      single: { correct: 4, wrong: -1 },
      multiple: { correct: 4, wrong: -1, partialPerCorrect: 1 },
      numerical: { correct: 4, wrong: -1 },
    },
  },
  sections: [
    { id: "physics", name: "Physics", subject: "Physics" },
  ],
  questions: [
    {
      id: "Q1",
      sectionId: "physics",
      type: "single",
      answerType: "single",
      statement: "Choose the correct option.",
      options: ["A text", "B text", "C text", "D text"],
    },
    {
      id: "Q2",
      sectionId: "physics",
      type: "numerical",
      answerType: "numerical",
      statement: "Enter the numerical value.",
      tolerance: 0.01,
    },
    {
      id: "Q3",
      sectionId: "physics",
      type: "matrix",
      mode: "interactive",
      answerType: "multiple",
      statement: "Match the columns.",
      matrix: {
        left: ["Item 1", "Item 2"],
        right: ["Option A", "Option B", "Option C"],
      },
      marking: { correct: 6, wrong: -1, partialPerCorrect: 2 },
    },
  ],
  answerKey: {
    Q1: { kind: "single", answer: "B" },
    Q2: { kind: "numerical", answer: 3.14 },
    Q3: { kind: "matrix", answer: [["A"], ["B", "C"]] },
  },
  solutions: {
    Q1: "Option B follows from the stated condition.",
  },
} as const;
