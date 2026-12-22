'use client';

import React from 'react';
import { StudioMode } from './types';

interface AICopilotPanelProps {
  mode: StudioMode;
  // Metadata
  titleLabel: string;
  titleValue: string;
  onTitleChange: (val: string) => void;
  titlePlaceholder: string;
  descLabel: string;
  descValue: string;
  onDescChange: (val: string) => void;
  descPlaceholder: string;
  // Optional parent linkage (Standalone by default)
  parentOptions?: { id: string; label: string }[];
  parentLabel?: string;
  parentValue?: string;
  onParentChange?: (val: string) => void;
  // Extra mode-specific controls (e.g. Story prose draft, World lore draft, Merch template selector)
  extraControls?: React.ReactNode;
  // Visual generation & refinement
  hasActiveImage: boolean;
  refineInput: string;
  onRefineInputChange: (val: string) => void;
  isGenerating: boolean;
  generationError: string | null;
  onGenerateFresh: () => void;
  onRefineCurrent: (instructionOverride?: string) => void;
}

const MODE_CHIPS: Record<StudioMode, string[]> = {
  character: [
    'Brighter vibrant colors',
    'Cute cartoon sticker style',
    'Dynamic heroic pose',
    'Add cool accessories',
    'Clean solid background',
  ],
  merch: [
    'Bold streetwear graphic',
    'Clean die-cut sticker look',
    'Vintage distressed ink',
    'High-contrast neon pop',
    'Minimalist emblem',
  ],
  story: [
    'Magical storybook watercolor',
    'Warm sunset lighting',
    'Playful Pixar-style 2D art',
    'More expressive faces',
    'Cozy starry night vibe',
  ],
  brand: [
    'Clean vector mascot logo',
    'Bubbly modern icon badge',
    'Bold esports crest',
    'Minimal flat emblem',
  ],
  world: [
    'Epic floating islands vista',
    'Vibrant fantasy concept art',
    'Cozy whimsical village map',
    'Sci-fi neon skyline',
  ],
  radar: [],
};

export default function AICopilotPanel({
  mode,
  titleLabel,
  titleValue,
  onTitleChange,
  titlePlaceholder,
  descLabel,
  descValue,
  onDescChange,
  descPlaceholder,
  parentOptions,
  parentLabel,
  parentValue,
  onParentChange,
  extraControls,
  hasActiveImage,
  refineInput,
  onRefineInputChange,
  isGenerating,
  generationError,
  onGenerateFresh,
  onRefineCurrent,
}: AICopilotPanelProps) {
  const chips = MODE_CHIPS[mode] || [];

  return (
    <div className="space-y-5">
      {/* Section 1: Details / Prompt */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black uppercase tracking-widest" style={{ color: 'var(--studio-text-muted)' }}>
            Creation Details
          </h3>
          <span className="text-[10px] font-bold text-indigo-500 uppercase">Step 1</span>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-bold block" style={{ color: 'var(--studio-text-muted)' }}>
            {titleLabel}
          </label>
          <input
            type="text"
            value={titleValue}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder={titlePlaceholder}
            className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold outline-none focus:border-indigo-500 transition-colors"
            style={{
              backgroundColor: 'var(--studio-surface-muted)',
              borderColor: 'var(--studio-border)',
              color: 'var(--studio-text)',
            }}
          />
        </div>

        {parentOptions && parentLabel && onParentChange && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold block" style={{ color: 'var(--studio-text-muted)' }}>
              {parentLabel}
            </label>
            <select
              value={parentValue || ''}
              onChange={(e) => onParentChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold outline-none focus:border-indigo-500 transition-colors"
              style={{
                backgroundColor: 'var(--studio-surface-muted)',
                borderColor: 'var(--studio-border)',
                color: 'var(--studio-text)',
              }}
            >
              <option value="">Standalone (No Parent Required)</option>
              {parentOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-[11px] font-bold block" style={{ color: 'var(--studio-text-muted)' }}>
            {descLabel}
          </label>
          <textarea
            rows={4}
            value={descValue}
            onChange={(e) => onDescChange(e.target.value)}
            placeholder={descPlaceholder}
            className="w-full px-3.5 py-2.5 rounded-xl border text-xs leading-relaxed outline-none focus:border-indigo-500 transition-colors resize-none"
            style={{
              backgroundColor: 'var(--studio-surface-muted)',
              borderColor: 'var(--studio-border)',
              color: 'var(--studio-text)',
            }}
          />
        </div>
      </div>

      {/* Mode-specific controls (e.g. Merch templates, Story prose drafting, World lore) */}
      {extraControls && (
        <div className="pt-4 border-t" style={{ borderColor: 'var(--studio-border)' }}>
          {extraControls}
        </div>
      )}

      {/* Section 2: AI Art Co-Pilot & Fine-Tuning */}
      <div
        className="p-4 rounded-2xl border space-y-3.5"
        style={{
          backgroundColor: 'var(--studio-surface-muted)',
          borderColor: 'var(--studio-border)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-base">✨</span>
            <h4 className="text-xs font-black uppercase tracking-wider">AI Art Co-Pilot</h4>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600">
            Draft First
          </span>
        </div>

        <p className="text-[11px] leading-relaxed" style={{ color: 'var(--studio-text-muted)' }}>
          Generate a draft and fine-tune it here before saving. Scrapped drafts never clutter your tree.
        </p>

        {/* Fresh Generate Button */}
        <button
          type="button"
          onClick={onGenerateFresh}
          disabled={isGenerating || (!descValue.trim() && !titleValue.trim())}
          className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-black text-xs uppercase tracking-wider shadow-sm transition-all disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
        >
          {isGenerating
            ? 'Creating Artwork...'
            : hasActiveImage
            ? '🔄 Regenerate From Scratch'
            : '🎨 Generate First Draft'}
        </button>

        {/* Image-to-Image Fine-Tuning Section (shown when an image is on canvas) */}
        {hasActiveImage && (
          <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--studio-border)' }}>
            <label className="text-[11px] font-black uppercase tracking-wider block text-indigo-500">
              Fine-Tune Current Image
            </label>

            {/* Quick-tweak chips */}
            {chips.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {chips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => onRefineCurrent(chip)}
                    className="px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all hover:border-indigo-500 hover:text-indigo-500 disabled:opacity-40 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--studio-surface)',
                      borderColor: 'var(--studio-border)',
                      color: 'var(--studio-text-muted)',
                    }}
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={refineInput}
                onChange={(e) => onRefineInputChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && refineInput.trim() && !isGenerating) {
                    onRefineCurrent();
                  }
                }}
                placeholder="e.g. Make the headband red, bigger eyes..."
                className="flex-1 px-3 py-2 rounded-xl border text-xs outline-none focus:border-indigo-500"
                style={{
                  backgroundColor: 'var(--studio-surface)',
                  borderColor: 'var(--studio-border)',
                  color: 'var(--studio-text)',
                }}
              />
              <button
                type="button"
                disabled={isGenerating || !refineInput.trim()}
                onClick={() => onRefineCurrent()}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-wider disabled:opacity-40 cursor-pointer shrink-0"
              >
                Refine
              </button>
            </div>
          </div>
        )}

        {generationError && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 text-[11px] break-words">
            <strong className="block mb-0.5">Generation Notice</strong>
            {generationError.split('\n')[0]}
          </div>
        )}
      </div>
    </div>
  );
}
