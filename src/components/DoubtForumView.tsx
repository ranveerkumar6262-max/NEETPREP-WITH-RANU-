import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ArrowUp, Loader2, MessageSquare, Plus, Search, X } from 'lucide-react';
import { CHAPTER_SUGGESTIONS, SUBJECT_ACCENT, SUBJECT_LABELS } from '../data/curriculum';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AiDoubtSolution, Doubt, DoubtAnswer, Subject } from '../types';
import { useAuth } from './AuthContext';

export function DoubtForumView() {
  const { user, profile, signInWithGoogle } = useAuth();
  const [doubts, setDoubts] = useState<Doubt[]>([]);
  const [loading, setLoading] = useState(true);
  const [subjectFilter, setSubjectFilter] = useState<'All' | Subject>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDoubt, setSelectedDoubt] = useState<Doubt | null>(null);
  const [answers, setAnswers] = useState<DoubtAnswer[]>([]);
  const [loadingAnswers, setLoadingAnswers] = useState(false);
  const [upvotedMap, setUpvotedMap] = useState<Record<string, boolean>>({});

  const [askOpen, setAskOpen] = useState(false);
  const [newSubject, setNewSubject] = useState<Subject>('Biology');
  const [newChapter, setNewChapter] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [posting, setPosting] = useState(false);

  const [replyText, setReplyText] = useState('');
  const [replying, setReplying] = useState(false);
  const [aiSolution, setAiSolution] = useState<AiDoubtSolution | null>(null);
  const [solvingAi, setSolvingAi] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDoubts = useCallback(async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'doubts'),
        where('subject', 'in', ['Biology', 'Physics', 'Chemistry']),
        limit(40)
      );
      const snap = await getDocs(q);
      const rows: Doubt[] = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Doubt, 'id'>) }))
        .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      setDoubts(rows);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'doubts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDoubts();
  }, [loadDoubts]);

  const loadAnswers = useCallback(
    async (doubt: Doubt) => {
      setLoadingAnswers(true);
      setAiSolution(null);
      setError(null);
      try {
        const q = query(
          collection(db, 'doubts', doubt.id, 'answers'),
          where('doubtId', '==', doubt.id),
          orderBy('createdAt', 'asc'),
          limit(50)
        );
        const snap = await getDocs(q);
        setAnswers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DoubtAnswer, 'id'>) })));
      } catch {
        try {
          const q2 = query(
            collection(db, 'doubts', doubt.id, 'answers'),
            where('doubtId', '==', doubt.id),
            limit(50)
          );
          const snap2 = await getDocs(q2);
          const rows = snap2.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<DoubtAnswer, 'id'>) }))
            .sort((a, b) => (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0));
          setAnswers(rows);
        } catch (innerErr) {
          handleFirestoreError(innerErr, OperationType.LIST, `doubts/${doubt.id}/answers`);
        }
      } finally {
        setLoadingAnswers(false);
      }

      if (user) {
        try {
          const upSnap = await getDoc(doc(db, 'doubts', doubt.id, 'upvotes', user.uid));
          setUpvotedMap((prev) => ({ ...prev, [doubt.id]: upSnap.exists() }));
        } catch {
          // Ignore if not upvoted
        }
      }
    },
    [user]
  );

  const openDoubt = (doubt: Doubt) => {
    setSelectedDoubt(doubt);
    void loadAnswers(doubt);
  };

  const handlePostDoubt = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      void signInWithGoogle();
      return;
    }
    if (newTitle.trim().length < 5 || newBody.trim().length < 5) {
      setError('कृपया कम से कम 5 अक्षरों का शीर्षक और प्रश्न लिखें।');
      return;
    }
    setPosting(true);
    setError(null);
    const doubtId = `dbt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      const batch = writeBatch(db);
      const ref = doc(db, 'doubts', doubtId);
      const authorName = (profile?.displayName || user.displayName || 'NEET छात्र').slice(0, 60);
      batch.set(ref, {
        authorId: user.uid,
        authorName,
        subject: newSubject,
        chapter: (newChapter.trim() || CHAPTER_SUGGESTIONS[newSubject][0]).slice(0, 100),
        title: newTitle.trim().slice(0, 160),
        body: newBody.trim().slice(0, 2000),
        status: 'open',
        upvoteCount: 0,
        answerCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      const created: Doubt = {
        id: doubtId,
        authorId: user.uid,
        authorName,
        subject: newSubject,
        chapter: (newChapter.trim() || CHAPTER_SUGGESTIONS[newSubject][0]).slice(0, 100),
        title: newTitle.trim().slice(0, 160),
        body: newBody.trim().slice(0, 2000),
        status: 'open',
        upvoteCount: 0,
        answerCount: 0,
        createdAt: { seconds: Math.floor(Date.now() / 1000) },
      };
      setDoubts((prev) => [created, ...prev]);
      setNewTitle('');
      setNewBody('');
      setNewChapter('');
      setAskOpen(false);
      openDoubt(created);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `doubts/${doubtId}`);
    } finally {
      setPosting(false);
    }
  };

  const handleToggleUpvote = async (doubt: Doubt) => {
    if (!user) {
      void signInWithGoogle();
      return;
    }
    const upvoteRef = doc(db, 'doubts', doubt.id, 'upvotes', user.uid);
    const doubtRef = doc(db, 'doubts', doubt.id);
    const hasUpvoted = !!upvotedMap[doubt.id];

    try {
      const existingSnap = await getDoc(upvoteRef);
      const batch = writeBatch(db);
      if (existingSnap.exists()) {
        batch.delete(upvoteRef);
        batch.update(doubtRef, {
          upvoteCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(upvoteRef, {
          userId: user.uid,
          createdAt: serverTimestamp(),
        });
        batch.update(doubtRef, {
          upvoteCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      const delta = existingSnap.exists() ? -1 : 1;
      setUpvotedMap((prev) => ({ ...prev, [doubt.id]: !existingSnap.exists() }));
      setDoubts((prev) =>
        prev.map((d) =>
          d.id === doubt.id ? { ...d, upvoteCount: Math.max(0, d.upvoteCount + delta) } : d
        )
      );
      if (selectedDoubt?.id === doubt.id) {
        setSelectedDoubt({
          ...selectedDoubt,
          upvoteCount: Math.max(0, selectedDoubt.upvoteCount + delta),
        });
      }
    } catch (err) {
      if (hasUpvoted) setError('अपवोट अपडेट नहीं हो सका। पुनः प्रयास करें।');
      handleFirestoreError(err, OperationType.UPDATE, `doubts/${doubt.id}`);
    }
  };

  const postAnswerRecord = async (bodyText: string, isAiGenerated: boolean) => {
    if (!user || !selectedDoubt) {
      void signInWithGoogle();
      return;
    }
    const trimmed = bodyText.trim().slice(0, 2500);
    if (trimmed.length < 2) return;
    setReplying(true);
    setError(null);
    const answerId = `ans_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      const authorName = isAiGenerated
        ? 'रानु AI ट्यूटर'
        : (profile?.displayName || user.displayName || 'NEET छात्र').slice(0, 60);
      const batch = writeBatch(db);
      batch.set(doc(db, 'doubts', selectedDoubt.id, 'answers', answerId), {
        doubtId: selectedDoubt.id,
        authorId: user.uid,
        authorName,
        body: trimmed,
        isAiGenerated,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'doubts', selectedDoubt.id), {
        answerCount: increment(1),
        status: 'answered',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      const localAns: DoubtAnswer = {
        id: answerId,
        doubtId: selectedDoubt.id,
        authorId: user.uid,
        authorName,
        body: trimmed,
        isAiGenerated,
        createdAt: { seconds: Math.floor(Date.now() / 1000) },
      };
      setAnswers((prev) => [...prev, localAns]);
      setDoubts((prev) =>
        prev.map((d) =>
          d.id === selectedDoubt.id
            ? { ...d, answerCount: d.answerCount + 1, status: 'answered' }
            : d
        )
      );
      setSelectedDoubt({
        ...selectedDoubt,
        answerCount: selectedDoubt.answerCount + 1,
        status: 'answered',
      });
      setReplyText('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `doubts/${selectedDoubt.id}/answers/${answerId}`);
    } finally {
      setReplying(false);
    }
  };

  const handleSolveWithAi = async () => {
    if (!selectedDoubt) return;
    setSolvingAi(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/solve-doubt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: selectedDoubt.subject,
          chapter: selectedDoubt.chapter,
          title: selectedDoubt.title,
          body: selectedDoubt.body,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'उत्तर नहीं बन सका।');
      setAiSolution(data as AiDoubtSolution);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI सेवा से संपर्क नहीं हो सका।');
    } finally {
      setSolvingAi(false);
    }
  };

  const filteredDoubts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return doubts.filter((d) => {
      if (subjectFilter !== 'All' && d.subject !== subjectFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.chapter.toLowerCase().includes(q) ||
        d.body.toLowerCase().includes(q)
      );
    });
  }, [doubts, subjectFilter, searchQuery]);

  const filterItems: { key: 'All' | Subject; label: string }[] = [
    { key: 'All', label: 'सभी' },
    { key: 'Biology', label: 'जीव विज्ञान' },
    { key: 'Physics', label: 'भौतिक विज्ञान' },
    { key: 'Chemistry', label: 'रसायन विज्ञान' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E8EE] pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl text-[#0F172A] tracking-tight">
            डाउट-सॉल्विंग फ़ोरम
          </h1>
          <p className="text-sm sm:text-base text-[#475569] mt-2 max-w-2xl">
            कठिन NCERT प्रश्न हिंदी या अंग्रेज़ी में पूछें, साथी छात्रों से चर्चा करें और रानु AI से तुरंत चरण-दर-चरण समाधान पाएं।
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!user) {
              void signInWithGoogle();
              return;
            }
            setAskOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md cursor-pointer whitespace-nowrap self-start shrink-0"
        >
          <Plus className="h-4 w-4" />
          अपना डाउट पूछें
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-[#EEF2F5] rounded-lg self-start">
          {filterItems.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setSubjectFilter(s.key)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                subjectFilter === s.key ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <label className="relative block w-full sm:w-72">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="विषय या अध्याय खोजें..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E8EE] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F766E] outline-none"
          />
        </label>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-[#B91C1C] text-sm px-4 py-3 rounded-md">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-[#E2E8EE] rounded-lg divide-y divide-[#E2E8EE]">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#64748B]">डाउट सूची लोड हो रही है...</div>
          ) : filteredDoubts.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-medium text-[#0F172A]">अभी कोई डाउट पोस्ट नहीं हुआ है</p>
              <p className="text-xs text-[#64748B]">
                जीव, भौतिक या रसायन विज्ञान का अपना पहला प्रश्न पूछकर चर्चा शुरू करें।
              </p>
              <button
                type="button"
                onClick={() => (user ? setAskOpen(true) : void signInWithGoogle())}
                className="text-sm font-medium text-[#0F766E] hover:underline cursor-pointer"
              >
                नया प्रश्न पूछें
              </button>
            </div>
          ) : (
            filteredDoubts.map((d) => {
              const active = selectedDoubt?.id === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => openDoubt(d)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    active ? 'bg-[#F0FDFA]' : 'hover:bg-[#F6F8F9]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1">
                    <span className={`font-medium ${SUBJECT_ACCENT[d.subject].text}`}>
                      {SUBJECT_LABELS[d.subject]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{d.chapter}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#0F172A] leading-snug line-clamp-2">{d.title}</p>
                  <div className="flex items-center gap-3 text-xs text-[#64748B] mt-2 tabular-nums">
                    <span>{d.authorName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{d.upvoteCount} अपवोट</span>
                    <span aria-hidden="true">·</span>
                    <span>{d.answerCount} उत्तर</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2E8EE] rounded-lg p-6 min-h-[380px]">
          {!selectedDoubt ? (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center text-[#64748B] space-y-2">
              <MessageSquare className="h-7 w-7 text-[#94A3B8]" />
              <p className="text-sm font-medium text-[#0F172A]">उत्तर देखने के लिए बाईं ओर से प्रश्न चुनें</p>
              <p className="text-xs max-w-sm">
                छात्रों के हल पढ़ें, उपयोगी प्रश्नों को अपवोट करें या रानु AI से चरण-दर-चरण हिंदी समाधान प्राप्त करें।
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="border-b border-[#E2E8EE] pb-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                  <div>
                    <span className={`font-medium ${SUBJECT_ACCENT[selectedDoubt.subject].text}`}>
                      {SUBJECT_LABELS[selectedDoubt.subject]}
                    </span>
                    {' · '}
                    {selectedDoubt.chapter}
                    {' · '}
                    पूछने वाले: {selectedDoubt.authorName}
                  </div>
                  <span
                    className={
                      selectedDoubt.status === 'answered'
                        ? 'text-[#15803D] font-medium'
                        : 'text-[#B45309] font-medium'
                    }
                  >
                    {selectedDoubt.status === 'answered' ? 'उत्तरित' : 'खुला प्रश्न'}
                  </span>
                </div>

                <h2 className="font-display text-2xl text-[#0F172A] leading-snug">{selectedDoubt.title}</h2>
                <p className="text-sm sm:text-[15px] text-[#334155] leading-relaxed whitespace-pre-wrap">
                  {selectedDoubt.body}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleUpvote(selectedDoubt)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      upvotedMap[selectedDoubt.id]
                        ? 'bg-[#F0FDFA] border-[#0F766E] text-[#0F766E]'
                        : 'border-[#E2E8EE] text-[#475569] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                    <span className="tabular-nums">{selectedDoubt.upvoteCount}</span>
                    अपवोट
                  </button>

                  <button
                    type="button"
                    disabled={solvingAi}
                    onClick={() => void handleSolveWithAi()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-md cursor-pointer"
                  >
                    {solvingAi && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    रानु AI से हिंदी में हल पाएं
                  </button>
                </div>
              </div>

              {aiSolution && (
                <div className="bg-[#F0FDFA] border border-[#CCFBF1] rounded-lg p-5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold text-[#0F766E]">रानु AI चरण-दर-चरण हिंदी समाधान</p>
                    <span className="text-xs text-[#134E4A]">{aiSolution.ncertReference}</span>
                  </div>
                  <p className="text-sm text-[#134E4A] leading-relaxed">{aiSolution.explanation}</p>
                  <p className="text-xs text-[#0F766E]">
                    <span className="font-semibold">मुख्य सिद्धांत:</span> {aiSolution.keyConcept}
                  </p>
                  <p className="text-xs text-[#134E4A]">
                    <span className="font-semibold">MCQ ट्रिक:</span> {aiSolution.followUpTip}
                  </p>
                  {user && (
                    <button
                      type="button"
                      disabled={replying}
                      onClick={() =>
                        void postAnswerRecord(
                          `${aiSolution.explanation}\n\nमुख्य सिद्धांत: ${aiSolution.keyConcept}\nसंदर्भ: ${aiSolution.ncertReference}\nMCQ ट्रिक: ${aiSolution.followUpTip}`,
                          true
                        )
                      }
                      className="text-xs font-medium text-[#0F766E] underline underline-offset-4 cursor-pointer"
                    >
                      इस उत्तर को चर्चा में सहेजें
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-[#0F172A]">उत्तर ({answers.length})</h3>
                {loadingAnswers ? (
                  <p className="text-xs text-[#64748B]">उत्तर लोड हो रहे हैं...</p>
                ) : answers.length === 0 ? (
                  <p className="text-sm text-[#64748B]">अभी कोई उत्तर नहीं है। पहला समाधान साझा करें।</p>
                ) : (
                  <div className="divide-y divide-[#E2E8EE]">
                    {answers.map((ans) => (
                      <div key={ans.id} className="py-4 space-y-1.5">
                        <p className="text-xs text-[#64748B]">
                          <span className={`font-medium ${ans.isAiGenerated ? 'text-[#0F766E]' : 'text-[#0F172A]'}`}>
                            {ans.authorName}
                          </span>
                          {ans.isAiGenerated && ' · AI-सहायता प्राप्त समाधान'}
                        </p>
                        <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-wrap">{ans.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void postAnswerRecord(replyText, false);
                  }}
                  className="pt-4 border-t border-[#E2E8EE] space-y-3"
                >
                  <textarea
                    rows={3}
                    maxLength={2500}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={
                      user ? 'अपना समाधान या सूत्र विस्तार से लिखें...' : 'उत्तर लिखने के लिए साइन इन करें...'
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md focus:border-[#0F766E] outline-none resize-y"
                  />
                  <button
                    type="submit"
                    disabled={replying || (!!user && replyText.trim().length < 2)}
                    className="px-4 py-2 text-sm font-medium text-white bg-[#0F172A] hover:bg-slate-800 disabled:opacity-50 rounded-md cursor-pointer"
                  >
                    {user ? (replying ? 'भेजा जा रहा है...' : 'उत्तर भेजें') : 'उत्तर देने हेतु साइन इन करें'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>

      {askOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-label="नया डाउट पूछें"
            onSubmit={(e) => void handlePostDoubt(e)}
            className="bg-white border border-[#E2E8EE] rounded-lg max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl text-[#0F172A]">नया डाउट पूछें</h2>
              <button
                type="button"
                aria-label="बंद करें"
                onClick={() => setAskOpen(false)}
                className="p-2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="doubt-subject" className="block text-xs font-medium text-[#334155] mb-1">
                  विषय
                </label>
                <select
                  id="doubt-subject"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value as Subject)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md bg-white outline-none focus:border-[#0F766E]"
                >
                  <option value="Biology">जीव विज्ञान</option>
                  <option value="Physics">भौतिक विज्ञान</option>
                  <option value="Chemistry">रसायन विज्ञान</option>
                </select>
              </div>

              <div>
                <label htmlFor="doubt-chapter" className="block text-xs font-medium text-[#334155] mb-1">
                  अध्याय
                </label>
                <input
                  id="doubt-chapter"
                  list="doubt-chapters"
                  maxLength={100}
                  value={newChapter}
                  onChange={(e) => setNewChapter(e.target.value)}
                  placeholder="अध्याय का नाम"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md outline-none focus:border-[#0F766E]"
                />
                <datalist id="doubt-chapters">
                  {CHAPTER_SUGGESTIONS[newSubject].map((ch) => (
                    <option key={ch} value={ch} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label htmlFor="doubt-title" className="block text-xs font-medium text-[#334155] mb-1">
                प्रश्न का शीर्षक
              </label>
              <input
                id="doubt-title"
                required
                minLength={5}
                maxLength={160}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="जैसे: स्थिर आयतन पर अक्रिय गैस मिलाने से साम्य क्यों नहीं बदलता?"
                className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md outline-none focus:border-[#0F766E]"
              />
            </div>

            <div>
              <label htmlFor="doubt-body" className="block text-xs font-medium text-[#334155] mb-1">
                विवरण या आपके द्वारा हल किए गए चरण
              </label>
              <textarea
                id="doubt-body"
                required
                minLength={5}
                maxLength={2000}
                rows={4}
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder="बताएं कि आपको प्रश्न में कहाँ कठिनाई आ रही है..."
                className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md outline-none focus:border-[#0F766E]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setAskOpen(false)}
                className="px-4 py-2 text-sm text-[#475569] hover:text-[#0F172A] cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="submit"
                disabled={posting}
                className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-md cursor-pointer"
              >
                {posting ? 'प्रकाशित हो रहा है...' : 'डाउट प्रकाशित करें'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
