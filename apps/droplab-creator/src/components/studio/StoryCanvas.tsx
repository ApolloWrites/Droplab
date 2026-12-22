'use client';

import React from 'react';
import { StoryPage } from './types';

interface StoryCanvasProps {
  bookTitle: string;
  page: StoryPage;
  pageIndex: number;
  totalPages: number;
  onUpdatePage: (patch: Partial<StoryPage>) => void;
  isDraftingProse: boolean;
  isGeneratingArt: boolean;
  onDraftProse: () => void;
  onGeneratePageArt: () => void;
}

export default function StoryCanvas({
  bookTitle,
  page,
  pageIndex,
  totalPages,
  onUpdatePage,
  isDraftingProse,
  isGeneratingArt,
  onDraftProse,
  onGeneratePageArt,
}: StoryCanvasProps) {
  const displayImg = page.draftDataUrl || page.illustration_url;

  return (
    <div className="space-y-4">
      {/* Top Book Spread Toolbar */}
      <div
        className="p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--studio-surface)',
          borderColor: 'var(--studio-border)',
        }}
      >
        <div className="flex items-center gap-2.5 pl-1">
          <span className="px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-600 text-[10px] font-black uppercase tracking-wider">
            Spread {pageIndex + 1} of {totalPages}
          </span>
          <span className="text-xs font-bold truncate" style={{ color: 'var(--studio-text-muted)' }}>
            {bookTitle || 'Untitled Storybook'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDraftProse}
            disabled={isDraftingProse}
            className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs uppercase tracking-wider disabled:opacity-45 cursor-pointer"
          >
            {isDraftingProse ? 'Writing...' : '✍️ Draft Story Text'}
          </button>
          <button
            type="button"
            onClick={onGeneratePageArt}
            disabled={isGeneratingArt}
            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-wider disabled:opacity-45 cursor-pointer"
          >
            {isGeneratingArt ? 'Illustrating...' : '🎨 Illustrate Page'}
          </button>
        </div>
      </div>

      {/* Two-Page Open Book Spread (Story Spark style) */}
      <div
        className="grid grid-cols-1 md:grid-cols-2 rounded-3xl overflow-hidden border min-h-[450px]"
        style={{
          backgroundColor: 'var(--studio-surface)',
          borderColor: 'var(--studio-border)',
          boxShadow: 'var(--studio-shadow)',
        }}
      >
        {/* Left Page: Editable Storybook Prose */}
        <div
          className="p-7 flex flex-col justify-between border-b md:border-b-0 md:border-r"
          style={{ borderColor: 'var(--studio-border)' }}
        >
          <div className="space-y-4 flex-1 flex flex-col">
            <input
              type="text"
              value={page.title}
              onChange={(e) => onUpdatePage({ title: e.target.value })}
              placeholder={`Page ${pageIndex + 1} Title`}
              className="w-full text-xl font-black tracking-tight bg-transparent outline-none border-b pb-2 focus:border-indigo-500"
              style={{ borderColor: 'var(--studio-border)', color: 'var(--studio-text)' }}
            />
            <textarea
              value={page.text}
              onChange={(e) => onUpdatePage({ text: e.target.value })}
              placeholder="Write your page here, or click 'Draft Story Text' to let Claude draft this spread..."
              className="flex-1 w-full bg-transparent outline-none resize-none text-base leading-relaxed font-serif min-h-[280px]"
              style={{ color: 'var(--studio-text)' }}
            />
          </div>
          <div className="pt-3 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--studio-text-subtle)' }}>
            <span>Left Page • Text</span>
            <span>{page.text.trim() ? `${page.text.trim().split(/\s+/).length} words` : '0 words'}</span>
          </div>
        </div>

        {/* Right Page: Live AI Illustration */}
        <div className="relative p-6 flex flex-col items-center justify-center" style={{ backgroundColor: 'var(--studio-surface-muted)' }}>
          {displayImg ? (
            <div className="w-full h-full flex items-center justify-center relative">
              <img
                src={displayImg}
                alt={page.title || 'Page illustration'}
                className="w-full max-h-[380px] object-cover rounded-2xl shadow-lg border-4 border-white/80"
              />
              {page.draftDataUrl && (
                <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-amber-500 text-white text-[10px] font-black uppercase shadow">
                  Draft Illustration
                </span>
              )}
            </div>
          ) : (
            <div className="text-center max-w-xs space-y-2 py-12">
              <div className="text-4xl">🎨</div>
              <h4 className="font-black text-sm">Illustration Page</h4>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--studio-text-muted)' }}>
                Click <strong>Illustrate Page</strong> above or use the AI Co-Pilot panel on the right to draft and refine artwork for this spread.
              </p>
            </div>
          )}

          {isGeneratingArt && (
            <div className="absolute inset-0 backdrop-blur-md bg-slate-950/55 flex flex-col items-center justify-center text-white">
              <div className="w-11 h-11 rounded-2xl border-4 border-sky-400 border-t-transparent animate-spin mb-3" />
              <p className="font-black text-sm">Painting Book Illustration...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
