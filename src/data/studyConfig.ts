export type StudyModeId =
  | "chat"
  | "study"
  | "notes"
  | "quiz"
  | "eli5"
  | "code"
  | "interview";

export interface StudyMode {
  id: StudyModeId;
  label: string;
  shortLabel: string;
  description: string;
  placeholder: string;
}

export const STUDY_MODES: StudyMode[] = [
  {
    id: "chat",
    label: "General Chat",
    shortLabel: "Chat",
    description: "Clear definitions, key points, and examples",
    placeholder: "Ask any academic question...",
  },
  {
    id: "study",
    label: "Study Mode",
    shortLabel: "Study",
    description: "Structured step-by-step concept walkthrough",
    placeholder: "Enter a topic to learn step by step...",
  },
  {
    id: "notes",
    label: "Short Notes",
    shortLabel: "Notes",
    description: "Compact exam-ready revision bullet points",
    placeholder: "Topic to summarize into revision notes...",
  },
  {
    id: "quiz",
    label: "Quiz Generator",
    shortLabel: "Quiz",
    description: "5 MCQs with answers and explanations",
    placeholder: "Topic to generate a 5-question quiz on...",
  },
  {
    id: "eli5",
    label: "Explain Like I'm a Beginner",
    shortLabel: "Beginner",
    description: "Zero-jargon analogies and simple examples",
    placeholder: "Complex concept to simplify...",
  },
  {
    id: "code",
    label: "Code Explainer",
    shortLabel: "Code",
    description: "Line-by-line walkthrough and complexity",
    placeholder: "Paste code or name an algorithm to break down...",
  },
  {
    id: "interview",
    label: "Interview Preparation",
    shortLabel: "Interview",
    description: "Technical questions with strong answer outlines",
    placeholder: "Topic or role skill to practice interviews for...",
  },
];

export const SUBJECTS = [
  "Python",
  "Java",
  "C",
  "C++",
  "DBMS",
  "DSA",
  "OS",
  "CN",
  "AI/ML",
  "Mathematics",
] as const;

export type SubjectName = (typeof SUBJECTS)[number];

export const DEFAULT_SAMPLE_QUESTIONS: string[] = [
  "What is Python and why is it used?",
  "Explain Object-Oriented Programming with an example.",
  "What is Machine Learning?",
  "Explain the difference between AI and ML.",
  "What is a database and why do we need it?",
];

export const SUBJECT_STARTERS: Record<SubjectName, string[]> = {
  Python: [
    "What is Python and why is it used?",
    "Explain list comprehensions with examples.",
    "What is the difference between a list, tuple, and set?",
    "How do Python decorators work?",
  ],
  Java: [
    "Explain Object-Oriented Programming in Java with an example.",
    "What is the difference between abstract classes and interfaces?",
    "How does garbage collection work in the JVM?",
    "Explain HashMap vs ConcurrentHashMap.",
  ],
  C: [
    "Explain pointers and pointer arithmetic in C.",
    "What is the difference between malloc, calloc, and free?",
    "Stack vs heap memory allocation in C.",
    "Explain structs vs unions with a memory example.",
  ],
  "C++": [
    "What are virtual functions and runtime polymorphism?",
    "Explain smart pointers (unique_ptr vs shared_ptr).",
    "What is the difference between references and pointers?",
    "Give a quick overview of STL containers.",
  ],
  DBMS: [
    "What is a database and why do we need it?",
    "Explain normalization (1NF, 2NF, 3NF) with examples.",
    "What are ACID properties in transactions?",
    "Explain INNER, LEFT, RIGHT, and FULL SQL joins.",
  ],
  DSA: [
    "Explain Big-O notation with common time complexities.",
    "Compare arrays, linked lists, stacks, and queues.",
    "Walk through binary search step by step.",
    "Explain BFS vs DFS on graphs.",
  ],
  OS: [
    "What is the difference between a process and a thread?",
    "Explain CPU scheduling algorithms (FCFS, SJF, Round Robin).",
    "What causes deadlocks and how are they prevented?",
    "How do virtual memory and paging work?",
  ],
  CN: [
    "Explain the 7 layers of the OSI model.",
    "Compare TCP and UDP with real-world examples.",
    "What happens step by step when you open a URL in a browser?",
    "Explain IP addressing and subnetting basics.",
  ],
  "AI/ML": [
    "What is Machine Learning?",
    "Explain the difference between AI and ML.",
    "Supervised vs unsupervised learning with examples.",
    "What are overfitting and underfitting?",
  ],
  Mathematics: [
    "Explain eigenvalues and eigenvectors intuitively.",
    "What is Bayes' theorem with a real-life example?",
    "Explain derivatives and gradients for beginners.",
    "What is the difference between permutations and combinations?",
  ],
};

export const MAX_QUESTION_LENGTH = 4000;
