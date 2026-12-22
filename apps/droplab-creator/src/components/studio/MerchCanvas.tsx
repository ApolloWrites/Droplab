'use client';

import React from 'react';
import { ThemeMode } from './types';

interface MerchCanvasProps {
  theme: ThemeMode;
  imageUrl?: string | null;
  title: string;
  isDraft: boolean;
  isGenerating: boolean;
  productType: 'tshirt' | 'mug' | 'sticker';
  onProductTypeChange: (t: 'tshirt' | 'mug' | 'sticker') => void;
  productColor: string;
  onProductColorChange: (c: string) => void;
  artworkScale: number;
  onArtworkScaleChange: (s: number) => void;
  availableTemplates: any[];
  selectedTemplateId: string;
  onSelectTemplateId: (id: string) => void;
  selectedAreas: string[];
  onToggleArea: (area: string) => void;
  costAnalysis: any;
}

const PRODUCT_COLORS = [
  { name: 'Pure White', hex: '#f8fafc' },
  { name: 'Midnight', hex: '#1e293b' },
  { name: 'Crimson', hex: '#991b1b' },
  { name: 'Cobalt', hex: '#1d4ed8' },
  { name: 'Emerald', hex: '#047857' },
  { name: 'Sunshine', hex: '#eab308' },
];

export default function MerchCanvas({
  theme,
  imageUrl,
  title,
  isDraft,
  isGenerating,
  productType,
  onProductTypeChange,
  productColor,
  onProductColorChange,
  artworkScale,
  onArtworkScaleChange,
  availableTemplates,
  selectedTemplateId,
  selectedAreas,
  onToggleArea,
  costAnalysis,
}: MerchCanvasProps) {
  const currentTemplate = availableTemplates.find((t) => t.id === selectedTemplateId);
  const isDark = theme === 'dark';

  return (
    <div className="space-y-4">
      {/* Top Floating Mockup Toolbar */}
      <div
        className="p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--studio-surface)',
          borderColor: 'var(--studio-border)',
        }}
      >
        <div className="flex items-center gap-1.5">
          {([
            { id: 'tshirt', label: '👕 T-Shirt' },
            { id: 'mug', label: '☕ Mug' },
            { id: 'sticker', label: '🏷️ Sticker' },
          ] as const).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onProductTypeChange(item.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                productType === item.id
                  ? 'bg-amber-500 text-white border-amber-400 shadow-sm'
                  : 'border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:border-amber-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Color Swatches */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: 'var(--studio-text-muted)' }}>
            Base Color
          </span>
          <div className="flex items-center gap-1.5">
            {PRODUCT_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                title={c.name}
                aria-label={`Select color ${c.name}`}
                onClick={() => onProductColorChange(c.hex)}
                className={`w-6 h-6 rounded-lg border-2 transition-transform cursor-pointer ${
                  productColor === c.hex ? 'scale-115 border-indigo-500 ring-2 ring-indigo-400/40' : 'border-slate-300'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>

        {/* Artwork Scale Slider */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: 'var(--studio-text-muted)' }}>
            Print Size
          </span>
          <input
            type="range"
            min={55}
            max={100}
            value={artworkScale}
            onChange={(e) => onArtworkScaleChange(Number(e.target.value))}
            aria-label="Artwork print size"
            className="w-24 accent-amber-500 cursor-pointer"
          />
        </div>
      </div>

      {/* Central Mockup Canvas with Design Boundary */}
      <div
        className="relative h-[440px] rounded-3xl border overflow-hidden flex items-center justify-center"
        style={{
          backgroundColor: 'var(--studio-surface)',
          borderColor: 'var(--studio-border)',
          boxShadow: 'var(--studio-shadow)',
        }}
      >
        {/* Status Badge */}
        <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
          <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-600 border border-amber-400/30">
            POD Mockup Canvas
          </span>
          {isDraft && (
            <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-amber-500 text-white">
              Unsaved Draft
            </span>
          )}
        </div>

        {/* Product Silhouette + Design Boundary */}
        <div className="relative flex items-center justify-center w-full h-full">
          {productType === 'tshirt' && (
            <div className="relative w-[340px] h-[360px] flex items-center justify-center">
              <svg viewBox="0 0 360 380" className="w-full h-full drop-shadow-xl">
                <path
                  d="M115 28 C140 52, 220 52, 245 28 L335 82 L302 152 L266 132 L266 355 L94 355 L94 132 L58 152 L25 82 Z"
                  fill={productColor}
                  stroke={isDark ? '#475569' : '#cbd5e1'}
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path
                  d="M130 32 C152 60, 208 60, 230 32"
                  fill="none"
                  stroke={isDark ? '#334155' : '#94a3b8'}
                  strokeWidth="3"
                />
              </svg>
              {/* Print Design Boundary */}
              <div className="absolute top-[98px] w-[148px] h-[182px] border-2 border-dashed border-fuchsia-500/80 rounded-xl flex items-center justify-center p-2">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={title || 'Merch graphic'}
                    style={{ width: `${artworkScale}%`, height: `${artworkScale}%` }}
                    className="object-contain rounded-lg transition-all duration-150"
                  />
                ) : (
                  <span className="text-[10px] font-black uppercase text-center text-fuchsia-500/80 px-2">
                    Generate a draft to preview print
                  </span>
                )}
                <span className="absolute -bottom-3 px-2.5 py-0.5 rounded-full bg-fuchsia-600 text-white text-[9px] font-black uppercase tracking-wider shadow">
                  Design Boundary
                </span>
              </div>
            </div>
          )}

          {productType === 'mug' && (
            <div className="relative w-[320px] h-[300px] flex items-center justify-center">
              <svg viewBox="0 0 320 280" className="w-full h-full drop-shadow-xl">
                <path
                  d="M225 78 C280 78, 286 196, 225 196"
                  fill="none"
                  stroke={productColor}
                  strokeWidth="24"
                  strokeLinecap="round"
                />
                <rect
                  x="52"
                  y="44"
                  width="178"
                  height="200"
                  rx="22"
                  fill={productColor}
                  stroke={isDark ? '#475569' : '#cbd5e1'}
                  strokeWidth="3"
                />
              </svg>
              <div className="absolute left-[84px] top-[76px] w-[130px] h-[136px] border-2 border-dashed border-fuchsia-500/80 rounded-xl flex items-center justify-center p-2">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={title || 'Mug graphic'}
                    style={{ width: `${artworkScale}%`, height: `${artworkScale}%` }}
                    className="object-contain rounded-lg"
                  />
                ) : (
                  <span className="text-[10px] font-black uppercase text-center text-fuchsia-500/80">
                    Mug Wrap Zone
                  </span>
                )}
              </div>
            </div>
          )}

          {productType === 'sticker' && (
            <div className="relative w-72 h-72 rounded-[2.5rem] border-4 border-dashed border-fuchsia-500/70 bg-white/95 shadow-2xl flex items-center justify-center p-5">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={title || 'Sticker graphic'}
                  style={{ width: `${artworkScale}%`, height: `${artworkScale}%` }}
                  className="object-contain rounded-2xl drop-shadow-lg"
                />
              ) : (
                <span className="text-xs font-black uppercase text-fuchsia-500">Die-Cut Sticker Area</span>
              )}
              <span className="absolute -bottom-3 px-3 py-0.5 rounded-full bg-fuchsia-600 text-white text-[9px] font-black uppercase tracking-wider">
                Die-Cut Safe Margin
              </span>
            </div>
          )}
        </div>

        {/* Floating "The Business Eye" Cost Widget */}
        <div className="hidden sm:block absolute bottom-4 right-4 z-20 w-56 p-3.5 rounded-2xl bg-slate-900/95 text-white border border-slate-700 shadow-xl backdrop-blur-md">
          <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
            👁️ The Business Eye
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-[11px] text-slate-300">Base Cost</span>
            <span className="text-xl font-black text-amber-400">
              ${costAnalysis?.final_base_cost ?? currentTemplate?.base_cost ?? '12.50'}
            </span>
          </div>
          {currentTemplate?.vendors && (
            <div className="mt-1.5 text-[10px] text-sky-300 font-semibold truncate">
              Vendors: {currentTemplate.vendors.join(' & ')}
            </div>
          )}
          {costAnalysis?.premium_notes?.length > 0 && (
            <div className="mt-1.5 text-[10px] text-amber-300 font-bold">
              ⚠️ {costAnalysis.premium_notes[0]}
            </div>
          )}
        </div>

        {/* Loading Overlay */}
        {isGenerating && (
          <div className="absolute inset-0 z-30 backdrop-blur-md bg-slate-950/55 flex flex-col items-center justify-center text-white">
            <div className="w-11 h-11 rounded-2xl border-4 border-amber-400 border-t-transparent animate-spin mb-3" />
            <p className="font-black text-sm">Generating Merch Artwork...</p>
          </div>
        )}
      </div>

      {/* Print Placement Zones */}
      {currentTemplate?.areas && (
        <div
          className="p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--studio-surface)',
            borderColor: 'var(--studio-border)',
          }}
        >
          <span className="text-[11px] font-black uppercase tracking-widest pl-2" style={{ color: 'var(--studio-text-muted)' }}>
            Print Zones
          </span>
          <div className="flex flex-wrap gap-1.5">
            {currentTemplate.areas.map((area: string) => {
              const active = selectedAreas.includes(area);
              return (
                <button
                  key={area}
                  type="button"
                  onClick={() => onToggleArea(area)}
                  className={`px-3 py-1 rounded-full text-[11px] font-black uppercase transition-all cursor-pointer border ${
                    active
                      ? 'bg-slate-900 text-white border-slate-800'
                      : 'border-[var(--studio-border)] text-[var(--studio-text-muted)]'
                  }`}
                >
                  {area}
                  {currentTemplate.premium_areas?.[area] ? ` (×${currentTemplate.premium_areas[area]})` : ''}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
