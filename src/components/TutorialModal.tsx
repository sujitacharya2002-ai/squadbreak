import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  GraduationCap,
  Lightbulb,
  Play,
  RotateCcw,
  Trophy,
  X,
} from 'lucide-react';
import {
  TUTORIAL_LESSONS,
  loadCompletedLessons,
  saveCompletedLessons,
  type TutorialLessonId,
  type TutorialTrack,
} from '../data/tutorialData';
import { playCardPlace } from '../utils/soundFx';
import { TutorialDrillStage } from './tutorial/TutorialDrills';

const STADIUM_BG = '/assets/squadbreak/stadium-night.jpg';

const TRACK_TABS: readonly { id: TutorialTrack; label: string }[] = [
  { id: 'all', label: 'All Lessons' },
  { id: 'basics', label: 'Core Basics' },
  { id: 'mystery', label: 'Mystery Mode' },
  { id: 'auction', label: 'Auction Mode' },
];

interface TutorialModalProps {
  soundEnabled: boolean;
  onClose: () => void;
  onCreateRoom?: () => void;
}

export const TutorialModal: React.FC<TutorialModalProps> = ({
  soundEnabled,
  onClose,
  onCreateRoom,
}) => {
  const [track, setTrack] = useState<TutorialTrack>('all');
  const [completedIds, setCompletedIds] = useState<TutorialLessonId[]>(() =>
    loadCompletedLessons()
  );
  const [activeId, setActiveId] = useState<TutorialLessonId>(() => {
    const saved = loadCompletedLessons();
    const firstIncomplete = TUTORIAL_LESSONS.find((l) => !saved.includes(l.id));
    return firstIncomplete?.id ?? TUTORIAL_LESSONS[0].id;
  });

  const visibleLessons = useMemo(
    () =>
      track === 'all'
        ? TUTORIAL_LESSONS
        : TUTORIAL_LESSONS.filter((lesson) => lesson.track === track),
    [track]
  );

  const activeLesson = useMemo(
    () => TUTORIAL_LESSONS.find((l) => l.id === activeId) ?? TUTORIAL_LESSONS[0],
    [activeId]
  );

  const activeIndex = visibleLessons.findIndex((l) => l.id === activeLesson.id);
  const isCompleted = completedIds.includes(activeLesson.id);
  const allCompleted = completedIds.length >= TUTORIAL_LESSONS.length;
  const progressPct = Math.round((completedIds.length / TUTORIAL_LESSONS.length) * 100);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleTrackChange = (nextTrack: TutorialTrack) => {
    playCardPlace(soundEnabled);
    setTrack(nextTrack);
    const filtered =
      nextTrack === 'all'
        ? TUTORIAL_LESSONS
        : TUTORIAL_LESSONS.filter((l) => l.track === nextTrack);
    if (!filtered.some((l) => l.id === activeId) && filtered[0]) {
      setActiveId(filtered[0].id);
    }
  };

  const markLessonComplete = (id: TutorialLessonId) => {
    setCompletedIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      saveCompletedLessons(next);
      return next;
    });
  };

  const handleSelectLesson = (id: TutorialLessonId) => {
    playCardPlace(soundEnabled);
    setActiveId(id);
  };

  const handlePrev = () => {
    if (activeIndex > 0) {
      handleSelectLesson(visibleLessons[activeIndex - 1].id);
    }
  };

  const handleNext = () => {
    if (activeIndex >= 0 && activeIndex < visibleLessons.length - 1) {
      handleSelectLesson(visibleLessons[activeIndex + 1].id);
    }
  };

  const handleResetProgress = () => {
    playCardPlace(soundEnabled);
    setCompletedIds([]);
    saveCompletedLessons([]);
    setTrack('all');
    setActiveId(TUTORIAL_LESSONS[0].id);
  };

  const handleLaunchPlay = () => {
    playCardPlace(soundEnabled);
    onClose();
    onCreateRoom?.();
  };

  const isLastVisible = activeIndex === visibleLessons.length - 1;

  const content = (
    <div
      className="tut-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="SquadBreak Interactive Tutorial"
    >
      <img src={STADIUM_BG} alt="" className="tut-bg" referrerPolicy="no-referrer" />
      <div aria-hidden="true" className="tut-shade" />

      <div className="tut-shell">
        {/* Top Header */}
        <header className="tut-header">
          <div className="tut-brand-group">
            <div className="tut-brand-icon" aria-hidden="true">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="tut-brand-copy">
              <h1>SquadBreak Tutorial</h1>
              <p className="tut-meta-line">
                <span className="tabular-nums">
                  {completedIds.length} of {TUTORIAL_LESSONS.length} lessons complete
                </span>
                <span aria-hidden="true">·</span>
                <span>Interactive Academy</span>
              </p>
            </div>
          </div>

          <div className="tut-tracks" role="group" aria-label="Filter tutorial tracks">
            {TRACK_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={track === t.id}
                className={`tut-track-btn ${track === t.id ? 'is-active' : ''}`}
                onClick={() => handleTrackChange(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="tut-close-btn"
            aria-label="Close tutorial"
            onClick={onClose}
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Body: Curriculum Sidebar + Interactive Stage */}
        <div className="tut-body">
          <aside className="tut-sidebar" aria-label="Tutorial lessons">
            <div className="tut-progress-box">
              <div className="tut-progress-row">
                <span className="tut-progress-label">Course Progress</span>
                <strong className="tabular-nums">{progressPct}%</strong>
              </div>
              <div className="tut-progress-bar" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
                <div className="tut-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
            </div>

            <nav className="tut-lesson-list">
              {visibleLessons.map((lesson) => {
                const done = completedIds.includes(lesson.id);
                const active = lesson.id === activeLesson.id;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    aria-current={active ? 'step' : undefined}
                    className={`tut-lesson-item ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}
                    onClick={() => handleSelectLesson(lesson.id)}
                  >
                    <span className="tut-lesson-num tabular-nums">
                      {done ? <Check className="w-3.5 h-3.5" /> : String(lesson.number).padStart(2, '0')}
                    </span>
                    <span className="tut-lesson-copy">
                      <strong>{lesson.title}</strong>
                      <small>
                        {lesson.trackLabel} · {lesson.duration}
                      </small>
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="tut-sidebar-footer">
              {completedIds.length > 0 && (
                <button
                  type="button"
                  className="tut-reset-link"
                  onClick={handleResetProgress}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Progress</span>
                </button>
              )}
              {onCreateRoom && (
                <button
                  type="button"
                  className="tut-play-cta"
                  onClick={handleLaunchPlay}
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Create Room</span>
                </button>
              )}
            </div>
          </aside>

          <main className="tut-stage">
            <div className="tut-stage-scroll">
              {/* Lesson Heading */}
              <div className="tut-lesson-head">
                <div className="tut-lesson-kicker">
                  <span>{activeLesson.trackLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    Lesson {activeLesson.number} of {TUTORIAL_LESSONS.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeLesson.duration}</span>
                  {isCompleted && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#2EE8B5] font-semibold">Completed</span>
                    </>
                  )}
                </div>
                <h2>{activeLesson.title}</h2>
                <p className="tut-lesson-sub">{activeLesson.subtitle}</p>
                <div className="tut-objective-bar">
                  <strong>Hands-on Goal:</strong>
                  <span>{activeLesson.objective}</span>
                </div>
              </div>

              {/* Live Interactive Playable Drill */}
              <section className="tut-drill-shell" aria-label={`Interactive drill for ${activeLesson.title}`}>
                <TutorialDrillStage
                  key={activeLesson.id}
                  lessonId={activeLesson.id}
                  soundEnabled={soundEnabled}
                  onComplete={() => markLessonComplete(activeLesson.id)}
                />
              </section>

              {/* Key Rules Breakdown */}
              <section className="tut-rules-grid" aria-label="Key rules">
                {activeLesson.keyRules.map((rule) => (
                  <article key={rule.heading} className="tut-rule-card">
                    <h3>{rule.heading}</h3>
                    <p>{rule.detail}</p>
                  </article>
                ))}
              </section>

              {/* Manager Pro Tip */}
              <div className="tut-tip-box">
                <Lightbulb className="w-4 h-4 text-[#FFD23F] shrink-0" aria-hidden="true" />
                <p>
                  <strong>Manager Tip:</strong> {activeLesson.proTip}
                </p>
              </div>

              {/* Graduation Banner when all 7 lessons complete */}
              {allCompleted && (
                <div className="tut-grad-banner">
                  <Trophy className="w-5 h-5 text-[#FFD23F] shrink-0" aria-hidden="true" />
                  <div className="tut-grad-copy">
                    <strong>SquadBreak Academy Graduate</strong>
                    <span>
                      You completed every Mystery Mode and Auction Mode lesson. You are ready for live matches.
                    </span>
                  </div>
                  {onCreateRoom && (
                    <button type="button" className="tut-action-btn tut-action-btn--gold" onClick={handleLaunchPlay}>
                      <span>Play Now</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Sticky Bottom Stepper Footer */}
            <footer className="tut-stage-footer">
              <button
                type="button"
                className="tut-nav-btn"
                disabled={activeIndex <= 0}
                onClick={handlePrev}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              <div className="tut-footer-right">
                {!isCompleted && (
                  <button
                    type="button"
                    className="tut-nav-btn"
                    onClick={() => {
                      playCardPlace(soundEnabled);
                      markLessonComplete(activeLesson.id);
                    }}
                  >
                    <Check className="w-4 h-4" />
                    <span>Mark Complete</span>
                  </button>
                )}

                {!isLastVisible ? (
                  <button
                    type="button"
                    className="tut-action-btn tut-action-btn--gold"
                    onClick={handleNext}
                  >
                    <span>Next Lesson</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : onCreateRoom ? (
                  <button
                    type="button"
                    className="tut-action-btn tut-action-btn--gold"
                    onClick={handleLaunchPlay}
                  >
                    <span>Create Room &amp; Play</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="tut-action-btn tut-action-btn--gold"
                    onClick={onClose}
                  >
                    <span>Finish Tutorial</span>
                  </button>
                )}
              </div>
            </footer>
          </main>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
};
