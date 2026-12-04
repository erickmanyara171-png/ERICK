import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Captions,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  DIALOGUE_SCRIPT,
  FILM_SHOTS,
  TOTAL_FILM_DURATION,
  type ColorGrade,
  type DialogueBeat,
  type FilmShot,
} from "../data/filmScript";
import { FilmAudioEngine } from "../audio/filmAudioEngine";

interface FilmPlayerProps {
  externalSeekTime: number | null;
  onSeekHandled: () => void;
  onTimeUpdate?: (currentTime: number, currentShot: FilmShot, isPlaying: boolean) => void;
}

const GRADE_OVERLAYS: Record<ColorGrade, string> = {
  "morning-gold":
    "bg-gradient-to-tr from-[#2a1808]/25 via-transparent to-[#f5c26b]/18",
  "classroom-natural":
    "bg-gradient-to-b from-[#0d1724]/18 via-transparent to-[#d4b079]/12",
  "dusk-amber":
    "bg-gradient-to-tr from-[#140a05]/45 via-[#3d1c0a]/15 to-[#e2872b]/22",
  "twilight-blue":
    "bg-gradient-to-b from-[#081326]/42 via-[#0f1d33]/18 to-[#d49a57]/12",
  "stage-spotlight":
    "bg-gradient-to-t from-[#09090d]/40 via-transparent to-[#ffe19c]/18",
  "sunset-finale":
    "bg-gradient-to-tr from-[#1f1005]/25 via-[#d98d26]/12 to-[#ffd27d]/24",
};

function formatTimecode(sec: number): string {
  const clamped = Math.max(0, Math.min(TOTAL_FILM_DURATION, Math.floor(sec)));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function computeCameraTransform(shot: FilmShot, localT: number, absTime: number): React.CSSProperties {
  const eased = easeInOutSine(Math.max(0, Math.min(1, localT)));
  const scale = shot.camera.startScale + (shot.camera.endScale - shot.camera.startScale) * eased;
  const x = shot.camera.startX + (shot.camera.endX - shot.camera.startX) * eased;
  const y = shot.camera.startY + (shot.camera.endY - shot.camera.startY) * eased;
  const tilt =
    (shot.camera.tiltStart ?? 0) +
    ((shot.camera.tiltEnd ?? 0) - (shot.camera.tiltStart ?? 0)) * eased;
  const blur =
    (shot.camera.blurStart ?? 0) +
    ((shot.camera.blurEnd ?? 0) - (shot.camera.blurStart ?? 0)) * eased;

  // Subtle organic handheld/steadicam micro-breathing
  const swayX = Math.sin(absTime * 0.55) * 0.22;
  const swayY = Math.cos(absTime * 0.43) * 0.18;

  return {
    transform: `scale(${scale.toFixed(4)}) translate3d(${(x + swayX).toFixed(2)}%, ${(y + swayY).toFixed(2)}%, 0) rotate(${tilt.toFixed(3)}deg)`,
    filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : undefined,
    willChange: "transform, filter",
  };
}

export default function FilmPlayer({
  externalSeekTime,
  onSeekHandled,
  onTimeUpdate,
}: FilmPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioEngineRef = useRef<FilmAudioEngine | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [showMixer, setShowMixer] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [dialogueVol, setDialogueVol] = useState(1);
  const [scoreVol, setScoreVol] = useState(0.75);
  const [ambienceVol, setAmbienceVol] = useState(0.55);
  const [hasStartedOnce, setHasStartedOnce] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);
  const currentTimeRef = useRef(0);
  const triggeredLinesRef = useRef<Set<string>>(new Set());
  const triggeredSfxRef = useRef<Set<string>>(new Set());
  const prefetchedLinesRef = useRef<Set<string>>(new Set());
  const hideTimerRef = useRef<number | null>(null);

  if (!audioEngineRef.current) {
    audioEngineRef.current = new FilmAudioEngine();
  }

  const currentShotIndex = useMemo(() => {
    const idx = FILM_SHOTS.findIndex(
      (s) => currentTime >= s.startTime && currentTime < s.endTime
    );
    return idx === -1 ? FILM_SHOTS.length - 1 : idx;
  }, [currentTime]);

  const currentShot = FILM_SHOTS[currentShotIndex];
  const prevShot = currentShotIndex > 0 ? FILM_SHOTS[currentShotIndex - 1] : null;

  const activeDialogue: DialogueBeat | null = useMemo(() => {
    return (
      DIALOGUE_SCRIPT.find(
        (line) =>
          currentTime >= line.startTime && currentTime <= line.startTime + line.duration
      ) ?? null
    );
  }, [currentTime]);

  const actMarkers = useMemo(() => {
    const seen = new Set<number>();
    return FILM_SHOTS.filter((s) => {
      if (seen.has(s.actNumber)) return false;
      seen.add(s.actNumber);
      return true;
    });
  }, []);

  // Sync audio volumes
  useEffect(() => {
    audioEngineRef.current?.setVolumes({
      muted: isMuted,
      dialogue: dialogueVol,
      score: scoreVol,
      ambience: ambienceVol,
    });
  }, [isMuted, dialogueVol, scoreVol, ambienceVol]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      audioEngineRef.current?.dispose();
    };
  }, []);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Prefetch upcoming 3 dialogue lines so voices play cleanly on cue
  const prefetchUpcomingDialogue = useCallback((timeSec: number) => {
    const engine = audioEngineRef.current;
    if (!engine) return;
    const upcoming = DIALOGUE_SCRIPT.filter(
      (l) => l.startTime >= timeSec - 1 && l.startTime <= timeSec + 42
    ).slice(0, 3);
    for (const line of upcoming) {
      if (!prefetchedLinesRef.current.has(line.id)) {
        prefetchedLinesRef.current.add(line.id);
        void engine.prefetchLine(line);
      }
    }
  }, []);

  const seekTo = useCallback(
    (targetTime: number, autoPlay = isPlaying) => {
      const clamped = Math.max(0, Math.min(TOTAL_FILM_DURATION, targetTime));
      currentTimeRef.current = clamped;
      setCurrentTime(clamped);

      // Reset dialogue/sfx triggers after the new playhead
      triggeredLinesRef.current.clear();
      triggeredSfxRef.current.clear();
      for (const line of DIALOGUE_SCRIPT) {
        if (line.startTime + 0.4 < clamped) {
          triggeredLinesRef.current.add(line.id);
        }
      }
      for (const shot of FILM_SHOTS) {
        if (shot.sfx && shot.sfx.atTime + 0.4 < clamped) {
          triggeredSfxRef.current.add(shot.id);
        }
      }

      audioEngineRef.current?.stopCurrentDialogue();
      if (autoPlay) {
        prefetchUpcomingDialogue(clamped);
      }
    },
    [isPlaying, prefetchUpcomingDialogue]
  );

  // Handle external seek requests from Scene Guide / Cast cards
  useEffect(() => {
    if (externalSeekTime !== null) {
      setHasStartedOnce(true);
      seekTo(externalSeekTime, true);
      if (!isPlaying) {
        const targetShot =
          FILM_SHOTS.find(
            (s) => externalSeekTime >= s.startTime && externalSeekTime < s.endTime
          ) ?? FILM_SHOTS[0];
        audioEngineRef.current?.startPlayback(targetShot.mood, targetShot.ambience);
        setIsPlaying(true);
      }
      onSeekHandled();
    }
  }, [externalSeekTime, isPlaying, onSeekHandled, seekTo]);

  // Notify parent of playhead changes
  useEffect(() => {
    onTimeUpdate?.(currentTime, currentShot, isPlaying);
  }, [currentTime, currentShot, isPlaying, onTimeUpdate]);

  // Main 60fps Film Clock & Audio Cue Loop
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastFrameTimeRef.current = null;
      return;
    }

    const tick = (now: number) => {
      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
      }
      const dt = Math.min(0.1, (now - lastFrameTimeRef.current) / 1000);
      lastFrameTimeRef.current = now;

      const nextTime = currentTimeRef.current + dt;
      if (nextTime >= TOTAL_FILM_DURATION) {
        currentTimeRef.current = TOTAL_FILM_DURATION;
        setCurrentTime(TOTAL_FILM_DURATION);
        setIsPlaying(false);
        audioEngineRef.current?.pausePlayback();
        return;
      }

      currentTimeRef.current = nextTime;
      setCurrentTime(nextTime);

      const shot =
        FILM_SHOTS.find((s) => nextTime >= s.startTime && nextTime < s.endTime) ??
        FILM_SHOTS[FILM_SHOTS.length - 1];
      audioEngineRef.current?.updateSceneAudio(shot.mood, shot.ambience);

      // Trigger dialogue line on exact cue
      for (const line of DIALOGUE_SCRIPT) {
        if (
          !triggeredLinesRef.current.has(line.id) &&
          nextTime >= line.startTime &&
          nextTime < line.startTime + 1.5
        ) {
          triggeredLinesRef.current.add(line.id);
          void audioEngineRef.current?.playDialogueLine(line);
          prefetchUpcomingDialogue(nextTime);
        }
      }

      // Trigger foley SFX on exact cue
      if (
        shot.sfx &&
        !triggeredSfxRef.current.has(shot.id) &&
        nextTime >= shot.sfx.atTime &&
        nextTime < shot.sfx.atTime + 1.2
      ) {
        triggeredSfxRef.current.add(shot.id);
        audioEngineRef.current?.triggerSfx(shot.sfx.cue);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, prefetchUpcomingDialogue]);

  // 60fps Subtle Atmospheric Dust Motes / Sunset Embers Canvas
  useEffect(() => {
    const canvas = particleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    const particles = Array.from({ length: 34 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.7 + Math.random() * 1.6,
      vx: (Math.random() - 0.5) * 0.012,
      vy: -0.006 - Math.random() * 0.014,
      alpha: 0.14 + Math.random() * 0.34,
    }));

    let animId = 0;
    const render = () => {
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== rect.width || canvas.height !== rect.height) {
        canvas.width = Math.max(1, Math.floor(rect.width));
        canvas.height = Math.max(1, Math.floor(rect.height));
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (currentShot.particles !== "none") {
        const isSunset = currentShot.particles === "sunset";
        for (const p of particles) {
          if (isPlaying) {
            p.x = (p.x + p.vx * 0.04 + 1) % 1;
            p.y = (p.y + p.vy * 0.04 + 1) % 1;
          }
          ctx.beginPath();
          ctx.arc(p.x * canvas.width, p.y * canvas.height, p.r, 0, Math.PI * 2);
          ctx.fillStyle = isSunset
            ? `rgba(255, 214, 138, ${p.alpha})`
            : `rgba(255, 244, 224, ${p.alpha * 0.75})`;
          ctx.fill();
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [currentShot.particles, isPlaying]);

  const handleTogglePlay = useCallback(() => {
    if (!hasStartedOnce) {
      setHasStartedOnce(true);
    }

    if (currentTimeRef.current >= TOTAL_FILM_DURATION - 0.5) {
      seekTo(0, true);
      audioEngineRef.current?.startPlayback(FILM_SHOTS[0].mood, FILM_SHOTS[0].ambience);
      prefetchUpcomingDialogue(0);
      setIsPlaying(true);
      return;
    }

    if (isPlaying) {
      setIsPlaying(false);
      audioEngineRef.current?.pausePlayback();
    } else {
      audioEngineRef.current?.startPlayback(currentShot.mood, currentShot.ambience);
      prefetchUpcomingDialogue(currentTimeRef.current);
      setIsPlaying(true);
    }
  }, [currentShot.ambience, currentShot.mood, hasStartedOnce, isPlaying, prefetchUpcomingDialogue, seekTo]);

  const handleJumpAct = (direction: -1 | 1) => {
    const targetAct = Math.max(1, Math.min(6, currentShot.actNumber + direction));
    const actShot = FILM_SHOTS.find((s) => s.actNumber === targetAct);
    if (actShot) {
      setHasStartedOnce(true);
      seekTo(actShot.startTime, isPlaying);
    }
  };

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHasStartedOnce(true);
    seekTo(ratio * TOTAL_FILM_DURATION, isPlaying);
  };

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const handleMouseMove = () => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (isPlaying) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 3200);
    }
  };

  // Compute cross-dissolve opacity for incoming shot
  const timeInShot = Math.max(0, currentTime - currentShot.startTime);
  const shotDuration = currentShot.endTime - currentShot.startTime;
  const localProgress = Math.min(1, timeInShot / shotDuration);

  const dissolveDuration = currentShot.transition === "dissolve" ? 1.15 : currentShot.transition === "fade-in" ? 1.4 : 0;
  const incomingOpacity =
    dissolveDuration > 0 ? Math.min(1, timeInShot / dissolveDuration) : 1;

  const isFadeOutToEnd = currentTime > TOTAL_FILM_DURATION - 3.5;
  const endFadeOpacity = isFadeOutToEnd
    ? Math.max(0, Math.min(1, (TOTAL_FILM_DURATION - currentTime) / 3.5))
    : 1;

  const showOpeningTitle = Boolean(currentShot.openingTitle && currentTime < 9.5);
  const showClosingCredits = Boolean(currentShot.closingCredits && currentTime >= 223);

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => isPlaying && setControlsVisible(false)}
      className="relative w-full overflow-hidden rounded-xl border border-white/10 bg-[#050507] shadow-[0_32px_90px_rgba(0,0,0,0.85)] select-none"
    >
      {/* 2.39:1 / 16:9 Theatrical Cinema Viewport */}
      <div className="relative aspect-video w-full overflow-hidden bg-black">
        {/* Outgoing shot during cross-dissolve */}
        {prevShot && currentShot.transition === "dissolve" && incomingOpacity < 1 && (
          <div className="absolute inset-0 overflow-hidden">
            {!brokenImages[prevShot.imageSrc] ? (
              <img
                src={prevShot.imageSrc}
                alt={prevShot.imageAlt}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
                style={computeCameraTransform(prevShot, 1, currentTime)}
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-[#1b1610] to-[#09090d]" />
            )}
            <div className={`pointer-events-none absolute inset-0 ${GRADE_OVERLAYS[prevShot.colorGrade]}`} />
          </div>
        )}

        {/* Active Shot Layer */}
        <div
          className="absolute inset-0 overflow-hidden transition-opacity duration-200"
          style={{ opacity: incomingOpacity * endFadeOpacity }}
        >
          {!brokenImages[currentShot.imageSrc] ? (
            <img
              src={currentShot.imageSrc}
              alt={currentShot.imageAlt}
              referrerPolicy="no-referrer"
              onError={() =>
                setBrokenImages((prev) => ({ ...prev, [currentShot.imageSrc]: true }))
              }
              className="h-full w-full object-cover"
              style={computeCameraTransform(currentShot, localProgress, currentTime)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1a1510] via-[#0e0d12] to-[#070709] px-8 text-center">
              <p className="font-display text-2xl text-[#F4F1EA]/80">{currentShot.shotTitle}</p>
            </div>
          )}

          {/* Color grading LUT wash */}
          <div className={`pointer-events-none absolute inset-0 ${GRADE_OVERLAYS[currentShot.colorGrade]}`} />
        </div>

        {/* Atmospheric Dust Motes / Sunset Particles */}
        <canvas
          ref={particleCanvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />

        {/* Subtle 35mm Film Grain & Anamorphic Vignette */}
        <div className="film-grain pointer-events-none absolute inset-0 opacity-35 mix-blend-overlay" />
        <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_130px_rgba(0,0,0,0.72)]" />

        {/* 2.39:1 Theatrical Letterbox Bars */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[6.5%] bg-black" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[6.5%] bg-black" />

        {/* Opening Film Title Card */}
        {showOpeningTitle && hasStartedOnce && (
          <div
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/25 px-6 text-center transition-opacity duration-1000"
            style={{ opacity: currentTime < 1.5 ? currentTime / 1.5 : currentTime > 7.5 ? Math.max(0, (9.5 - currentTime) / 2) : 1 }}
          >
            <p className="font-sans-ui text-xs tracking-[0.26em] text-[#D99B26] uppercase">
              A Modern African High-School Drama
            </p>
            <h2 className="font-display mt-3 text-3xl font-semibold tracking-wide text-[#F4F1EA] drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)] sm:text-5xl">
              THE GIRL NOBODY NOTICED
            </h2>
          </div>
        )}

        {/* Closing Credits over Slow Compound Zoom-Out */}
        {showClosingCredits && (
          <div className="pointer-events-none absolute inset-x-0 bottom-[14%] flex flex-col items-center px-6 text-center">
            <div className="bg-black/55 px-6 py-4 backdrop-blur-sm">
              <p className="font-display text-2xl font-medium tracking-wide text-[#F4F1EA] sm:text-3xl">
                THE GIRL NOBODY NOTICED
              </p>
              <p className="mt-1.5 text-xs tracking-wider text-[#F4F1EA]/75">
                Grace Wanjiku · Vanessa Achieng · Brian Kamau · Teacher Mary
              </p>
            </div>
          </div>
        )}

        {/* Cinematic Subtitles */}
        {showSubtitles && activeDialogue && hasStartedOnce && (
          <div className="pointer-events-none absolute inset-x-0 bottom-[9%] flex justify-center px-4 sm:px-12">
            <div className="max-w-3xl rounded-md bg-gradient-to-t from-black/85 via-black/75 to-black/65 px-5 py-2.5 text-center shadow-lg backdrop-blur-[2px]">
              <p className="text-sm leading-relaxed font-medium text-[#F4F1EA] sm:text-base md:text-lg">
                <span className="mr-2 font-semibold text-[#D99B26]">
                  {activeDialogue.speaker}:
                </span>
                {activeDialogue.subtitleText}
              </p>
            </div>
          </div>
        )}

        {/* Pre-Play Curtain / Screening Start Overlay */}
        {!hasStartedOnce && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-t from-black/90 via-black/55 to-black/45 px-6 text-center">
            <p className="text-xs font-medium tracking-[0.2em] text-[#D99B26]">
              Short Drama Film · 03:50 · 6 Acts
            </p>
            <h2 className="font-display mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-[#F4F1EA] sm:text-5xl md:text-6xl">
              THE GIRL NOBODY NOTICED
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#F4F1EA]/80 sm:text-base">
              In a prestigious African high school where status speaks loudest, one quiet girl's brilliance is tested by jealousy, betrayal, and the courage to forgive.
            </p>
            <button
              type="button"
              onClick={handleTogglePlay}
              className="mt-7 inline-flex items-center gap-3 rounded-lg bg-[#D99B26] px-6 py-3 text-sm font-semibold text-[#0B0A08] transition-transform duration-150 hover:scale-[1.02] hover:bg-[#e5aa38] focus-visible:ring-2 focus-visible:ring-[#D99B26] focus-visible:ring-offset-2 focus-visible:ring-offset-black focus-visible:outline-none whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Begin Screening</span>
            </button>
          </div>
        )}

        {/* Replay End Overlay */}
        {hasStartedOnce && !isPlaying && currentTime >= TOTAL_FILM_DURATION - 0.5 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 px-6 text-center">
            <p className="font-display text-2xl italic text-[#F4F1EA] sm:text-4xl max-w-2xl">
              "Being better than someone doesn't mean making them feel smaller."
            </p>
            <p className="mt-3 text-xs tracking-widest text-[#F4F1EA]/65">
              End of Film · THE GIRL NOBODY NOTICED
            </p>
            <button
              type="button"
              onClick={() => {
                seekTo(0, true);
                audioEngineRef.current?.startPlayback(FILM_SHOTS[0].mood, FILM_SHOTS[0].ambience);
                setIsPlaying(true);
              }}
              className="mt-6 inline-flex items-center gap-2.5 rounded-lg border border-[#D99B26]/60 bg-[#D99B26]/15 px-5 py-2.5 text-sm font-medium text-[#F4F1EA] transition-colors hover:bg-[#D99B26] hover:text-[#0B0A08] focus-visible:ring-2 focus-visible:ring-[#D99B26] focus-visible:outline-none whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Watch Again</span>
            </button>
          </div>
        )}

        {/* Click-to-play/pause surface when already started */}
        {hasStartedOnce && currentTime < TOTAL_FILM_DURATION - 0.5 && (
          <button
            type="button"
            aria-label={isPlaying ? "Pause film" : "Play film"}
            onClick={handleTogglePlay}
            className="absolute inset-0 h-full w-full cursor-pointer bg-transparent focus:outline-none"
          />
        )}

        {/* Top Scene Context Strip inside Player (auto-hides during playback) */}
        {hasStartedOnce && (
          <div
            className={`pointer-events-none absolute inset-x-0 top-[7%] flex items-center justify-between px-5 py-3 transition-opacity duration-300 ${
              controlsVisible || !isPlaying ? "opacity-100" : "opacity-0"
            }`}
          >
            <div className="bg-black/55 px-3 py-1.5 text-xs text-[#F4F1EA]/90 backdrop-blur-sm">
              <span className="font-medium text-[#D99B26]">Act {currentShot.actNumber}</span>
              <span className="mx-2 text-[#F4F1EA]/40" aria-hidden="true">·</span>
              <span>{currentShot.actTitle}</span>
              <span className="mx-2 hidden text-[#F4F1EA]/40 sm:inline" aria-hidden="true">·</span>
              <span className="hidden text-[#F4F1EA]/70 sm:inline">{currentShot.locationTag}</span>
            </div>
          </div>
        )}
      </div>

      {/* Cinema Control Bar */}
      <div className="border-t border-white/10 bg-[#0B0B0E] px-4 py-3 sm:px-6">
        {/* Interactive Timeline with Act Chapter Ticks */}
        <div
          role="slider"
          aria-label="Film timeline"
          aria-valuemin={0}
          aria-valuemax={TOTAL_FILM_DURATION}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          onClick={handleScrub}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") seekTo(currentTime + 5, isPlaying);
            if (e.key === "ArrowLeft") seekTo(currentTime - 5, isPlaying);
          }}
          className="group relative mb-3 flex h-5 cursor-pointer items-center"
        >
          <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/15 transition-all group-hover:h-2">
            <div
              className="h-full bg-[#D99B26]"
              style={{ width: `${(currentTime / TOTAL_FILM_DURATION) * 100}%` }}
            />
          </div>
          {actMarkers.map((act) => (
            <div
              key={act.actNumber}
              title={`Act ${act.actNumber}: ${act.actTitle}`}
              style={{ left: `${(act.startTime / TOTAL_FILM_DURATION) * 100}%` }}
              className="pointer-events-none absolute top-1/2 h-2.5 w-0.5 -translate-y-1/2 bg-white/45"
            />
          ))}
        </div>

        {/* Transport & Audio Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#D99B26] px-4 text-xs font-semibold text-[#0B0A08] transition-colors hover:bg-[#e5aa38] focus-visible:ring-2 focus-visible:ring-[#D99B26] focus-visible:outline-none whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-4 w-4 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  <span>{hasStartedOnce ? "Resume" : "Play"}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleJumpAct(-1)}
              aria-label="Previous Act"
              title="Previous Act"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#F4F1EA]/85 transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#D99B26] focus-visible:outline-none cursor-pointer"
            >
              <SkipBack className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => handleJumpAct(1)}
              aria-label="Next Act"
              title="Next Act"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#F4F1EA]/85 transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#D99B26] focus-visible:outline-none cursor-pointer"
            >
              <SkipForward className="h-4 w-4" />
            </button>

            <span className="font-mono-tc ml-1 text-xs text-[#F4F1EA]/75 whitespace-nowrap">
              {formatTimecode(currentTime)} <span className="text-[#F4F1EA]/35">/</span>{" "}
              {formatTimecode(TOTAL_FILM_DURATION)}
            </span>
          </div>

          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSubtitles((v) => !v)}
              aria-pressed={showSubtitles}
              className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#D99B26] focus-visible:outline-none whitespace-nowrap shrink-0 cursor-pointer ${
                showSubtitles
                  ? "border-[#D99B26]/50 bg-[#D99B26]/15 text-[#F4F1EA]"
                  : "border-white/10 bg-white/5 text-[#F4F1EA]/65 hover:text-[#F4F1EA]"
              }`}
            >
              <Captions className="h-4 w-4" />
              <span className="hidden sm:inline">Subtitles</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? "Unmute audio" : "Mute audio"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#F4F1EA]/85 transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#D99B26] focus-visible:outline-none cursor-pointer"
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setShowMixer((s) => !s)}
              aria-label="Audio mix controls"
              aria-expanded={showMixer}
              className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#D99B26] focus-visible:outline-none whitespace-nowrap shrink-0 cursor-pointer ${
                showMixer
                  ? "border-[#D99B26]/50 bg-[#D99B26]/15 text-[#F4F1EA]"
                  : "border-white/10 bg-white/5 text-[#F4F1EA]/80 hover:bg-white/10"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="hidden md:inline">Mix</span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#F4F1EA]/85 transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#D99B26] focus-visible:outline-none cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>

            {showMixer && (
              <div className="absolute right-0 bottom-12 z-30 w-64 rounded-xl border border-white/15 bg-[#121218] p-4 shadow-2xl">
                <p className="mb-3 text-xs font-semibold text-[#F4F1EA]">Sound Mix</p>
                <div className="space-y-3 text-xs text-[#F4F1EA]/80">
                  <label className="block">
                    <div className="mb-1 flex justify-between">
                      <span>Dialogue</span>
                      <span className="font-mono-tc">{Math.round(dialogueVol * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={dialogueVol}
                      onChange={(e) => setDialogueVol(Number(e.target.value))}
                      className="w-full accent-[#D99B26]"
                    />
                  </label>
                  <label className="block">
                    <div className="mb-1 flex justify-between">
                      <span>Emotional Score</span>
                      <span className="font-mono-tc">{Math.round(scoreVol * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={scoreVol}
                      onChange={(e) => setScoreVol(Number(e.target.value))}
                      className="w-full accent-[#D99B26]"
                    />
                  </label>
                  <label className="block">
                    <div className="mb-1 flex justify-between">
                      <span>School Ambience</span>
                      <span className="font-mono-tc">{Math.round(ambienceVol * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={ambienceVol}
                      onChange={(e) => setAmbienceVol(Number(e.target.value))}
                      className="w-full accent-[#D99B26]"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
