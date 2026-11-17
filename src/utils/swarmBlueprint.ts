/**
 * Live DOM Blueprint Scanner for the Swarm Rebuild Agentic Tour.
 * Non-destructively inspects mounted portfolio sections and extracts an ordered
 * build choreography (wireframe boxes, typewriter headlines, alignment guides,
 * Option-drag card duplications, and 3D/media scanlines).
 */

export type BuildTaskKind = "box" | "text" | "line" | "duplicate" | "media";

export interface DocRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BuildTask {
  id: string;
  sectionId: string;
  sectionTitle: string;
  element: HTMLElement;
  kind: BuildTaskKind;
  rect: DocRect;
  sourceRect?: DocRect; // Used for 'duplicate' (Option-drag from sibling card)
  textSample?: string;
  textStyle?: {
    fontFamily: string;
    fontSize: string;
    fontWeight: string;
    lineHeight: string;
    letterSpacing: string;
    textTransform: string;
    textAlign: string;
    color: string;
  };
  durationMs: number;
}

export interface SectionBlueprint {
  sectionId: string;
  sectionTitle: string;
  sectionTop: number;
  sectionHeight: number;
  tasks: BuildTask[];
}

const SECTION_TITLES: Record<string, string> = {
  home: "01 · Hero Core",
  about: "02 · Executive Identity",
  skills: "03 · Automation Factory & Dossiers",
  projects: "04 · Featured Projects",
  experience: "05 · Operations Experience",
  achievements: "06 · Orbital Achievements",
  education: "07 · Leadership & Education",
  "why-ai": "08 · AI Philosophy",
  lab: "09 · Automation Workflow Design",
  contact: "10 · Terminal & Contact",
};

function getDocRect(el: HTMLElement): DocRect {
  const r = el.getBoundingClientRect();
  return {
    x: r.left + window.scrollX,
    y: r.top + window.scrollY,
    width: Math.max(8, r.width),
    height: Math.max(4, r.height),
  };
}

function isElementVisible(el: HTMLElement): boolean {
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  const r = el.getBoundingClientRect();
  return r.width > 6 && r.height > 2;
}

function captureTextStyle(el: HTMLElement) {
  const cs = window.getComputedStyle(el);
  return {
    fontFamily: cs.fontFamily,
    fontSize: cs.fontSize,
    fontWeight: cs.fontWeight,
    lineHeight: cs.lineHeight,
    letterSpacing: cs.letterSpacing,
    textTransform: cs.textTransform,
    textAlign: cs.textAlign,
    color: cs.color === "rgba(0, 0, 0, 0)" ? "#fde68a" : cs.color,
  };
}

/**
 * Scans all portfolio sections inside <main> and creates an ordered list
 * of SectionBlueprints without mutating React state or tearing down WebGL scenes.
 */
export function scanPortfolioBlueprints(): SectionBlueprint[] {
  const sections = Array.from(document.querySelectorAll<HTMLElement>("main > section[id]"));
  const blueprints: SectionBlueprint[] = [];
  const seenElements = new Set<HTMLElement>();

  const pushTask = (
    tasks: BuildTask[],
    sectionId: string,
    sectionTitle: string,
    el: HTMLElement,
    kind: BuildTaskKind,
    durationMs: number,
    extra?: Partial<BuildTask>
  ) => {
    if (seenElements.has(el) || !isElementVisible(el)) return;
    const rect = getDocRect(el);
    if (rect.width < 10 || rect.height < 2) return;
    seenElements.add(el);
    tasks.push({
      id: `${sectionId}-${tasks.length}-${kind}`,
      sectionId,
      sectionTitle,
      element: el,
      kind,
      rect,
      durationMs,
      ...extra,
    });
  };

  sections.forEach((section) => {
    const sectionId = section.id;
    const sectionTitle = SECTION_TITLES[sectionId] || sectionId.toUpperCase();
    const secRect = getDocRect(section);
    const tasks: BuildTask[] = [];

    // 1. Section kicker pill & primary headings (H1, H2) -> Typewriter Agent
    const kickers = section.querySelectorAll<HTMLElement>(".bespoke-pill");
    kickers.forEach((el, idx) => {
      if (idx > 1) return;
      const text = (el.innerText || "").trim();
      if (text.length > 0 && text.length <= 90) {
        pushTask(tasks, sectionId, sectionTitle, el, "text", 360, {
          textSample: text,
          textStyle: captureTextStyle(el),
        });
      }
    });

    const mainHeadings = section.querySelectorAll<HTMLElement>("h1, h2");
    mainHeadings.forEach((h) => {
      const text = (h.innerText || "").replace(/\s+/g, " ").trim();
      if (text) {
        pushTask(tasks, sectionId, sectionTitle, h, "text", Math.min(720, Math.max(380, text.length * 16)), {
          textSample: text,
          textStyle: captureTextStyle(h),
        });
      }
    });

    // 2. Accent divider lines -> Drafting Agent (pen/ruler stroke)
    const dividers = section.querySelectorAll<HTMLElement>(".h-0\\.5, .h-px");
    dividers.forEach((div, idx) => {
      if (idx < 2) {
        pushTask(tasks, sectionId, sectionTitle, div, "line", 240);
      }
    });

    // 3. Lead paragraphs under headings -> Typewriter Agent
    const leadParagraphs = section.querySelectorAll<HTMLElement>(
      "p.text-sm, p.text-base, p.leading-\\[1\\.65\\]"
    );
    leadParagraphs.forEach((p, idx) => {
      if (idx > 1) return;
      const text = (p.innerText || "").replace(/\s+/g, " ").trim();
      if (text && text.length <= 220 && !p.closest(".bespoke-card")) {
        pushTask(tasks, sectionId, sectionTitle, p, "text", 560, {
          textSample: text,
          textStyle: captureTextStyle(p),
        });
      }
    });

    // 4. 3D Viewports, Interactive Stages, Canvas Containers -> 3D & Media Agent
    const mediaSelectors = [
      "canvas",
      ".spline-wrapper",
      "[data-swarm-media]",
      "img",
    ];
    section.querySelectorAll<HTMLElement>(mediaSelectors.join(",")).forEach((media) => {
      // Prefer the immediate framed container for 3D canvases
      const target =
        media.tagName.toLowerCase() === "canvas" && media.parentElement
          ? media.parentElement
          : media;
      const rect = getDocRect(target);
      if (rect.width >= 80 && rect.height >= 80 && !seenElements.has(target)) {
        pushTask(tasks, sectionId, sectionTitle, target, "media", 540);
      }
    });

    // 5. Grid Cards & Dossiers -> Layout Agent for first card, Cloner Agent (Option-Drag) for siblings
    const grids = section.querySelectorAll<HTMLElement>(".grid");
    grids.forEach((grid) => {
      const children = Array.from(grid.children).filter(
        (child): child is HTMLElement =>
          child instanceof HTMLElement && isElementVisible(child) && !seenElements.has(child)
      );
      if (children.length === 0) return;

      // Skip huge outer layout 2-col grids in Hero (we want inner components instead)
      if (sectionId === "home" && children.length === 2 && getDocRect(children[0]).height > 350) {
        return;
      }

      let prevCardRect: DocRect | undefined;
      children.forEach((child, idx) => {
        if (idx > 7) return; // Cap per grid for snappy pacing
        const rect = getDocRect(child);
        if (rect.width < 40 || rect.height < 28) return;

        if (idx === 0 || !prevCardRect) {
          pushTask(tasks, sectionId, sectionTitle, child, "box", 380);
          prevCardRect = rect;
        } else {
          // Check if roughly sibling-sized for authentic Option-drag duplication!
          const similarSize =
            Math.abs(rect.width - prevCardRect.width) < Math.max(80, prevCardRect.width * 0.35);
          if (similarSize) {
            pushTask(tasks, sectionId, sectionTitle, child, "duplicate", 340, {
              sourceRect: prevCardRect,
            });
          } else {
            pushTask(tasks, sectionId, sectionTitle, child, "box", 340);
          }
          prevCardRect = rect;
        }
      });
    });

    // 6. Standalone Bespoke Cards & CTA Buttons
    const cards = section.querySelectorAll<HTMLElement>(".bespoke-card, button");
    cards.forEach((el) => {
      if (seenElements.has(el)) return;
      // Don't re-box elements inside an already queued parent card unless in Hero
      const parentQueued = el.parentElement?.closest('[data-swarm-queued="1"]');
      if (parentQueued && sectionId !== "home") return;

      const r = getDocRect(el);
      if (r.width < 32 || r.height < 20 || r.height > 750) return;
      // Limit total tasks per section to keep tour energetic (~16 tasks max per section)
      if (tasks.length >= 16) return;

      el.setAttribute("data-swarm-queued", "1");
      pushTask(tasks, sectionId, sectionTitle, el, "box", 300);
    });

    // Fallback: if section has few tasks, queue its main wrapper blocks
    if (tasks.length < 3) {
      const blocks = section.querySelectorAll<HTMLElement>(":scope > div > div");
      blocks.forEach((b) => {
        if (tasks.length >= 10) return;
        const r = getDocRect(b);
        if (r.width > 100 && r.height > 40 && r.height < 900) {
          pushTask(tasks, sectionId, sectionTitle, b, "box", 360);
        }
      });
    }

    // Sort tasks top-to-bottom, left-to-right for natural reading construction order
    tasks.sort((a, b) => {
      const yDiff = a.rect.y - b.rect.y;
      if (Math.abs(yDiff) > 48) return yDiff;
      return a.rect.x - b.rect.x;
    });

    blueprints.push({
      sectionId,
      sectionTitle,
      sectionTop: secRect.y,
      sectionHeight: secRect.height,
      tasks,
    });
  });

  // Clean helper markers
  document.querySelectorAll("[data-swarm-queued]").forEach((el) => {
    el.removeAttribute("data-swarm-queued");
  });

  return blueprints;
}

/** Applies pending hidden state cleanly to all queued elements */
export function applyPendingMasks(blueprints: SectionBlueprint[]): void {
  blueprints.forEach((sec) => {
    sec.tasks.forEach((task) => {
      task.element.setAttribute("data-swarm-state", "pending");
    });
  });
}

/** Immediately restores 100% visibility on all elements and clears attributes */
export function clearAllSwarmMasks(): void {
  document.querySelectorAll<HTMLElement>("[data-swarm-state]").forEach((el) => {
    el.removeAttribute("data-swarm-state");
  });
  document.querySelectorAll<HTMLElement>("[data-swarm-queued]").forEach((el) => {
    el.removeAttribute("data-swarm-queued");
  });
}
