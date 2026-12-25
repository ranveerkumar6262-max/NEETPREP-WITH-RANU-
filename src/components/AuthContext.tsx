import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import type { UserProfile } from '../types';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  saveProfilePreferences: (updates: Partial<Pick<UserProfile, 'displayName' | 'targetYear' | 'targetScore' | 'dailyGoalHours' | 'examDate' | 'weakTopics'>>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function defaultExamDateForYear(year: string): string {
  return `${year}-05-02`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadOrCreateProfile = useCallback(async (firebaseUser: User) => {
    const profileRef = doc(db, 'users', firebaseUser.uid);
    try {
      const snap = await getDoc(profileRef);
      if (snap.exists()) {
        setProfile(snap.data() as UserProfile);
        return;
      }

      const initialProfile: UserProfile = {
        uid: firebaseUser.uid,
        displayName: (firebaseUser.displayName || 'NEET Aspirant').slice(0, 80),
        email: (firebaseUser.email || '').slice(0, 160),
        targetYear: '2027',
        targetScore: 660,
        dailyGoalHours: 6,
        examDate: defaultExamDateForYear('2027'),
        weakTopics: [],
      };

      await setDoc(profileRef, {
        ...initialProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setProfile(initialProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          await loadOrCreateProfile(firebaseUser);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Could not load student profile.');
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadOrCreateProfile]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or blocked.';
      setAuthError(msg);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const saveProfilePreferences = useCallback(
    async (
      updates: Partial<
        Pick<
          UserProfile,
          'displayName' | 'targetYear' | 'targetScore' | 'dailyGoalHours' | 'examDate' | 'weakTopics'
        >
      >
    ) => {
      if (!user || !profile) return;
      const sanitized = {
        displayName: (updates.displayName ?? profile.displayName).trim().slice(0, 80) || 'NEET Aspirant',
        targetYear: updates.targetYear ?? profile.targetYear,
        targetScore: Math.min(720, Math.max(360, Number(updates.targetScore ?? profile.targetScore))),
        dailyGoalHours: Math.min(16, Math.max(1, Number(updates.dailyGoalHours ?? profile.dailyGoalHours))),
        examDate:
          updates.examDate && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(updates.examDate)
            ? updates.examDate
            : profile.examDate,
        weakTopics: (updates.weakTopics ?? profile.weakTopics).slice(0, 10).map((t) => t.slice(0, 100)),
      };
      const path = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
        setProfile({ ...profile, ...sanitized });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, profile]
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signOutUser,
        saveProfilePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
