import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  X,
  Gauge,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import {
  scanPortfolioBlueprints,
  applyPendingMasks,
  clearAllSwarmMasks,
  BuildTask,
  BuildTaskKind,
  SectionBlueprint,
} from "../utils/swarmBlueprint";
import { swarmAudio } from "../utils/swarmAudio";
import { getDevicePerfProfile } from "../utils/devicePerf";

interface AgenticTourOverlayProps {
  isActive: boolean;
  onExit: () => void;
}

type AgentRole = "layout" | "typewriter" | "drafting" | "cloner" | "media";

interface AgentCursorState {
  role: AgentRole;
  label: string;
  accent: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  actionTag: string | null;
  isBusy: boolean;
}

interface ActiveTaskRunner {
  task: BuildTask;
  agentRole: AgentRole;
  progress: number; // 0 to 1
  startedAt: number;
  soundPlayedStart: boolean;
  soundPlayedMid: boolean;
  lastTypedCount: number;
}

const TEXT_GHOST_POOL_SIZE = 3;

const INITIAL_AGENTS: AgentCursorState[] = [
  {
    role: "layout",
    label: "Layout Agent",
    accent: "#fbbf24",
    x: 120,
    y: 120,
    vx: 0,
    vy: 0,
    targetX: 240,
    targetY: 180,
    actionTag: null,
    isBusy: false,
  },
  {
    role: "typewriter",
    label: "Typewriter Agent",
    accent: "#fde68a",
    x: 200,
    y: 100,
    vx: 0,
    vy: 0,
    targetX: 300,
    targetY: 150,
    actionTag: null,
    isBusy: false,
  },
  {
    role: "drafting",
    label: "Drafting Agent",
    accent: "#d97706",
    x: 260,
    y: 160,
    vx: 0,
    vy: 0,
    targetX: 360,
    targetY: 200,
    actionTag: null,
    isBusy: false,
  },
  {
    role: "cloner",
    label: "Cloner Agent",
    accent: "#f59e0b",
    x: 160,
    y: 220,
    vx: 0,
    vy: 0,
    targetX: 280,
    targetY: 260,
    actionTag: null,
    isBusy: false,
  },
  {
    role: "media",
    label: "3D & Media Agent",
    accent: "#fef08a",
    x: 340,
    y: 140,
    vx: 0,
    vy: 0,
    targetX: 460,
    targetY: 240,
    actionTag: null,
    isBusy: false,
  },
];

function roleForTask(kind: BuildTaskKind): AgentRole {
  switch (kind) {
    case "box":
      return "layout";
    case "text":
      return "typewriter";
    case "line":
      return "drafting";
    case "duplicate":
      return "cloner";
    case "media":
      return "media";
  }
}

export const AgenticTourOverlay: React.FC<AgenticTourOverlayProps> = ({
  isActive,
  onExit,
}) => {
  const [isPaused, setIsPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 3>(1);
  const [isMuted, setIsMuted] = useState(false);
  const [currentSectionTitle, setCurrentSectionTitle] = useState("01 · Hero Core");
  const [progressPercent, setProgressPercent] = useState(0);
  const [isFinishing, setIsFinishing] = useState(false);

  // Refs for 60fps animation state without excessive React re-renders
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const agentDomRefs = useRef<Record<AgentRole, HTMLDivElement | null>>({
    layout: null,
    typewriter: null,
    drafting: null,
    cloner: null,
    media: null,
  });
  const agentBadgeRefs = useRef<Record<AgentRole, HTMLSpanElement | null>>({
    layout: null,
    typewriter: null,
    drafting: null,
    cloner: null,
    media: null,
  });

  const textGhostBoxRefs = useRef<Array<HTMLDivElement | null>>([]);
  const textGhostSpanRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const textGhostLastTaskIdRef = useRef<Array<string | null>>(
    Array.from({ length: TEXT_GHOST_POOL_SIZE }, () => null)
  );

  const pausedRef = useRef(isPaused);
  const speedRef = useRef(speed);
  const mouseRef = useRef<{ x: number; y: number }>({
    x: typeof window !== "undefined" ? window.innerWidth * 0.5 : 600,
    y: typeof window !== "undefined" ? window.innerHeight * 0.45 : 400,
  });

  useEffect(() => {
    pausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      swarmAudio.setMuted(next);
      return next;
    });
  }, []);

  const handleExit = useCallback(() => {
    clearAllSwarmMasks();
    document.documentElement.style.scrollBehavior = "";
    onExit();
  }, [onExit]);

  // Escape key exits cleanly
  useEffect(() => {
    if (!isActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleExit();
      }
    };
    const onMouseMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousemove", onMouseMove);
    };
  }, [isActive, handleExit]);

  // Main Swarm Rebuild Orchestrator
  useEffect(() => {
    if (!isActive) return;

    swarmAudio.init();
    swarmAudio.setMuted(isMuted);

    // Override smooth scroll behavior temporarily so rAF auto-scroll is 60fps silky
    const prevScrollBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);

    // Respect reduced motion
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let initTimer = 0;

    // Wait 120ms for scrollTo(0,0) and layout settling before scanning live DOM
    initTimer = window.setTimeout(() => {
      const blueprints: SectionBlueprint[] = scanPortfolioBlueprints();
      const allTasks: BuildTask[] = blueprints.flatMap((b) => b.tasks);

      if (allTasks.length === 0) {
        handleExit();
        return;
      }

      if (prefersReducedMotion) {
        setProgressPercent(100);
        setIsFinishing(true);
        window.setTimeout(() => handleExit(), 700);
        return;
      }

      applyPendingMasks(blueprints);

      const agents: AgentCursorState[] = INITIAL_AGENTS.map((a, idx) => ({
        ...a,
        x: 90 + idx * 70,
        y: 80 + (idx % 2) * 55,
      }));

      let nextTaskIndex = 0;
      let completedTasksCount = 0;
      let lastReportedPercent = -1;
      const activeRunners: ActiveTaskRunner[] = [];
      const recentlySnapped: Array<{
        rect: { left: number; top: number; width: number; height: number };
        alpha: number;
      }> = [];
      let lastSectionSeen = blueprints[0]?.sectionId || "home";
      let finishTimestamp: number | null = null;
      let lastFrameTime = performance.now();
      let currentScrollY = window.scrollY;
      let currentScrollX = window.scrollX;
      let flockPhase = 0;

      const perf = getDevicePerfProfile();
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d") || null;

      // Refresh cached document coordinates without doing per-frame getBoundingClientRect
      const refreshTaskRects = (tasksToRefresh: BuildTask[]) => {
        const sx = window.scrollX;
        const sy = window.scrollY;
        for (let t = 0; t < tasksToRefresh.length; t++) {
          const tsk = tasksToRefresh[t];
          const r = tsk.element.getBoundingClientRect();
          tsk.rect = {
            x: r.left + sx,
            y: r.top + sy,
            width: Math.max(8, r.width),
            height: Math.max(4, r.height),
          };
        }
      };

      const resizeCanvas = () => {
        if (!canvas) return;
        const dpr = perf.canvasDprCap;
        canvas.width = Math.floor(window.innerWidth * dpr);
        canvas.height = Math.floor(window.innerHeight * dpr);
        canvas.style.width = `${window.innerWidth}px`;
        canvas.style.height = `${window.innerHeight}px`;
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        refreshTaskRects(allTasks);
      };
      resizeCanvas();
      window.addEventListener("resize", resizeCanvas);

      let resizeObserver: ResizeObserver | null = null;
      let resizeRafPending = false;
      if (typeof ResizeObserver !== "undefined" && document.body) {
        resizeObserver = new ResizeObserver(() => {
          if (resizeRafPending) return;
          resizeRafPending = true;
          requestAnimationFrame(() => {
            resizeRafPending = false;
            refreshTaskRects(allTasks);
          });
        });
        resizeObserver.observe(document.body);
      }

      const assignNextTasks = (now: number) => {
        // Allow up to 2 concurrent runners within the same section (or sequential across section transitions)
        while (activeRunners.length < 2 && nextTaskIndex < allTasks.length) {
          const candidate = allTasks[nextTaskIndex];
          // Don't start a new section while the current section still has active runners
          if (
            activeRunners.length > 0 &&
            activeRunners[0].task.sectionId !== candidate.sectionId
          ) {
            break;
          }
          // Don't double-assign the same agent role concurrently
          const neededRole = roleForTask(candidate.kind);
          if (activeRunners.some((r) => r.agentRole === neededRole)) {
            break;
          }

          nextTaskIndex++;

          if (candidate.sectionId !== lastSectionSeen) {
            lastSectionSeen = candidate.sectionId;
            swarmAudio.playSectionComplete();
          }
          setCurrentSectionTitle(candidate.sectionTitle);

          // Single clean rect measurement upon task activation (never inside 60fps loop)
          const freshRect = candidate.element.getBoundingClientRect();
          candidate.rect = {
            x: freshRect.left + window.scrollX,
            y: freshRect.top + window.scrollY,
            width: Math.max(8, freshRect.width),
            height: Math.max(4, freshRect.height),
          };

          // Set element into active construction state
          if (candidate.kind === "text") {
            candidate.element.setAttribute("data-swarm-state", "typing");
          } else {
            candidate.element.setAttribute("data-swarm-state", "wireframe");
          }

          activeRunners.push({
            task: candidate,
            agentRole: neededRole,
            progress: 0,
            startedAt: now,
            soundPlayedStart: false,
            soundPlayedMid: false,
            lastTypedCount: 0,
          });
        }
      };

      const step = (now: number) => {
        const rawDt = Math.min(0.05, (now - lastFrameTime) / 1000);
        lastFrameTime = now;
        const currentSpeed = speedRef.current;
        const paused = pausedRef.current;
        const dt = paused ? 0 : rawDt * currentSpeed;
        flockPhase += rawDt * 2.2;

        // Clear drafting canvas
        if (ctx && canvas) {
          ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        }

        // Update auto-scroll smoothly toward primary active task using cached doc coords (0 reflow)
        if (!paused && activeRunners.length > 0 && finishTimestamp === null) {
          const lead = activeRunners[0].task;
          const docTop = lead.rect.y;
          const maxScroll = Math.max(
            0,
            document.documentElement.scrollHeight - window.innerHeight
          );
          const desiredScroll = Math.max(
            0,
            Math.min(maxScroll, docTop - window.innerHeight * 0.32)
          );
          const scrollDelta = desiredScroll - currentScrollY;
          if (Math.abs(scrollDelta) > 1.5) {
            currentScrollY += scrollDelta * Math.min(1, rawDt * 4.5 * currentSpeed);
            window.scrollTo(0, currentScrollY);
          }
          currentScrollX = window.scrollX;
        } else {
          currentScrollY = window.scrollY;
          currentScrollX = window.scrollX;
        }

        // Assign pending tasks if slots free
        if (!paused && finishTimestamp === null) {
          assignNextTasks(now);
        }

        // Reset busy flags
        agents.forEach((a) => {
          a.isBusy = false;
          a.actionTag = null;
        });

        let ghostPoolIdx = 0;

        // Advance active runners and render their drafting geometry
        for (let i = activeRunners.length - 1; i >= 0; i--) {
          const runner = activeRunners[i];
          const { task } = runner;
          const agent = agents.find((a) => a.role === runner.agentRole)!;
          agent.isBusy = true;

          if (!paused) {
            runner.progress = Math.min(
              1,
              runner.progress + (rawDt * 1000 * currentSpeed) / task.durationMs
            );
          }

          const p = runner.progress;
          // Smooth cubic ease-out for drafting motion
          const ease = 1 - Math.pow(1 - p, 3);
          const rectLeft = task.rect.x - currentScrollX;
          const rectTop = task.rect.y - currentScrollY;
          const rectWidth = task.rect.width;
          const rectHeight = task.rect.height;
          const rectRight = rectLeft + rectWidth;
          const rectBottom = rectTop + rectHeight;

          // Render per task kind
          if (task.kind === "box") {
            if (!runner.soundPlayedStart) {
              runner.soundPlayedStart = true;
              swarmAudio.playBoxStart();
            }

            const curW = rectWidth * ease;
            const curH = rectHeight * ease;
            agent.targetX = rectLeft + curW;
            agent.targetY = rectTop + curH;
            agent.actionTag = `${Math.round(curW)} × ${Math.round(curH)}`;

            if (ctx) {
              ctx.save();
              // Full-screen faint architectural crosshairs (skip on low-tier GPUs)
              if (perf.tier !== "low") {
                ctx.strokeStyle = "rgba(251, 191, 36, 0.16)";
                ctx.lineWidth = 1;
                ctx.setLineDash([4, 4]);
                ctx.beginPath();
                ctx.moveTo(0, agent.targetY);
                ctx.lineTo(window.innerWidth, agent.targetY);
                ctx.moveTo(agent.targetX, 0);
                ctx.lineTo(agent.targetX, window.innerHeight);
                ctx.stroke();
              }

              // Active dragged wireframe box
              ctx.setLineDash([]);
              ctx.strokeStyle = "rgba(251, 191, 36, 0.85)";
              ctx.lineWidth = 1.5;
              ctx.fillStyle = "rgba(212, 175, 55, 0.04)";
              ctx.fillRect(rectLeft, rectTop, curW, curH);
              ctx.strokeRect(rectLeft, rectTop, curW, curH);

              // Corner registration ticks
              const tick = 7;
              ctx.strokeStyle = "#fde68a";
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(rectLeft, rectTop + tick);
              ctx.lineTo(rectLeft, rectTop);
              ctx.lineTo(rectLeft + tick, rectTop);
              ctx.moveTo(rectLeft + curW - tick, rectTop + curH);
              ctx.lineTo(rectLeft + curW, rectTop + curH);
              ctx.lineTo(rectLeft + curW, rectTop + curH - tick);
              ctx.stroke();
              ctx.restore();
            }
          } else if (task.kind === "duplicate") {
            if (!runner.soundPlayedStart) {
              runner.soundPlayedStart = true;
              swarmAudio.playDuplicateClone();
            }

            // Determine source sibling location (fallback to left offset)
            const srcLeft =
              task.sourceRect !== undefined
                ? task.sourceRect.x - currentScrollX
                : rectLeft - rectWidth - 24;
            const srcTop =
              task.sourceRect !== undefined
                ? task.sourceRect.y - currentScrollY
                : rectTop;

            // Arc interpolation for Option-drag feel
            const arcOffset = Math.sin(p * Math.PI) * -32;
            const curLeft = srcLeft + (rectLeft - srcLeft) * ease;
            const curTop = srcTop + (rectTop - srcTop) * ease + arcOffset;

            agent.targetX = curLeft + rectWidth * 0.5;
            agent.targetY = curTop + rectHeight * 0.5;
            agent.actionTag = "⌥ Drag Clone";

            if (ctx) {
              ctx.save();
              // Dashed vector trail from source center to target center
              ctx.strokeStyle = "rgba(245, 158, 11, 0.55)";
              ctx.lineWidth = 1.25;
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.moveTo(srcLeft + rectWidth * 0.5, srcTop + rectHeight * 0.5);
              ctx.quadraticCurveTo(
                (srcLeft + rectLeft) * 0.5 + rectWidth * 0.5,
                (srcTop + rectTop) * 0.5 + rectHeight * 0.5 - 45,
                agent.targetX,
                agent.targetY
              );
              ctx.stroke();

              // Moving translucent ghost frame
              ctx.setLineDash([]);
              ctx.fillStyle = "rgba(251, 191, 36, 0.08)";
              ctx.strokeStyle = "#fbbf24";
              ctx.lineWidth = 1.5;
              ctx.fillRect(curLeft, curTop, rectWidth, rectHeight);
              ctx.strokeRect(curLeft, curTop, rectWidth, rectHeight);
              ctx.restore();
            }
          } else if (task.kind === "text") {
            const fullText = task.textSample || "";
            const charCount = Math.max(1, Math.floor(fullText.length * ease));
            if (charCount > runner.lastTypedCount) {
              runner.lastTypedCount = charCount;
              swarmAudio.playTypeClick();
            }

            const visibleText = fullText.slice(0, charCount);
            if (task.textStyle && ghostPoolIdx < TEXT_GHOST_POOL_SIZE) {
              const boxEl = textGhostBoxRefs.current[ghostPoolIdx];
              const spanEl = textGhostSpanRefs.current[ghostPoolIdx];
              if (boxEl && spanEl) {
                boxEl.style.display = "block";
                boxEl.style.transform = `translate3d(${rectLeft.toFixed(1)}px, ${rectTop.toFixed(1)}px, 0)`;
                boxEl.style.width = `${rectWidth + 12}px`;

                if (textGhostLastTaskIdRef.current[ghostPoolIdx] !== task.id) {
                  textGhostLastTaskIdRef.current[ghostPoolIdx] = task.id;
                  boxEl.style.fontFamily = task.textStyle.fontFamily;
                  boxEl.style.fontSize = task.textStyle.fontSize;
                  boxEl.style.fontWeight = task.textStyle.fontWeight;
                  boxEl.style.lineHeight = task.textStyle.lineHeight;
                  boxEl.style.letterSpacing = task.textStyle.letterSpacing;
                  boxEl.style.textTransform = task.textStyle.textTransform;
                  boxEl.style.textAlign = task.textStyle.textAlign;
                  boxEl.style.color = task.textStyle.color;
                }
                spanEl.textContent = visibleText;
                ghostPoolIdx++;
              }
            }

            // Cursor sweeps smoothly along the active typing edge
            const approxLineProgress = Math.min(0.96, charCount / Math.max(1, fullText.length));
            agent.targetX = rectLeft + Math.min(rectWidth, rectWidth * approxLineProgress + 10);
            agent.targetY = rectTop + rectHeight * 0.55;
            agent.actionTag = `Typing ${Math.round(p * 100)}%`;

            if (ctx) {
              // Subtle baseline alignment ruler under typing headline
              ctx.save();
              ctx.strokeStyle = "rgba(253, 230, 138, 0.28)";
              ctx.lineWidth = 1;
              ctx.setLineDash([3, 3]);
              ctx.beginPath();
              ctx.moveTo(rectLeft - 16, rectBottom + 2);
              ctx.lineTo(rectRight + 16, rectBottom + 2);
              ctx.stroke();
              ctx.restore();
            }
          } else if (task.kind === "line") {
            if (!runner.soundPlayedStart) {
              runner.soundPlayedStart = true;
              swarmAudio.playGuideSnap();
            }

            const curW = rectWidth * ease;
            agent.targetX = rectLeft + curW;
            agent.targetY = rectTop + rectHeight * 0.5;
            agent.actionTag = "Align 0px";

            if (ctx) {
              ctx.save();
              // Full-width snap alignment guide + ruler ticks
              ctx.strokeStyle = "rgba(251, 191, 36, 0.4)";
              ctx.lineWidth = 1;
              ctx.setLineDash([6, 4]);
              ctx.beginPath();
              ctx.moveTo(0, rectTop);
              ctx.lineTo(window.innerWidth, rectTop);
              ctx.stroke();

              // Ruler tick marks along the line
              ctx.setLineDash([]);
              ctx.strokeStyle = "#fbbf24";
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(rectLeft, rectTop);
              ctx.lineTo(rectLeft + curW, rectTop);
              ctx.stroke();

              for (let tx = rectLeft; tx <= rectLeft + curW; tx += 12) {
                ctx.beginPath();
                ctx.moveTo(tx, rectTop - 4);
                ctx.lineTo(tx, rectTop);
                ctx.stroke();
              }
              ctx.restore();
            }
          } else if (task.kind === "media") {
            if (!runner.soundPlayedStart) {
              runner.soundPlayedStart = true;
              swarmAudio.playBoxStart();
            }

            const scanY = rectTop + rectHeight * ease;
            agent.targetX = rectLeft + rectWidth * (0.2 + 0.6 * ease);
            agent.targetY = scanY;
            agent.actionTag = `3D Frame · ${Math.round(rectWidth)}×${Math.round(rectHeight)}`;

            if (ctx) {
              ctx.save();
              // Blueprint frame + diagonal CAD X
              ctx.strokeStyle = "rgba(251, 191, 36, 0.6)";
              ctx.lineWidth = 1.5;
              ctx.strokeRect(rectLeft, rectTop, rectWidth, rectHeight);

              ctx.strokeStyle = "rgba(212, 175, 55, 0.18)";
              ctx.beginPath();
              ctx.moveTo(rectLeft, rectTop);
              ctx.lineTo(rectRight, rectBottom);
              ctx.moveTo(rectRight, rectTop);
              ctx.lineTo(rectLeft, rectBottom);
              ctx.stroke();

              // Luminous gold scanline sweep
              const grad = ctx.createLinearGradient(rectLeft, scanY - 12, rectLeft, scanY + 2);
              grad.addColorStop(0, "rgba(251, 191, 36, 0)");
              grad.addColorStop(1, "rgba(251, 191, 36, 0.75)");
              ctx.fillStyle = grad;
              ctx.fillRect(rectLeft, Math.max(rectTop, scanY - 12), rectWidth, 14);
              ctx.restore();
            }
          }

          // Reveal element on completion
          if (runner.progress >= 1) {
            task.element.setAttribute("data-swarm-state", "revealed");
            if (task.kind === "box" || task.kind === "media") {
              swarmAudio.playBoxSnap();
            }
            recentlySnapped.push({
              rect: {
                left: rectLeft,
                top: rectTop,
                width: rectWidth,
                height: rectHeight,
              },
              alpha: 0.9,
            });
            activeRunners.splice(i, 1);
            completedTasksCount++;
            const nextPct = Math.min(100, Math.round((completedTasksCount / allTasks.length) * 100));
            if (nextPct !== lastReportedPercent) {
              lastReportedPercent = nextPct;
              setProgressPercent(nextPct);
            }
          }
        }

        // Hide unused pooled text ghost slots without triggering React state updates
        for (let g = ghostPoolIdx; g < TEXT_GHOST_POOL_SIZE; g++) {
          const boxEl = textGhostBoxRefs.current[g];
          if (boxEl && boxEl.style.display !== "none") {
            boxEl.style.display = "none";
            textGhostLastTaskIdRef.current[g] = null;
          }
        }

        // Fade out snap flash borders
        if (ctx) {
          for (let s = recentlySnapped.length - 1; s >= 0; s--) {
            const snap = recentlySnapped[s];
            ctx.save();
            ctx.strokeStyle = `rgba(253, 230, 138, ${snap.alpha})`;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(
              snap.rect.left,
              snap.rect.top,
              snap.rect.width,
              snap.rect.height
            );
            ctx.restore();
            snap.alpha -= rawDt * 2.4;
            if (snap.alpha <= 0) recentlySnapped.splice(s, 1);
          }
        }

        // Check tour completion
        if (
          completedTasksCount >= allTasks.length &&
          activeRunners.length === 0 &&
          finishTimestamp === null
        ) {
          finishTimestamp = now;
          setIsFinishing(true);
          setProgressPercent(100);
          setCurrentSectionTitle("Build Complete · All Sections Assembled");
          swarmAudio.playSectionComplete();
        }

        // Flock idle agents around active build frontier (or user mouse on completion)
        const primaryTarget =
          finishTimestamp !== null
            ? mouseRef.current
            : activeRunners[0]
            ? {
                x: activeRunners[0].task.rect.x - currentScrollX + activeRunners[0].task.rect.width * 0.5,
                y: activeRunners[0].task.rect.y - currentScrollY + activeRunners[0].task.rect.height * 0.5,
              }
            : { x: window.innerWidth * 0.5, y: window.innerHeight * 0.4 };

        agents.forEach((agent, idx) => {
          if (!agent.isBusy) {
            const angle = flockPhase + idx * ((Math.PI * 2) / agents.length);
            const orbitRadius = finishTimestamp !== null ? 54 : 115 + (idx % 2) * 35;
            agent.targetX = Math.max(
              24,
              Math.min(window.innerWidth - 150, primaryTarget.x + Math.cos(angle) * orbitRadius)
            );
            agent.targetY = Math.max(
              70,
              Math.min(window.innerHeight - 90, primaryTarget.y + Math.sin(angle) * orbitRadius * 0.65)
            );
            if (finishTimestamp !== null) {
              agent.actionTag = "Done ✓";
            }
          }

          // Smooth spring steering + separation from other cursors
          const spring = agent.isBusy ? 14 * currentSpeed : 6.5;
          let ax = (agent.targetX - agent.x) * spring;
          let ay = (agent.targetY - agent.y) * spring;

          agents.forEach((other, oIdx) => {
            if (oIdx === idx) return;
            const dx = agent.x - other.x;
            const dy = agent.y - other.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0 && dist < 72) {
              const push = ((72 - dist) / 72) * 180;
              ax += (dx / dist) * push;
              ay += (dy / dist) * push;
            }
          });

          agent.vx = (agent.vx + ax * rawDt) * 0.74;
          agent.vy = (agent.vy + ay * rawDt) * 0.74;
          agent.x += agent.vx * rawDt * 6;
          agent.y += agent.vy * rawDt * 6;

          const domEl = agentDomRefs.current[agent.role];
          if (domEl) {
            domEl.style.transform = `translate3d(${agent.x.toFixed(1)}px, ${agent.y.toFixed(1)}px, 0)`;
          }
          const badgeEl = agentBadgeRefs.current[agent.role];
          if (badgeEl) {
            if (agent.actionTag) {
              badgeEl.textContent = agent.actionTag;
              badgeEl.style.display = "inline-block";
            } else {
              badgeEl.style.display = "none";
            }
          }
        });

        // After 1.5s celebratory orbit at user's cursor, exit cleanly
        if (finishTimestamp !== null && now - finishTimestamp > 1550) {
          handleExit();
          return;
        }

        rafId = requestAnimationFrame(step);
      };

      rafId = requestAnimationFrame(step);

      // Store resize cleanup
      (canvasRef as React.MutableRefObject<HTMLCanvasElement | null> & {
        __cleanupResize?: () => void;
      }).__cleanupResize = () => {
        window.removeEventListener("resize", resizeCanvas);
        resizeObserver?.disconnect();
      };
    }, 120);

    return () => {
      window.clearTimeout(initTimer);
      cancelAnimationFrame(rafId);
      const refWithCleanup = canvasRef as React.MutableRefObject<HTMLCanvasElement | null> & {
        __cleanupResize?: () => void;
      };
      refWithCleanup.__cleanupResize?.();
      clearAllSwarmMasks();
      document.documentElement.style.scrollBehavior = prevScrollBehavior;
    };
  }, [isActive, handleExit]);

  if (!isActive) return null;

  return (
    <div
      className="fixed inset-0 z-[80] pointer-events-none select-none"
      data-swarm-ignore="true"
      aria-live="polite"
    >
      {/* 1. Full-Viewport 2D Blueprint Drafting Canvas */}
      <canvas
        ref={canvasRef}
        className="fixed inset-0 pointer-events-none z-[81]"
      />

      {/* 2. Live Typewriter Character-by-Character Ghost Overlay (Pooled Direct DOM Refs) */}
      <div className="fixed inset-0 pointer-events-none z-[82] overflow-hidden">
        {Array.from({ length: TEXT_GHOST_POOL_SIZE }).map((_, idx) => (
          <div
            key={idx}
            ref={(el) => {
              textGhostBoxRefs.current[idx] = el;
            }}
            style={{
              display: "none",
              position: "fixed",
              top: 0,
              left: 0,
            }}
            className="pointer-events-none will-change-transform"
          >
            <span
              ref={(el) => {
                textGhostSpanRefs.current[idx] = el;
              }}
            />
            <span className="swarm-caret" aria-hidden="true" />
          </div>
        ))}
      </div>

      {/* 3. Five Black & Gold AI Agent Cursors with Role Badges */}
      <div className="fixed inset-0 pointer-events-none z-[85] overflow-hidden">
        {INITIAL_AGENTS.map((agent) => (
          <div
            key={agent.role}
            ref={(el) => {
              agentDomRefs.current[agent.role] = el;
            }}
            style={{
              transform: `translate3d(${agent.x}px, ${agent.y}px, 0)`,
            }}
            className="fixed top-0 left-0 will-change-transform pointer-events-none"
          >
            {/* Sharp Obsidian & Gold Cursor Pointer SVG */}
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
            >
              <path
                d="M3 2L20 11.5L12.5 14L9.5 21.5L3 2Z"
                fill="#050507"
                stroke={agent.accent}
                strokeWidth="1.75"
                strokeLinejoin="miter"
              />
            </svg>

            {/* Sharp-Cornered Obsidian Role Badge + Live Action Tag */}
            <div className="ml-4 -mt-1 flex items-center gap-1 whitespace-nowrap">
              <span
                className="px-2 py-0.5 text-[10px] font-mono font-bold tracking-wider uppercase bg-[#060609]/95 border text-amber-200 shadow-lg"
                style={{ borderColor: agent.accent }}
              >
                {agent.label}
              </span>
              <span
                ref={(el) => {
                  agentBadgeRefs.current[agent.role] = el;
                }}
                style={{ display: "none" }}
                className="px-1.5 py-0.5 text-[10px] font-mono tabular-nums font-bold bg-amber-400 text-black border border-amber-300 shadow-lg"
              />
            </div>
          </div>
        ))}
      </div>

      {/* 4. Floating Obsidian & Gold Tour Control HUD (Replaces Utility Dock During Tour) */}
      <div className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-[95] pointer-events-auto max-w-[96vw]">
        <div className="relative bg-[#06060a]/95 border border-amber-400/60 backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.9),0_0_24px_rgba(212,175,55,0.2)] rounded-none px-3 py-2 sm:px-4 sm:py-2.5 flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3">
          {/* Top Progress Hairline */}
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-neutral-900 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 transition-all duration-150"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Active Section Telemetry */}
          <div className="flex items-center gap-2 pr-2 border-r border-amber-500/25 min-w-0">
            {isFinishing ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-pulse" />
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] font-mono text-amber-400 uppercase tracking-wider truncate max-w-[160px] sm:max-w-[210px] font-bold">
                {currentSectionTitle}
              </span>
              <span className="text-[10px] font-mono tabular-nums text-neutral-400">
                Agentic Tour · {progressPercent}% Built
              </span>
            </div>
          </div>

          {/* Play / Pause */}
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            disabled={isFinishing}
            className="px-2.5 py-1.5 min-h-[36px] rounded-none bg-[#101016] hover:bg-amber-400 hover:text-black border border-amber-500/35 text-amber-300 font-mono text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            aria-label={isPaused ? "Resume Tour" : "Pause Tour"}
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{isPaused ? "Resume" : "Pause"}</span>
          </button>

          {/* Speed Segmented Selector (1x, 2x, 3x) */}
          <div
            className="flex items-center border border-amber-500/30 bg-black/70 p-0.5 shrink-0"
            role="group"
            aria-label="Tour Speed"
          >
            <Gauge className="w-3.5 h-3.5 text-amber-400 mx-1.5 hidden sm:block" />
            {([1, 2, 3] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`px-2 py-1 text-[11px] font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  speed === s
                    ? "bg-amber-400 text-black font-bold"
                    : "text-neutral-400 hover:text-amber-300"
                }`}
              >
                {s}×
              </button>
            ))}
          </div>

          {/* Audio Mute / Unmute */}
          <button
            type="button"
            onClick={handleToggleMute}
            className="p-2 min-h-[36px] min-w-[36px] rounded-none bg-[#101016] hover:border-amber-400 border border-amber-500/30 text-amber-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label={isMuted ? "Unmute Construction Sounds" : "Mute Construction Sounds"}
            title={isMuted ? "Unmute Construction Sounds" : "Mute Construction Sounds"}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-neutral-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-amber-400" />
            )}
          </button>

          {/* Exit / Skip Tour */}
          <button
            type="button"
            onClick={handleExit}
            className="px-3 py-1.5 min-h-[36px] rounded-none bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-600 text-black hover:brightness-110 font-mono text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0 border border-amber-300/60"
          >
            <X className="w-3.5 h-3.5" />
            <span>Exit Tour</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default AgenticTourOverlay;
