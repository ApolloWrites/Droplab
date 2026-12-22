'use client';

import React from 'react';

interface BrandWorldCanvasProps {
  kind: 'brand' | 'world';
  name: string;
  description: string;
  imageUrl?: string | null;
  loreSummary?: string;
  onLoreChange?: (val: string) => void;
  isDraft: boolean;
  isGeneratingArt: boolean;
  isDraftingLore?: boolean;
  onDraftLore?: () => void;
}

export default function BrandWorldCanvas({
  kind,
  name,
  description,
  imageUrl,
  loreSummary = '',
  onLoreChange,
  isDraft,
  isGeneratingArt,
  isDraftingLore = false,
  onDraftLore,
}: BrandWorldCanvasProps) {
  const isWorld = kind === 'world';

  return (
    <div className="space-y-4">
      <div
        className="rounded-3xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--studio-surface)',
          borderColor: 'var(--studio-border)',
          boxShadow: 'var(--studio-shadow)',
        }}
      >
        {/* Visual Concept Banner / Logo Stage */}
        <div
          className="relative h-72 flex items-center justify-center overflow-hidden border-b"
          style={{
            backgroundColor: 'var(--studio-surface-muted)',
            borderColor: 'var(--studio-border)',
          }}
        >
          <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border ${
                isWorld
                  ? 'bg-emerald-500/15 text-emerald-600 border-emerald-400/30'
                  : 'bg-blue-500/15 text-blue-600 border-blue-400/30'
              }`}
            >
              {isWorld ? '🌎 World Concept Stage' : '✨ Brand Emblem Stage'}
            </span>
            {isDraft && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-amber-500 text-white">
                Unsaved Draft
              </span>
            )}
          </div>

          {imageUrl ? (
            <img
              src={imageUrl}
              alt={name || kind}
              className={
                isWorld
                  ? 'w-full h-full object-cover'
                  : 'h-56 w-56 object-contain rounded-3xl shadow-xl border-4 border-white bg-white'
              }
            />
          ) : (
            <div className="text-center px-8 max-w-md space-y-2">
              <div className="text-4xl">{isWorld ? '🌎' : '✨'}</div>
              <h3 className="text-lg font-black">{name || (isWorld ? 'New World Universe' : 'New Brand Identity')}</h3>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--studio-text-muted)' }}>
                Use the AI Co-Pilot panel on the right to draft {isWorld ? 'world concept cover art' : 'a brand logo emblem'} — or save right away with text and add art later.
              </p>
            </div>
          )}

          {isGeneratingArt && (
            <div className="absolute inset-0 z-30 backdrop-blur-md bg-slate-950/55 flex flex-col items-center justify-center text-white">
              <div className="w-11 h-11 rounded-2xl border-4 border-emerald-400 border-t-transparent animate-spin mb-3" />
              <p className="font-black text-sm">Drafting {isWorld ? 'World Concept Art' : 'Brand Logo'}...</p>
            </div>
          )}
        </div>

        {/* Lore / Style Details Body */}
        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-2xl font-black tracking-tight">{name || (isWorld ? 'Untitled World' : 'Untitled Brand')}</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--studio-text-muted)' }}>
                {description || 'Add a mission or overview in the inspector on the right.'}
              </p>
            </div>

            {isWorld && onDraftLore && (
              <button
                type="button"
                onClick={onDraftLore}
                disabled={isDraftingLore || !name.trim()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider disabled:opacity-45 cursor-pointer"
              >
                {isDraftingLore ? 'Forging Lore...' : '✨ Draft World Lore'}
              </button>
            )}
          </div>

          {isWorld && onLoreChange && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-wider" style={{ color: 'var(--studio-text-muted)' }}>
                World Lore &amp; Rules (Editable Before Saving)
              </label>
              <textarea
                rows={6}
                value={loreSummary}
                onChange={(e) => onLoreChange(e.target.value)}
                placeholder="Click 'Draft World Lore' to let Gemini generate a 5-point universe bible, or write your own rules here..."
                className="w-full p-4 rounded-2xl border text-xs leading-relaxed outline-none focus:border-emerald-500"
                style={{
                  backgroundColor: 'var(--studio-surface-muted)',
                  borderColor: 'var(--studio-border)',
                  color: 'var(--studio-text)',
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
