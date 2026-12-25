import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import {
  ACTION_LABELS,
  BRAND_LOGO,
  HERO_IMAGE,
  STUDY_NOTES,
  SUBJECT_ACCENT,
  SUBJECT_LABELS,
  VIDEO_LECTURES,
} from '../data/curriculum';
import type {
  AiRecommendation,
  NavTab,
  StudyProgress,
  StudyTask,
  Subject,
  TestAttempt,
} from '../types';
import { useAuth } from './AuthContext';
import { MediaImage } from './MediaImage';

interface OverviewDashboardProps {
  attempts: TestAttempt[];
  tasks: StudyTask[];
  progressMap: Record<string, StudyProgress>;
  onNavigate: (tab: NavTab, options?: { studyMode?: 'notes' | 'lectures'; subject?: 'All' | Subject }) => void;
  onToggleTask: (task: StudyTask) => Promise<void>;
  onAddRecommendationToPlan: (item: AiRecommendation['priorityFocus'][number]) => Promise<void>;
}

function getDaysUntil(dateStr?: string): number {
  const target = dateStr ? new Date(`${dateStr}T09:00:00`) : new Date('2027-05-02T09:00:00');
  const diff = Math.ceil((target.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

export function OverviewDashboard({
  attempts,
  tasks,
  progressMap,
  onNavigate,
  onToggleTask,
  onAddRecommendationToPlan,
}: OverviewDashboardProps) {
  const { user, profile, signInWithGoogle } = useAuth();
  const [aiRec, setAiRec] = useState<AiRecommendation | null>(null);
  const [loadingRec, setLoadingRec] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);

  const daysLeft = useMemo(() => getDaysUntil(profile?.examDate), [profile?.examDate]);

  const completedCount = useMemo(
    () => Object.values(progressMap).filter((p) => p.completed).length,
    [progressMap]
  );
  const totalContent = STUDY_NOTES.length + VIDEO_LECTURES.length;

  const latestAttempt = attempts[0] ?? null;
  const averageAccuracy = useMemo(() => {
    if (!attempts.length) return null;
    const total = attempts.reduce((acc, a) => acc + a.accuracyPercent, 0);
    return Math.round(total / attempts.length);
  }, [attempts]);

  const subjectAverages = useMemo(() => {
    if (!attempts.length) return null;
    const bioPct = Math.round(
      (attempts.reduce((s, a) => s + Math.max(0, a.biologyScore) / Math.max(1, a.maxScore * 0.5), 0) /
        attempts.length) *
        100
    );
    const phyPct = Math.round(
      (attempts.reduce((s, a) => s + Math.max(0, a.physicsScore) / Math.max(1, a.maxScore * 0.25), 0) /
        attempts.length) *
        100
    );
    const chemPct = Math.round(
      (attempts.reduce((s, a) => s + Math.max(0, a.chemistryScore) / Math.max(1, a.maxScore * 0.25), 0) /
        attempts.length) *
        100
    );
    return [
      { subject: 'जीव विज्ञान', score: Math.min(100, bioPct), fill: '#0F766E' },
      { subject: 'भौतिक विज्ञान', score: Math.min(100, phyPct), fill: '#1D4ED8' },
      { subject: 'रसायन विज्ञान', score: Math.min(100, chemPct), fill: '#B45309' },
    ];
  }, [attempts]);

  const trendData = useMemo(
    () =>
      [...attempts]
        .reverse()
        .slice(-8)
        .map((a, idx) => ({
          label: `टेस्ट ${idx + 1}`,
          pct: Math.max(0, Math.round((a.totalScore / Math.max(1, a.maxScore)) * 100)),
          score: `${a.totalScore}/${a.maxScore}`,
        })),
    [attempts]
  );

  const weakChapters = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of attempts) {
      for (const ch of a.weakChapters) {
        counts[ch] = (counts[ch] || 0) + 1;
      }
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name]) => name);
  }, [attempts]);

  const todayStr = new Date().toISOString().slice(0, 10);
  const upcomingTasks = useMemo(() => tasks.filter((t) => !t.completed).slice(0, 4), [tasks]);

  const fetchAiRecommendations = async () => {
    setLoadingRec(true);
    setRecError(null);
    try {
      const res = await fetch('/api/ai/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetScore: profile?.targetScore ?? 660,
          dailyGoalHours: profile?.dailyGoalHours ?? 6,
          weakChapters,
          subjectScores: {
            biology: subjectAverages?.[0]?.score ?? 0,
            physics: subjectAverages?.[1]?.score ?? 0,
            chemistry: subjectAverages?.[2]?.score ?? 0,
          },
          recentAccuracy: averageAccuracy ?? 0,
          examDaysLeft: daysLeft,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'सुझाव तैयार नहीं हो सके।');
      setAiRec(data as AiRecommendation);
    } catch (err) {
      setRecError(err instanceof Error ? err.message : 'AI मेंटर सेवा से संपर्क नहीं हो सका।');
    } finally {
      setLoadingRec(false);
    }
  };

  return (
    <div className="space-y-12">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center py-4 lg:py-8">
          <p className="text-xs font-medium text-[#0F766E] mb-3">
            NEET UG {profile?.targetYear || '2027'} · हिंदी माध्यम विशेष
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] text-[#0F172A] leading-[1.2] tracking-tight mb-5">
            आपकी मेडिकल सीट के लिए सटीक और अनुशासित तैयारी।
          </h1>
          <p className="text-base text-[#475569] leading-relaxed max-w-xl mb-8">
            NCERT-आधारित हिंदी नोट्स, इंटरैक्टिव कॉन्सेप्ट लेक्चर, असली +4/−1 मॉक टेस्ट और रानु के साथ AI-निर्देशित स्टडी प्लान — अब शुद्ध हिंदी माध्यम के छात्रों के लिए।
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('tests')}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              मॉक टेस्ट शुरू करें
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('study', { studyMode: 'notes' })}
              className="text-sm font-medium text-[#334155] hover:text-[#0F172A] underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              NCERT नोट्स देखें
            </button>
          </div>
          {!user && (
            <p className="text-xs text-[#64748B] mt-6">
              अपना स्कोर और स्टडी प्लान सेव करना चाहते हैं?{' '}
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="text-[#0F766E] font-medium hover:underline cursor-pointer"
              >
                Google से साइन इन करें
              </button>
              ।
            </p>
          )}
        </div>

        <div className="lg:col-span-6 overflow-hidden rounded-lg border border-[#E2E8EE] bg-[#EEF2F5] min-h-[280px] lg:min-h-[380px]">
          <MediaImage
            src={HERO_IMAGE}
            alt="चिकित्सा प्रवेश परीक्षा अध्ययन मेज़, एटलस और स्टेथोस्कोप"
            fallbackLabel="NEETPREP WITH RANU"
            className="w-full h-full object-cover lg:h-full"
          />
        </div>
      </section>

      {/* 4-Column Metric Strip */}
      <section aria-label="तैयारी सारांश" className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E8EE] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8EE]">
        <div className="p-6">
          <p className="text-xs text-[#64748B]">परीक्षा में शेष दिन</p>
          <p className="font-mono-tabular text-3xl font-semibold text-[#0F172A] mt-1.5">{daysLeft}</p>
          <p className="text-xs text-[#64748B] mt-1">लक्ष्य स्कोर {profile?.targetScore ?? 660}/720</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#64748B]">पिछला मॉक स्कोर</p>
          <p className="font-mono-tabular text-3xl font-semibold text-[#0F172A] mt-1.5">
            {latestAttempt ? `${latestAttempt.totalScore}/${latestAttempt.maxScore}` : '—'}
          </p>
          <p className="text-xs text-[#64748B] mt-1 truncate">
            {latestAttempt ? latestAttempt.testTitle : 'पहला मॉक टेस्ट दें'}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#64748B]">औसत सटीकता</p>
          <p className="font-mono-tabular text-3xl font-semibold text-[#0F766E] mt-1.5">
            {averageAccuracy !== null ? `${averageAccuracy}%` : '—'}
          </p>
          <p className="text-xs text-[#64748B] mt-1 tabular-nums">
            कुल {attempts.length} सहेजे गए प्रयास
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#64748B]">पूर्ण अध्ययन सामग्री</p>
          <p className="font-mono-tabular text-3xl font-semibold text-[#0F172A] mt-1.5">
            {completedCount}/{totalContent}
          </p>
          <p className="text-xs text-[#64748B] mt-1">नोट्स और वीडियो लेक्चर</p>
        </div>
      </section>

      {/* Performance Analytics */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8EE] pb-3">
          <div>
            <h2 className="font-display text-2xl text-[#0F172A]">प्रदर्शन विश्लेषण</h2>
            <p className="text-sm text-[#64748B]">अपने सहेजे गए मॉक टेस्ट से अंक ग्राफ़ और विषयवार संतुलन देखें।</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tests')}
            className="text-sm font-medium text-[#0F766E] hover:text-[#115E59] cursor-pointer"
          >
            मॉक टेस्ट खोलें →
          </button>
        </div>

        {attempts.length === 0 ? (
          <div className="bg-white border border-[#E2E8EE] rounded-lg p-10 text-center space-y-3">
            <h3 className="text-base font-semibold text-[#0F172A]">अभी कोई टेस्ट डेटा उपलब्ध नहीं है</h3>
            <p className="text-sm text-[#475569] max-w-md mx-auto">
              पहला टाइम्ड मॉक टेस्ट दें ताकि आपका लाइव स्कोर ग्राफ़, विषयवार प्रतिशत और कमजोर अध्यायों की सूची यहाँ दिखे।
            </p>
            <button
              type="button"
              onClick={() => onNavigate('tests')}
              className="mt-2 px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md cursor-pointer"
            >
              पहला मॉक टेस्ट शुरू करें
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-[#E2E8EE] rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-[#0F172A]">अंक प्रगति (अधिकतम अंकों का %)</h3>
                <span className="text-xs text-[#64748B] tabular-nums">पिछले {trendData.length} टेस्ट</span>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8EE" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                    <Tooltip
                      formatter={(value) => [`${String(value)}%`, 'स्कोर']}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E8EE',
                        borderRadius: '6px',
                        fontSize: '12px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="pct"
                      stroke="#0F766E"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#0F766E' }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E2E8EE] rounded-lg p-6">
              <h3 className="text-sm font-semibold text-[#0F172A] mb-4">विषयवार प्रदर्शन (%)</h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={subjectAverages || []} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8EE" />
                    <XAxis dataKey="subject" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                    <Tooltip
                      formatter={(value) => [`${String(value)}%`, 'औसत']}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E8EE',
                        borderRadius: '6px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="score" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* AI Recommendations & Tasks */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E2E8EE] rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl text-[#0F172A]">AI अध्ययन सुझाव</h2>
              <p className="text-sm text-[#64748B] mt-1">
                आपके लक्ष्य स्कोर, शेष दिनों और कमजोर अध्यायों पर आधारित व्यक्तिगत हिंदी मार्गदर्शन।
              </p>
            </div>
            <button
              type="button"
              disabled={loadingRec}
              onClick={() => void fetchAiRecommendations()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {loadingRec && <Loader2 className="h-4 w-4 animate-spin" />}
              {aiRec ? 'नए सुझाव लें' : 'सुझाव प्राप्त करें'}
            </button>
          </div>

          {recError && (
            <div className="bg-red-50 border border-red-200 text-[#B91C1C] text-sm px-4 py-3 rounded-md">
              {recError}
            </div>
          )}

          {!aiRec && !loadingRec && (
            <div className="border-t border-[#E2E8EE] pt-5 space-y-2 text-sm text-[#475569]">
              <p>
                {weakChapters.length
                  ? `आपके मॉक टेस्ट से पहचाने गए मुख्य अध्याय: ${weakChapters.slice(0, 3).join(', ')}।`
                  : '"सुझाव प्राप्त करें" पर क्लिक करें और अपने दैनिक समय के अनुसार उच्च-महत्व वाले NCERT अध्याय जानें।'}
              </p>
            </div>
          )}

          {aiRec && (
            <div className="border-t border-[#E2E8EE] pt-5 space-y-5">
              <p className="text-sm text-[#334155] leading-relaxed">{aiRec.summary}</p>
              <div className="divide-y divide-[#E2E8EE]">
                {aiRec.priorityFocus.map((item, idx) => (
                  <div
                    key={`${item.chapter}-${idx}`}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs text-[#64748B]">
                        <span className={`font-medium ${SUBJECT_ACCENT[item.subject]?.text || 'text-[#0F766E]'}`}>
                          {SUBJECT_LABELS[item.subject] || item.subject}
                        </span>
                        {' · '}
                        {ACTION_LABELS[item.actionType] || item.actionType}
                        {' · '}
                        <span className="tabular-nums">{item.estimatedMinutes} मिनट</span>
                      </p>
                      <p className="text-sm font-semibold text-[#0F172A] mt-0.5">{item.chapter}</p>
                      <p className="text-xs text-[#475569] mt-0.5">{item.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onAddRecommendationToPlan(item)}
                      className="text-xs font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap self-start sm:self-center cursor-pointer"
                    >
                      + प्लानर में जोड़ें
                    </button>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#475569] bg-[#F6F8F9] p-3.5 rounded-md leading-relaxed">
                <span className="font-semibold text-[#0F172A]">साप्ताहिक रणनीति: </span>
                {aiRec.weeklyStrategy}
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E2E8EE] rounded-lg p-6 flex items-center gap-5">
            <MediaImage
              src={BRAND_LOGO}
              alt="NEETPREP WITH RANU आधिकारिक लोगो"
              fallbackLabel="NEETPREP WITH RANU"
              className="h-24 w-24 rounded-lg object-contain bg-white shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display text-lg font-semibold text-[#0F172A] leading-snug">
                NEETPREP WITH RANU
              </p>
              <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                NEET UG हिंदी माध्यम के छात्रों के लिए व्यक्तिगत मार्गदर्शन, NCERT नोट्स और AI-आधारित अभ्यास।
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E2E8EE] rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8EE] pb-3">
            <h2 className="font-display text-xl text-[#0F172A]">आगामी अध्ययन कार्य</h2>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-xs font-medium text-[#0F766E] hover:text-[#115E59] cursor-pointer"
            >
              प्लानर खोलें →
            </button>
          </div>

          {upcomingTasks.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <p className="text-sm text-[#475569]">अभी कोई लंबित अध्ययन कार्य नहीं है।</p>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="text-sm font-medium text-[#0F766E] hover:underline cursor-pointer"
              >
                अपना साप्ताहिक शेड्यूल बनाएं
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E2E8EE]">
              {upcomingTasks.map((task) => (
                <li key={task.id} className="py-3 flex items-start gap-3">
                  <button
                    type="button"
                    aria-label={`${task.title} पूर्ण करें`}
                    onClick={() => void onToggleTask(task)}
                    className="mt-0.5 text-[#94A3B8] hover:text-[#0F766E] cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#0F172A] truncate">{task.title}</p>
                    <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                      {SUBJECT_LABELS[task.subject] || task.subject} ·{' '}
                      {task.scheduledDate === todayStr ? 'आज' : task.scheduledDate} · {task.durationMinutes} मिनट
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          </div>
        </div>
      </section>
    </div>
  );
}
