'use client';

import React, { useEffect, useState } from 'react';
import { CreatorUser } from './types';

interface RadarCanvasProps {
  currentUser: CreatorUser;
  onSendToMerch: (promptIdea: string) => void;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export default function RadarCanvas({ currentUser, onSendToMerch }: RadarCanvasProps) {
  const [trends, setTrends] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/radar/daily?user_id=${currentUser.id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data?.results) setTrends([data.results]);
      })
      .catch(console.error);
  }, [currentUser.id]);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setIsSearching(true);
    try {
      const resp = await fetch(`${API_URL}/radar/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: currentUser.id, query }),
      });
      const data = await resp.json();
      if (data?.results) {
        setTrends((prev) => [data.results, ...prev]);
      }
      setQuery('');
    } catch (e) {
      console.error(e);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="space-y-6">
      <div
        className="p-6 rounded-3xl border space-y-4"
        style={{
          backgroundColor: 'var(--studio-surface)',
          borderColor: 'var(--studio-border)',
          boxShadow: 'var(--studio-shadow)',
        }}
      >
        <div>
          <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-fuchsia-500/15 text-fuchsia-500">
            📡 Personalized AI Niche Radar
          </span>
          <h2 className="text-2xl font-black tracking-tight mt-2">Discover Trending Merch Niches</h2>
          <p className="text-xs mt-1" style={{ color: 'var(--studio-text-muted)' }}>
            Ask Gemini to scout hot sticker, apparel, and storybook ideas — then send any idea straight to the Merch Canvas.
          </p>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim() && !isSearching) handleSearch();
            }}
            placeholder="e.g. Trending retro gamer stickers or cozy dinosaur hoodies..."
            className="flex-1 px-4 py-3 rounded-2xl border text-sm outline-none focus:border-fuchsia-500"
            style={{
              backgroundColor: 'var(--studio-surface-muted)',
              borderColor: 'var(--studio-border)',
              color: 'var(--studio-text)',
            }}
          />
          <button
            type="button"
            onClick={handleSearch}
            disabled={isSearching || !query.trim()}
            className="px-6 py-3 rounded-2xl bg-gradient-to-r from-fuchsia-600 to-pink-600 hover:from-fuchsia-500 hover:to-pink-500 text-white font-black text-xs uppercase tracking-wider disabled:opacity-45 cursor-pointer"
          >
            {isSearching ? 'Scouting...' : 'Scout Niche'}
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {trends.length === 0 ? (
          <div
            className="p-10 rounded-3xl border text-center"
            style={{
              backgroundColor: 'var(--studio-surface)',
              borderColor: 'var(--studio-border)',
            }}
          >
            <p className="text-sm font-bold" style={{ color: 'var(--studio-text-muted)' }}>
              Enter a topic above to research live print-on-demand niches.
            </p>
          </div>
        ) : (
          trends.map((item, idx) => {
            const text = typeof item === 'string' ? item : JSON.stringify(item, null, 2);
            return (
              <div
                key={idx}
                className="p-6 rounded-3xl border space-y-4"
                style={{
                  backgroundColor: 'var(--studio-surface)',
                  borderColor: 'var(--studio-border)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-widest text-fuchsia-500">
                    Radar Report #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSendToMerch(text.slice(0, 180))}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-black text-xs uppercase cursor-pointer"
                  >
                    Send to Merch Canvas →
                  </button>
                </div>
                <div className="text-xs leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--studio-text)' }}>
                  {text}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
