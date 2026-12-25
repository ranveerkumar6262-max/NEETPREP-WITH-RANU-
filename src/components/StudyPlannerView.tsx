import { useMemo, useState, type FormEvent } from 'react';
import { Check, Loader2, Plus, Trash2 } from 'lucide-react';
import {
  CHAPTER_SUGGESTIONS,
  PRIORITY_LABELS,
  SUBJECT_ACCENT,
  SUBJECT_LABELS,
} from '../data/curriculum';
import type { StudyTask, Subject, TaskSubject, TestAttempt } from '../types';
import { useAuth } from './AuthContext';

interface StudyPlannerViewProps {
  tasks: StudyTask[];
  attempts: TestAttempt[];
  onCreateTask: (task: Omit<StudyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onCreateManyTasks: (tasks: Omit<StudyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>[]) => Promise<void>;
  onToggleTask: (task: StudyTask) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

interface GeneratedPlan {
  planSummary: string;
  tasks: {
    title: string;
    subject: TaskSubject;
    chapter: string;
    scheduledDate: string;
    durationMinutes: number;
    priority: 'high' | 'medium' | 'low';
  }[];
}

export function StudyPlannerView({
  tasks,
  attempts,
  onCreateTask,
  onCreateManyTasks,
  onToggleTask,
  onDeleteTask,
}: StudyPlannerViewProps) {
  const { user, profile, signInWithGoogle } = useAuth();
  const today = new Date().toISOString().slice(0, 10);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<TaskSubject>('Biology');
  const [chapter, setChapter] = useState('');
  const [scheduledDate, setScheduledDate] = useState(today);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [priority, setPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [submitting, setSubmitting] = useState(false);

  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'done'>('all');

  const [aiSubjects, setAiSubjects] = useState<Subject[]>(['Biology', 'Physics', 'Chemistry']);
  const [daysCount, setDaysCount] = useState(5);
  const [generating, setGenerating] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState<GeneratedPlan | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const weakChapters = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of attempts) {
      for (const ch of a.weakChapters) counts[ch] = (counts[ch] || 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name]) => name);
  }, [attempts]);

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        if (statusFilter === 'active') return !t.completed;
        if (statusFilter === 'done') return t.completed;
        return true;
      })
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
  }, [tasks, statusFilter]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.completed).length;
    const totalMins = tasks.reduce((s, t) => s + t.durationMinutes, 0);
    const doneMins = tasks.filter((t) => t.completed).reduce((s, t) => s + t.durationMinutes, 0);
    return { total, done, totalHours: (totalMins / 60).toFixed(1), doneHours: (doneMins / 60).toFixed(1) };
  }, [tasks]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (!user) {
      void signInWithGoogle();
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onCreateTask({
        title: title.trim().slice(0, 140),
        subject,
        chapter: chapter.trim().slice(0, 100),
        scheduledDate: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(scheduledDate) ? scheduledDate : today,
        durationMinutes: Math.min(360, Math.max(10, Number(durationMinutes) || 60)),
        priority,
        completed: false,
        source: 'manual',
      });
      setTitle('');
      setChapter('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'कार्य सहेजा नहीं जा सका।');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleAiSubject = (s: Subject) => {
    setAiSubjects((prev) =>
      prev.includes(s) ? (prev.length > 1 ? prev.filter((x) => x !== s) : prev) : [...prev, s]
    );
  };

  const handleGeneratePlan = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/generate-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetScore: profile?.targetScore ?? 660,
          dailyGoalHours: profile?.dailyGoalHours ?? 6,
          weakChapters,
          focusSubjects: aiSubjects,
          startDate: today,
          daysCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'समय-सारणी नहीं बन सकी।');
      setGeneratedPlan(data as GeneratedPlan);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI समय-सारणी बनाने में समस्या हुई।');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveGeneratedPlan = async () => {
    if (!generatedPlan) return;
    if (!user) {
      void signInWithGoogle();
      return;
    }
    setSavingPlan(true);
    setError(null);
    try {
      const formatted = generatedPlan.tasks.slice(0, 10).map((t) => ({
        title: t.title.slice(0, 140),
        subject: t.subject,
        chapter: (t.chapter || '').slice(0, 100),
        scheduledDate: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(t.scheduledDate) ? t.scheduledDate : today,
        durationMinutes: Math.min(360, Math.max(10, Number(t.durationMinutes) || 60)),
        priority: t.priority,
        completed: false,
        source: 'ai' as const,
      }));
      await onCreateManyTasks(formatted);
      setGeneratedPlan(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'कार्य सहेजने में त्रुटि हुई।');
    } finally {
      setSavingPlan(false);
    }
  };

  const chapterOptions =
    subject === 'Biology' || subject === 'Physics' || subject === 'Chemistry'
      ? CHAPTER_SUGGESTIONS[subject]
      : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E8EE] pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl text-[#0F172A] tracking-tight">
            पर्सनलाइज़्ड स्टडी प्लानर
          </h1>
          <p className="text-sm sm:text-base text-[#475569] mt-2 max-w-2xl">
            NCERT पठन, रिवीज़न और मॉक अभ्यास का समय तय करें — या अपने कमजोर अध्यायों के आधार पर AI से बहु-दिवसीय शेड्यूल बनवाएं।
          </p>
        </div>
        <div className="text-sm text-[#475569] tabular-nums">
          <span className="font-semibold text-[#0F172A]">
            {stats.done}/{stats.total}
          </span>{' '}
          कार्य · <span className="font-semibold text-[#0F766E]">{stats.doneHours} घंटे</span> / {stats.totalHours} घंटे
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-[#B91C1C] text-sm px-4 py-3 rounded-md">
          {error}
        </div>
      )}

      {!user && (
        <div className="bg-[#F0FDFA] border border-[#CCFBF1] rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#134E4A]">
            अपना स्टडी प्लान और AI शेड्यूल सेव करने के लिए Google से साइन इन करें।
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md cursor-pointer whitespace-nowrap"
          >
            साइन इन
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="inline-flex items-center gap-1 p-1 bg-[#EEF2F5] rounded-lg">
              {([
                ['all', 'सभी'],
                ['active', 'लंबित'],
                ['done', 'पूर्ण'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === key ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E2E8EE] rounded-lg divide-y divide-[#E2E8EE]">
            {filteredTasks.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#64748B]">
                इस सूची में कोई कार्य नहीं है। दाईं ओर से नया कार्य जोड़ें या AI शेड्यूल बनाएं।
              </div>
            ) : (
              filteredTasks.map((task) => {
                const subjColor =
                  task.subject === 'Biology' || task.subject === 'Physics' || task.subject === 'Chemistry'
                    ? SUBJECT_ACCENT[task.subject].text
                    : 'text-[#475569]';
                return (
                  <div key={task.id} className="p-4 sm:p-5 flex items-start gap-3.5 hover:bg-[#F6F8F9] transition-colors">
                    <button
                      type="button"
                      aria-label={task.completed ? 'अपूर्ण करें' : 'पूर्ण करें'}
                      onClick={() => void onToggleTask(task)}
                      className={`mt-0.5 h-5 w-5 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        task.completed
                          ? 'bg-[#0F766E] border-[#0F766E] text-white'
                          : 'border-[#CBD5E1] bg-white hover:border-[#0F766E]'
                      }`}
                    >
                      {task.completed && <Check className="h-3.5 w-3.5" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium ${
                          task.completed ? 'line-through text-[#94A3B8]' : 'text-[#0F172A]'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B] mt-1 tabular-nums">
                        <span className={`font-medium ${subjColor}`}>
                          {SUBJECT_LABELS[task.subject] || task.subject}
                        </span>
                        {task.chapter && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{task.chapter}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{task.scheduledDate === today ? 'आज' : task.scheduledDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.durationMinutes} मिनट</span>
                        <span aria-hidden="true">·</span>
                        <span className={task.priority === 'high' ? 'text-[#B91C1C] font-medium' : ''}>
                          प्राथमिकता: {PRIORITY_LABELS[task.priority]}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`${task.title} हटाएं`}
                      onClick={() => void onDeleteTask(task.id)}
                      className="p-1.5 text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-[#E2E8EE] rounded-lg p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl text-[#0F172A]">AI शेड्यूल जनरेटर</h2>
              <p className="text-xs text-[#64748B] mt-1">
                लक्ष्य {profile?.targetScore ?? 660}/720 और रोज़ {profile?.dailyGoalHours ?? 6} घंटे अध्ययन के अनुसार हिंदी समय-सारणी।
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-xs font-medium text-[#334155] mb-1.5">मुख्य विषय चुनें</p>
                <div className="flex flex-wrap gap-1.5">
                  {(['Biology', 'Physics', 'Chemistry'] as const).map((s) => {
                    const active = aiSubjects.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleAiSubject(s)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0F766E] border-[#0F766E] text-white'
                            : 'bg-white border-[#E2E8EE] text-[#475569] hover:border-[#CBD5E1]'
                        }`}
                      >
                        {SUBJECT_LABELS[s]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <label htmlFor="plan-days" className="text-xs font-medium text-[#334155]">
                  अवधि: <span className="font-mono-tabular">{daysCount} दिन</span>
                </label>
                <input
                  id="plan-days"
                  type="range"
                  min={2}
                  max={7}
                  value={daysCount}
                  onChange={(e) => setDaysCount(Number(e.target.value))}
                  className="w-40 accent-[#0F766E]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={generating}
              onClick={() => void handleGeneratePlan()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {generating && <Loader2 className="h-4 w-4 animate-spin" />}
              {generating ? 'शेड्यूल तैयार हो रहा है...' : 'पर्सनलाइज़्ड प्लान बनाएं'}
            </button>

            {generatedPlan && (
              <div className="pt-4 border-t border-[#E2E8EE] space-y-3">
                <p className="text-xs text-[#334155] leading-relaxed">{generatedPlan.planSummary}</p>
                <ul className="divide-y divide-[#E2E8EE] text-xs">
                  {generatedPlan.tasks.map((t, i) => (
                    <li key={`${t.title}-${i}`} className="py-2 flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-[#0F172A]">{t.title}</p>
                        <p className="text-[#64748B] tabular-nums">
                          {SUBJECT_LABELS[t.subject] || t.subject} · {t.scheduledDate} · {t.durationMinutes} मिनट
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={savingPlan}
                  onClick={() => void handleSaveGeneratedPlan()}
                  className="w-full py-2 text-sm font-medium text-[#0F766E] bg-[#F0FDFA] hover:bg-[#CCFBF1] rounded-md cursor-pointer"
                >
                  {savingPlan ? 'कार्य सेव हो रहे हैं...' : 'सभी कार्य प्लानर में जोड़ें'}
                </button>
              </div>
            )}
          </section>

          <form onSubmit={(e) => void handleSubmit(e)} className="bg-white border border-[#E2E8EE] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-xl text-[#0F172A]">नया अध्ययन कार्य जोड़ें</h2>

            <div>
              <label htmlFor="task-title" className="block text-xs font-medium text-[#334155] mb-1">
                कार्य का शीर्षक
              </label>
              <input
                id="task-title"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="जैसे: लैक ओपेरॉन NCERT रिवीज़न"
                className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md focus:border-[#0F766E] outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="task-subject" className="block text-xs font-medium text-[#334155] mb-1">
                  विषय
                </label>
                <select
                  id="task-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value as TaskSubject)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md bg-white focus:border-[#0F766E] outline-none"
                >
                  <option value="Biology">जीव विज्ञान</option>
                  <option value="Physics">भौतिक विज्ञान</option>
                  <option value="Chemistry">रसायन विज्ञान</option>
                  <option value="Revision">रिवीज़न</option>
                  <option value="Mock Test">मॉक टेस्ट</option>
                </select>
              </div>

              <div>
                <label htmlFor="task-priority" className="block text-xs font-medium text-[#334155] mb-1">
                  प्राथमिकता
                </label>
                <select
                  id="task-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'high' | 'medium' | 'low')}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md bg-white focus:border-[#0F766E] outline-none"
                >
                  <option value="high">उच्च</option>
                  <option value="medium">मध्यम</option>
                  <option value="low">सामान्य</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="task-chapter" className="block text-xs font-medium text-[#334155] mb-1">
                अध्याय (वैकल्पिक)
              </label>
              <input
                id="task-chapter"
                list="chapter-list"
                maxLength={100}
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                placeholder="अध्याय चुनें या लिखें"
                className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md focus:border-[#0F766E] outline-none"
              />
              <datalist id="chapter-list">
                {chapterOptions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="task-date" className="block text-xs font-medium text-[#334155] mb-1">
                  तारीख
                </label>
                <input
                  id="task-date"
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md focus:border-[#0F766E] outline-none font-mono-tabular"
                />
              </div>

              <div>
                <label htmlFor="task-duration" className="block text-xs font-medium text-[#334155] mb-1">
                  समय (मिनट)
                </label>
                <input
                  id="task-duration"
                  type="number"
                  min={10}
                  max={360}
                  step={5}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md focus:border-[#0F766E] outline-none font-mono-tabular"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8EE] rounded-md transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              कार्य जोड़ें
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
