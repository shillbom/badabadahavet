"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AnimatePresence,
  animate,
  m,
  useMotionValue,
  useReducedMotion,
  type MotionValue,
} from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Share2,
  X,
} from "lucide-react";
import { useStore } from "@/store/sessions";
import { ACHIEVEMENTS_BY_ID } from "@/lib/achievements";
import { buildYearRecap, defaultRecapYear, type YearRecap } from "@/lib/recap";
import { localeBcp, monthLong, monthShort, useT } from "@/lib/i18n";
import type { SessionDoc } from "@/lib/types";
import { cn, formatDayMonth } from "@/lib/utils";
import Photo from "@/components/Photo";
import { Button } from "@/components/ui/Button";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { toast } from "@/components/ui/toastStore";
import { shareRecapCard } from "@/lib/recapCard";

/**
 * The year recap: a full-screen, story-style look back (tap right/left to
 * step, hold to pause, auto-advance with progress bars) built from the user's
 * own swims — photos first. All numbers come from `buildYearRecap`
 * (src/lib/recap.ts); this file is presentation and choreography only.
 *
 * It reads only `mySessions` and the profile's achievement timestamps, so it
 * no longer holds the community feed (`useAllSessionsFeed`) open.
 */

type T = ReturnType<typeof useT>;

type Slide = {
  id: string;
  /** Auto-advance after this many ms; `null` = stay (the closing slide). */
  duration: number | null;
  /** Tailwind gradient for the slide background. */
  bg: string;
  render: () => ReactNode;
};

export default function RecapPage() {
  const router = useRouter();
  const mySessions = useStore((s) => s.mySessions);
  const profile = useStore((s) => s.profile);
  // Read once: render must stay pure, and "now" only picks the default year.
  const [now] = useState(() => Date.now());
  const currentYear = new Date(now).getFullYear();

  const dates = mySessions.map((s) => s.date);
  const [pickedYear, setPickedYear] = useState<number | null>(null);
  const year = pickedYear ?? defaultRecapYear(dates, now);
  const firstYear = Math.min(
    currentYear,
    ...dates.map((d) => new Date(d).getFullYear()),
  );

  const recap = buildYearRecap(mySessions, year);
  const achievementIds = Object.entries(profile?.achievements ?? {})
    .filter(([id, ts]) => ACHIEVEMENTS_BY_ID[id] && inYear(ts, year))
    .toSorted((a, b) => a[1] - b[1])
    .map(([id]) => id);

  const close = () => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  return (
    <Story
      // Remount per year: restart at the first slide with fresh timers.
      key={year}
      recap={recap}
      achievementIds={achievementIds}
      name={profile?.displayName ?? ""}
      year={year}
      canPrevYear={year > firstYear}
      canNextYear={year < currentYear}
      onChangeYear={(d) => setPickedYear(year + d)}
      onClose={close}
    />
  );
}

function inYear(ts: number, year: number) {
  return new Date(ts).getFullYear() === year;
}

// ─── Story shell ────────────────────────────────────────────────────────────

function Story({
  recap,
  achievementIds,
  name,
  year,
  canPrevYear,
  canNextYear,
  onChangeYear,
  onClose,
}: {
  recap: YearRecap;
  achievementIds: string[];
  name: string;
  year: number;
  canPrevYear: boolean;
  canNextYear: boolean;
  onChangeYear: (delta: 1 | -1) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [replay, setReplay] = useState(0);
  const slides = buildSlides({
    recap,
    achievementIds,
    name,
    t,
    onReplay: () => setReplay((n) => n + 1),
  });
  usePreloadPhotos(recap);

  return (
    <StoryPlayer
      key={replay}
      slides={slides}
      year={year}
      canPrevYear={canPrevYear}
      canNextYear={canNextYear}
      onChangeYear={onChangeYear}
      onClose={onClose}
    />
  );
}

/** Warm the browser cache so photos are there when their slide comes up. */
function usePreloadPhotos(recap: YearRecap) {
  useEffect(() => {
    const urls = new Set<string>();
    for (const s of [
      recap.first,
      recap.favourite?.photo,
      recap.coldest,
      ...recap.highlights,
      ...recap.mosaic,
    ]) {
      if (s?.photoUrl) urls.add(s.photoUrl);
    }
    for (const url of urls) {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
    }
  }, [recap]);
}

function StoryPlayer({
  slides,
  year,
  canPrevYear,
  canNextYear,
  onChangeYear,
  onClose,
}: {
  slides: Slide[];
  year: number;
  canPrevYear: boolean;
  canNextYear: boolean;
  onChangeYear: (delta: 1 | -1) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [paused, setPaused] = useState(false);
  const progress = useMotionValue(0);
  const pausedRef = useRef(false);
  const holdTimer = useRef<number | null>(null);
  const heldRef = useRef(false);
  const last = slides.length - 1;
  const slide = slides[Math.min(idx, last)];

  const go = (delta: 1 | -1) => {
    const next = Math.max(0, Math.min(last, idx + delta));
    if (next === idx) return;
    setDir(delta);
    setIdx(next);
  };

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  // Drive the progress bar from a rAF loop into a MotionValue, so the bar
  // animates without re-rendering the slide every frame. Pausing simply
  // stops accumulating time; the last slide has no duration and stays.
  useEffect(() => {
    progress.set(0);
    const duration = slides[idx]?.duration;
    if (!duration) {
      progress.set(1);
      return;
    }
    let prev = performance.now();
    let raf = 0;
    const tick = (ts: number) => {
      const dt = ts - prev;
      prev = ts;
      if (!pausedRef.current && !document.hidden) {
        progress.set(Math.min(1, progress.get() + dt / duration));
      }
      if (progress.get() >= 1) {
        setDir(1);
        setIdx((i) => Math.min(last, i + 1));
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [idx, slides, last, progress]);

  // Keyboard: ← → step, space pauses, Esc closes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Escape") onClose();
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Hold anywhere to pause (like stories); a short tap steps instead.
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("a,button")) return;
    heldRef.current = false;
    holdTimer.current = window.setTimeout(() => {
      heldRef.current = true;
      setPaused(true);
    }, 220);
  };
  const endHold = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
    if (heldRef.current) setPaused(false);
  };
  const onTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("a,button")) return;
    if (heldRef.current) {
      heldRef.current = false;
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    go(e.clientX - rect.left < rect.width * 0.3 ? -1 : 1);
  };

  // Portalled to <body>: the page column sits inside a transformed (animated)
  // ancestor, which would make `fixed` position relative to that column
  // instead of the viewport. Safe to touch `document` here — this route is
  // behind RequireAuth, so it never renders on the server; the guard just
  // keeps that true if the page is ever reused outside it.
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[1100] flex items-stretch justify-center bg-slate-950 sm:items-center sm:p-6">
      <div
        className={cn(
          "relative flex w-full max-w-md flex-col overflow-hidden bg-gradient-to-br text-white transition-[background] duration-700 select-none sm:h-[min(92dvh,860px)] sm:rounded-[2rem] sm:shadow-2xl",
          slide.bg,
        )}
      >
        <Bubbles />

        {/* Top: progress + controls */}
        <div className="relative z-20 px-3 pt-[max(env(safe-area-inset-top),0.75rem)]">
          <div className="flex gap-1">
            {slides.map((s, i) => (
              <ProgressBar
                key={s.id}
                state={i < idx ? "done" : i === idx ? "active" : "todo"}
                progress={progress}
              />
            ))}
          </div>
          <div className="mt-2 flex items-center gap-1">
            <IconButton
              label={t("common.previous")}
              onClick={() => onChangeYear(-1)}
              disabled={!canPrevYear}
            >
              <ChevronLeft className="h-4 w-4" />
            </IconButton>
            <span className="min-w-12 text-center text-sm font-bold tabular-nums">
              {year}
            </span>
            <IconButton
              label={t("common.next")}
              onClick={() => onChangeYear(1)}
              disabled={!canNextYear}
            >
              <ChevronRight className="h-4 w-4" />
            </IconButton>
            <div className="ml-auto flex items-center gap-1">
              {slide.duration ? (
                <IconButton
                  label={paused ? t("recap.play") : t("recap.pause")}
                  onClick={() => setPaused((p) => !p)}
                >
                  {paused ? (
                    <Play className="h-4 w-4" />
                  ) : (
                    <Pause className="h-4 w-4" />
                  )}
                </IconButton>
              ) : null}
              <IconButton label={t("common.close")} onClick={onClose}>
                <X className="h-5 w-5" />
              </IconButton>
            </div>
          </div>
        </div>

        {/* Slide stage — taps step, holds pause */}
        {/* Pointer-only affordance: keyboard users get ←/→/space/Esc from the
            window listener above, so this is presentational. */}
        <div
          role="presentation"
          className="relative z-10 flex min-h-0 flex-1 touch-manipulation"
          onClick={onTap}
          onPointerDown={onPointerDown}
          onPointerUp={endHold}
          onPointerCancel={endHold}
          onPointerLeave={endHold}
          onContextMenu={(e) => e.preventDefault()}
        >
          <AnimatePresence mode="wait" custom={dir} initial={false}>
            <m.div
              key={slide.id}
              custom={dir}
              initial={{ opacity: 0, x: dir * 40, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: dir * -40, scale: 0.97 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="flex w-full flex-col px-6 pt-4 pb-[max(env(safe-area-inset-bottom),1.5rem)]"
            >
              {slide.render()}
            </m.div>
          </AnimatePresence>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function ProgressBar({
  state,
  progress,
}: {
  state: "done" | "active" | "todo";
  progress: MotionValue<number>;
}) {
  return (
    <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
      {state === "active" ? (
        <m.div
          className="h-full origin-left rounded-full bg-white"
          style={{ scaleX: progress }}
        />
      ) : (
        <div
          className={cn(
            "h-full rounded-full bg-white",
            state === "done" ? "w-full" : "w-0",
          )}
        />
      )}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="rounded-full p-2 text-white/90 transition hover:bg-white/15 disabled:opacity-30"
    >
      {children}
    </button>
  );
}

// ─── Slides ─────────────────────────────────────────────────────────────────

function buildSlides({
  recap,
  achievementIds,
  name,
  t,
  onReplay,
}: {
  recap: YearRecap;
  achievementIds: string[];
  name: string;
  t: T;
  onReplay: () => void;
}): Slide[] {
  const { year } = recap;
  if (recap.totalSwims === 0) {
    return [
      {
        id: "empty",
        duration: null,
        bg: "from-wave-900 via-wave-700 to-wave-500",
        render: () => <EmptySlide year={year} />,
      },
    ];
  }

  const slides: Slide[] = [
    {
      id: "intro",
      duration: 4800,
      bg: "from-wave-900 via-wave-700 to-wave-400",
      render: () => <IntroSlide recap={recap} name={name} />,
    },
    {
      id: "swims",
      duration: 6000,
      bg: "from-sky-400 via-wave-600 to-indigo-800",
      render: () => <SwimsSlide recap={recap} />,
    },
  ];

  if (recap.first) {
    slides.push({
      id: "first",
      duration: 6000,
      bg: "from-amber-300 via-rose-400 to-wave-700",
      render: () => <FirstSlide recap={recap} />,
    });
  }
  if (recap.highlights.length > 0) {
    slides.push({
      id: "moments",
      duration: 1800 + recap.highlights.length * 1600,
      bg: "from-slate-900 via-wave-900 to-slate-800",
      render: () => <MomentsSlide recap={recap} />,
    });
  }
  slides.push({
    id: "months",
    duration: 6500,
    bg: "from-emerald-300 via-teal-500 to-wave-800",
    render: () => <MonthsSlide recap={recap} />,
  });
  if (recap.favourite) {
    slides.push({
      id: "spot",
      duration: 6500,
      bg: "from-wave-800 via-indigo-700 to-fuchsia-700",
      render: () => <SpotSlide recap={recap} />,
    });
  }
  if (recap.coldest || recap.winterSwims > 0) {
    slides.push({
      id: "cold",
      duration: 6000,
      bg: "from-cyan-200 via-sky-400 to-indigo-700",
      render: () => <ColdSlide recap={recap} />,
    });
  }
  if (recap.longestStreak >= 2) {
    slides.push({
      id: "streak",
      duration: 5500,
      bg: "from-amber-300 via-orange-500 to-rose-600",
      render: () => <StreakSlide recap={recap} />,
    });
  }
  if (achievementIds.length > 0) {
    slides.push({
      id: "achievements",
      duration: 6000,
      bg: "from-violet-600 via-fuchsia-500 to-amber-400",
      render: () => <AchievementsSlide ids={achievementIds} />,
    });
  }
  slides.push({
    id: "outro",
    duration: null,
    bg: "from-wave-800 via-wave-600 to-teal-400",
    render: () => <OutroSlide recap={recap} t={t} onReplay={onReplay} />,
  });
  return slides;
}

/** Fade-and-rise entrance, staggered by `delay` seconds. */
function Rise({
  delay = 0,
  className,
  children,
}: {
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <m.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: "spring", stiffness: 220, damping: 22 }}
      className={className}
    >
      {children}
    </m.div>
  );
}

function Kicker({
  children,
  delay = 0,
}: {
  children: ReactNode;
  delay?: number;
}) {
  return (
    <Rise delay={delay}>
      <div className="text-xs font-bold tracking-[0.2em] text-white/80 uppercase">
        {children}
      </div>
    </Rise>
  );
}

/** A number that counts up from 0 — writes text directly, no re-renders. */
function CountUp({
  value,
  delay = 0,
  duration = 1.4,
  className,
}: {
  value: number;
  delay?: number;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) {
      el.textContent = value.toLocaleString(localeBcp());
      return;
    }
    const controls = animate(0, value, {
      delay,
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        el.textContent = Math.round(v).toLocaleString(localeBcp());
      },
    });
    return () => controls.stop();
  }, [value, delay, duration, reduce]);
  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      0
    </span>
  );
}

/** A photo in a white polaroid frame with a handwritten caption. */
function Polaroid({
  session,
  caption,
  className,
}: {
  session: SessionDoc;
  caption?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-md bg-white p-2.5 pb-3 text-slate-800 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.55)]",
        className,
      )}
    >
      <Photo
        src={session.photoUrl!}
        thumb={session.photoThumb}
        className="aspect-[4/5] w-full rounded-sm bg-slate-200"
      />
      {caption ? (
        <div className="mt-2 truncate text-center font-display text-xl leading-tight">
          {caption}
        </div>
      ) : null}
    </div>
  );
}

function IntroSlide({ recap, name }: { recap: YearRecap; name: string }) {
  const t = useT();
  const digits = String(recap.year).split("");
  const floaters = recap.mosaic.slice(0, 4);
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center text-center">
      {/* Drifting photo ghosts behind the title */}
      {floaters.map((s, i) => (
        <m.div
          key={s.id}
          className="absolute w-28 opacity-0"
          style={{
            left: `${[-6, 70, -4, 68][i]}%`,
            top: `${[2, 6, 72, 76][i]}%`,
          }}
          initial={{ opacity: 0, scale: 0.6, rotate: [-12, 10, 8, -8][i] }}
          animate={{
            opacity: 0.4,
            scale: 1,
            y: [0, -10, 0],
          }}
          transition={{
            opacity: { delay: 0.6 + i * 0.15, duration: 0.6 },
            scale: { delay: 0.6 + i * 0.15, type: "spring" },
            y: { duration: 4 + i, repeat: Infinity, ease: "easeInOut" },
          }}
        >
          <Polaroid session={s} className="p-1.5 pb-1.5" />
        </m.div>
      ))}

      <div className="relative z-10">
        <Kicker>{t("recap.intro.kicker")}</Kicker>
      </div>
      <div className="relative z-10 mt-3 flex font-display text-[7.5rem] leading-none font-black drop-shadow-[0_6px_0_rgba(0,0,0,0.15)]">
        {digits.map((d, i) => (
          <m.span
            key={i}
            initial={{ y: -120, opacity: 0, rotate: -20 }}
            animate={{ y: 0, opacity: 1, rotate: 0 }}
            transition={{
              delay: 0.15 + i * 0.12,
              type: "spring",
              stiffness: 320,
              damping: 14,
            }}
          >
            {d}
          </m.span>
        ))}
      </div>
      <Rise
        delay={0.9}
        className="relative z-10 mt-4 max-w-xs text-lg font-semibold"
      >
        {name ? t("recap.intro.hello", { name }) : t("recap.intro.hello_anon")}
      </Rise>
      <m.div
        className="absolute bottom-2 text-sm text-white/70"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 0.4, 1] }}
        transition={{ delay: 2, duration: 2, repeat: Infinity }}
      >
        {t("recap.intro.tap")} →
      </m.div>
    </div>
  );
}

function SwimsSlide({ recap }: { recap: YearRecap }) {
  const t = useT();
  return (
    <div className="flex flex-1 flex-col justify-center">
      <Kicker>{t("recap.swims.kicker")}</Kicker>
      <Rise delay={0.15}>
        <div className="mt-2 flex items-baseline gap-3">
          <CountUp
            value={recap.totalSwims}
            delay={0.2}
            className="font-display text-[8rem] leading-none font-black"
          />
          <span className="font-display text-4xl font-bold">
            {recap.totalSwims === 1
              ? t("recap.swims.unit_one")
              : t("recap.swims.unit_many")}
          </span>
        </div>
      </Rise>
      <Rise delay={1.6} className="mt-6 text-2xl font-bold">
        {recap.swimDays === 1
          ? t("recap.swims.days_one")
          : t("recap.swims.days", { n: recap.swimDays })}
      </Rise>
      <Rise delay={2.6} className="mt-3 text-2xl font-bold text-amber-200">
        {t("recap.swims.points", { n: recap.totalPoints })} 🏆
      </Rise>
      {recap.totalSwims >= 10 ? (
        <m.div
          className="mt-10 flex flex-wrap gap-1.5 text-2xl"
          initial="hidden"
          animate="show"
          variants={{
            show: { transition: { staggerChildren: 0.04, delayChildren: 3.2 } },
          }}
        >
          {Array.from({ length: Math.min(recap.totalSwims, 40) }, (_, i) => (
            <m.span
              key={i}
              variants={{
                hidden: { scale: 0, opacity: 0 },
                show: { scale: 1, opacity: 1 },
              }}
            >
              💧
            </m.span>
          ))}
        </m.div>
      ) : null}
    </div>
  );
}

function FirstSlide({ recap }: { recap: YearRecap }) {
  const t = useT();
  const first = recap.first!;
  const last = recap.last;
  return (
    <div className="flex flex-1 flex-col justify-center">
      <Kicker>{t("recap.first.kicker")}</Kicker>
      <Rise
        delay={0.15}
        className="mt-2 font-display text-6xl leading-none font-black"
      >
        {formatDayMonth(first.date)}
      </Rise>
      <Rise delay={0.45} className="mt-2 text-xl font-semibold">
        {t("recap.first.at", { place: first.placeName })}
      </Rise>
      <div className="my-6 flex flex-1 items-center justify-center">
        {first.photoUrl ? (
          <m.div
            initial={{ y: 80, opacity: 0, rotate: 14 }}
            animate={{ y: 0, opacity: 1, rotate: -4 }}
            transition={{
              delay: 0.8,
              type: "spring",
              stiffness: 120,
              damping: 14,
            }}
            className="w-[min(70%,260px)]"
          >
            <Polaroid session={first} caption={first.placeName} />
          </m.div>
        ) : (
          <m.div
            className="text-[9rem]"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: [80, -10, 0], opacity: 1 }}
            transition={{ delay: 0.8, duration: 1.2 }}
          >
            🌅
          </m.div>
        )}
      </div>
      {typeof first.waterTemp === "number" ? (
        <Rise delay={1.8} className="text-lg font-semibold">
          {t("recap.first.temp", { t: formatTemp(first.waterTemp) })}
        </Rise>
      ) : null}
      {last && last.id !== first.id ? (
        <Rise delay={2.6} className="mt-1 text-lg text-white/85">
          {t("recap.first.last", {
            date: formatDayMonth(last.date),
            place: last.placeName,
          })}
        </Rise>
      ) : null}
    </div>
  );
}

// Deterministic per-index tilt so the stack looks hand-dropped.
const TILTS = [-7, 5, -3, 8, -6, 3];

function MomentsSlide({ recap }: { recap: YearRecap }) {
  const t = useT();
  const photos = recap.highlights;
  return (
    <div className="flex flex-1 flex-col">
      <Kicker>{t("recap.moments.kicker")}</Kicker>
      <Rise delay={0.1} className="mt-1 text-sm text-white/70">
        {recap.photoCount === 1
          ? t("recap.moments.count_one")
          : t("recap.moments.count", { n: recap.photoCount })}
      </Rise>
      <div className="relative mt-4 flex-1">
        {photos.map((s, i) => (
          <m.div
            key={s.id}
            className="absolute inset-x-0 top-[4%] mx-auto w-[min(78%,300px)]"
            style={{ zIndex: i }}
            initial={{
              opacity: 0,
              y: 360,
              x: i % 2 ? 120 : -120,
              rotate: TILTS[i % TILTS.length] * 4,
              scale: 1.15,
            }}
            animate={{
              opacity: 1,
              y: i * 6,
              x: (i % 3) * 8 - 8,
              rotate: TILTS[i % TILTS.length],
              scale: 1,
            }}
            transition={{
              delay: 0.5 + i * 1.6,
              type: "spring",
              stiffness: 90,
              damping: 15,
            }}
          >
            <Polaroid
              session={s}
              caption={
                <>
                  {s.placeName}
                  <span className="ml-1.5 text-base text-slate-500">
                    {formatDayMonth(s.date)}
                  </span>
                </>
              }
            />
          </m.div>
        ))}
      </div>
    </div>
  );
}

function MonthsSlide({ recap }: { recap: YearRecap }) {
  const t = useT();
  const max = Math.max(1, ...recap.monthCounts);
  const best = recap.bestMonth;
  return (
    <div className="flex flex-1 flex-col">
      <Kicker>{t("recap.months.kicker")}</Kicker>
      {best ? (
        <Rise
          delay={0.15}
          className="mt-2 font-display text-5xl leading-none font-black"
        >
          {t("recap.months.best", { month: capitalize(monthLong(best.month)) })}
        </Rise>
      ) : null}
      {best ? (
        <Rise delay={0.35} className="mt-2 text-lg font-semibold text-white/85">
          {best.count === 1
            ? t("recap.months.best_n_one")
            : t("recap.months.best_n", { n: best.count })}
        </Rise>
      ) : null}
      <div className="mt-8 flex flex-1 items-end gap-1.5 pb-2">
        {recap.monthCounts.map((count, i) => {
          const isBest = best?.month === i;
          return (
            <div
              key={i}
              className="flex h-full flex-1 flex-col items-center justify-end"
            >
              <m.div
                className="mb-1 text-xs font-bold tabular-nums"
                initial={{ opacity: 0 }}
                animate={{ opacity: count > 0 ? 1 : 0 }}
                transition={{ delay: 1.2 + i * 0.08 }}
              >
                {count}
              </m.div>
              <m.div
                className={cn(
                  "w-full origin-bottom rounded-t-lg",
                  isBest
                    ? "bg-amber-300 shadow-[0_0_24px_rgba(252,211,77,0.8)]"
                    : "bg-white/75",
                )}
                style={{ height: `${Math.max(3, (count / max) * 100)}%` }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{
                  delay: 0.6 + i * 0.08,
                  type: "spring",
                  stiffness: 140,
                  damping: 14,
                }}
              />
              <div
                className={cn(
                  "mt-1.5 text-[10px] font-semibold uppercase",
                  isBest ? "text-amber-200" : "text-white/70",
                )}
              >
                {monthShort(i).slice(0, 1)}
              </div>
            </div>
          );
        })}
      </div>
      {recap.weekday ? (
        <Rise
          delay={2.4}
          className="mt-3 text-base font-semibold text-white/90"
        >
          {t("recap.months.weekday", { day: weekdayName(recap.weekday.day) })}
        </Rise>
      ) : null}
    </div>
  );
}

function SpotSlide({ recap }: { recap: YearRecap }) {
  const t = useT();
  const fav = recap.favourite!;
  return (
    <div className="relative -mx-6 -mt-4 -mb-[max(env(safe-area-inset-bottom),1.5rem)] flex flex-1 flex-col justify-end overflow-hidden px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
      {fav.photo ? (
        <m.div
          className="absolute inset-0"
          initial={{ scale: 1.25 }}
          animate={{ scale: 1.05 }}
          transition={{ duration: 7, ease: "easeOut" }}
        >
          <Photo
            src={fav.photo.photoUrl!}
            thumb={fav.photo.photoThumb}
            className="h-full w-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/10" />
        </m.div>
      ) : (
        <m.div
          className="absolute inset-x-0 top-[12%] text-center text-[10rem]"
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0, y: [0, -12, 0] }}
          transition={{
            scale: { delay: 0.3, type: "spring", stiffness: 200, damping: 10 },
            rotate: { delay: 0.3, type: "spring" },
            y: { duration: 3, repeat: Infinity, ease: "easeInOut" },
          }}
        >
          📍
        </m.div>
      )}
      <div className="relative">
        <Kicker>{t("recap.spot.kicker")}</Kicker>
        <Rise delay={0.3}>
          <Link
            href={`/spot/${fav.placeId}`}
            className="mt-2 block font-display text-5xl leading-none font-black break-words drop-shadow-lg"
          >
            {fav.name}
          </Link>
        </Rise>
        <Rise delay={1} className="mt-3 text-2xl font-bold">
          {fav.count === 1
            ? t("recap.spot.count_one")
            : t("recap.spot.count", { n: fav.count })}
        </Rise>
        <Rise delay={2} className="mt-5 flex flex-wrap gap-2">
          <Chip>📍 {t("recap.spot.places", { n: recap.uniquePlaces })}</Chip>
          {recap.newPlaces > 0 ? (
            <Chip>✨ {t("recap.spot.new", { n: recap.newPlaces })}</Chip>
          ) : null}
          {recap.countries.length > 1 ? (
            <Chip>
              🌍 {t("recap.spot.countries", { n: recap.countries.length })}
            </Chip>
          ) : null}
        </Rise>
      </div>
    </div>
  );
}

function ColdSlide({ recap }: { recap: YearRecap }) {
  const t = useT();
  const cold = recap.coldest;
  const w = recap.winterSwims;
  return (
    <div className="relative flex flex-1 flex-col justify-center text-slate-900">
      <Snow />
      {cold && typeof cold.waterTemp === "number" ? (
        <>
          <Kicker>
            <span className="text-indigo-900/80">{t("recap.cold.kicker")}</span>
          </Kicker>
          <m.div
            className="mt-2 font-display text-[9rem] leading-none font-black text-white drop-shadow-[0_4px_0_rgba(49,46,129,0.35)]"
            initial={{ scale: 2, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.8, ease: "easeOut" }}
          >
            {formatTemp(cold.waterTemp)}
          </m.div>
          <Rise delay={1} className="mt-2 text-xl font-bold text-indigo-950">
            {cold.placeName} · {formatDayMonth(cold.date)}
          </Rise>
        </>
      ) : (
        <>
          <Kicker>
            <span className="text-indigo-900/80">
              {t("recap.cold.winter_kicker")}
            </span>
          </Kicker>
          <m.div
            className="mt-2 text-[8rem] leading-none"
            initial={{ rotate: -90, scale: 0 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ delay: 0.3, type: "spring", stiffness: 160 }}
          >
            ❄️
          </m.div>
        </>
      )}
      {w > 0 ? (
        <Rise
          delay={1.8}
          className="mt-6 text-3xl font-black text-white drop-shadow"
        >
          {w === 1
            ? t("recap.cold.winter_one")
            : t("recap.cold.winter", { n: w })}
        </Rise>
      ) : null}
      <Rise
        delay={2.6}
        className="mt-2 text-lg font-semibold text-indigo-950/80"
      >
        {w >= 5
          ? t("recap.winter.brave")
          : w > 0
            ? t("recap.winter.cold")
            : t("recap.winter.maybe")}
      </Rise>
    </div>
  );
}

function StreakSlide({ recap }: { recap: YearRecap }) {
  const t = useT();
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <Kicker>{t("recap.streak.kicker")}</Kicker>
      <m.div
        className="my-4 text-[7rem] leading-none"
        animate={{ scale: [1, 1.12, 0.96, 1.08, 1], rotate: [0, -4, 3, -2, 0] }}
        transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 0.4 }}
      >
        🔥
      </m.div>
      <CountUp
        value={recap.longestStreak}
        delay={0.3}
        duration={1.2}
        className="font-display text-[7rem] leading-none font-black"
      />
      <Rise delay={1.4} className="mt-2 text-2xl font-bold">
        {t("recap.streak.unit")}
      </Rise>
    </div>
  );
}

function AchievementsSlide({ ids }: { ids: string[] }) {
  const t = useT();
  const shown = ids.slice(0, 12);
  return (
    <div className="flex flex-1 flex-col justify-center">
      <Kicker>{t("recap.achievements.kicker")}</Kicker>
      <Rise
        delay={0.15}
        className="mt-2 font-display text-5xl leading-none font-black"
      >
        {t("recap.achievements.count", { n: ids.length })}
      </Rise>
      <div className="mt-8 grid grid-cols-3 gap-3">
        {shown.map((id, i) => {
          const a = ACHIEVEMENTS_BY_ID[id];
          return (
            <m.div
              key={id}
              className="flex flex-col items-center gap-1 text-center"
              initial={{ scale: 0, rotate: -40, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{
                delay: 0.6 + i * 0.18,
                type: "spring",
                stiffness: 260,
                damping: 12,
              }}
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/95 text-3xl shadow-lg ring-4 ring-amber-300">
                {a.emoji}
              </div>
              <div className="line-clamp-2 text-[11px] leading-tight font-semibold">
                {t(`achievement.${id}.name`)}
              </div>
            </m.div>
          );
        })}
      </div>
      {ids.length > shown.length ? (
        <Rise delay={3} className="mt-3 text-center text-sm text-white/80">
          {t("recap.achievements.more", { n: ids.length - shown.length })}
        </Rise>
      ) : null}
    </div>
  );
}

function OutroSlide({
  recap,
  t,
  onReplay,
}: {
  recap: YearRecap;
  t: T;
  onReplay: () => void;
}) {
  const { sharing, onShare } = useRecapShare(recap);
  const tiles = recap.mosaic;
  return (
    <div className="flex flex-1 flex-col">
      <Kicker>{t("recap.outro.kicker", { year: recap.year })}</Kicker>
      <Rise
        delay={0.1}
        className="mt-1 font-display text-5xl leading-none font-black"
      >
        {t("recap.outro.title")}
      </Rise>

      <div className="mx-auto mt-5 grid w-full max-w-[min(100%,34dvh)] flex-1 grid-cols-3 content-center gap-1.5">
        {tiles.length > 0
          ? tiles.map((s, i) => (
              <m.div
                key={s.id}
                className="aspect-square overflow-hidden rounded-xl bg-white/20"
                initial={{ rotateY: 90, opacity: 0 }}
                animate={{ rotateY: 0, opacity: 1 }}
                transition={{ delay: 0.3 + i * 0.09, duration: 0.45 }}
              >
                <Photo
                  src={s.photoUrl!}
                  thumb={s.photoThumb}
                  className="h-full w-full"
                />
              </m.div>
            ))
          : ["🌊", "💧", "🏊", "☀️", "🐬", "❄️", "🌲", "⭐", "🫧"].map(
              (e, i) => (
                <m.div
                  key={e}
                  className="flex aspect-square items-center justify-center rounded-xl bg-white/15 text-4xl"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.3 + i * 0.07, type: "spring" }}
                >
                  {e}
                </m.div>
              ),
            )}
      </div>

      <Rise delay={0.9} className="mt-4 grid grid-cols-3 gap-2 text-center">
        <Stat value={recap.totalSwims} label={t("recap.outro.swims")} />
        <Stat value={recap.uniquePlaces} label={t("recap.outro.spots")} />
        <Stat value={recap.totalPoints} label={t("recap.outro.points")} />
      </Rise>

      <Rise delay={1.2} className="mt-4 flex gap-2">
        <Button
          size="lg"
          className="flex-1 text-sm whitespace-nowrap"
          icon={<Share2 className="h-4 w-4" />}
          loading={sharing}
          onClick={onShare}
        >
          {t("recap.share.button", { year: recap.year })}
        </Button>
        <button
          type="button"
          onClick={onReplay}
          className={buttonClasses("secondary", "lg", "text-sm")}
        >
          <RotateCcw className="h-4 w-4" />
          {t("recap.outro.replay")}
        </button>
      </Rise>
    </div>
  );
}

function EmptySlide({ year }: { year: number }) {
  const t = useT();
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <m.div
        className="text-[8rem]"
        animate={{ y: [0, -14, 0], rotate: [0, 6, -6, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      >
        🏊
      </m.div>
      <Rise delay={0.2} className="mt-4 font-display text-5xl font-black">
        {t("recap.empty.title", { year })}
      </Rise>
      <Rise delay={0.4} className="mt-3 max-w-xs text-lg text-white/85">
        {t("recap.empty.body")}
      </Rise>
      <Rise delay={0.6} className="mt-8">
        <Link href="/log" className={buttonClasses("primary", "lg", "text-sm")}>
          {t("recap.empty.cta")}
        </Link>
      </Rise>
    </div>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-white/20 px-3 py-1.5 text-sm font-semibold backdrop-blur-sm">
      {children}
    </span>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-2xl bg-white/15 px-2 py-2 backdrop-blur-sm">
      <CountUp
        value={value}
        delay={1}
        duration={1}
        className="font-display text-3xl font-black"
      />
      <div className="text-[11px] font-semibold text-white/80">{label}</div>
    </div>
  );
}

// ─── Ambient effects ────────────────────────────────────────────────────────

/** Bubbles rising through every slide. Positions are fixed per index so the
 *  render stays pure and the server/client markup can't disagree. */
function Bubbles() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      {Array.from({ length: 14 }, (_, i) => {
        const size = 6 + ((i * 7) % 18);
        return (
          <m.span
            key={i}
            className="absolute bottom-0 rounded-full border border-white/40 bg-white/10"
            style={{ left: `${(i * 37) % 100}%`, width: size, height: size }}
            initial={{ y: 40, opacity: 0 }}
            animate={{
              y: "-110dvh",
              opacity: [0, 0.8, 0.8, 0],
              x: [0, 10, -8, 0],
            }}
            transition={{
              duration: 7 + ((i * 3) % 6),
              delay: (i * 0.7) % 5,
              repeat: Infinity,
              ease: "linear",
            }}
          />
        );
      })}
    </div>
  );
}

function Snow() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <div className="pointer-events-none absolute -inset-x-6 -top-24 bottom-0 overflow-hidden">
      {Array.from({ length: 18 }, (_, i) => (
        <m.span
          key={i}
          className="absolute top-0 text-white/90"
          style={{ left: `${(i * 53) % 100}%`, fontSize: 10 + ((i * 5) % 14) }}
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: "100dvh", opacity: [0, 1, 1, 0], rotate: 360 }}
          transition={{
            duration: 5 + ((i * 7) % 5),
            delay: (i * 0.45) % 4,
            repeat: Infinity,
            ease: "linear",
          }}
        >
          ❄
        </m.span>
      ))}
    </div>
  );
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatTemp(c: number): string {
  return `${c.toLocaleString(localeBcp(), { maximumFractionDigits: 1 })}°`;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function weekdayName(day: number): string {
  // 2023-01-01 was a Sunday, so day 0 maps to Jan 1.
  return new Date(2023, 0, 1 + day).toLocaleDateString(localeBcp(), {
    weekday: "long",
  });
}

function useRecapShare(recap: YearRecap) {
  const t = useT();
  const [sharing, setSharing] = useState(false);

  async function onShare() {
    setSharing(true);
    try {
      const fav = recap.favourite;
      const result = await shareRecapCard({
        year: recap.year,
        appName: t("app.name"),
        title: t("recap.share.title"),
        big: {
          value: String(recap.totalSwims),
          label:
            recap.totalSwims === 1
              ? t("recap.intro.label_one")
              : t("recap.intro.label_many"),
        },
        rows: [
          {
            emoji: "🏆",
            value: String(recap.totalPoints),
            label: t("recap.points.label"),
          },
          {
            emoji: "📍",
            value: String(recap.uniquePlaces),
            label: t("recap.spots.label"),
          },
          {
            emoji: "❄️",
            value: String(recap.winterSwims),
            label:
              recap.winterSwims === 1
                ? t("recap.winter.label_one")
                : t("recap.winter.label_many"),
          },
          {
            emoji: "🔥",
            value: String(recap.longestStreak),
            label: t("recap.share.streak_label"),
          },
          ...(fav
            ? [
                {
                  emoji: "⭐",
                  value: String(fav.count),
                  label:
                    fav.name.length > 24
                      ? `${fav.name.slice(0, 23)}…`
                      : fav.name,
                },
              ]
            : []),
        ],
        footer: t("app.tagline"),
      });
      if (result === "downloaded") toast.success(t("recap.share.downloaded"));
      else if (result === "failed") toast.error(t("recap.share.error"));
    } catch {
      toast.error(t("recap.share.error"));
    }
    setSharing(false);
  }

  return { sharing, onShare };
}
