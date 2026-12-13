export const representativePaper = {
  schemaVersion: 1,
  metadata: {
    title: "PaperForge Target Compatibility Fixture",
    exam: "JEE Compatibility Test",
    category: "Custom",
    language: "English",
    durationMinutes: 25,
    totalMarks: 30,
    totalQuestions: 7,
    year: 2026,
    session: "Phase 0"
  },
  configuration: {
    navigation: {
      freeSectionNavigation: true,
      revisitQuestions: true
    },
    defaultMarking: {
      single: { correct: 4, wrong: -1 },
      multiple: { correct: 4, wrong: -1, partialPerCorrect: 0 },
      numerical: { correct: 4, wrong: -1 }
    }
  },
  sections: [
    {
      id: "physics",
      name: "Physics",
      subject: "Physics",
      questionCount: 2,
      marking: {
        multiple: {
          correct: 5,
          wrong: -2,
          partialPerCorrect: 1,
          wrongMode: "flat"
        }
      }
    },
    {
      id: "chemistry",
      name: "Chemistry",
      subject: "Chemistry",
      questionCount: 2,
      marking: {
        numerical: { correct: 3, wrong: -1 }
      }
    },
    {
      id: "mathematics",
      name: "Mathematics",
      subject: "Mathematics",
      questionCount: 3
    }
  ],
  questions: [
    {
      id: "PF-COMP-001",
      section: "physics",
      type: "single",
      statement: "Choose the correct statement.",
      options: ["Option A", "Option B", "Option C", "Option D"],
      answer: "B",
      solution: "The second option is correct."
    },
    {
      id: "PF-COMP-002",
      section: "physics",
      type: "multiple",
      statement: "Select all correct statements.",
      options: ["A is true", "B is false", "C is true", "D is false"],
      answer: ["A", "C"]
    },
    {
      id: "PF-COMP-003",
      section: "chemistry",
      type: "numerical",
      statement: "Enter the numerical value.",
      answer: 2.5,
      tolerance: 0.1
    },
    {
      id: "PF-COMP-004",
      section: "chemistry",
      type: "diagram",
      answerType: "single",
      statement: "Refer to the diagram {{circuit-1}}.",
      assets: ["circuit-1"],
      options: ["Series", "Parallel"],
      answer: "B"
    },
    {
      id: "PF-COMP-005",
      section: "mathematics",
      type: "assertion",
      answerType: "single",
      assertion: "The assertion text.",
      reason: "The reason text.",
      options: ["Both are true", "Both are false", "Only assertion is true", "Only reason is true"],
      answer: "A"
    },
    {
      id: "PF-COMP-006",
      section: "mathematics",
      type: "matrix",
      answerType: "multiple",
      statement: "Match each item in List-I with List-II.",
      matrix: {
        leftTitle: "List-I",
        rightTitle: "List-II",
        left: ["Left item 1", "Left item 2"],
        right: ["Right item A", "Right item B"],
        answer: [["A"], ["B"]]
      },
      marking: {
        correct: 6,
        wrong: -1,
        partialPerCorrect: 2,
        wrongMode: "perOption"
      }
    },
    {
      id: "PF-COMP-007",
      section: "mathematics",
      type: "comprehension",
      answerType: "single",
      passageRef: "shared-passage-1",
      statement: "According to the passage, choose the correct answer.",
      options: ["Answer A", "Answer B", "Answer C", "Answer D"],
      answer: "B"
    }
  ],
  passages: {
    "shared-passage-1": {
      text: "This is a shared passage used by the comprehension question."
    }
  },
  assets: {
    "circuit-1": {
      src: "https://example.com/circuit.png",
      alt: "A simple circuit diagram"
    }
  }
} as const;
