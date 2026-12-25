import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  HelpCircle,
  Loader2,
  XCircle,
} from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  MOCK_TESTS,
  SUBJECT_ACCENT,
  SUBJECT_LABELS,
} from '../data/curriculum';
import type { MockTest, TestAttempt } from '../types';
import { useAuth } from './AuthContext';

interface MockTestsViewProps {
  attempts: TestAttempt[];
  onSaveAttempt: (attempt: Omit<TestAttempt, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  onAddWeakTask: (subject: 'Biology' | 'Physics' | 'Chemistry', chapter: string) => Promise<void>;
}

interface CompletedSummary {
  test: MockTest;
  answers: Record<string, number>;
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
  savedToCloud: boolean;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function MockTestsView({ attempts, onSaveAttempt, onAddWeakTask }: MockTestsViewProps) {
  const { user, signInWithGoogle } = useAuth();
  const [activeTest, setActiveTest] = useState<MockTest | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CompletedSummary | null>(null);
  const [aiExplanations, setAiExplanations] = useState<Record<string, string>>({});
  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const startTest = (test: MockTest) => {
    setResult(null);
    setAiExplanations({});
    setAiError(null);
    setActiveTest(test);
    setCurrentIdx(0);
    setAnswers({});
    setFlagged({});
    setSecondsLeft(test.durationMinutes * 60);
  };

  const finishTest = useCallback(async () => {
    if (!activeTest || submitting) return;
    setSubmitting(true);

    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    let biologyScore = 0;
    let physicsScore = 0;
    let chemistryScore = 0;
    const wrongChapterSet = new Set<string>();

    for (const q of activeTest.questions) {
      const picked = answers[q.id];
      if (picked === undefined) {
        unattemptedCount += 1;
        continue;
      }
      if (picked === q.correctIndex) {
        correctCount += 1;
        if (q.subject === 'Biology') biologyScore += activeTest.marksPerCorrect;
        if (q.subject === 'Physics') physicsScore += activeTest.marksPerCorrect;
        if (q.subject === 'Chemistry') chemistryScore += activeTest.marksPerCorrect;
      } else {
        incorrectCount += 1;
        wrongChapterSet.add(q.chapter);
        if (q.subject === 'Biology') biologyScore -= activeTest.negativeMarks;
        if (q.subject === 'Physics') physicsScore -= activeTest.negativeMarks;
        if (q.subject === 'Chemistry') chemistryScore -= activeTest.negativeMarks;
      }
    }

    const totalScore = biologyScore + physicsScore + chemistryScore;
    const maxScore = activeTest.questions.length * activeTest.marksPerCorrect;
    const attempted = correctCount + incorrectCount;
    const accuracyPercent = attempted > 0 ? Math.round((correctCount / attempted) * 100) : 0;
    const durationSeconds = Math.max(1, activeTest.durationMinutes * 60 - secondsLeft);
    const weakChapters = Array.from(wrongChapterSet).slice(0, 10);

    let savedToCloud = false;
    if (user) {
      await onSaveAttempt({
        testId: activeTest.id,
        testTitle: activeTest.title,
        subjectFilter: activeTest.subjectFilter,
        totalScore,
        maxScore,
        correctCount,
        incorrectCount,
        unattemptedCount,
        accuracyPercent,
        durationSeconds,
        biologyScore,
        physicsScore,
        chemistryScore,
        weakChapters,
      });
      savedToCloud = true;
    }

    setResult({
      test: activeTest,
      answers,
      totalScore,
      maxScore,
      correctCount,
      incorrectCount,
      unattemptedCount,
      accuracyPercent,
      durationSeconds,
      biologyScore,
      physicsScore,
      chemistryScore,
      weakChapters,
      savedToCloud,
    });
    setActiveTest(null);
    setSubmitting(false);
  }, [activeTest, answers, onSaveAttempt, secondsLeft, submitting, user]);

  useEffect(() => {
    if (!activeTest) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          void finishTest();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeTest, finishTest]);

  const requestAiExplanation = async (questionId: string) => {
    if (!result) return;
    const q = result.test.questions.find((item) => item.id === questionId);
    if (!q) return;

    setAiLoadingId(questionId);
    setAiError(null);
    try {
      const pickedIdx = result.answers[q.id];
      const res = await fetch('/api/ai/explain-question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q.prompt,
          options: q.options,
          correctAnswer: q.options[q.correctIndex],
          selectedAnswer: pickedIdx !== undefined ? q.options[pickedIdx] : null,
          subject: q.subject,
          chapter: q.chapter,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'व्याख्या लोड नहीं हो सकी।');
      setAiExplanations((prev) => ({ ...prev, [questionId]: data.explanation }));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI व्याख्या प्राप्त करने में त्रुटि हुई।');
    } finally {
      setAiLoadingId(null);
    }
  };

  const attemptsByTest = useMemo(() => {
    const map: Record<string, TestAttempt[]> = {};
    for (const a of attempts) {
      if (!map[a.testId]) map[a.testId] = [];
      map[a.testId].push(a);
    }
    return map;
  }, [attempts]);

  if (activeTest) {
    const q = activeTest.questions[currentIdx];
    const picked = answers[q.id];
    const isFlagged = !!flagged[q.id];
    const answeredCount = Object.keys(answers).length;
    const lowTime = secondsLeft < 120;

    return (
      <div className="space-y-6">
        <div className="bg-white border border-[#E2E8EE] rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#64748B]">
              {activeTest.title} · +{activeTest.marksPerCorrect} / −{activeTest.negativeMarks} अंक योजना
            </p>
            <p className="text-sm font-medium text-[#0F172A] tabular-nums mt-0.5">
              प्रश्न {currentIdx + 1} / {activeTest.questions.length} · {answeredCount} उत्तरित
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div
              className={`inline-flex items-center gap-2 font-mono-tabular text-base font-semibold ${
                lowTime ? 'text-[#B91C1C]' : 'text-[#0F172A]'
              }`}
            >
              <Clock className="h-4 w-4" />
              {formatTimer(secondsLeft)}
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void finishTest()}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              {submitting ? 'सबमिट हो रहा है...' : 'टेस्ट सबमिट करें'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
          <div className="lg:col-span-3 bg-white border border-[#E2E8EE] rounded-lg p-6 sm:p-8 flex flex-col justify-between min-h-[420px]">
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <p className="text-xs text-[#64748B]">
                  <span className={`font-medium ${SUBJECT_ACCENT[q.subject].text}`}>
                    {SUBJECT_LABELS[q.subject]}
                  </span>
                  {' · '}
                  {q.chapter}
                  {' · '}
                  {DIFFICULTY_LABELS[q.difficulty]}
                </p>
                <button
                  type="button"
                  onClick={() => setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                  className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                    isFlagged ? 'bg-[#FFFBEB] text-[#B45309]' : 'text-[#64748B] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {isFlagged ? 'समीक्षा के लिए चिह्नित' : 'समीक्षा हेतु चिह्नित करें'}
                </button>
              </div>

              <h2 className="text-lg sm:text-xl font-medium text-[#0F172A] leading-relaxed">
                {q.prompt}
              </h2>

              <div className="space-y-3">
                {q.options.map((opt, idx) => {
                  const selected = picked === idx;
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                      className={`w-full text-left px-4 py-3.5 rounded-md border transition-colors flex items-start gap-3 cursor-pointer ${
                        selected
                          ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F172A]'
                          : 'border-[#E2E8EE] bg-white hover:border-[#CBD5E1] text-[#334155]'
                      }`}
                    >
                      <span
                        className={`font-mono-tabular text-xs font-semibold w-6 h-6 rounded flex items-center justify-center shrink-0 mt-0.5 ${
                          selected ? 'bg-[#0F766E] text-white' : 'bg-[#F1F5F9] text-[#475569]'
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="text-sm sm:text-[15px] leading-snug">{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-8 pt-5 border-t border-[#E2E8EE] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={picked === undefined}
                onClick={() =>
                  setAnswers((prev) => {
                    const next = { ...prev };
                    delete next[q.id];
                    return next;
                  })
                }
                className="text-sm text-[#64748B] hover:text-[#0F172A] disabled:opacity-40 cursor-pointer"
              >
                उत्तर हटाएं
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 px-4 py-2 text-sm font-medium text-[#334155] border border-[#E2E8EE] rounded-md hover:bg-[#F6F8F9] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  पिछला
                </button>
                <button
                  type="button"
                  disabled={currentIdx === activeTest.questions.length - 1}
                  onClick={() => setCurrentIdx((i) => Math.min(activeTest.questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 px-4 py-2 text-sm font-medium text-white bg-[#0F172A] hover:bg-slate-800 disabled:opacity-40 rounded-md cursor-pointer"
                >
                  अगला
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <aside className="bg-white border border-[#E2E8EE] rounded-lg p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#0F172A]">प्रश्न सूची</h3>
            <div className="grid grid-cols-5 gap-2">
              {activeTest.questions.map((item, idx) => {
                const isAns = answers[item.id] !== undefined;
                const isFl = !!flagged[item.id];
                const isCur = idx === currentIdx;
                let style = 'bg-[#F1F5F9] text-[#475569] border-transparent';
                if (isAns) style = 'bg-[#0F766E] text-white border-[#0F766E]';
                if (isFl) style = 'bg-[#FFFBEB] text-[#B45309] border-[#F59E0B]';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`h-9 rounded-md border text-xs font-mono-tabular font-medium transition-colors cursor-pointer ${style} ${
                      isCur ? 'ring-2 ring-offset-1 ring-[#0F172A]' : ''
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <div className="pt-3 border-t border-[#E2E8EE] space-y-1.5 text-xs text-[#64748B]">
              <p>हरा-नीला: उत्तरित ({answeredCount})</p>
              <p>पीला किनारा: समीक्षा ({Object.values(flagged).filter(Boolean).length})</p>
              <p>स्लेटी: शेष ({activeTest.questions.length - answeredCount})</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTest(null)}
              className="w-full py-2 text-xs font-medium text-[#B91C1C] hover:bg-red-50 rounded-md transition-colors cursor-pointer"
            >
              बिना सेव किए बाहर निकलें
            </button>
          </aside>
        </div>
      </div>
    );
  }

  if (result) {
    return (
      <div className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8EE] pb-6">
          <div>
            <p className="text-xs text-[#64748B] mb-1">पूर्ण टेस्ट रिपोर्ट</p>
            <h1 className="font-display text-3xl text-[#0F172A]">{result.test.title}</h1>
            {!result.savedToCloud && (
              <p className="text-sm text-[#B45309] mt-2">
                पूर्वावलोकन मोड — स्कोर सहेजने के लिए{' '}
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="underline font-medium cursor-pointer"
                >
                  Google से साइन इन करें
                </button>
                ।
              </p>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => startTest(result.test)}
              className="px-4 py-2 text-sm font-medium text-[#0F172A] border border-[#E2E8EE] bg-white hover:bg-[#F6F8F9] rounded-md cursor-pointer"
            >
              पुनः टेस्ट दें
            </button>
            <button
              type="button"
              onClick={() => setResult(null)}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md cursor-pointer"
            >
              सभी मॉक टेस्ट
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E8EE] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8EE]">
          <div className="p-5">
            <p className="text-xs text-[#64748B]">कुल अंक</p>
            <p className="font-mono-tabular text-2xl font-semibold text-[#0F172A] mt-1">
              {result.totalScore} / {result.maxScore}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-[#64748B]">सटीकता</p>
            <p className="font-mono-tabular text-2xl font-semibold text-[#0F766E] mt-1">
              {result.accuracyPercent}%
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-[#64748B]">सही · गलत · छोड़े गए</p>
            <p className="font-mono-tabular text-2xl font-semibold text-[#0F172A] mt-1">
              {result.correctCount} · {result.incorrectCount} · {result.unattemptedCount}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-[#64748B]">लगा समय</p>
            <p className="font-mono-tabular text-2xl font-semibold text-[#0F172A] mt-1">
              {formatTimer(result.durationSeconds)}
            </p>
          </div>
        </div>

        {aiError && (
          <div className="bg-red-50 border border-red-200 text-[#B91C1C] text-sm px-4 py-3 rounded-md">
            {aiError}
          </div>
        )}

        <div className="space-y-4">
          <h2 className="font-display text-2xl text-[#0F172A]">उत्तर कुंजी और विस्तृत व्याख्या</h2>
          <div className="divide-y divide-[#E2E8EE] bg-white border border-[#E2E8EE] rounded-lg">
            {result.test.questions.map((q, idx) => {
              const picked = result.answers[q.id];
              const isCorrect = picked === q.correctIndex;
              const isSkipped = picked === undefined;
              return (
                <div key={q.id} className="p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-[#64748B]">
                      <span className="font-mono-tabular font-semibold text-[#0F172A]">प्र.{idx + 1}</span>
                      <span aria-hidden="true">·</span>
                      <span className={SUBJECT_ACCENT[q.subject].text}>{SUBJECT_LABELS[q.subject]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.chapter}</span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium">
                      {isSkipped ? (
                        <span className="inline-flex items-center gap-1 text-[#64748B]">
                          <HelpCircle className="h-3.5 w-3.5" /> अनुत्तरित (0)
                        </span>
                      ) : isCorrect ? (
                        <span className="inline-flex items-center gap-1 text-[#15803D]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> सही (+{result.test.marksPerCorrect})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#B91C1C]">
                          <XCircle className="h-3.5 w-3.5" /> गलत (−{result.test.negativeMarks})
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-sm sm:text-base font-medium text-[#0F172A]">{q.prompt}</p>
                  <p className="text-sm text-[#334155]">
                    <span className="font-medium text-[#15803D]">सही उत्तर:</span> {q.options[q.correctIndex]}
                    {!isSkipped && !isCorrect && (
                      <>
                        {' · '}
                        <span className="font-medium text-[#B91C1C]">आपका उत्तर:</span> {q.options[picked]}
                      </>
                    )}
                  </p>
                  <p className="text-sm text-[#475569] leading-relaxed">{q.explanation}</p>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <button
                      type="button"
                      disabled={aiLoadingId === q.id}
                      onClick={() => void requestAiExplanation(q.id)}
                      className="text-xs font-medium text-[#0F766E] hover:text-[#115E59] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {aiLoadingId === q.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      रानु AI से सरल हिंदी में समझें
                    </button>
                    {!isCorrect && (
                      <button
                        type="button"
                        onClick={() => void onAddWeakTask(q.subject, q.chapter)}
                        className="text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                      >
                        इस अध्याय का रिवीज़न प्लानर में जोड़ें
                      </button>
                    )}
                  </div>

                  {aiExplanations[q.id] && (
                    <div className="mt-2 bg-[#F0FDFA] border border-[#CCFBF1] rounded-md p-4 text-sm text-[#134E4A] leading-relaxed">
                      <p className="text-xs font-semibold text-[#0F766E] mb-1">रानु AI की व्याख्या</p>
                      {aiExplanations[q.id]}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E2E8EE] pb-6">
        <h1 className="font-display text-3xl sm:text-4xl text-[#0F172A] tracking-tight">
          NEET मॉक टेस्ट
        </h1>
        <p className="text-sm sm:text-base text-[#475569] mt-2 max-w-2xl">
          असली +4 / −1 अंक योजना, टाइमर, तुरंत परिणाम विश्लेषण और कमजोर अध्यायों की पहचान के साथ हिंदी माध्यम अभ्यास परीक्षाएँ।
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {MOCK_TESTS.map((test) => {
          const past = attemptsByTest[test.id] || [];
          const best = past.length ? Math.max(...past.map((p) => p.totalScore)) : null;
          const maxMarks = test.questions.length * test.marksPerCorrect;

          return (
            <article
              key={test.id}
              className="bg-white border border-[#E2E8EE] rounded-lg p-6 flex flex-col justify-between hover:border-[#CBD5E1] transition-colors"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-[#64748B] mb-2">
                  <span className="font-medium text-[#0F172A]">
                    {test.subjectFilter === 'All' ? 'संपूर्ण पाठ्यक्रम' : SUBJECT_LABELS[test.subjectFilter]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{test.questions.length} प्रश्न</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{test.durationMinutes} मिनट</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">+{test.marksPerCorrect}/−{test.negativeMarks}</span>
                </div>
                <h2 className="font-display text-xl font-medium text-[#0F172A] mb-2">{test.title}</h2>
                <p className="text-sm text-[#475569] leading-relaxed">{test.description}</p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#E2E8EE] flex items-center justify-between gap-4">
                <div className="text-xs text-[#64748B] tabular-nums">
                  {best !== null
                    ? `सर्वश्रेष्ठ: ${best}/${maxMarks} · ${past.length} प्रयास`
                    : `अधिकतम अंक: ${maxMarks}`}
                </div>
                <button
                  type="button"
                  onClick={() => startTest(test)}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {past.length ? 'पुनः दें' : 'टेस्ट शुरू करें'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {attempts.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl text-[#0F172A]">पिछले प्रयास</h2>
          <div className="bg-white border border-[#E2E8EE] rounded-lg overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[600px]">
              <thead className="border-b border-[#E2E8EE] text-xs text-[#64748B] font-medium">
                <tr>
                  <th className="py-3 px-5">टेस्ट</th>
                  <th className="py-3 px-4 text-right">अंक</th>
                  <th className="py-3 px-4 text-right">सटीकता</th>
                  <th className="py-3 px-4 text-right">समय</th>
                  <th className="py-3 px-5">रिवीज़न हेतु अध्याय</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8EE]">
                {attempts.slice(0, 10).map((a) => (
                  <tr key={a.id} className="hover:bg-[#F6F8F9]">
                    <td className="py-3 px-5 font-medium text-[#0F172A]">{a.testTitle}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-[#0F172A]">
                      {a.totalScore}/{a.maxScore}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-[#0F766E]">
                      {a.accuracyPercent}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-[#64748B]">
                      {formatTimer(a.durationSeconds)}
                    </td>
                    <td className="py-3 px-5 text-xs text-[#475569] truncate max-w-[240px]">
                      {a.weakChapters.length ? a.weakChapters.slice(0, 2).join(', ') : 'सभी अध्याय मज़बूत'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
