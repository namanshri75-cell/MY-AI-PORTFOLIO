/**
 * Naman Srivastava — Interactive 3D Web Resume & Portfolio
 * Tailored for AI Applications, Automation & AI Operations Roles
 */

import React, { useState, useEffect, Suspense, lazy, useCallback } from "react";
import { Navbar } from "./components/Navbar";
import { HeroSection } from "./components/HeroSection";
import { AboutSection } from "./components/AboutSection";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ScrollProgressBar } from "./components/ScrollProgressBar";
import { SublevelUtilityDock } from "./components/SublevelUtilityDock";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { scheduleIdleTask, getDevicePerfProfile } from "./utils/devicePerf";

// Dynamic route/section chunk loaders for fast FCP and instant repeat loads
const loadSkillsSection = () => import("./components/SkillsSection");
const loadProjectsSection = () => import("./components/ProjectsSection");
const loadExperienceSection = () => import("./components/ExperienceSection");
const loadAchievementsSection = () => import("./components/AchievementsSection");
const loadLeadershipEducation = () => import("./components/LeadershipEducation");
const loadWhyAISection = () => import("./components/WhyAISection");
const loadLabExperimentsSection = () => import("./components/LabExperimentsSection");
const loadContactSection = () => import("./components/ContactSection");
const loadFooter = () => import("./components/Footer");
const loadResumeModal = () => import("./components/ResumeModal");
const loadNetflixTheme = () => import("./components/netflix/NetflixTheme");
const loadNetflixIntro = () => import("./components/netflix/NetflixIntro");
const loadAgenticTourOverlay = () => import("./components/AgenticTourOverlay");

const SkillsSection = lazy(() => loadSkillsSection().then((m) => ({ default: m.SkillsSection })));
const ProjectsSection = lazy(() => loadProjectsSection().then((m) => ({ default: m.ProjectsSection })));
const ExperienceSection = lazy(() => loadExperienceSection().then((m) => ({ default: m.ExperienceSection })));
const AchievementsSection = lazy(() => loadAchievementsSection().then((m) => ({ default: m.AchievementsSection })));
const LeadershipEducation = lazy(() => loadLeadershipEducation().then((m) => ({ default: m.LeadershipEducation })));
const WhyAISection = lazy(() => loadWhyAISection().then((m) => ({ default: m.WhyAISection })));
const LabExperimentsSection = lazy(() => loadLabExperimentsSection().then((m) => ({ default: m.LabExperimentsSection })));
const ContactSection = lazy(() => loadContactSection().then((m) => ({ default: m.ContactSection })));
const Footer = lazy(() => loadFooter().then((m) => ({ default: m.Footer })));
const ResumeModal = lazy(() => loadResumeModal().then((m) => ({ default: m.ResumeModal })));
const NetflixTheme = lazy(() => loadNetflixTheme().then((m) => ({ default: m.NetflixTheme })));
const NetflixIntro = lazy(() => loadNetflixIntro().then((m) => ({ default: m.NetflixIntro })));
const AgenticTourOverlay = lazy(() => loadAgenticTourOverlay().then((m) => ({ default: m.AgenticTourOverlay })));

const SPLINE_SCENE_URL = "https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode";

const SectionSkeleton: React.FC<{ id: string; label: string; minHeight?: string }> = ({
  id,
  label,
  minHeight = "min-h-[420px]",
}) => (
  <section
    id={id}
    className={`w-full ${minHeight} py-20 px-4 border-t border-amber-500/15 bg-[#040406] flex items-center justify-center`}
  >
    <div className="flex items-center gap-3 px-4 py-2 border border-amber-500/25 bg-[#08080c] text-amber-400/80 font-mono text-xs uppercase tracking-widest">
      <span className="w-2 h-2 bg-amber-400 animate-pulse" />
      <span>Loading {label}...</span>
    </div>
  </section>
);

export default function App() {
  const [resumeModalOpen, setResumeModalOpen] = useState(false);
  const [agenticTourActive, setAgenticTourActive] = useState(false);
  // Check URL param ?theme=netflix or persisted selection
  const [themeMode, setThemeMode] = useState<"classic" | "netflix">(() => {
    if (typeof window !== "undefined") {
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("theme") === "netflix") return "netflix";
        const saved = localStorage.getItem("naman_theme_mode");
        if (saved === "netflix" || saved === "classic") return saved;
      } catch {
        // ignore
      }
    }
    return "classic";
  });
  const [showNetflixIntro, setShowNetflixIntro] = useState(false);

  const preloadAllClassicChunks = useCallback(() => {
    return Promise.all([
      loadSkillsSection(),
      loadProjectsSection(),
      loadExperienceSection(),
      loadAchievementsSection(),
      loadLeadershipEducation(),
      loadWhyAISection(),
      loadLabExperimentsSection(),
      loadContactSection(),
      loadFooter(),
      loadAgenticTourOverlay(),
    ]);
  }, []);

  // Warm below-the-fold JS chunks + Spline 3D scene cache during browser idle time
  useEffect(() => {
    if (themeMode !== "classic") return;

    const cancelIdle = scheduleIdleTask(() => {
      void preloadAllClassicChunks();

      const perf = getDevicePerfProfile();
      const nav = window.navigator as Navigator & { connection?: { saveData?: boolean } };
      if (!nav.connection?.saveData && navigator.onLine !== false && perf.tier !== "low") {
        // Warm SW StaleWhileRevalidate cache for the Spline 3D asset
        fetch(SPLINE_SCENE_URL, { mode: "cors", credentials: "omit" }).catch(() => {
          // Ignore network errors cleanly
        });
      }
    }, 1500);

    return cancelIdle;
  }, [themeMode, preloadAllClassicChunks]);

  const handleSwitchToNetflix = () => {
    setAgenticTourActive(false);
    // Mount Netflix theme and trigger cinematic TA-DUM intro
    setThemeMode("netflix");
    try {
      localStorage.setItem("naman_theme_mode", "netflix");
    } catch {
      // ignore
    }
    setShowNetflixIntro(true);
  };

  const handleReplayIntro = () => {
    setShowNetflixIntro(true);
  };

  const handleIntroComplete = () => {
    // Intro video dissolves into the Netflix theme
    setShowNetflixIntro(false);
  };

  const handleSwitchToClassic = () => {
    setShowNetflixIntro(false);
    setThemeMode("classic");
    try {
      localStorage.setItem("naman_theme_mode", "classic");
    } catch {
      // ignore
    }
  };

  const handleStartAgenticTour = useCallback(async () => {
    setResumeModalOpen(false);
    try {
      await preloadAllClassicChunks();
    } catch {
      // Proceed cleanly with whatever sections are mounted
    }
    // Allow React Suspense two animation frames to mount lazy sections into <main> before DOM scanning
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setAgenticTourActive(true);
      });
    });
  }, [preloadAllClassicChunks]);

  return (
    <ErrorBoundary>
      {/* Network Status Banner */}
      <OfflineIndicator />

      {/* Netflix Intro Splash Animation (TA-DUM) */}
      {showNetflixIntro && (
        <Suspense fallback={null}>
          <NetflixIntro onComplete={handleIntroComplete} />
        </Suspense>
      )}

      {themeMode === "netflix" ? (
        /* Full-Fledged Netflix Theme View */
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#040406] flex items-center justify-center font-mono text-xs text-amber-400 uppercase tracking-widest">
              Initializing Cinema Mode...
            </div>
          }
        >
          <NetflixTheme
            onSwitchToClassic={handleSwitchToClassic}
            onReplayIntro={handleReplayIntro}
          />
        </Suspense>
      ) : (
        /* Classic High-Tech Cybernetic Portfolio View — Premium Black & Gold Edition */
        <div className="min-h-screen bg-[#040406] text-[#f1f1eb] font-sans selection:bg-amber-400/30 selection:text-amber-200 overflow-x-hidden relative">
          {/* Animated Reading Progress Bar tracking scroll depth */}
          <ScrollProgressBar />

          {/* Subtle physical film grain texture overlay */}
          <div className="grain-overlay" aria-hidden="true" />

          {/* Sticky Navigation Bar */}
          <Navbar
            onOpenResumePreview={() => setResumeModalOpen(true)}
            onSwitchToNetflix={handleSwitchToNetflix}
            onStartAgenticTour={handleStartAgenticTour}
            isTourActive={agenticTourActive}
          />

          {/* Main Content Sections */}
          <main className="flex flex-col w-full">
            <HeroSection
              onOpenResumePreview={() => setResumeModalOpen(true)}
              onStartAgenticTour={handleStartAgenticTour}
              isTourActive={agenticTourActive}
            />
            <AboutSection />

            <Suspense fallback={<SectionSkeleton id="skills" label="Automation Factory & Dossiers" minHeight="min-h-[680px]" />}>
              <SkillsSection />
            </Suspense>

            <Suspense fallback={<SectionSkeleton id="projects" label="Featured Projects" minHeight="min-h-[540px]" />}>
              <ProjectsSection />
            </Suspense>

            <Suspense fallback={<SectionSkeleton id="experience" label="Operations Experience" minHeight="min-h-[480px]" />}>
              <ExperienceSection />
            </Suspense>

            <Suspense fallback={<SectionSkeleton id="achievements" label="Orbital Achievements" minHeight="min-h-[640px]" />}>
              <AchievementsSection />
            </Suspense>

            <Suspense fallback={<SectionSkeleton id="education" label="Leadership & Education" minHeight="min-h-[420px]" />}>
              <LeadershipEducation />
            </Suspense>

            <Suspense fallback={<SectionSkeleton id="why-ai" label="AI Philosophy" minHeight="min-h-[400px]" />}>
              <WhyAISection />
            </Suspense>

            <Suspense fallback={<SectionSkeleton id="lab" label="Automation Workflow Design" minHeight="min-h-[620px]" />}>
              <LabExperimentsSection />
            </Suspense>

            <Suspense fallback={<SectionSkeleton id="contact" label="Terminal & Contact" minHeight="min-h-[460px]" />}>
              <ContactSection />
            </Suspense>
          </main>

          {/* Floating Sublevel OS Dock (hidden cleanly when Agentic Tour HUD is active) */}
          {!agenticTourActive && (
            <SublevelUtilityDock
              onSwitchToNetflix={handleSwitchToNetflix}
              onOpenResumePreview={() => setResumeModalOpen(true)}
              onStartAgenticTour={handleStartAgenticTour}
            />
          )}

          {/* Reverse-Engineered Swarm Rebuild Agentic Tour Engine */}
          {agenticTourActive && (
            <Suspense fallback={null}>
              <AgenticTourOverlay
                isActive={agenticTourActive}
                onExit={() => setAgenticTourActive(false)}
              />
            </Suspense>
          )}

          {/* Footer */}
          <Suspense fallback={null}>
            <Footer />
          </Suspense>

          {/* Resume Preview Modal */}
          {resumeModalOpen && (
            <Suspense fallback={null}>
              <ResumeModal
                isOpen={resumeModalOpen}
                onClose={() => setResumeModalOpen(false)}
              />
            </Suspense>
          )}
        </div>
      )}
    </ErrorBoundary>
  );
}
