/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { QrCode } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { AuthProvider, useAuth } from './components/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { OverviewDashboard } from './components/OverviewDashboard';
import { StudyHub } from './components/StudyHub';
import { MockTestsView } from './components/MockTestsView';
import { StudyPlannerView } from './components/StudyPlannerView';
import { DoubtForumView } from './components/DoubtForumView';
import { SettingsModal } from './components/SettingsModal';
import { MediaImage } from './components/MediaImage';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ShareQrModal } from './components/ShareQrModal';
import { BRAND_LOGO } from './data/curriculum';
import type {
  AiRecommendation,
  NavTab,
  StudyProgress,
  StudyTask,
  Subject,
  TestAttempt,
} from './types';

function Workspace() {
  const { authReady, user, authError, clearAuthError, signInWithGoogle } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [studyInitialMode, setStudyInitialMode] = useState<'notes' | 'lectures'>('notes');
  const [studyInitialSubject, setStudyInitialSubject] = useState<'All' | Subject>('All');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareQrOpen, setShareQrOpen] = useState(false);

  const [attempts, setAttempts] = useState<TestAttempt[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, StudyProgress>>({});
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  const loadUserWorkspace = useCallback(async (uid: string) => {
    try {
      const [attSnap, taskSnap, progSnap] = await Promise.all([
        getDocs(query(collection(db, 'testAttempts'), where('ownerId', '==', uid), limit(30))),
        getDocs(query(collection(db, 'studyTasks'), where('ownerId', '==', uid), limit(60))),
        getDocs(query(collection(db, 'studyProgress'), where('ownerId', '==', uid), limit(60))),
      ]);

      const loadedAttempts = attSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<TestAttempt, 'id'>) }))
        .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      setAttempts(loadedAttempts);

      const loadedTasks = taskSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<StudyTask, 'id'>),
      }));
      setTasks(loadedTasks);

      const map: Record<string, StudyProgress> = {};
      for (const d of progSnap.docs) {
        const data = d.data() as Omit<StudyProgress, 'id'>;
        map[data.itemId] = { id: d.id, ...data };
      }
      setProgressMap(map);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'user-workspace');
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setAttempts([]);
      setTasks([]);
      setProgressMap({});
      return;
    }
    void loadUserWorkspace(user.uid);
  }, [authReady, user, loadUserWorkspace]);

  const handleNavigate = (
    tab: NavTab,
    options?: { studyMode?: 'notes' | 'lectures'; subject?: 'All' | Subject }
  ) => {
    if (options?.studyMode) setStudyInitialMode(options.studyMode);
    if (options?.subject) setStudyInitialSubject(options.subject);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleProgress = async (
    itemId: string,
    itemType: 'note' | 'lecture',
    subject: Subject,
    field: 'completed' | 'bookmarked'
  ) => {
    if (!user) {
      notify('प्रगति सेव करने के लिए साइन इन करें।');
      void signInWithGoogle();
      return;
    }
    const progressId = `${user.uid}_${itemId}`;
    const existing = progressMap[itemId];
    const nextCompleted = field === 'completed' ? !existing?.completed : !!existing?.completed;
    const nextBookmarked = field === 'bookmarked' ? !existing?.bookmarked : !!existing?.bookmarked;
    const path = `studyProgress/${progressId}`;

    try {
      if (!existing) {
        await setDoc(doc(db, 'studyProgress', progressId), {
          ownerId: user.uid,
          itemId,
          itemType,
          subject,
          completed: nextCompleted,
          bookmarked: nextBookmarked,
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'studyProgress', progressId), {
          completed: nextCompleted,
          bookmarked: nextBookmarked,
          updatedAt: serverTimestamp(),
        });
      }
      setProgressMap((prev) => ({
        ...prev,
        [itemId]: {
          id: progressId,
          ownerId: user.uid,
          itemId,
          itemType,
          subject,
          completed: nextCompleted,
          bookmarked: nextBookmarked,
        },
      }));
      if (field === 'completed' && nextCompleted) notify('पूर्ण चिह्नित किया गया।');
      if (field === 'bookmarked') notify(nextBookmarked ? 'बुकमार्क में सहेजा गया।' : 'बुकमार्क हटाया गया।');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const handleSaveAttempt = async (attempt: Omit<TestAttempt, 'id' | 'ownerId' | 'createdAt'>) => {
    if (!user) return;
    const attemptId = `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `testAttempts/${attemptId}`;
    try {
      await setDoc(doc(db, 'testAttempts', attemptId), {
        ownerId: user.uid,
        ...attempt,
        createdAt: serverTimestamp(),
      });
      setAttempts((prev) => [
        {
          id: attemptId,
          ownerId: user.uid,
          ...attempt,
          createdAt: { seconds: Math.floor(Date.now() / 1000) },
        },
        ...prev,
      ]);
      notify('मॉक टेस्ट आपके विश्लेषण में सहेजा गया।');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleCreateTask = async (task: Omit<StudyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!user) return;
    const taskId = `tsk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `studyTasks/${taskId}`;
    try {
      await setDoc(doc(db, 'studyTasks', taskId), {
        ownerId: user.uid,
        ...task,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTasks((prev) => [{ id: taskId, ownerId: user.uid, ...task }, ...prev]);
      notify('कार्य प्लानर में जोड़ा गया।');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleCreateManyTasks = async (
    items: Omit<StudyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>[]
  ) => {
    if (!user || items.length === 0) return;
    try {
      const batch = writeBatch(db);
      const createdLocal: StudyTask[] = [];
      items.forEach((task, idx) => {
        const taskId = `tsk_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
        batch.set(doc(db, 'studyTasks', taskId), {
          ownerId: user.uid,
          ...task,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        createdLocal.push({ id: taskId, ownerId: user.uid, ...task });
      });
      await batch.commit();
      setTasks((prev) => [...createdLocal, ...prev]);
      notify(`${items.length} अध्ययन कार्य शेड्यूल में जोड़े गए।`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'studyTasks');
    }
  };

  const handleToggleTask = async (task: StudyTask) => {
    if (!user) return;
    const next = !task.completed;
    const path = `studyTasks/${task.id}`;
    try {
      await updateDoc(doc(db, 'studyTasks', task.id), {
        completed: next,
        updatedAt: serverTimestamp(),
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, completed: next } : t)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!user) return;
    const path = `studyTasks/${taskId}`;
    try {
      await deleteDoc(doc(db, 'studyTasks', taskId));
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      notify('कार्य हटाया गया।');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleAddRecommendationToPlan = async (
    item: AiRecommendation['priorityFocus'][number]
  ) => {
    if (!user) {
      notify('प्लानर में कार्य जोड़ने के लिए साइन इन करें।');
      void signInWithGoogle();
      return;
    }
    const actionHi =
      item.actionType === 'Read Notes'
        ? 'नोट्स पढ़ें'
        : item.actionType === 'Watch Lecture'
        ? 'लेक्चर देखें'
        : 'अभ्यास टेस्ट लें';
    await handleCreateTask({
      title: `${actionHi}: ${item.chapter}`.slice(0, 140),
      subject: item.subject,
      chapter: item.chapter.slice(0, 100),
      scheduledDate: new Date().toISOString().slice(0, 10),
      durationMinutes: Math.min(360, Math.max(15, item.estimatedMinutes || 60)),
      priority: 'high',
      completed: false,
      source: 'ai',
    });
  };

  const handleAddWeakTask = async (subject: Subject, chapter: string) => {
    if (!user) {
      notify('रिवीज़न कार्य सहेजने के लिए साइन इन करें।');
      void signInWithGoogle();
      return;
    }
    await handleCreateTask({
      title: `रिवीज़न: ${chapter}`.slice(0, 140),
      subject,
      chapter: chapter.slice(0, 100),
      scheduledDate: new Date().toISOString().slice(0, 10),
      durationMinutes: 45,
      priority: 'high',
      completed: false,
      source: 'manual',
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F9]">
      <Header
        activeTab={activeTab}
        onSelectTab={(tab) => handleNavigate(tab)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-6 lg:px-8 py-8 sm:py-10">
        {authError && (
          <div className="mb-6 bg-red-50 border border-red-200 text-[#B91C1C] text-sm px-4 py-3 rounded-md flex items-center justify-between gap-4">
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              className="text-xs font-medium underline cursor-pointer"
            >
              बंद करें
            </button>
          </div>
        )}

        {activeTab === 'overview' && (
          <OverviewDashboard
            attempts={attempts}
            tasks={tasks}
            progressMap={progressMap}
            onNavigate={handleNavigate}
            onToggleTask={handleToggleTask}
            onAddRecommendationToPlan={handleAddRecommendationToPlan}
          />
        )}

        {activeTab === 'study' && (
          <StudyHub
            progressMap={progressMap}
            onToggleProgress={(id, type, subj, field) => void handleToggleProgress(id, type, subj, field)}
            initialMode={studyInitialMode}
            initialSubject={studyInitialSubject}
          />
        )}

        {activeTab === 'tests' && (
          <MockTestsView
            attempts={attempts}
            onSaveAttempt={handleSaveAttempt}
            onAddWeakTask={handleAddWeakTask}
          />
        )}

        {activeTab === 'planner' && (
          <StudyPlannerView
            tasks={tasks}
            attempts={attempts}
            onCreateTask={handleCreateTask}
            onCreateManyTasks={handleCreateManyTasks}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
          />
        )}

        {activeTab === 'doubts' && <DoubtForumView />}
      </main>

      <footer className="border-t border-[#E2E8EE] bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#64748B]">
          <div className="flex items-center gap-2.5">
            <MediaImage
              src={BRAND_LOGO}
              alt="NEETPREP WITH RANU लोगो"
              className="h-7 w-7 rounded-full object-cover border border-[#E2E8EE] bg-white shrink-0"
            />
            <p>NEETPREP WITH RANU · NCERT-आधारित NEET UG हिंदी माध्यम तैयारी</p>
          </div>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => handleNavigate('study')} className="hover:text-[#0F172A] cursor-pointer">
              अध्ययन सामग्री
            </button>
            <button type="button" onClick={() => handleNavigate('tests')} className="hover:text-[#0F172A] cursor-pointer">
              मॉक टेस्ट
            </button>
            <button type="button" onClick={() => handleNavigate('planner')} className="hover:text-[#0F172A] cursor-pointer">
              स्टडी प्लानर
            </button>
            <button type="button" onClick={() => handleNavigate('doubts')} className="hover:text-[#0F172A] cursor-pointer">
              डाउट फ़ोरम
            </button>
            <button
              type="button"
              onClick={() => setShareQrOpen(true)}
              className="inline-flex items-center gap-1.5 font-medium text-[#0F766E] hover:text-[#115E59] cursor-pointer"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>QR (JPG)</span>
            </button>
          </div>
        </div>
      </footer>

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
      {shareQrOpen && <ShareQrModal onClose={() => setShareQrOpen(false)} />}

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-[#0F172A] text-white text-sm px-4 py-2.5 rounded-md shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Workspace />
      </AuthProvider>
    </ErrorBoundary>
  );
}
