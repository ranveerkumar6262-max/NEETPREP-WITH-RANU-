export type NavTab = 'overview' | 'study' | 'tests' | 'planner' | 'doubts';

export type Subject = 'Biology' | 'Physics' | 'Chemistry';

export type TaskSubject = Subject | 'Revision' | 'Mock Test';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  targetYear: '2027' | '2028' | '2029';
  targetScore: number;
  dailyGoalHours: number;
  examDate: string;
  weakTopics: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudySection {
  heading: string;
  body: string;
  formula?: string;
  keyPoints: string[];
}

export interface StudyNote {
  id: string;
  title: string;
  subject: Subject;
  chapter: string;
  classLevel: 'Class 11' | 'Class 12';
  weightage: string;
  readMinutes: number;
  summary: string;
  sections: StudySection[];
  neetTrap: string;
}

export interface LectureSegment {
  timeSec: number;
  label: string;
  headline: string;
  note: string;
  formula?: string;
}

export interface VideoLecture {
  id: string;
  title: string;
  subject: Subject;
  chapter: string;
  instructor: string;
  durationSec: number;
  difficulty: 'Foundation' | 'Core' | 'High-Yield';
  diagramType: 'bohr' | 'cardiac' | 'prism' | 'capacitor' | 'sn-curve' | 'equilibrium';
  summary: string;
  segments: LectureSegment[];
}

export interface MockQuestion {
  id: string;
  subject: Subject;
  chapter: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface MockTest {
  id: string;
  title: string;
  description: string;
  subjectFilter: 'All' | Subject;
  durationMinutes: number;
  marksPerCorrect: number;
  negativeMarks: number;
  questions: MockQuestion[];
}

export interface TestAttempt {
  id: string;
  ownerId: string;
  testId: string;
  testTitle: string;
  subjectFilter: 'All' | Subject;
  totalScore: number;
  maxScore: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  accuracyPercent: number;
  durationSeconds: number;
  biologyScore: number;
  physicsScore: number;
  chemistryScore: number;
  weakChapters: string[];
  createdAt?: { seconds?: number; nanoseconds?: number } | null;
}

export interface StudyTask {
  id: string;
  ownerId: string;
  title: string;
  subject: TaskSubject;
  chapter: string;
  scheduledDate: string;
  durationMinutes: number;
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
  source: 'manual' | 'ai';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudyProgress {
  id: string;
  ownerId: string;
  itemId: string;
  itemType: 'note' | 'lecture';
  subject: Subject;
  completed: boolean;
  bookmarked: boolean;
  updatedAt?: unknown;
}

export interface Doubt {
  id: string;
  authorId: string;
  authorName: string;
  subject: Subject;
  chapter: string;
  title: string;
  body: string;
  status: 'open' | 'answered';
  upvoteCount: number;
  answerCount: number;
  createdAt?: { seconds?: number; nanoseconds?: number } | null;
  updatedAt?: { seconds?: number; nanoseconds?: number } | null;
}

export interface DoubtAnswer {
  id: string;
  doubtId: string;
  authorId: string;
  authorName: string;
  body: string;
  isAiGenerated: boolean;
  createdAt?: { seconds?: number; nanoseconds?: number } | null;
}

export interface AiRecommendation {
  summary: string;
  priorityFocus: {
    subject: Subject;
    chapter: string;
    reason: string;
    actionType: 'Read Notes' | 'Watch Lecture' | 'Take Drill';
    estimatedMinutes: number;
  }[];
  weeklyStrategy: string;
}

export interface AiDoubtSolution {
  explanation: string;
  keyConcept: string;
  ncertReference: string;
  followUpTip: string;
}
