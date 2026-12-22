'use client';

import React, { useState } from 'react';

export type CharacterPose = 'idle' | 'heroic' | 'stealth' | 'victory' | 'flying';

interface CharacterViewerProps {
  imageUrl?: string | null;
  pose?: CharacterPose;
  characterName?: string;
  isDraft?: boolean;
  isLoading?: boolean;
  loadingMessage?: string;
  theme?: 'light' | 'dark';
  compact?: boolean;
}

const POSE_LABELS: Record<CharacterPose, string> = {
  idle: 'Idle',
  heroic: 'Heroic',
  stealth: 'Stealth',
  victory: 'Victory',
  flying: 'Flying',
};

export default function CharacterViewer({
  imageUrl,
  pose = 'idle',
  characterName,
  isDraft = false,
  isLoading = false,
  loadingMessage = 'Generating artwork with Gemini...',
  theme = 'light',
  compact = false,
}: CharacterViewerProps) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -py * 12, y: px * 14 });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  const poseAnimClass = `anim-pose-${pose} ${!isPlaying ? 'anim-paused' : ''}`;
  const isDark = theme === 'dark';

  const stageBgClass =
    pose === 'stealth'
      ? isDark
        ? 'from-slate-950 via-slate-900 to-indigo-950'
        : 'from-slate-800 via-slate-900 to-indigo-950'
      : pose === 'heroic'
      ? isDark
        ? 'from-indigo-950 via-slate-900 to-violet-950'
        : 'from-indigo-100 via-white to-amber-50'
      : pose === 'victory'
      ? isDark
        ? 'from-violet-950 via-slate-900 to-emerald-950'
        : 'from-violet-100 via-white to-emerald-50'
      : pose === 'flying'
      ? isDark
        ? 'from-sky-950 via-slate-900 to-indigo-950'
        : 'from-sky-100 via-white to-indigo-50'
      : isDark
      ? 'from-slate-900 via-[#121a2f] to-indigo-950'
      : 'from-indigo-50/80 via-white to-sky-50/80';

  const stageHeight = compact ? 'h-[360px]' : 'h-[470px]';

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`w-full ${stageHeight} rounded-3xl overflow-hidden relative border transition-all duration-500 bg-gradient-to-br ${stageBgClass} select-none flex items-center justify-center`}
      style={{
        borderColor: 'var(--studio-border)',
        boxShadow: 'var(--studio-shadow)',
        perspective: '1000px',
      }}
    >
      {/* Top-Left Badges */}
      <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2">
        <span
          className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider backdrop-blur-md border ${
            isDark || pose === 'stealth'
              ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/30'
              : 'bg-white/85 text-indigo-700 border-indigo-200 shadow-sm'
          }`}
        >
          2D Animated Stage{characterName ? ` • ${characterName}` : ''}
        </span>
        <span
          className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-md border ${
            isDark || pose === 'stealth'
              ? 'bg-white/10 text-slate-200 border-white/15'
              : 'bg-white/80 text-slate-600 border-slate-200'
          }`}
        >
          Pose: {POSE_LABELS[pose]}
        </span>
        {isDraft && (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500 text-white shadow-sm">
            Unsaved Draft
          </span>
        )}
      </div>

      {/* Top-Right Play/Pause Toggle */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setIsPlaying((prev) => !prev)}
          aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
          className={`px-3 py-1.5 rounded-full text-[11px] font-bold backdrop-blur-md border transition-all cursor-pointer ${
            isDark || pose === 'stealth'
              ? 'bg-white/10 hover:bg-white/20 text-white border-white/15'
              : 'bg-white/90 hover:bg-white text-slate-700 border-slate-200 shadow-sm'
          }`}
        >
          {isPlaying ? '⏸ Pause' : '▶ Play'}
        </button>
      </div>

      {/* Pose Atmospheric Effects */}
      {pose === 'heroic' && (
        <div
          className="pointer-events-none absolute w-80 h-80 rounded-full blur-3xl opacity-45"
          style={{
            background: 'radial-gradient(circle, rgba(245,158,11,0.55) 0%, rgba(99,102,241,0.35) 55%, transparent 75%)',
          }}
        />
      )}

      {pose === 'stealth' && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: 'radial-gradient(circle at center, transparent 35%, rgba(2,6,23,0.75) 100%)',
          }}
        />
      )}

      {pose === 'flying' && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {[18, 36, 56, 74, 86].map((topPct, idx) => (
            <div
              key={topPct}
              className={`dl-speed-line absolute h-[2px] rounded-full ${
                isDark ? 'bg-sky-300/40' : 'bg-sky-500/35'
              } ${!isPlaying ? 'anim-paused' : ''}`}
              style={{
                top: `${topPct}%`,
                width: `${90 + idx * 24}px`,
                animationDelay: `${idx * 0.22}s`,
              }}
            />
          ))}
        </div>
      )}

      {pose === 'victory' && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {[
            { top: '18%', left: '20%', delay: '0s', color: '#f59e0b' },
            { top: '24%', left: '78%', delay: '0.35s', color: '#8b5cf6' },
            { top: '68%', left: '16%', delay: '0.6s', color: '#10b981' },
            { top: '64%', left: '82%', delay: '0.2s', color: '#3b82f6' },
            { top: '15%', left: '52%', delay: '0.5s', color: '#ec4899' },
          ].map((sp, i) => (
            <div
              key={i}
              className={`dl-sparkle absolute w-3.5 h-3.5 rounded-sm ${!isPlaying ? 'anim-paused' : ''}`}
              style={{
                top: sp.top,
                left: sp.left,
                backgroundColor: sp.color,
                animationDelay: sp.delay,
              }}
            />
          ))}
        </div>
      )}

      {/* Ground Shadow Pedestal */}
      {imageUrl && (
        <div
          className="pointer-events-none absolute bottom-10 w-56 h-7 rounded-full blur-md transition-all duration-300"
          style={{
            background:
              isDark || pose === 'stealth'
                ? 'radial-gradient(ellipse at center, rgba(99,102,241,0.45), transparent 72%)'
                : 'radial-gradient(ellipse at center, rgba(15,23,42,0.22), transparent 72%)',
            transform: pose === 'flying' ? 'scale(0.65)' : pose === 'victory' ? 'scale(0.8)' : 'scale(1)',
          }}
        />
      )}

      {/* Main 2D Animated Character Card */}
      {imageUrl ? (
        <div
          className="relative z-10 transition-transform duration-150 ease-out"
          style={{
            transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
            transformStyle: 'preserve-3d',
          }}
        >
          <div className={poseAnimClass}>
            <div
              className={`relative rounded-[2rem] overflow-hidden border-4 shadow-2xl ${
                compact ? 'w-56 h-56' : 'w-72 h-72 sm:w-80 sm:h-80'
              } ${
                isDark || pose === 'stealth'
                  ? 'border-white/15 bg-slate-900'
                  : 'border-white bg-white'
              }`}
            >
              <img
                src={imageUrl}
                alt={characterName || 'Character preview'}
                className="w-full h-full object-cover"
                draggable={false}
              />
              {/* Subtle holographic sheen */}
              <div
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  background: `linear-gradient(${120 + tilt.y * 4}deg, rgba(255,255,255,0.65) 0%, transparent 45%, rgba(99,102,241,0.25) 100%)`,
                }}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex flex-col items-center justify-center text-center px-8 max-w-md">
          <div
            className="w-20 h-20 rounded-3xl flex items-center justify-center text-3xl mb-4 border"
            style={{
              backgroundColor: 'var(--studio-accent-soft)',
              borderColor: 'var(--studio-border)',
            }}
          >
            ✨
          </div>
          <h3 className="text-xl font-black tracking-tight mb-2" style={{ color: 'var(--studio-text)' }}>
            Ready for Your First Draft
          </h3>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--studio-text-muted)' }}>
            Describe your character in the AI Co-Pilot panel on the right and click{' '}
            <strong>Generate Draft</strong>. Fine-tune it as many times as you want before saving to your Universe Tree.
          </p>
        </div>
      )}

      {/* Loading Shimmer Overlay */}
      {isLoading && (
        <div className="absolute inset-0 z-30 backdrop-blur-md bg-slate-950/55 flex flex-col items-center justify-center text-white p-6 text-center">
          <div className="w-12 h-12 rounded-2xl border-4 border-indigo-400 border-t-transparent animate-spin mb-4" />
          <p className="font-black text-base tracking-tight">{loadingMessage}</p>
          <p className="text-xs text-slate-300 mt-1">Nothing is saved to your tree until you click Approve &amp; Save</p>
        </div>
      )}

      {/* Bottom Interactive Hint */}
      {imageUrl && !isLoading && (
        <div className="absolute bottom-4 left-4 z-20 pointer-events-none">
          <span
            className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold backdrop-blur-sm border ${
              isDark || pose === 'stealth'
                ? 'bg-white/10 text-slate-300 border-white/10'
                : 'bg-white/85 text-slate-500 border-slate-200'
            }`}
          >
            Move cursor for 2.5D tilt • Switch poses below
          </span>
        </div>
      )}
    </div>
  );
}
