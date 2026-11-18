import React, { useState, useEffect, useRef } from "react";
import { Sparkles, Workflow, Bot, Cpu, Network, Layers } from "lucide-react";
import { getDevicePerfProfile, useElementVisibility } from "../utils/devicePerf";

export const About3DCube: React.FC = () => {
  const [rotX, setRotX] = useState(-15);
  const [rotY, setRotY] = useState(25);
  const [isHovered, setIsHovered] = useState(false);
  const [activeFace, setActiveFace] = useState<string>("AI");
  const touchStartRef = React.useRef<{ x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isVisible = useElementVisibility(containerRef, "120px");
  const perf = getDevicePerfProfile();

  // Smooth rAF rotation only when visible, unhovered, and motion is allowed
  useEffect(() => {
    if (isHovered || !isVisible || perf.prefersReducedMotion) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      setRotY((prev) => (prev + dt * 24) % 360);
      setRotX(Math.sin(now * 0.001) * 12);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isHovered, isVisible, perf.prefersReducedMotion]);

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsHovered(true);
    if (e.touches.length > 0) {
      touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current || e.touches.length === 0) return;
    const dx = e.touches[0].clientX - touchStartRef.current.x;
    const dy = e.touches[0].clientY - touchStartRef.current.y;
    setRotY((prev) => prev + dx * 0.8);
    setRotX((prev) => Math.max(-60, Math.min(60, prev - dy * 0.8)));
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = () => {
    touchStartRef.current = null;
    setTimeout(() => setIsHovered(false), 2000);
  };

  const faces = [
    {
      name: "AI",
      subtitle: "Cognitive Logic",
      icon: Sparkles,
      color: "text-amber-400",
      borderColor: "border-amber-500/40",
      glow: "shadow-[0_0_25px_rgba(212,175,55,0.2)]",
      transform: "translateZ(105px)",
      tag: "CORE_PILLAR"
    },
    {
      name: "Automation",
      subtitle: "Process Engines",
      icon: Cpu,
      color: "text-yellow-400",
      borderColor: "border-amber-400/40",
      glow: "shadow-[0_0_25px_rgba(212,175,55,0.2)]",
      transform: "rotateY(180deg) translateZ(105px)",
      tag: "PIPELINES"
    },
    {
      name: "LLMs",
      subtitle: "Contextual Models",
      icon: Bot,
      color: "text-amber-300",
      borderColor: "border-amber-500/40",
      glow: "shadow-[0_0_25px_rgba(212,175,55,0.2)]",
      transform: "rotateY(90deg) translateZ(105px)",
      tag: "PROMPTS"
    },
    {
      name: "Workflows",
      subtitle: "Event Automation",
      icon: Workflow,
      color: "text-amber-400",
      borderColor: "border-amber-500/40",
      glow: "shadow-[0_0_25px_rgba(212,175,55,0.2)]",
      transform: "rotateY(-90deg) translateZ(105px)",
      tag: "N8N_ORCHESTRATION"
    },
    {
      name: "APIs",
      subtitle: "REST & Webhooks",
      icon: Network,
      color: "text-amber-300",
      borderColor: "border-amber-500/40",
      glow: "shadow-[0_0_25px_rgba(212,175,55,0.2)]",
      transform: "rotateX(90deg) translateZ(105px)",
      tag: "JSON_PAYLOADS"
    },
    {
      name: "AI Assistants",
      subtitle: "Conversational UX",
      icon: Layers,
      color: "text-yellow-300",
      borderColor: "border-amber-500/40",
      glow: "shadow-[0_0_25px_rgba(212,175,55,0.2)]",
      transform: "rotateX(-90deg) translateZ(105px)",
      tag: "USER_AGENTS"
    },
  ];

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col items-center justify-center p-5 sm:p-8 rounded-none bg-gradient-to-b from-[#09090c] to-[#040406] border border-amber-500/30 backdrop-blur-xl shadow-2xl overflow-hidden group select-none touch-pan-y"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Subtle background ambient blur */}
      <div className="absolute -top-12 -right-12 w-48 h-48 bg-amber-500/10 rounded-none blur-3xl pointer-events-none" />
      <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-yellow-600/10 rounded-none blur-3xl pointer-events-none" />

      <div className="w-full flex items-center justify-between mb-6 sm:mb-8 z-10">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-none bg-amber-400 animate-pulse" />
          <span className="text-[11px] sm:text-xs font-mono tracking-widest text-neutral-400 uppercase">
            Interactive Concept Matrix
          </span>
        </div>
        <span className="text-[10px] sm:text-[11px] font-mono text-amber-300 bg-black/80 px-2 py-0.5 rounded-none border border-amber-500/40">
          TOUCH / DRAG
        </span>
      </div>

      {/* 3D Scene Viewport */}
      <div
        className="w-[240px] h-[240px] relative flex items-center justify-center my-4"
        style={{ perspective: "800px" }}
      >
        <div
          className="w-[210px] h-[210px] relative transition-transform duration-100 ease-out"
          style={{
            transformStyle: "preserve-3d",
            transform: `rotateX(${rotX}deg) rotateY(${rotY}deg)`,
          }}
        >
          {faces.map((face) => {
            const IconComponent = face.icon;
            return (
              <div
                key={face.name}
                onClick={() => setActiveFace(face.name)}
                className={`absolute inset-0 p-4 rounded-none bg-[#09090c]/90 backdrop-blur-md border ${face.borderColor} ${face.glow} flex flex-col items-center justify-between cursor-pointer transition-all duration-300 hover:bg-neutral-900/95`}
                style={{
                  transform: face.transform,
                  backfaceVisibility: "visible",
                }}
              >
                <div className="w-full flex items-center justify-between text-[10px] font-mono text-neutral-400">
                  <span>{face.tag}</span>
                  <div className="w-1.5 h-1.5 rounded-none bg-amber-400/80" />
                </div>

                <div className="flex flex-col items-center text-center gap-1.5 my-auto">
                  <div className={`p-2.5 rounded-none bg-black/80 border border-amber-500/30 ${face.color}`}>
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
          {faces.map((f, i) => (
            <button
              key={f.name}
              onClick={() => {
                setActiveFace(f.name);
                if (i === 0) { setRotX(0); setRotY(0); }
                else if (i === 1) { setRotX(0); setRotY(180); }
                else if (i === 2) { setRotX(0); setRotY(-90); }
                else if (i === 3) { setRotX(0); setRotY(90); }
                else if (i === 4) { setRotX(-90); setRotY(0); }
                else if (i === 5) { setRotX(90); setRotY(0); }
              }}
              className={`px-2.5 py-1 rounded-none text-xs font-mono transition-all border cursor-pointer ${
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
