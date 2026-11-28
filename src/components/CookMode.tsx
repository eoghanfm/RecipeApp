"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  ListChecks,
  Pause,
  Play,
  Plus,
  Sun,
  Timer,
  X,
} from "lucide-react";
import {
  formatCountdownMs,
  useCookTimers,
  type CookTimer,
} from "@/hooks/useCookTimers";
import { useWakeLock } from "@/hooks/useWakeLock";
import type { RecipeIngredient, RecipeStep } from "@/types/database";

export interface CookableRecipe {
  id: string;
  title: string;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
}

export interface CookModeProps {
  recipe: CookableRecipe;
  onExit: () => void;
  onLogMealPhoto?: () => void;
  initialCheckedIngredients?: ReadonlySet<number>;
}

const QUICK_TIMER_PRESETS = [
  { label: "1 min", seconds: 60 },
  { label: "3 min", seconds: 180 },
  { label: "5 min", seconds: 300 },
  { label: "10 min", seconds: 600 },
  { label: "15 min", seconds: 900 },
] as const;

export function CookMode({
  recipe,
  onExit,
  onLogMealPhoto,
  initialCheckedIngredients,
}: CookModeProps) {
  const totalSteps = recipe.steps.length;
  const [stepIndex, setStepIndex] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [ingredientsOpen, setIngredientsOpen] = useState(false);
  const [customTimerOpen, setCustomTimerOpen] = useState(false);
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(
    () => new Set(initialCheckedIngredients ?? []),
  );

  const wakeLock = useWakeLock(true);
  const {
    timers,
    startTimer,
    pauseTimer,
    resumeTimer,
    addMinute,
    completeTimer,
    removeTimer,
  } = useCookTimers();

  // Lock background page scroll while full-screen Cook Mode is open
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const goPrevious = useCallback(() => {
    if (isFinished) {
      setIsFinished(false);
      return;
    }
    setStepIndex((prev) => Math.max(0, prev - 1));
  }, [isFinished]);

  const goNext = useCallback(() => {
    if (isFinished || totalSteps === 0) return;
    if (stepIndex >= totalSteps - 1) {
      setIsFinished(true);
    } else {
      setStepIndex((prev) => prev + 1);
    }
  }, [isFinished, stepIndex, totalSteps]);

  // Desktop Left/Right arrow key navigation & Escape to close drawers
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (customTimerOpen) {
          setCustomTimerOpen(false);
        } else if (ingredientsOpen) {
          setIngredientsOpen(false);
        }
        return;
      }

      if (ingredientsOpen || customTimerOpen) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrevious();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [customTimerOpen, ingredientsOpen, goNext, goPrevious]);

  function toggleIngredient(index: number) {
    setCheckedIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }

  const currentStep = totalSteps > 0 ? recipe.steps[stepIndex] : null;
  const activeStepTimer =
    timers.find(
      (t) => t.stepIndex === stepIndex && t.status !== "completing",
    ) ?? null;
  const isLastStep = totalSteps > 0 && stepIndex === totalSteps - 1;
  const progressPercent =
    totalSteps === 0
      ? 100
      : isFinished
        ? 100
        : Math.round(((stepIndex + 1) / totalSteps) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Cook Mode: ${recipe.title}`}
      className="fixed inset-0 z-50 flex flex-col bg-stone-50 text-stone-950"
    >
      {/* Top Bar */}
      <header className="shrink-0 border-b border-stone-200 bg-white pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onExit}
              aria-label="Exit Cook Mode"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-900 transition-colors hover:bg-stone-100 active:bg-stone-200"
            >
              <X className="h-5 w-5" />
            </button>
            <h1 className="truncate text-base font-bold text-stone-950">
              {recipe.title}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {wakeLock.isSupported && (
              <button
                type="button"
                onClick={wakeLock.toggle}
                aria-pressed={wakeLock.enabled}
                title={
                  wakeLock.isActive
                    ? "Screen awake — tap to turn off"
                    : "Keep screen awake"
                }
                className={`flex min-h-11 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                  wakeLock.isActive
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-stone-200 bg-white text-stone-500 hover:bg-stone-100"
                }`}
              >
                <Sun className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {wakeLock.isActive ? "Screen On" : "Screen Off"}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIngredientsOpen(true)}
              className="flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-950 transition-colors hover:bg-stone-100 active:bg-stone-200"
            >
              <ListChecks className="h-4 w-4" aria-hidden="true" />
              <span>Ingredients</span>
            </button>

            <button
              type="button"
              onClick={() => setCustomTimerOpen(true)}
              aria-label="Add custom timer"
              className="flex min-h-11 items-center gap-1 rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-950 transition-colors hover:bg-stone-100 active:bg-stone-200"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <Clock className="h-4 w-4 sm:hidden" aria-hidden="true" />
              <span className="hidden sm:inline">Timer</span>
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        {totalSteps > 0 && (
          <div className="mx-auto w-full max-w-2xl px-4 pb-3 sm:px-5">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-stone-600">
              <span>
                {isFinished
                  ? "Finished"
                  : `Step ${stepIndex + 1} of ${totalSteps}`}
              </span>
              {wakeLock.isSupported && (
                <span className="sm:hidden">
                  {wakeLock.isActive ? "Screen On" : "Screen Off"}
                </span>
              )}
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
              <div
                className="h-full rounded-full bg-stone-950 transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}
      </header>

      {/* Sticky Multi-Timer Bar */}
      {timers.length > 0 && (
        <section
          aria-label="Active timers"
          className="shrink-0 border-b border-stone-200 bg-stone-100/95 px-3 py-2 sm:px-5"
        >
          <div className="mx-auto max-h-40 w-full max-w-2xl space-y-2 overflow-y-auto">
            {timers.map((timer) => (
              <TimerBarPill
                key={timer.id}
                timer={timer}
                onPause={pauseTimer}
                onResume={resumeTimer}
                onAddMinute={addMinute}
                onComplete={completeTimer}
                onCancel={removeTimer}
              />
            ))}
          </div>
        </section>
      )}

      {/* Main Step or Completion Stage */}
      <main className="flex-1 overflow-y-auto px-5 py-8 sm:px-8">
        <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center">
          {totalSteps === 0 ? (
            <div className="space-y-4 text-center">
              <p className="text-xl font-bold text-stone-950">
                No steps in this recipe yet
              </p>
              <p className="text-base text-stone-600">
                Add cooking steps to use step-by-step Cook Mode.
              </p>
              <button
                type="button"
                onClick={onExit}
                className="mx-auto inline-flex min-h-14 items-center justify-center rounded-2xl bg-stone-950 px-6 text-base font-semibold text-white"
              >
                Back to Recipe
              </button>
            </div>
          ) : isFinished ? (
            <div className="space-y-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
              </div>

              <div className="space-y-2">
                <h2 className="text-3xl font-bold tracking-tight text-stone-950">
                  Finished Cooking
                </h2>
                <p className="text-base text-stone-600">{recipe.title}</p>
              </div>

              <div className="mx-auto flex w-full max-w-sm flex-col gap-3 pt-2">
                {onLogMealPhoto ? (
                  <button
                    type="button"
                    onClick={onLogMealPhoto}
                    className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-stone-950 px-5 py-3.5 text-base font-semibold text-white transition-colors hover:bg-stone-800 active:bg-stone-900"
                  >
                    <Camera className="h-5 w-5" aria-hidden="true" />
                    <span>Finished Cooking — Log Photo</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-stone-300 bg-stone-100 px-5 py-3.5 text-base font-semibold text-stone-500"
                  >
                    <Camera className="h-5 w-5" aria-hidden="true" />
                    <span>Log Meal Photo (Coming in Slice 4)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onExit}
                  className={`flex min-h-14 w-full items-center justify-center rounded-2xl px-5 py-3.5 text-base font-semibold transition-colors ${
                    onLogMealPhoto
                      ? "border border-stone-300 bg-white text-stone-950 hover:bg-stone-100"
                      : "bg-stone-950 text-white hover:bg-stone-800 active:bg-stone-900"
                  }`}
                >
                  Done (Back to Recipe)
                </button>

                <button
                  type="button"
                  onClick={() => setIsFinished(false)}
                  className="min-h-11 text-sm font-medium text-stone-600 hover:text-stone-950"
                >
                  Back to last step
                </button>
              </div>
            </div>
          ) : currentStep ? (
            <div className="space-y-7">
              <span className="inline-flex h-9 items-center rounded-full bg-stone-950 px-3.5 text-sm font-bold text-white">
                Step {stepIndex + 1}
              </span>

              <p className="text-2xl font-medium leading-relaxed text-stone-950 sm:text-3xl sm:leading-snug">
                {currentStep.instruction}
              </p>

              {currentStep.timer_seconds && currentStep.timer_seconds > 0 && (
                <div className="pt-1">
                  {activeStepTimer ? (
                    activeStepTimer.status === "ringing" ? (
                      <button
                        type="button"
                        onClick={() => completeTimer(activeStepTimer.id)}
                        className="inline-flex min-h-14 animate-pulse items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 px-5 py-3 text-lg font-bold text-white transition-colors hover:bg-emerald-700 active:bg-emerald-800"
                      >
                        <Check className="h-5 w-5" strokeWidth={2.8} aria-hidden="true" />
                        <span>Timer done — Mark Complete</span>
                      </button>
                    ) : activeStepTimer.status === "paused" ? (
                      <button
                        type="button"
                        onClick={() => resumeTimer(activeStepTimer.id)}
                        className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-2xl border-2 border-stone-400 bg-stone-100 px-5 py-3 text-lg font-bold text-stone-900 transition-colors hover:bg-stone-200 active:bg-stone-300"
                      >
                        <Play className="h-5 w-5" aria-hidden="true" />
                        <span className="tabular-nums">
                          Timer paused (
                          {formatCountdownMs(activeStepTimer.remainingMs)}) ·
                          Resume
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => pauseTimer(activeStepTimer.id)}
                        className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-2xl bg-stone-950 px-5 py-3 text-lg font-bold text-white transition-colors hover:bg-stone-800 active:bg-stone-900"
                      >
                        <Pause className="h-5 w-5" aria-hidden="true" />
                        <span className="tabular-nums">
                          Timer running (
                          {formatCountdownMs(activeStepTimer.remainingMs)}) ·
                          Pause
                        </span>
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        startTimer(
                          `Step ${stepIndex + 1}`,
                          currentStep.timer_seconds!,
                          stepIndex,
                        )
                      }
                      className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-2xl border-2 border-stone-950 bg-white px-5 py-3 text-lg font-bold text-stone-950 transition-colors hover:bg-stone-950 hover:text-white active:bg-stone-900 active:text-white"
                    >
                      <Timer className="h-5 w-5" aria-hidden="true" />
                      <span>
                        Start{" "}
                        {formatCountdownMs(currentStep.timer_seconds * 1000)}{" "}
                        timer
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </main>

      {/* Bottom Oversized Step Controls */}
      {totalSteps > 0 && !isFinished && (
        <footer className="shrink-0 border-t border-stone-200 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5">
          <div className="mx-auto grid w-full max-w-2xl grid-cols-2 gap-3">
            <button
              type="button"
              onClick={goPrevious}
              disabled={stepIndex === 0}
              className="flex min-h-16 items-center justify-center gap-2 rounded-2xl border-2 border-stone-300 bg-white px-4 text-lg font-bold text-stone-950 transition-colors hover:bg-stone-100 active:bg-stone-200 disabled:border-stone-200 disabled:text-stone-300 disabled:hover:bg-white"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              <span>Previous</span>
            </button>

            {isLastStep ? (
              <button
                type="button"
                onClick={goNext}
                className="flex min-h-16 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 text-lg font-bold text-white transition-colors hover:bg-emerald-800 active:bg-emerald-900"
              >
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                <span>Finish Cooking</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={goNext}
                className="flex min-h-16 items-center justify-center gap-2 rounded-2xl bg-stone-950 px-4 text-lg font-bold text-white transition-colors hover:bg-stone-800 active:bg-stone-900"
              >
                <span>Next</span>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </footer>
      )}

      {/* Slide-Up Ingredients Drawer */}
      {ingredientsOpen && (
        <IngredientsDrawer
          ingredients={recipe.ingredients}
          checkedIngredients={checkedIngredients}
          onToggle={toggleIngredient}
          onClose={() => setIngredientsOpen(false)}
        />
      )}

      {/* Custom Timer Modal */}
      {customTimerOpen && (
        <CustomTimerModal
          onStart={(label, seconds) => {
            startTimer(label, seconds);
            setCustomTimerOpen(false);
          }}
          onClose={() => setCustomTimerOpen(false)}
        />
      )}
    </div>
  );
}

interface TimerBarPillProps {
  timer: CookTimer;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onAddMinute: (id: string) => void;
  onComplete: (id: string) => void;
  onCancel: (id: string) => void;
}

function TimerBarPill({
  timer,
  onPause,
  onResume,
  onAddMinute,
  onComplete,
  onCancel,
}: TimerBarPillProps) {
  const isRinging = timer.status === "ringing";
  const isPaused = timer.status === "paused";
  const isCompleting = timer.status === "completing";

  return (
    <div
      role={isRinging ? "alert" : undefined}
      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
        isCompleting
          ? "animate-timer-done border-emerald-400 bg-emerald-50 text-emerald-950"
          : isRinging
            ? "animate-pulse border-amber-500 bg-amber-100 text-stone-950 shadow-sm"
            : isPaused
              ? "border-stone-300 bg-stone-50 text-stone-700"
              : "border-stone-200 bg-white text-stone-950"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {isCompleting ? (
          <Check
            className="h-5 w-5 shrink-0 text-emerald-600"
            strokeWidth={2.8}
            aria-hidden="true"
          />
        ) : isRinging ? (
          <BellRing
            className="h-5 w-5 shrink-0 text-amber-700"
            aria-hidden="true"
          />
        ) : (
          <Clock
            className="h-4 w-4 shrink-0 text-stone-500"
            aria-hidden="true"
          />
        )}
        <span className="truncate text-sm font-semibold">{timer.label}</span>
        <span className="font-mono text-lg font-bold tabular-nums">
          {formatCountdownMs(timer.remainingMs)}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {isCompleting ? (
          <span className="px-2 text-xs font-bold text-emerald-700">Done</span>
        ) : isRinging ? (
          <>
            <button
              type="button"
              onClick={() => onAddMinute(timer.id)}
              className="flex h-10 items-center justify-center rounded-lg border border-amber-400 bg-white px-2.5 text-xs font-bold text-stone-950 hover:bg-amber-50"
            >
              +1m
            </button>
            <button
              type="button"
              onClick={() => onComplete(timer.id)}
              aria-label={`Complete ${timer.label}`}
              className="flex h-10 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-sm font-bold text-white shadow-sm transition-transform hover:bg-emerald-700 active:scale-95"
            >
              <Check className="h-4 w-4" strokeWidth={2.8} aria-hidden="true" />
              <span>Done</span>
            </button>
          </>
        ) : (
          <>
            {isPaused ? (
              <button
                type="button"
                onClick={() => onResume(timer.id)}
                aria-label={`Resume ${timer.label}`}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-stone-950 text-white hover:bg-stone-800"
              >
                <Play className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onPause(timer.id)}
                aria-label={`Pause ${timer.label}`}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-900 hover:bg-stone-100"
              >
                <Pause className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onAddMinute(timer.id)}
              aria-label={`Add 1 minute to ${timer.label}`}
              className="flex h-10 items-center justify-center rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-bold text-stone-900 hover:bg-stone-100"
            >
              +1m
            </button>

            <button
              type="button"
              onClick={() => onComplete(timer.id)}
              aria-label={`Mark ${timer.label} done`}
              title="Done"
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-600 text-white transition-transform hover:bg-emerald-700 active:scale-95"
            >
              <Check className="h-5 w-5" strokeWidth={2.6} />
            </button>

            <button
              type="button"
              onClick={() => onCancel(timer.id)}
              aria-label={`Cancel ${timer.label}`}
              title="Cancel timer"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

interface IngredientsDrawerProps {
  ingredients: RecipeIngredient[];
  checkedIngredients: ReadonlySet<number>;
  onToggle: (index: number) => void;
  onClose: () => void;
}

function IngredientsDrawer({
  ingredients,
  checkedIngredients,
  onToggle,
  onClose,
}: IngredientsDrawerProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Recipe ingredients"
      className="fixed inset-0 z-60 flex items-end justify-center bg-stone-950/50 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[82dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-xl sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-stone-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-stone-950">Ingredients</h2>
            <p className="text-xs text-stone-500">
              {checkedIngredients.size} of {ingredients.length} checked
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ingredients"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-950"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {ingredients.length === 0 ? (
            <p className="py-8 text-center text-sm text-stone-500">
              No ingredients listed for this recipe.
            </p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {ingredients.map((item, idx) => {
                const checked = checkedIngredients.has(idx);
                const quantity = [item.amount, item.unit]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <li key={`${item.name}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => onToggle(idx)}
                      aria-pressed={checked}
                      className="flex min-h-14 w-full items-center gap-3.5 rounded-xl px-2 py-3 text-left transition-colors hover:bg-stone-50 active:bg-stone-100"
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          checked
                            ? "border-stone-950 bg-stone-950 text-white"
                            : "border-stone-300 bg-white"
                        }`}
                      >
                        {checked && (
                          <Check className="h-4 w-4" strokeWidth={2.5} />
                        )}
                      </span>
                      <span
                        className={`text-base ${
                          checked
                            ? "text-stone-400 line-through"
                            : "text-stone-950"
                        }`}
                      >
                        {quantity && (
                          <strong className="mr-1.5 font-semibold">
                            {quantity}
                          </strong>
                        )}
                        {item.name}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

interface CustomTimerModalProps {
  onStart: (label: string, seconds: number) => void;
  onClose: () => void;
}

function CustomTimerModal({ onStart, onClose }: CustomTimerModalProps) {
  const [label, setLabel] = useState("");
  const [minutes, setMinutes] = useState("5");
  const [seconds, setSeconds] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const mins = Number.parseInt(minutes, 10);
    const secs = Number.parseInt(seconds, 10);
    const total =
      (Number.isFinite(mins) && mins > 0 ? mins * 60 : 0) +
      (Number.isFinite(secs) && secs > 0 ? secs : 0);

    if (total <= 0) {
      setError("Enter at least 1 second.");
      return;
    }

    onStart(label.trim() || "Timer", total);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add custom timer"
      className="fixed inset-0 z-60 flex items-end justify-center bg-stone-950/50 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:pb-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-stone-950">Add Timer</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close timer modal"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-950"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Quick 1-tap presets */}
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_TIMER_PRESETS.map((preset) => (
            <button
              key={preset.seconds}
              type="button"
              onClick={() => onStart(preset.label, preset.seconds)}
              className="min-h-11 rounded-xl border border-stone-300 bg-stone-50 px-3.5 text-sm font-semibold text-stone-950 transition-colors hover:bg-stone-950 hover:text-white active:bg-stone-900"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="custom-timer-label"
              className="block text-xs font-semibold text-stone-700"
            >
              Label (optional)
            </label>
            <input
              id="custom-timer-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Rest steak, Boil pasta"
              className="min-h-11 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 text-base text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="custom-timer-min"
                className="block text-xs font-semibold text-stone-700"
              >
                Minutes
              </label>
              <input
                id="custom-timer-min"
                type="text"
                inputMode="numeric"
                value={minutes}
                onChange={(e) => {
                  setMinutes(e.target.value.replace(/[^\d]/g, ""));
                  setError(null);
                }}
                placeholder="0"
                className="min-h-12 w-full rounded-xl border border-stone-300 bg-stone-50 px-3 text-center font-mono text-lg font-semibold text-stone-950 focus:border-stone-950 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="custom-timer-sec"
                className="block text-xs font-semibold text-stone-700"
              >
                Seconds
              </label>
              <input
                id="custom-timer-sec"
                type="text"
                inputMode="numeric"
                value={seconds}
                onChange={(e) => {
                  setSeconds(e.target.value.replace(/[^\d]/g, ""));
                  setError(null);
                }}
                placeholder="0"
                className="min-h-12 w-full rounded-xl border border-stone-300 bg-stone-50 px-3 text-center font-mono text-lg font-semibold text-stone-950 focus:border-stone-950 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-stone-950 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-stone-800 active:bg-stone-900"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>Start Timer</span>
          </button>
        </form>
      </div>
    </div>
  );
}
