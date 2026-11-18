'use client'

import React, { Suspense, lazy } from 'react'
const Spline = lazy(() => import('@splinetool/react-spline'))

export interface SplineSceneProps {
  scene: string
  className?: string
  onLoad?: (splineApp: any) => void
}

export function SplineScene({ scene, className, onLoad }: SplineSceneProps) {
  return (
    <Suspense
      fallback={
        <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[#050507]">
          <span className="w-8 h-8 rounded-none border-2 border-amber-400 border-t-transparent animate-spin" />
          <span className="text-[10px] font-mono uppercase tracking-widest text-amber-300/80">
            Loading 3D Core...
          </span>
        </div>
      }
    >
      <Spline
        scene={scene}
        className={className}
        onLoad={onLoad}
      />
    </Suspense>
  )
}
