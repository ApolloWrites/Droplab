'use client';

import React, { useState } from 'react';
import {
  CreatorUser,
  DraftVariant,
  MODE_META,
  StoryPage,
  StudioMode,
  ThemeMode,
  TreeNodeData,
} from './types';

interface StudioShellProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  mode: StudioMode;
  onSelectMode: (mode: StudioMode) => void;
  currentUser: CreatorUser;
  credits: number | null;
  tree: TreeNodeData[];
  selectedNodeId: string | null;
  onSelectTreeNode: (node: TreeNodeData) => void;
  onNewCreation: (targetMode?: StudioMode) => void;
  onSignOut: () => void;
  breadcrumb: string;
  isSavedEntity: boolean;
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  canApproveSave: boolean;
  onApproveSave: () => void;
  onDiscard: () => void;
  onDeleteSaved?: () => void;
  // Bottom filmstrip props
  drafts: DraftVariant[];
  activeDraftId: string | null;
  onSelectDraft: (id: string) => void;
  onRemoveDraft: (id: string) => void;
  storyPages?: StoryPage[];
  activePageIndex?: number;
  onSelectStoryPage?: (index: number) => void;
  onAddStoryPage?: () => void;
  // Main slots
  canvas: React.ReactNode;
  rightPanel?: React.ReactNode;
}

const NODE_ICONS: Record<string, string> = {
  world: '🌎',
  brand: '✨',
  character: '🐱',
  book: '📖',
  design: '👕',
};

function ExplorerNode({
  node,
  selectedId,
  expanded,
  onToggle,
  onSelect,
  depth = 0,
}: {
  node: TreeNodeData;
  selectedId: string | null;
  expanded: Record<string, boolean>;
  onToggle: (id: string) => void;
  onSelect: (node: TreeNodeData) => void;
  depth?: number;
}) {
  const hasChildren = Boolean(node.children && node.children.length > 0);
  const isExpanded = expanded[node.id] ?? true;
  const isSelected = selectedId === node.id;
  const isVirtualRoot = node.id === 'standalone_root';

  return (
    <div style={{ marginLeft: depth > 0 ? 12 : 0 }}>
      <div
        className={`group flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
          isSelected
            ? 'bg-indigo-500/15 border-indigo-400/50 text-indigo-600 dark:text-indigo-300'
            : 'border-transparent hover:bg-[var(--studio-surface-hover)]'
        }`}
        style={!isSelected ? { color: 'var(--studio-text)' } : undefined}
        onClick={() => {
          if (isVirtualRoot) {
            onToggle(node.id);
          } else {
            onSelect(node);
          }
        }}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggle(node.id);
            }}
            aria-label={isExpanded ? 'Collapse folder' : 'Expand folder'}
            className="w-4 h-4 flex items-center justify-center text-[10px] opacity-60 hover:opacity-100"
          >
            {isExpanded ? '▾' : '▸'}
          </button>
        ) : (
          <span className="w-4 text-center text-[10px] opacity-40">•</span>
        )}

        {node.image_url ? (
          <img
            src={node.image_url}
            alt={node.name}
            className="w-5 h-5 rounded-md object-cover border shrink-0"
            style={{ borderColor: 'var(--studio-border)' }}
          />
        ) : (
          <span className="text-sm shrink-0">{NODE_ICONS[node.type] || '📄'}</span>
        )}

        <span className="truncate flex-1">{node.name}</span>

        <span
          className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded-md opacity-60 shrink-0"
          style={{ backgroundColor: 'var(--studio-surface-muted)' }}
        >
          {isVirtualRoot ? 'Root' : node.type}
        </span>
      </div>

      {hasChildren && isExpanded && (
        <div
          className="mt-0.5 pl-1 border-l"
          style={{ borderColor: 'var(--studio-border)' }}
        >
          {node.children!.map((child) => (
            <ExplorerNode
              key={child.id}
              node={child}
              selectedId={selectedId}
              expanded={expanded}
              onToggle={onToggle}
              onSelect={onSelect}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function filterTreeNodes(nodes: TreeNodeData[], query: string): TreeNodeData[] {
  if (!query.trim()) return nodes;
  const q = query.toLowerCase();
  const filtered: TreeNodeData[] = [];
  for (const node of nodes) {
    const matchedChildren = node.children ? filterTreeNodes(node.children, query) : [];
    const selfMatch =
      node.name.toLowerCase().includes(q) ||
      (node.description || '').toLowerCase().includes(q);
    if (selfMatch || matchedChildren.length > 0) {
      filtered.push({
        ...node,
        children: matchedChildren.length > 0 ? matchedChildren : node.children,
      });
    }
  }
  return filtered;
}

export default function StudioShell({
  theme,
  onToggleTheme,
  mode,
  onSelectMode,
  currentUser,
  credits,
  tree,
  selectedNodeId,
  onSelectTreeNode,
  onNewCreation,
  onSignOut,
  breadcrumb,
  isSavedEntity,
  hasUnsavedChanges,
  isSaving,
  canApproveSave,
  onApproveSave,
  onDiscard,
  onDeleteSaved,
  drafts,
  activeDraftId,
  onSelectDraft,
  onRemoveDraft,
  storyPages,
  activePageIndex = 0,
  onSelectStoryPage,
  onAddStoryPage,
  canvas,
  rightPanel,
}: StudioShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const visibleTree = filterTreeNodes(tree, searchQuery);
  const modes: StudioMode[] = ['character', 'merch', 'story', 'brand', 'world', 'radar'];

  const toggleExpand = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  };

  return (
    <div
      data-theme={theme}
      className="h-screen w-screen overflow-hidden flex text-[var(--studio-text)] bg-[var(--studio-bg)] transition-colors duration-200"
    >
      {/* 1. LEFT SLIM ICON RAIL */}
      <aside
        className="w-16 shrink-0 flex flex-col items-center py-3 justify-between border-r z-30"
        style={{
          backgroundColor: 'var(--studio-rail)',
          borderColor: 'var(--studio-border)',
        }}
      >
        <div className="flex flex-col items-center gap-3 w-full px-2">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => onNewCreation('character')}
            title="DropLab Studio"
            className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-500 text-white font-black text-lg shadow-md flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
          >
            DL
          </button>

          <div className="w-8 h-[1px]" style={{ backgroundColor: 'var(--studio-border)' }} />

          {/* Mode Navigation Icons */}
          <nav className="flex flex-col items-center gap-1.5 w-full" aria-label="Studio creation modes">
            {modes.map((m) => {
              const active = mode === m;
              const meta = MODE_META[m];
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSelectMode(m)}
                  title={`${meta.label} — ${meta.description}`}
                  aria-label={meta.label}
                  className={`w-12 py-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer border ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-md scale-[1.03]'
                      : 'border-transparent hover:bg-[var(--studio-surface-hover)] text-[var(--studio-text-muted)]'
                  }`}
                >
                  <span className="text-lg leading-none">{meta.icon}</span>
                  <span className="text-[9px] font-bold tracking-tight leading-none">
                    {meta.shortLabel}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Utility Icons */}
        <div className="flex flex-col items-center gap-2 w-full px-2">
          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'light' ? 'Switch to Dark Studio Mode' : 'Switch to Light Youthful Mode'}
            aria-label="Toggle light and dark theme"
            className="w-10 h-10 rounded-xl flex items-center justify-center border transition-all hover:scale-105 cursor-pointer"
            style={{
              backgroundColor: 'var(--studio-surface-muted)',
              borderColor: 'var(--studio-border)',
            }}
          >
            {theme === 'light' ? '🌙' : '☀️'}
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            title={drawerOpen ? 'Hide Universe Explorer' : 'Show Universe Explorer'}
            aria-label="Toggle universe explorer sidebar"
            className="w-10 h-10 rounded-xl flex items-center justify-center border text-xs font-bold transition-all cursor-pointer"
            style={{
              backgroundColor: drawerOpen ? 'var(--studio-accent-soft)' : 'var(--studio-surface-muted)',
              borderColor: 'var(--studio-border)',
              color: drawerOpen ? 'var(--studio-accent)' : 'var(--studio-text-muted)',
            }}
          >
            {drawerOpen ? '◧' : '◨'}
          </button>

          {currentUser.role === 'admin' && (
            <a
              href={process.env.NEXT_PUBLIC_PARENT_URL || 'http://localhost:3001'}
              target="_blank"
              rel="noopener noreferrer"
              title="Open Parent Command Center"
              aria-label="Open Parent Command Center"
              className="w-10 h-10 rounded-xl flex items-center justify-center border hover:scale-105 transition-transform"
              style={{
                backgroundColor: 'var(--studio-surface-muted)',
                borderColor: 'var(--studio-border)',
              }}
            >
              🛡️
            </a>
          )}

          <button
            type="button"
            onClick={onSignOut}
            title="Sign Out"
            aria-label="Sign Out"
            className="w-10 h-10 rounded-xl flex items-center justify-center border hover:border-rose-400 transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--studio-surface-muted)',
              borderColor: 'var(--studio-border)',
            }}
          >
            🚪
          </button>
        </div>
      </aside>

      {/* 2. COLLAPSIBLE UNIVERSE EXPLORER DRAWER */}
      {drawerOpen && (
        <aside
          className="w-64 shrink-0 flex flex-col border-r z-20"
          style={{
            backgroundColor: 'var(--studio-surface)',
            borderColor: 'var(--studio-border)',
          }}
        >
          <div className="p-3.5 border-b space-y-2.5" style={{ borderColor: 'var(--studio-border)' }}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-widest" style={{ color: 'var(--studio-text-muted)' }}>
                Universe Tree
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-500">
                {theme === 'light' ? 'Kids Light' : 'Dark Studio'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onNewCreation(mode === 'radar' ? 'character' : mode)}
              className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>+</span>
              <span>New {MODE_META[mode === 'radar' ? 'character' : mode].label}</span>
            </button>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search worlds, heroes, merch..."
              aria-label="Search universe tree"
              className="w-full px-3 py-2 rounded-xl text-xs outline-none border transition-colors"
              style={{
                backgroundColor: 'var(--studio-surface-muted)',
                borderColor: 'var(--studio-border)',
                color: 'var(--studio-text)',
              }}
            />
          </div>

          {/* Scrollable Universe Tree */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
            {visibleTree.length === 0 ? (
              <div className="text-center py-10 px-4">
                <p className="text-xs font-bold mb-1" style={{ color: 'var(--studio-text-muted)' }}>
                  {searchQuery ? 'No matching creations' : 'Your universe is empty'}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--studio-text-subtle)' }}>
                  Generate a draft on the canvas and click Approve &amp; Save to add it here.
                </p>
              </div>
            ) : (
              visibleTree.map((node) => (
                <ExplorerNode
                  key={node.id}
                  node={node}
                  selectedId={selectedNodeId}
                  expanded={expanded}
                  onToggle={toggleExpand}
                  onSelect={onSelectTreeNode}
                />
              ))
            )}
          </div>

          {/* Bottom Creator Profile & Credits Footer */}
          <div
            className="p-3 border-t flex items-center gap-2.5"
            style={{
              borderColor: 'var(--studio-border)',
              backgroundColor: 'var(--studio-surface-muted)',
            }}
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-sm">
              {currentUser.username?.[0]?.toUpperCase() || 'C'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-black truncate">{currentUser.username}</div>
              <div className="text-[10px] font-semibold" style={{ color: 'var(--studio-text-muted)' }}>
                {currentUser.role === 'admin' ? 'Admin' : 'Creator'} •{' '}
                <span className="text-indigo-500 font-bold">
                  {credits !== null ? `${credits} credits` : 'Active'}
                </span>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* 3. MAIN WORKSPACE COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col h-screen">
        {/* TOP COMMAND BAR */}
        <header
          className="h-14 shrink-0 px-4 border-b flex items-center justify-between gap-3 z-20"
          style={{
            backgroundColor: 'var(--studio-surface)',
            borderColor: 'var(--studio-border)',
          }}
        >
          {/* Left Breadcrumb & Status */}
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-sm font-black tracking-tight truncate">{breadcrumb}</span>
            {mode !== 'radar' && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0 ${
                  isSavedEntity && !hasUnsavedChanges
                    ? 'bg-emerald-500/15 text-emerald-600'
                    : 'bg-amber-500/15 text-amber-600'
                }`}
              >
                {isSavedEntity && !hasUnsavedChanges
                  ? '✓ Saved'
                  : isSavedEntity
                  ? '● Unsaved Edits'
                  : '○ Draft (Not Saved)'}
              </span>
            )}
          </div>

          {/* Center Floating Pill Mode Switcher */}
          <div
            className="hidden xl:flex items-center gap-1 p-1 rounded-full border"
            style={{
              backgroundColor: 'var(--studio-surface-muted)',
              borderColor: 'var(--studio-border)',
            }}
          >
            {modes.map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSelectMode(m)}
                  className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                  }`}
                >
                  {MODE_META[m].icon} {MODE_META[m].label}
                </button>
              );
            })}
          </div>

          {/* Right Save / Discard / Delete Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {mode !== 'radar' && (
              <>
                {isSavedEntity && onDeleteSaved && (
                  <button
                    type="button"
                    onClick={onDeleteSaved}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-500 hover:bg-rose-500/10 border border-transparent hover:border-rose-400/40 transition-colors cursor-pointer"
                  >
                    Delete
                  </button>
                )}

                {(!isSavedEntity || hasUnsavedChanges) && (
                  <button
                    type="button"
                    onClick={onDiscard}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors hover:bg-[var(--studio-surface-hover)] cursor-pointer"
                    style={{
                      borderColor: 'var(--studio-border)',
                      color: 'var(--studio-text-muted)',
                    }}
                  >
                    {isSavedEntity ? 'Revert' : 'Discard Draft'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={onApproveSave}
                  disabled={isSaving || !canApproveSave}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-black text-xs uppercase tracking-wider shadow-sm transition-all disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSaving
                    ? 'Saving...'
                    : isSavedEntity
                    ? 'Save Changes'
                    : '✓ Approve & Save'}
                </button>
              </>
            )}
          </div>
        </header>

        {/* CENTER WORKSPACE + RIGHT COPILOT PANEL */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            {/* Dotted Studio Canvas */}
            <div className="flex-1 overflow-y-auto studio-dot-grid p-5 lg:p-7">
              <div className="max-w-4xl mx-auto">{canvas}</div>
            </div>

            {/* BOTTOM FILMSTRIP TRAY */}
            {mode !== 'radar' && (
              <div
                className="h-24 shrink-0 border-t px-4 flex items-center gap-3 overflow-x-auto"
                style={{
                  backgroundColor: 'var(--studio-surface)',
                  borderColor: 'var(--studio-border)',
                }}
              >
                {mode === 'story' && storyPages ? (
                  <>
                    <div className="text-[10px] font-black uppercase tracking-widest shrink-0 pr-2 border-r" style={{ color: 'var(--studio-text-muted)', borderColor: 'var(--studio-border)' }}>
                      Book Pages
                      <div className="text-[11px] font-bold text-indigo-500">{storyPages.length} spreads</div>
                    </div>
                    {storyPages.map((pg, idx) => {
                      const active = idx === activePageIndex;
                      const thumb = pg.draftDataUrl || pg.illustration_url;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onSelectStoryPage?.(idx)}
                          className={`h-16 w-28 shrink-0 rounded-xl border-2 p-1.5 flex items-center gap-2 text-left transition-all cursor-pointer ${
                            active
                              ? 'border-indigo-500 bg-indigo-500/10 shadow-sm'
                              : 'border-[var(--studio-border)] hover:border-indigo-400/60'
                          }`}
                        >
                          <div className="w-10 h-12 rounded-lg overflow-hidden shrink-0 bg-slate-200/40 flex items-center justify-center text-xs">
                            {thumb ? (
                              <img src={thumb} alt={pg.title} className="w-full h-full object-cover" />
                            ) : (
                              '📄'
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[10px] font-black truncate">{pg.title || `Page ${idx + 1}`}</div>
                            <div className="text-[9px] truncate" style={{ color: 'var(--studio-text-muted)' }}>
                              {pg.text ? `${pg.text.slice(0, 18)}...` : 'Blank spread'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                    {onAddStoryPage && (
                      <button
                        type="button"
                        onClick={onAddStoryPage}
                        className="h-16 px-4 shrink-0 rounded-xl border-2 border-dashed text-xs font-bold hover:border-indigo-400 transition-colors cursor-pointer"
                        style={{
                          borderColor: 'var(--studio-border-strong)',
                          color: 'var(--studio-text-muted)',
                        }}
                      >
                        + Add Page
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <div
                      className="text-[10px] font-black uppercase tracking-widest shrink-0 pr-3 border-r"
                      style={{
                        color: 'var(--studio-text-muted)',
                        borderColor: 'var(--studio-border)',
                      }}
                    >
                      Session Drafts
                      <div className="text-[11px] font-bold text-indigo-500">
                        {drafts.length} {drafts.length === 1 ? 'try' : 'tries'}
                      </div>
                    </div>

                    {drafts.length === 0 ? (
                      <p className="text-xs" style={{ color: 'var(--studio-text-subtle)' }}>
                        Generated draft attempts appear here so you can compare, switch back, or scrap them before saving.
                      </p>
                    ) : (
                      drafts.map((d, idx) => {
                        const active = d.id === activeDraftId;
                        return (
                          <div
                            key={d.id}
                            onClick={() => onSelectDraft(d.id)}
                            className={`group relative h-16 w-28 shrink-0 rounded-xl border-2 p-1 flex items-center gap-2 transition-all cursor-pointer ${
                              active
                                ? 'border-indigo-500 bg-indigo-500/10 shadow-sm'
                                : 'border-[var(--studio-border)] hover:border-indigo-400/60'
                            }`}
                          >
                            <img
                              src={d.dataUrl}
                              alt={`Draft ${idx + 1}`}
                              className="w-12 h-12 rounded-lg object-cover shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-[10px] font-black truncate">Draft #{idx + 1}</div>
                              <div className="text-[9px] truncate" style={{ color: 'var(--studio-text-muted)' }}>
                                {d.instruction ? 'Refined' : 'Fresh'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRemoveDraft(d.id);
                              }}
                              title="Scrap this draft"
                              aria-label={`Remove draft ${idx + 1}`}
                              className="opacity-0 group-hover:opacity-100 absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shadow cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        );
                      })
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* RIGHT CONTEXTUAL AI CO-PILOT & INSPECTOR */}
          {rightPanel && (
            <aside
              className="w-80 xl:w-[350px] shrink-0 border-l overflow-y-auto p-4 space-y-4"
              style={{
                backgroundColor: 'var(--studio-surface)',
                borderColor: 'var(--studio-border)',
              }}
            >
              {rightPanel}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
