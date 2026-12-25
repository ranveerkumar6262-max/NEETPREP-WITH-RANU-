import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  Pause,
  Play,
  RotateCcw,
  Search,
  Video,
  X,
} from 'lucide-react';
import {
  LECTURE_DIFFICULTY_LABELS,
  STUDY_NOTES,
  SUBJECT_ACCENT,
  SUBJECT_IMAGES,
  SUBJECT_LABELS,
  VIDEO_LECTURES,
} from '../data/curriculum';
import type { StudyNote, StudyProgress, Subject, VideoLecture } from '../types';
import { MediaImage } from './MediaImage';
import { LectureDiagram } from './LectureDiagram';

interface StudyHubProps {
  progressMap: Record<string, StudyProgress>;
  onToggleProgress: (
    itemId: string,
    itemType: 'note' | 'lecture',
    subject: Subject,
    field: 'completed' | 'bookmarked'
  ) => void;
  initialMode?: 'notes' | 'lectures';
  initialSubject?: 'All' | Subject;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function StudyHub({
  progressMap,
  onToggleProgress,
  initialMode = 'notes',
  initialSubject = 'All',
}: StudyHubProps) {
  const [mode, setMode] = useState<'notes' | 'lectures'>(initialMode);
  const [subject, setSubject] = useState<'All' | Subject | 'Saved'>(initialSubject);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeNote, setActiveNote] = useState<StudyNote | null>(null);
  const [activeLecture, setActiveLecture] = useState<VideoLecture | null>(null);

  const [playing, setPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setSubject(initialSubject);
  }, [initialSubject]);

  useEffect(() => {
    if (!activeLecture || !playing) return;
    const timer = window.setInterval(() => {
      setCurrentSec((prev) => {
        if (prev + speed >= activeLecture.durationSec) {
          setPlaying(false);
          return activeLecture.durationSec;
        }
        return prev + speed;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeLecture, playing, speed]);

  const openLecture = (lecture: VideoLecture) => {
    setActiveLecture(lecture);
    setCurrentSec(0);
    setPlaying(true);
    setSpeed(1);
  };

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STUDY_NOTES.filter((note) => {
      const prog = progressMap[note.id];
      if (subject === 'Saved' && !prog?.bookmarked) return false;
      if (subject !== 'All' && subject !== 'Saved' && note.subject !== subject) return false;
      if (!q) return true;
      return (
        note.title.toLowerCase().includes(q) ||
        note.chapter.toLowerCase().includes(q) ||
        note.summary.toLowerCase().includes(q)
      );
    });
  }, [subject, searchQuery, progressMap]);

  const filteredLectures = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return VIDEO_LECTURES.filter((lec) => {
      const prog = progressMap[lec.id];
      if (subject === 'Saved' && !prog?.bookmarked) return false;
      if (subject !== 'All' && subject !== 'Saved' && lec.subject !== subject) return false;
      if (!q) return true;
      return (
        lec.title.toLowerCase().includes(q) ||
        lec.chapter.toLowerCase().includes(q) ||
        lec.summary.toLowerCase().includes(q)
      );
    });
  }, [subject, searchQuery, progressMap]);

  const currentSegment = useMemo(() => {
    if (!activeLecture) return null;
    let found = activeLecture.segments[0];
    for (const seg of activeLecture.segments) {
      if (currentSec >= seg.timeSec) found = seg;
    }
    return found;
  }, [activeLecture, currentSec]);

  const filterItems: { key: 'All' | Subject | 'Saved'; label: string }[] = [
    { key: 'All', label: 'सभी' },
    { key: 'Biology', label: 'जीव विज्ञान' },
    { key: 'Physics', label: 'भौतिक विज्ञान' },
    { key: 'Chemistry', label: 'रसायन विज्ञान' },
    { key: 'Saved', label: 'सहेजे गए' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#E2E8EE] pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl text-[#0F172A] tracking-tight">
            अध्ययन सामग्री एवं वीडियो लेक्चर
          </h1>
          <p className="text-sm sm:text-base text-[#475569] mt-2 max-w-2xl">
            जीव विज्ञान, भौतिक विज्ञान और रसायन विज्ञान के संक्षिप्त NCERT हिंदी नोट्स और इंटरैक्टिव कॉन्सेप्ट लेक्चर।
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#EEF2F5] rounded-lg self-start shrink-0">
          <button
            type="button"
            onClick={() => setMode('notes')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'notes' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            स्टडी नोट्स
          </button>
          <button
            type="button"
            onClick={() => setMode('lectures')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'lectures' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <Video className="h-4 w-4" />
            वीडियो लेक्चर
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF2F5] rounded-lg self-start">
          {filterItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setSubject(item.key)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subject === item.key
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <label className="relative block w-full sm:w-72">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="अध्याय या विषय खोजें..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E8EE] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F766E] outline-none"
          />
        </label>
      </div>

      {mode === 'notes' &&
        (filteredNotes.length === 0 ? (
          <div className="bg-white border border-[#E2E8EE] rounded-lg p-12 text-center">
            <p className="text-base font-medium text-[#0F172A]">इस फ़िल्टर के अनुसार कोई नोट्स नहीं मिले</p>
            <p className="text-sm text-[#64748B] mt-1">खोज शब्द हटाएं या दूसरा विषय चुनें।</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredNotes.map((note) => {
              const prog = progressMap[note.id];
              const accent = SUBJECT_ACCENT[note.subject];
              return (
                <article
                  key={note.id}
                  className="group bg-white border border-[#E2E8EE] rounded-lg overflow-hidden flex flex-col hover:border-[#CBD5E1] transition-colors"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#EEF2F5]">
                    <MediaImage
                      src={SUBJECT_IMAGES[note.subject]}
                      alt={`${SUBJECT_LABELS[note.subject]} आरेख`}
                      fallbackLabel={SUBJECT_LABELS[note.subject]}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 text-xs text-[#64748B] mb-2">
                      <span className={`font-medium ${accent.text}`}>{SUBJECT_LABELS[note.subject]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{note.classLevel === 'Class 11' ? 'कक्षा 11' : 'कक्षा 12'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{note.readMinutes} मिनट</span>
                    </div>
                    <h2 className="font-display text-lg font-medium text-[#0F172A] leading-snug mb-2">
                      {note.title}
                    </h2>
                    <p className="text-sm text-[#475569] leading-relaxed flex-1">{note.summary}</p>
                    <div className="mt-5 pt-4 border-t border-[#E2E8EE] flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setActiveNote(note)}
                        className="text-sm font-medium text-[#0F766E] hover:text-[#115E59] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        नोट्स पढ़ें →
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={prog?.bookmarked ? 'बुकमार्क हटाएं' : 'बुकमार्क करें'}
                          onClick={() => onToggleProgress(note.id, 'note', note.subject, 'bookmarked')}
                          className={`p-2 rounded-md transition-colors cursor-pointer ${
                            prog?.bookmarked ? 'text-[#0F766E] bg-[#F0FDFA]' : 'text-[#64748B] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          <Bookmark className={`h-4 w-4 ${prog?.bookmarked ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          aria-label={prog?.completed ? 'अपूर्ण चिह्नित करें' : 'पूर्ण चिह्नित करें'}
                          onClick={() => onToggleProgress(note.id, 'note', note.subject, 'completed')}
                          className={`p-2 rounded-md transition-colors cursor-pointer ${
                            prog?.completed ? 'text-[#15803D] bg-green-50' : 'text-[#64748B] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ))}

      {mode === 'lectures' &&
        (filteredLectures.length === 0 ? (
          <div className="bg-white border border-[#E2E8EE] rounded-lg p-12 text-center">
            <p className="text-base font-medium text-[#0F172A]">इस फ़िल्टर के अनुसार कोई लेक्चर नहीं मिले</p>
            <p className="text-sm text-[#64748B] mt-1">दूसरा विषय चुनें या खोज शब्द साफ करें।</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredLectures.map((lecture) => {
              const prog = progressMap[lecture.id];
              const accent = SUBJECT_ACCENT[lecture.subject];
              return (
                <article
                  key={lecture.id}
                  className="bg-white border border-[#E2E8EE] rounded-lg overflow-hidden flex flex-col hover:border-[#CBD5E1] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => openLecture(lecture)}
                    className="relative aspect-video w-full bg-[#0F172A] overflow-hidden cursor-pointer group text-left"
                  >
                    <LectureDiagram type={lecture.diagramType} progress={0.45} />
                    <div className="absolute inset-0 bg-slate-950/35 group-hover:bg-slate-950/20 transition-colors flex items-center justify-center">
                      <span className="h-12 w-12 rounded-full bg-white/95 text-[#0F172A] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                        <Play className="h-5 w-5 ml-0.5" />
                      </span>
                    </div>
                  </button>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 text-xs text-[#64748B] mb-2">
                      <span className={`font-medium ${accent.text}`}>{SUBJECT_LABELS[lecture.subject]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{LECTURE_DIFFICULTY_LABELS[lecture.difficulty]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{formatClock(lecture.durationSec)}</span>
                    </div>
                    <h2 className="font-display text-lg font-medium text-[#0F172A] leading-snug mb-2">
                      {lecture.title}
                    </h2>
                    <p className="text-sm text-[#475569] leading-relaxed flex-1">{lecture.summary}</p>
                    <div className="mt-5 pt-4 border-t border-[#E2E8EE] flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => openLecture(lecture)}
                        className="text-sm font-medium text-[#0F766E] hover:text-[#115E59] cursor-pointer whitespace-nowrap"
                      >
                        लेक्चर देखें →
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={prog?.bookmarked ? 'बुकमार्क हटाएं' : 'बुकमार्क करें'}
                          onClick={() => onToggleProgress(lecture.id, 'lecture', lecture.subject, 'bookmarked')}
                          className={`p-2 rounded-md transition-colors cursor-pointer ${
                            prog?.bookmarked ? 'text-[#0F766E] bg-[#F0FDFA]' : 'text-[#64748B] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          <Bookmark className={`h-4 w-4 ${prog?.bookmarked ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          aria-label={prog?.completed ? 'अपूर्ण चिह्नित करें' : 'देखा हुआ चिह्नित करें'}
                          onClick={() => onToggleProgress(lecture.id, 'lecture', lecture.subject, 'completed')}
                          className={`p-2 rounded-md transition-colors cursor-pointer ${
                            prog?.completed ? 'text-[#15803D] bg-green-50' : 'text-[#64748B] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ))}

      {activeNote && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeNote.title}
            className="bg-white border border-[#E2E8EE] rounded-lg max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-xl"
          >
            <div className="px-6 py-4 border-b border-[#E2E8EE] flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#64748B] mb-1">
                  <span className={SUBJECT_ACCENT[activeNote.subject].text}>
                    {SUBJECT_LABELS[activeNote.subject]}
                  </span>
                  {' · '}
                  {activeNote.chapter}
                  {' · '}
                  {activeNote.weightage}
                </p>
                <h2 className="font-display text-2xl text-[#0F172A] leading-tight">{activeNote.title}</h2>
              </div>
              <button
                type="button"
                aria-label="रीडर बंद करें"
                onClick={() => setActiveNote(null)}
                className="p-2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="px-6 py-6 overflow-y-auto space-y-6 text-[15px] leading-relaxed text-[#334155]">
              <p className="text-[#475569]">{activeNote.summary}</p>
              {activeNote.sections.map((sec) => (
                <section key={sec.heading} className="space-y-3">
                  <h3 className="text-base font-semibold text-[#0F172A]">{sec.heading}</h3>
                  <p>{sec.body}</p>
                  {sec.formula && (
                    <div className="bg-[#F6F8F9] border border-[#E2E8EE] rounded-md px-4 py-3 font-mono-tabular text-sm text-[#0F172A]">
                      {sec.formula}
                    </div>
                  )}
                  <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#334155]">
                    {sec.keyPoints.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </section>
              ))}

              <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-md p-4">
                <p className="text-xs font-semibold text-[#92400E] mb-1">सामान्य परीक्षा गलती (NEET ट्रिक)</p>
                <p className="text-sm text-[#78350F]">{activeNote.neetTrap}</p>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#E2E8EE] flex items-center justify-between gap-4 bg-[#F6F8F9]">
              <button
                type="button"
                onClick={() => onToggleProgress(activeNote.id, 'note', activeNote.subject, 'bookmarked')}
                className="inline-flex items-center gap-2 text-sm font-medium text-[#334155] hover:text-[#0F172A] cursor-pointer"
              >
                <Bookmark
                  className={`h-4 w-4 ${progressMap[activeNote.id]?.bookmarked ? 'fill-[#0F766E] text-[#0F766E]' : ''}`}
                />
                {progressMap[activeNote.id]?.bookmarked ? 'सहेजा गया' : 'नोट सहेजें'}
              </button>
              <button
                type="button"
                onClick={() => onToggleProgress(activeNote.id, 'note', activeNote.subject, 'completed')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  progressMap[activeNote.id]?.completed
                    ? 'bg-[#15803D] text-white'
                    : 'bg-[#0F766E] hover:bg-[#115E59] text-white'
                }`}
              >
                <Check className="h-4 w-4" />
                {progressMap[activeNote.id]?.completed ? 'पूर्ण' : 'पूर्ण चिह्नित करें'}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeLecture && currentSegment && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeLecture.title}
            className="bg-white border border-[#E2E8EE] rounded-lg max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl"
          >
            <div className="px-6 py-4 border-b border-[#E2E8EE] flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#64748B] mb-1">
                  <span className={SUBJECT_ACCENT[activeLecture.subject].text}>
                    {SUBJECT_LABELS[activeLecture.subject]}
                  </span>
                  {' · '}
                  {activeLecture.chapter}
                  {' · '}
                  {activeLecture.instructor} के साथ
                </p>
                <h2 className="font-display text-xl sm:text-2xl text-[#0F172A]">{activeLecture.title}</h2>
              </div>
              <button
                type="button"
                aria-label="लेक्चर बंद करें"
                onClick={() => {
                  setPlaying(false);
                  setActiveLecture(null);
                }}
                className="p-2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3">
              <div className="lg:col-span-2 bg-[#0F172A] flex flex-col">
                <div className="aspect-video w-full">
                  <LectureDiagram
                    type={activeLecture.diagramType}
                    progress={activeLecture.durationSec > 0 ? currentSec / activeLecture.durationSec : 0}
                  />
                </div>
                <div className="p-4 border-t border-slate-800 space-y-3">
                  <input
                    type="range"
                    min={0}
                    max={activeLecture.durationSec}
                    value={currentSec}
                    aria-label="लेक्चर समय स्क्रबर"
                    onChange={(e) => setCurrentSec(Number(e.target.value))}
                    className="w-full accent-[#14B8A6] cursor-pointer"
                  />
                  <div className="flex items-center justify-between gap-4 text-slate-200">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        aria-label={playing ? 'रोकें' : 'चलाएं'}
                        onClick={() => {
                          if (currentSec >= activeLecture.durationSec) setCurrentSec(0);
                          setPlaying((p) => !p);
                        }}
                        className="h-9 w-9 rounded-full bg-[#0F766E] hover:bg-[#115E59] text-white flex items-center justify-center cursor-pointer"
                      >
                        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
                      </button>
                      <button
                        type="button"
                        aria-label="शुरू से चलाएं"
                        onClick={() => {
                          setCurrentSec(0);
                          setPlaying(true);
                        }}
                        className="p-2 text-slate-300 hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                      <span className="font-mono-tabular text-xs text-slate-300">
                        {formatClock(currentSec)} / {formatClock(activeLecture.durationSec)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      {([1, 1.5, 2] as const).map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setSpeed(rate)}
                          className={`px-2.5 py-1 text-xs font-mono-tabular rounded transition-colors cursor-pointer ${
                            speed === rate ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="px-5 py-4 bg-slate-900 text-slate-100 border-t border-slate-800 space-y-1.5">
                  <p className="text-xs font-medium text-[#5EEAD4]">{currentSegment.label}</p>
                  <p className="text-sm font-semibold">{currentSegment.headline}</p>
                  <p className="text-sm text-slate-300 leading-relaxed">{currentSegment.note}</p>
                  {currentSegment.formula && (
                    <p className="font-mono-tabular text-xs text-slate-200 pt-1">{currentSegment.formula}</p>
                  )}
                </div>
              </div>

              <div className="p-5 flex flex-col justify-between bg-white border-l border-[#E2E8EE]">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A] mb-3">लेक्चर के भाग</h3>
                  <div className="divide-y divide-[#E2E8EE]">
                    {activeLecture.segments.map((seg) => {
                      const active = currentSegment.timeSec === seg.timeSec;
                      return (
                        <button
                          key={seg.timeSec}
                          type="button"
                          onClick={() => {
                            setCurrentSec(seg.timeSec);
                            setPlaying(true);
                          }}
                          className={`w-full text-left py-3 px-2 rounded transition-colors cursor-pointer ${
                            active ? 'bg-[#F0FDFA]' : 'hover:bg-[#F6F8F9]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs mb-0.5">
                            <span className={`font-medium ${active ? 'text-[#0F766E]' : 'text-[#0F172A]'}`}>
                              {seg.label}
                            </span>
                            <span className="font-mono-tabular text-[#64748B]">{formatClock(seg.timeSec)}</span>
                          </div>
                          <p className="text-xs text-[#64748B] line-clamp-2">{seg.headline}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleProgress(activeLecture.id, 'lecture', activeLecture.subject, 'completed')}
                  className={`mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                    progressMap[activeLecture.id]?.completed
                      ? 'bg-[#15803D] text-white'
                      : 'bg-[#0F766E] hover:bg-[#115E59] text-white'
                  }`}
                >
                  <Check className="h-4 w-4" />
                  {progressMap[activeLecture.id]?.completed ? 'पूर्ण किया गया' : 'देखा हुआ चिह्नित करें'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
