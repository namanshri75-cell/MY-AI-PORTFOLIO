import React, { useState, useEffect, useRef, useCallback } from "react";
import { Sparkles, Workflow, Bot, Cpu, Network, Layers } from "lucide-react";
import { getDevicePerfProfile, useElementVisibility } from "../utils/devicePerf";

interface CubeFace {
  name: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  borderColor: string;
  transform: string;
  tag: string;
  targetX: number;
  targetY: number;
}

const CUBE_FACES: CubeFace[] = [
  {
    name: "AI",
    subtitle: "Cognitive Logic",
    icon: Sparkles,
    color: "text-amber-400",
    borderColor: "border-amber-500/45",
    transform: "translateZ(105px)",
    tag: "CORE_PILLAR",
    targetX: 0,
    targetY: 0,
  },
  {
    name: "Automation",
    subtitle: "Process Engines",
    icon: Cpu,
    color: "text-yellow-400",
    borderColor: "border-amber-400/45",
    transform: "rotateY(180deg) translateZ(105px)",
    tag: "PIPELINES",
    targetX: 0,
    targetY: 180,
  },
  {
    name: "LLMs",
    subtitle: "Contextual Models",
    icon: Bot,
    color: "text-amber-300",
    borderColor: "border-amber-500/45",
    transform: "rotateY(90deg) translateZ(105px)",
    tag: "PROMPTS",
    targetX: 0,
    targetY: -90,
  },
  {
    name: "Workflows",
    subtitle: "Event Automation",
    icon: Workflow,
    color: "text-amber-400",
    borderColor: "border-amber-500/45",
    transform: "rotateY(-90deg) translateZ(105px)",
    tag: "ORCHESTRATION",
    targetX: 0,
    targetY: 90,
  },
  {
    name: "APIs",
    subtitle: "REST & Webhooks",
    icon: Network,
    color: "text-amber-300",
    borderColor: "border-amber-500/45",
    transform: "rotateX(90deg) translateZ(105px)",
    tag: "JSON_PAYLOADS",
    targetX: -90,
    targetY: 0,
  },
  {
    name: "AI Assistants",
    subtitle: "Conversational UX",
    icon: Layers,
    color: "text-yellow-300",
    borderColor: "border-amber-500/45",
    transform: "rotateX(-90deg) translateZ(105px)",
    tag: "USER_AGENTS",
    targetX: 90,
    targetY: 0,
  },
];

export const About3DCube: React.FC = () => {
  const [activeFace, setActiveFace] = useState<string>("AI");
  const containerRef = useRef<HTMLDivElement>(null);
  const cubeRef = useRef<HTMLDivElement>(null);

  // Pure mutable animation state so 60-120fps motion runs with ZERO React re-renders
  const rotRef = useRef({ x: -15, y: 25 });
  const targetSnapRef = useRef<{ x: number; y: number } | null>(null);
  const interactionRef = useRef({
    isHovered: false,
    isDragging: false,
    lastPointerX: 0,
    lastPointerY: 0,
    resumeTimer: 0,
    phase: 0,
  });

  const isVisible = useElementVisibility(containerRef, "120px");
  const perf = getDevicePerfProfile();

  const applyCubeTransform = useCallback(() => {
    const el = cubeRef.current;
    if (!el) return;
    el.style.transform = `rotateX(${rotRef.current.x.toFixed(2)}deg) rotateY(${rotRef.current.y.toFixed(2)}deg)`;
  }, []);

  // Compositor-only rAF loop (zero React setState calls, zero layout thrash)
  useEffect(() => {
    applyCubeTransform();
    if (!isVisible || perf.prefersReducedMotion) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const snap = targetSnapRef.current;
      const inter = interactionRef.current;

      if (snap) {
        // Smooth exponential ease toward selected face
        const factor = 1 - Math.exp(-10 * dt);
        const dx = snap.x - rotRef.current.x;
        // Shortest angular delta for Y
        const modTargetY = ((snap.y % 360) + 360) % 360;
        const modCurY = ((rotRef.current.y % 360) + 360) % 360;
        let dy = modTargetY - modCurY;
        if (dy > 180) dy -= 360;
        if (dy < -180) dy += 360;

        rotRef.current.x += dx * factor;
        rotRef.current.y += dy * factor;

        if (Math.abs(dx) < 0.15 && Math.abs(dy) < 0.15) {
          rotRef.current.x = snap.x;
          rotRef.current.y = modTargetY;
          targetSnapRef.current = null;
        }
        applyCubeTransform();
      } else if (!inter.isDragging && !inter.isHovered) {
        inter.phase += dt;
        rotRef.current.y = (rotRef.current.y + dt * 22) % 360;
        rotRef.current.x = -10 + Math.sin(inter.phase * 0.9) * 12;
        applyCubeTransform();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isVisible, perf.prefersReducedMotion, applyCubeTransform]);

  useEffect(() => {
    return () => {
      if (interactionRef.current.resumeTimer) {
        window.clearTimeout(interactionRef.current.resumeTimer);
      }
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Allow button clicks inside the controls bar without starting cube drag
    if ((e.target as HTMLElement).closest("button")) return;
    targetSnapRef.current = null;
    interactionRef.current.isDragging = true;
    interactionRef.current.lastPointerX = e.clientX;
    interactionRef.current.lastPointerY = e.clientY;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactionRef.current.isDragging) return;
    const dx = e.clientX - interactionRef.current.lastPointerX;
    const dy = e.clientY - interactionRef.current.lastPointerY;
    interactionRef.current.lastPointerX = e.clientX;
    interactionRef.current.lastPointerY = e.clientY;

    rotRef.current.y = (rotRef.current.y + dx * 0.65) % 360;
    rotRef.current.x = Math.max(-65, Math.min(65, rotRef.current.x - dy * 0.65));
    applyCubeTransform();
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactionRef.current.isDragging) return;
    interactionRef.current.isDragging = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const snapToFace = (face: CubeFace) => {
    setActiveFace(face.name);
    targetSnapRef.current = { x: face.targetX, y: face.targetY };

    if (perf.prefersReducedMotion) {
      rotRef.current.x = face.targetX;
      rotRef.current.y = face.targetY;
      targetSnapRef.current = null;
      applyCubeTransform();
    }

    // Briefly hold orientation after click before resuming idle rotation
    interactionRef.current.isHovered = true;
    if (interactionRef.current.resumeTimer) {
      window.clearTimeout(interactionRef.current.resumeTimer);
    }
    interactionRef.current.resumeTimer = window.setTimeout(() => {
      interactionRef.current.isHovered = false;
    }, 2400);
  };

  return (
    <div
      ref={containerRef}
      style={{ contain: "layout style paint" }}
      className="relative flex flex-col items-center justify-center p-5 sm:p-8 rounded-none bg-gradient-to-b from-[#09090c] to-[#040406] border border-amber-500/30 shadow-2xl overflow-hidden group select-none touch-pan-y cursor-grab active:cursor-grabbing"
      onMouseEnter={() => {
        interactionRef.current.isHovered = true;
      }}
      onMouseLeave={() => {
        interactionRef.current.isHovered = false;
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    >
      {/* Zero-cost radial ambient corner highlights (no expensive Gaussian blur filter) */}
      <div
        aria-hidden="true"
        className="absolute -top-12 -right-12 w-56 h-56 pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(245,158,11,0.12) 0%, transparent 70%)" }}
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-12 -left-12 w-56 h-56 pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(202,138,4,0.1) 0%, transparent 70%)" }}
      />

      <div className="w-full flex items-center justify-between mb-6 sm:mb-8 z-10 pointer-events-none">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-none bg-amber-400 animate-pulse" />
          <span className="text-[11px] sm:text-xs font-mono tracking-widest text-neutral-400 uppercase">
            Interactive Concept Matrix
          </span>
        </div>
        <span className="text-[10px] sm:text-[11px] font-mono text-amber-300 bg-black/80 px-2 py-0.5 rounded-none border border-amber-500/40 whitespace-nowrap shrink-0">
          TOUCH / DRAG
        </span>
      </div>

      {/* 3D Scene Viewport */}
      <div
        className="w-[240px] h-[240px] relative flex items-center justify-center my-4"
        style={{ perspective: "820px" }}
      >
        <div
          ref={cubeRef}
          className="w-[210px] h-[210px] relative will-change-transform"
          style={{
            transformStyle: "preserve-3d",
            transform: "rotateX(-15deg) rotateY(25deg)",
          }}
        >
          {CUBE_FACES.map((face) => {
            const IconComponent = face.icon;
            return (
              <div
                key={face.name}
                onClick={() => snapToFace(face)}
                className={`absolute inset-0 p-4 rounded-none bg-[#09090d] border ${face.borderColor} flex flex-col items-center justify-between cursor-pointer transition-colors duration-200 hover:bg-[#111118]`}
                style={{
                  transform: face.transform,
                  backfaceVisibility: "hidden",
                  WebkitBackfaceVisibility: "hidden",
                }}
              >
                <div className="w-full flex items-center justify-between text-[10px] font-mono text-neutral-400">
                  <span>{face.tag}</span>
                  <div className="w-1.5 h-1.5 rounded-none bg-amber-400/80" />
                </div>

                <div className="flex flex-col items-center text-center gap-1.5 my-auto">
                  <div className={`p-2.5 rounded-none bg-black border border-amber-500/30 ${face.color}`}>
                    <IconComponent className="w-6 h-6" />
                  </div>
                  <span className="font-bold text-base tracking-wide text-white">
                    {face.name}
                  </span>
                  <span className="text-[11px] text-neutral-400 font-medium">
                    {face.subtitle}
                  </span>
                </div>

                <div className="w-full text-center text-[10px] font-mono text-amber-400/80 border-t border-amber-500/20 pt-1">
                  PRACTICAL APPLICATION
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Interactive Tags selector */}
      <div className="w-full mt-6 z-10">
        <div className="text-xs font-mono text-neutral-400 mb-2.5 text-center">
          Tap label to orient:
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {CUBE_FACES.map((f) => (
            <button
              key={f.name}
              type="button"
              onClick={() => snapToFace(f)}
              className={`px-2.5 py-1 rounded-none text-xs font-mono transition-colors border cursor-pointer whitespace-nowrap shrink-0 ${
                activeFace === f.name
                  ? "bg-amber-400 text-black border-amber-300 font-bold shadow-[0_0_12px_rgba(212,175,55,0.4)]"
                  : "bg-[#09090c] text-neutral-400 border-amber-500/20 hover:text-white hover:border-amber-400/40"
              }`}
            >
              {f.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
