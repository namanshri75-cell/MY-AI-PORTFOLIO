'use client'

import React, { useState, useEffect, useRef } from 'react'
import { SplineScene } from "@/components/ui/splite"
import { Card } from "@/components/ui/card"
import { Spotlight } from "@/components/ui/spotlight"
import { ZoomIn, ZoomOut, RotateCcw } from "lucide-react"
import { getDevicePerfProfile, useElementVisibility } from "@/src/utils/devicePerf"
import GlowCursor from "@/components/ui/glow-cursor"

export interface SplineSceneBasicProps {
  className?: string
  scene?: string
}

export function SplineSceneBasic({
  className = "w-full h-[500px]",
  scene = "https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode",
}: SplineSceneBasicProps) {
  const perf = getDevicePerfProfile()
  const [fps, setFps] = useState(perf.tier === "low" ? 30 : 60)
  const [objectCount, setObjectCount] = useState<number>(38)
  const [zoom, setZoom] = useState(1)
  const containerRef = useRef<HTMLDivElement>(null)
  const splineAppRef = useRef<any>(null)
  const isVisible = useElementVisibility(containerRef, "200px")

  // Pause/resume Spline 3D runtime cleanly when scrolled off-screen or backgrounded
  useEffect(() => {
    const app = splineAppRef.current
    if (!app) return
    try {
      if (isVisible) {
        app.play?.()
      } else {
        app.stop?.()
      }
    } catch {
      // ignore if runtime doesn't expose play/stop
    }
  }, [isVisible])

  // Real-time FPS measurement loop — ONLY runs when visible to avoid background CPU waste
  useEffect(() => {
    if (!isVisible) return

    let frameCount = 0
    let lastTime = performance.now()
    let animationFrameId: number

    const measureFps = (now: number) => {
      frameCount++
      const delta = now - lastTime
      if (delta >= 1000) {
        const currentFps = Math.round((frameCount * 1000) / delta)
        setFps(currentFps)
        frameCount = 0
        lastTime = now
      }
      animationFrameId = requestAnimationFrame(measureFps)
    }

    animationFrameId = requestAnimationFrame(measureFps)
    return () => cancelAnimationFrame(animationFrameId)
  }, [isVisible])

  // Dynamic 3D object detection + adaptive DPR cap for Spline WebGL renderer
  const handleSplineLoad = (app: any) => {
    splineAppRef.current = app
    try {
      // Apply adaptive pixel ratio if Spline exposes its Three.js renderer
      if (app?._renderer?.setPixelRatio) {
        app._renderer.setPixelRatio(perf.maxDpr)
      }
      if (!isVisible) {
        app.stop?.()
      }
      if (app && typeof app.getAllObjects === 'function') {
        const objs = app.getAllObjects()
        if (objs && objs.length > 0) {
          setObjectCount(objs.length)
          return
        }
      }
      if (app?._scene?.children && app._scene.children.length > 0) {
        setObjectCount(app._scene.children.length)
        return
      }
      setObjectCount(38)
    } catch {
      setObjectCount(38)
    }
  }

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(2.4, +(prev + 0.15).toFixed(2)))
  }

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(0.6, +(prev - 0.15).toFixed(2)))
  }

  const handleResetZoom = () => {
    setZoom(1)
  }

  return (
    <Card className={`bg-[#050507] relative overflow-hidden border border-amber-500/25 rounded-none ${className}`}>
      <Spotlight
        className="-top-40 left-0 md:left-60 md:-top-20"
        fill="#fbbf24"
      />

      {/* Floating 'Performance' overlay using the bespoke-pill class */}
      <div className="absolute top-3.5 left-3.5 sm:top-4 sm:left-4 z-30 pointer-events-none select-none">
        <div className="bespoke-pill px-3 py-1.5 rounded-none flex items-center gap-2 backdrop-blur-md bg-black/85 border border-amber-500/30 text-neutral-200 shadow-xl">
          <span className={`w-1.5 h-1.5 rounded-none ${isVisible ? 'bg-amber-400 animate-pulse' : 'bg-neutral-500'}`} />
          <span className="text-amber-300 font-semibold uppercase tracking-wider text-[10px]">
            {isVisible ? 'Active 3D' : 'Paused'}
          </span>
          <span className="text-neutral-600">•</span>
          <span className="text-neutral-200 font-mono tabular-nums text-[10.5px]">{fps} FPS</span>
          <span className="text-neutral-600">•</span>
          <span className="text-neutral-200 font-mono tabular-nums text-[10.5px]">{objectCount} Objects</span>
        </div>
      </div>

      {/* Floating Zoom in and Zoom out Controls */}
      <div className="absolute bottom-3.5 right-3.5 sm:bottom-4 sm:right-4 z-30 flex items-center gap-1 p-1 sm:p-1.5 rounded-none bg-black/85 border border-amber-500/30 backdrop-blur-md shadow-2xl">
        <button
          type="button"
          onClick={handleZoomOut}
          disabled={zoom <= 0.6}
          title="Zoom Out"
          aria-label="Zoom Out"
          className="w-7 h-7 sm:w-8 sm:h-8 rounded-none flex items-center justify-center text-neutral-300 hover:text-amber-300 hover:bg-white/10 active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
        >
          <ZoomOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>

        <button
          type="button"
          onClick={handleResetZoom}
          title="Reset Zoom (100%)"
          aria-label="Reset Zoom"
          className="px-2 h-7 sm:h-8 rounded-none flex items-center justify-center text-[10.5px] sm:text-[11px] font-mono tabular-nums text-amber-300 hover:bg-white/10 active:scale-95 transition-all cursor-pointer font-semibold"
        >
          {Math.round(zoom * 100)}%
        </button>

        <button
          type="button"
          onClick={handleZoomIn}
          disabled={zoom >= 2.4}
          title="Zoom In"
          aria-label="Zoom In"
          className="w-7 h-7 sm:w-8 sm:h-8 rounded-none flex items-center justify-center text-neutral-300 hover:text-amber-300 hover:bg-white/10 active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>
      </div>

      {/* Full-bleed Spline 3D Scene with Interactive WebGL2 GlowCursor */}
      <div
        ref={containerRef}
        className="w-full h-full relative overflow-hidden flex items-center justify-center"
      >
        <GlowCursor
          color="#fbbf24"
          secondaryColor="#d97706"
          intensity={1.3}
          trailWidth={3}
          linger={1.4}
          glow={1.2}
          hotspot={0.85}
          clickBurst
          theme="dark"
          quality={perf.tier === "low" ? "low" : perf.tier === "balanced" ? "medium" : "high"}
          maxDevicePixelRatio={perf.canvasDprCap}
          enabled={isVisible}
          canvasZIndex={20}
          className="w-full h-full"
        >
          <div
            className="w-full h-full relative transition-transform duration-200 ease-out origin-center cursor-grab active:cursor-grabbing"
            style={{ transform: `scale(${zoom})` }}
          >
            <SplineScene
              scene={scene}
              className="w-full h-full"
              onLoad={handleSplineLoad}
            />
          </div>
        </GlowCursor>
      </div>
    </Card>
  )
}

export default SplineSceneBasic
