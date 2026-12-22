'use client';

import React, { useState } from 'react';
import CharacterViewer, { CharacterPose } from '@/components/CharacterViewer';
import { CHARACTER_POSES, CreatorUser, ThemeMode } from './types';

interface CharacterCanvasProps {
  theme: ThemeMode;
  imageUrl?: string | null;
  characterName: string;
  pose: CharacterPose;
  onPoseChange: (pose: CharacterPose) => void;
  isDraft: boolean;
  isGenerating: boolean;
  loadingMessage?: string;
  savedCharacterId?: number | null;
  currentUser: CreatorUser;
  onTreeRefresh: () => void;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export default function CharacterCanvas({
  theme,
  imageUrl,
  characterName,
  pose,
  onPoseChange,
  isDraft,
  isGenerating,
  loadingMessage,
  savedCharacterId,
  currentUser,
  onTreeRefresh,
}: CharacterCanvasProps) {
  const [outfitPrompt, setOutfitPrompt] = useState('');
  const [isGeneratingOutfit, setIsGeneratingOutfit] = useState(false);
  const [previewOutfit, setPreviewOutfit] = useState<any>(null);
  const [snapshotPrompt, setSnapshotPrompt] = useState('');
  const [isTakingSnapshot, setIsTakingSnapshot] = useState(false);
  const [snapshotResult, setSnapshotResult] = useState<any>(null);

  const handlePreviewOutfit = async () => {
    if (!savedCharacterId || !outfitPrompt.trim()) return;
    setIsGeneratingOutfit(true);
    try {
      const resp = await fetch(`${API_URL}/characters/preview-outfit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          character_id: savedCharacterId,
          prompt: outfitPrompt,
          user_id: currentUser.id,
          org_id: currentUser.org_id,
        }),
      });
      if (resp.ok) {
        setPreviewOutfit(await resp.json());
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsGeneratingOutfit(false);
    }
  };

  const handleApproveOutfit = async () => {
    if (!previewOutfit?.id) return;
    try {
      await fetch(`${API_URL}/outfits/${previewOutfit.id}/approve`, { method: 'POST' });
      setPreviewOutfit(null);
      setOutfitPrompt('');
      alert('Outfit approved and added to your character collection!');
    } catch (e) {
      console.error(e);
    }
  };

  const handleTakeSnapshot = async () => {
    if (!savedCharacterId || !snapshotPrompt.trim()) return;
    setIsTakingSnapshot(true);
    try {
      const resp = await fetch(`${API_URL}/characters/snapshot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          character_id: savedCharacterId,
          background_prompt: snapshotPrompt,
          pose,
          user_id: currentUser.id,
          org_id: currentUser.org_id,
        }),
      });
      if (resp.ok) {
        setSnapshotResult(await resp.json());
        setSnapshotPrompt('');
        onTreeRefresh();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsTakingSnapshot(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Main 2D Animated Character Stage */}
      <CharacterViewer
        imageUrl={imageUrl}
        pose={pose}
        characterName={characterName || 'New Hero'}
        isDraft={isDraft}
        isLoading={isGenerating}
        loadingMessage={loadingMessage}
        theme={theme}
      />

      {/* Pose Selector Bar */}
      <div
        className="p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--studio-surface)',
          borderColor: 'var(--studio-border)',
        }}
      >
        <span className="text-[11px] font-black uppercase tracking-widest pl-2" style={{ color: 'var(--studio-text-muted)' }}>
          2D Animation Pose
        </span>
        <div className="flex flex-wrap gap-1.5">
          {CHARACTER_POSES.map((p) => {
            const active = pose === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => onPoseChange(p)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm scale-[1.03]'
                    : 'border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:border-indigo-400'
                }`}
              >
                {p}
              </button>
            );
          })}
        </div>
      </div>

      {/* Post-Save Extras: Outfit Generator & Lore Snapshot */}
      {savedCharacterId && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* AI Outfit Studio */}
          <div
            className="p-4 rounded-2xl border space-y-3"
            style={{
              backgroundColor: 'var(--studio-surface)',
              borderColor: 'var(--studio-border)',
            }}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider">👗 AI Outfit Preview</h4>
              <span className="text-[10px] font-bold text-indigo-500">Saved Hero Tool</span>
            </div>

            {!previewOutfit ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={outfitPrompt}
                  onChange={(e) => setOutfitPrompt(e.target.value)}
                  placeholder="e.g. Neon space hoodie..."
                  className="flex-1 px-3 py-2 rounded-xl border text-xs outline-none focus:border-indigo-500"
                  style={{
                    backgroundColor: 'var(--studio-surface-muted)',
                    borderColor: 'var(--studio-border)',
                    color: 'var(--studio-text)',
                  }}
                />
                <button
                  type="button"
                  onClick={handlePreviewOutfit}
                  disabled={isGeneratingOutfit || !outfitPrompt.trim()}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase disabled:opacity-45 cursor-pointer"
                >
                  {isGeneratingOutfit ? '...' : 'Try'}
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <img
                  src={previewOutfit.image_url}
                  alt="Outfit preview"
                  className="w-full h-40 object-cover rounded-xl border"
                  style={{ borderColor: 'var(--studio-border)' }}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleApproveOutfit}
                    className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-xs uppercase cursor-pointer"
                  >
                    Approve Outfit
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewOutfit(null)}
                    className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                    style={{ borderColor: 'var(--studio-border)' }}
                  >
                    Reject
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Lore Snapshot */}
          <div
            className="p-4 rounded-2xl border space-y-3"
            style={{
              backgroundColor: 'var(--studio-surface)',
              borderColor: 'var(--studio-border)',
            }}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider">📸 Scene Snapshot</h4>
              <span className="text-[10px] font-bold text-amber-500">Pose: {pose}</span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={snapshotPrompt}
                onChange={(e) => setSnapshotPrompt(e.target.value)}
                placeholder="e.g. Rooftop in neon Tokyo..."
                className="flex-1 px-3 py-2 rounded-xl border text-xs outline-none focus:border-indigo-500"
                style={{
                  backgroundColor: 'var(--studio-surface-muted)',
                  borderColor: 'var(--studio-border)',
                  color: 'var(--studio-text)',
                }}
              />
              <button
                type="button"
                onClick={handleTakeSnapshot}
                disabled={isTakingSnapshot || !snapshotPrompt.trim()}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-black text-xs uppercase disabled:opacity-45 cursor-pointer"
              >
                {isTakingSnapshot ? '...' : 'Snap'}
              </button>
            </div>

            {snapshotResult && (
              <div className="relative rounded-xl overflow-hidden border" style={{ borderColor: 'var(--studio-border)' }}>
                <img
                  src={snapshotResult.image_url}
                  alt="Character snapshot"
                  className="w-full h-36 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setSnapshotResult(null)}
                  className="absolute top-2 right-2 w-6 h-6 rounded-full bg-slate-900/75 text-white text-xs font-bold cursor-pointer"
                >
                  ×
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
