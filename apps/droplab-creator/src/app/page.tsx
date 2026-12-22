'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { CharacterPose } from '@/components/CharacterViewer';
import StudioShell from '@/components/studio/StudioShell';
import AICopilotPanel from '@/components/studio/AICopilotPanel';
import CharacterCanvas from '@/components/studio/CharacterCanvas';
import MerchCanvas from '@/components/studio/MerchCanvas';
import StoryCanvas from '@/components/studio/StoryCanvas';
import BrandWorldCanvas from '@/components/studio/BrandWorldCanvas';
import RadarCanvas from '@/components/studio/RadarCanvas';
import {
  CreatorUser,
  DraftVariant,
  MODE_META,
  StoryPage,
  StudioMode,
  ThemeMode,
  TreeNodeData,
} from '@/components/studio/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const DEFAULT_STORY_PAGE: StoryPage = {
  title: 'Page 1',
  text: '',
  illustration_url: null,
};

export default function CreatorStudioWorkspace() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<CreatorUser | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  // Theme (Light Youthful default for Kids Mode + Dark Studio toggle)
  const [theme, setTheme] = useState<ThemeMode>('light');

  // Workspace data
  const [mode, setMode] = useState<StudioMode>('character');
  const [tree, setTree] = useState<TreeNodeData[]>([]);
  const [brands, setBrands] = useState<any[]>([]);
  const [credits, setCredits] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Active item state (null = new unsaved creation)
  const [selectedNode, setSelectedNode] = useState<TreeNodeData | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [parentLinkId, setParentLinkId] = useState('');
  const [loreSummary, setLoreSummary] = useState('');
  const [pose, setPose] = useState<CharacterPose>('idle');

  // Visual drafts (ephemeral until Approve & Save)
  const [drafts, setDrafts] = useState<DraftVariant[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [refineInput, setRefineInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Generating artwork with Gemini...');
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDraftingLore, setIsDraftingLore] = useState(false);

  // Merch mode state
  const [productType, setProductType] = useState<'tshirt' | 'mug' | 'sticker'>('tshirt');
  const [productColor, setProductColor] = useState('#f8fafc');
  const [artworkScale, setArtworkScale] = useState(82);
  const [availableTemplates, setAvailableTemplates] = useState<any[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [selectedAreas, setSelectedAreas] = useState<string[]>(['front']);
  const [costAnalysis, setCostAnalysis] = useState<any>(null);

  // Story mode state
  const [storyPages, setStoryPages] = useState<StoryPage[]>([{ ...DEFAULT_STORY_PAGE }]);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [isDraftingProse, setIsDraftingProse] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  }, []);

  // 1. Auth & Profile bootstrap (preserves existing Supabase + auto-healing flow)
  useEffect(() => {
    const savedLocalTheme = typeof window !== 'undefined' ? window.localStorage.getItem('droplab-theme') : null;
    if (savedLocalTheme === 'dark' || savedLocalTheme === 'light') {
      setTheme(savedLocalTheme);
    }

    const checkUser = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push('/login');
        return;
      }

      try {
        const profileResp = await fetch(`${API_URL}/auth/profile/${session.user.id}`);
        if (profileResp.ok) {
          const userData = await profileResp.json();
          setCurrentUser(userData);
          setIsLoadingAuth(false);
          return;
        }
      } catch (e) {
        console.error('Failed to fetch profile via API:', e);
      }

      const { data: userData, error } = await supabase
        .from('users')
        .select('*')
        .eq('auth_user_id', session.user.id)
        .single();

      if (error || !userData) {
        try {
          const createResp = await fetch(`${API_URL}/org/1/users`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: session.user.email,
              username: session.user.user_metadata?.username || session.user.email?.split('@')[0],
              full_name: session.user.user_metadata?.full_name,
              role: 'creator',
              require_approval: true,
              auth_user_id: session.user.id,
            }),
          });
          if (createResp.ok) {
            const retryResp = await fetch(`${API_URL}/auth/profile/${session.user.id}`);
            if (retryResp.ok) {
              setCurrentUser(await retryResp.json());
              setIsLoadingAuth(false);
              return;
            }
          }
        } catch (e) {
          console.error('Auto-healing failed:', e);
        }
        return;
      }

      setCurrentUser(userData);
      setIsLoadingAuth(false);
    };

    checkUser();
  }, [router]);

  // 2. Load org tree, brands, credits, templates, and saved theme preference
  const refreshWorkspaceData = useCallback(async () => {
    if (!currentUser?.org_id) return;
    try {
      const [treeRes, brandsRes, creditsRes] = await Promise.all([
        fetch(`${API_URL}/org/${currentUser.org_id}/tree`),
        fetch(`${API_URL}/org/${currentUser.org_id}/brands`),
        fetch(`${API_URL}/org/${currentUser.org_id}/credits`),
      ]);
      if (treeRes.ok) {
        const treeData = await treeRes.json();
        setTree(Array.isArray(treeData) ? treeData : []);
      }
      if (brandsRes.ok) {
        const brandData = await brandsRes.json();
        setBrands(Array.isArray(brandData) ? brandData : []);
      }
      if (creditsRes.ok) {
        const credData = await creditsRes.json();
        if (typeof credData?.balance === 'number') setCredits(credData.balance);
      }
    } catch (e) {
      console.error('Failed to refresh workspace data:', e);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    refreshWorkspaceData();

    // Load user UI theme preference
    fetch(`${API_URL}/user/${currentUser.id}/config`)
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        const savedTheme = cfg?.ui_settings?.theme;
        if (savedTheme === 'light' || savedTheme === 'dark') {
          setTheme(savedTheme);
          window.localStorage.setItem('droplab-theme', savedTheme);
        }
      })
      .catch(() => {});

    // Load POD vendor templates
    fetch(`${API_URL}/org/${currentUser.org_id}/available-templates`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          setAvailableTemplates(data);
          if (data.length > 0) setSelectedTemplateId(data[0].id);
        }
      })
      .catch(() => {});
  }, [currentUser, refreshWorkspaceData]);

  // Analyze POD cost whenever template or areas change
  useEffect(() => {
    if (!selectedTemplateId) return;
    fetch(`${API_URL}/marketplaces/analyze-cost`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ template_id: selectedTemplateId, selected_areas: selectedAreas }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setCostAnalysis(data);
      })
      .catch(() => {});
  }, [selectedTemplateId, selectedAreas]);

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('droplab-theme', next);
    }
    if (currentUser) {
      fetch(`${API_URL}/user/${currentUser.id}/config`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ui_settings: { theme: next } }),
      }).catch(() => {});
    }
  };

  // Helper: active draft & displayed image
  const activeDraft = useMemo(
    () => drafts.find((d) => d.id === activeDraftId) || null,
    [drafts, activeDraftId]
  );

  const displayedImageUrl = useMemo(() => {
    if (mode === 'story') {
      const pg = storyPages[activePageIndex];
      return pg?.draftDataUrl || pg?.illustration_url || null;
    }
    return activeDraft?.dataUrl || selectedNode?.image_url || null;
  }, [mode, storyPages, activePageIndex, activeDraft, selectedNode]);

  // Reset canvas to a clean unsaved draft
  const handleNewCreation = useCallback((targetMode?: StudioMode) => {
    if (targetMode) setMode(targetMode);
    setSelectedNode(null);
    setTitle('');
    setDescription('');
    setParentLinkId('');
    setLoreSummary('');
    setPose('idle');
    setDrafts([]);
    setActiveDraftId(null);
    setRefineInput('');
    setGenerationError(null);
    setStoryPages([{ ...DEFAULT_STORY_PAGE }]);
    setActivePageIndex(0);
  }, []);

  const handleSelectMode = (nextMode: StudioMode) => {
    if (nextMode === mode) return;
    handleNewCreation(nextMode);
  };

  // Load any saved tree node straight into the workspace canvas
  const handleSelectTreeNode = (node: TreeNodeData) => {
    if (node.id === 'standalone_root') return;
    setSelectedNode(node);
    setDrafts([]);
    setActiveDraftId(null);
    setRefineInput('');
    setGenerationError(null);

    if (node.type === 'character') {
      setMode('character');
      setTitle(node.name);
      setDescription(node.description || '');
      setParentLinkId(node.brand_id ? String(node.brand_id) : '');
      setPose('idle');
    } else if (node.type === 'design') {
      setMode('merch');
      setTitle(node.name);
      setDescription(node.description || '');
      const meta = node.ai_metadata || {};
      if (meta.productType) setProductType(meta.productType);
      if (meta.productColor) setProductColor(meta.productColor);
      if (meta.artworkScale) setArtworkScale(meta.artworkScale);
    } else if (node.type === 'book') {
      setMode('story');
      setTitle(node.name);
      setDescription('');
      setParentLinkId(node.world_id ? `world_${node.world_id}` : '');
      const existing = node.content?.chapters || [];
      setStoryPages(
        existing.length > 0
          ? existing.map((c: any, idx: number) => ({
              title: c.title || `Page ${idx + 1}`,
              text: c.text || '',
              illustration_url: c.illustration_url || null,
            }))
          : [{ ...DEFAULT_STORY_PAGE }]
      );
      setActivePageIndex(0);
    } else if (node.type === 'brand') {
      setMode('brand');
      setTitle(node.name);
      setDescription(node.description || '');
      setParentLinkId(node.world_id ? `world_${node.world_id}` : '');
    } else if (node.type === 'world') {
      setMode('world');
      setTitle(node.name);
      setDescription(node.description || '');
      setLoreSummary(node.lore_summary || '');
    }
  };

  // Build context-aware prompt for ephemeral draft generation
  const buildDraftPrompt = () => {
    if (mode === 'character') {
      return `Character design for ${title || 'a unique hero'}. ${description}. Full-body centered character illustration on a clean complementary backdrop.`;
    }
    if (mode === 'merch') {
      return `Print-on-demand merchandise graphic titled '${title || 'Custom Merch'}'. Design concept: ${description}. Clean high-contrast artwork ideal for t-shirts, mugs, and die-cut stickers.`;
    }
    if (mode === 'story') {
      const pg = storyPages[activePageIndex];
      const pageContext = pg?.text ? `Scene text: ${pg.text.slice(0, 450)}.` : '';
      return `Storybook page illustration for '${title || 'My Storybook'}' - ${pg?.title || 'Page'}. ${description}. ${pageContext}`;
    }
    if (mode === 'brand') {
      return `Clean iconic brand logo and emblem for '${title || 'DropLab Brand'}'. Brand mission: ${description}. Centered badge design.`;
    }
    return `Wide epic concept art banner for the world '${title || 'New Universe'}'. World overview: ${description}.`;
  };

  // Call POST /ai/draft-image (ephemeral — zero DB/storage writes!)
  const runDraftGeneration = async (options: { refine: boolean; instructionOverride?: string }) => {
    if (!currentUser) return;
    const instruction = options.instructionOverride ?? refineInput.trim();
    if (options.refine && !instruction) return;

    const basePrompt = buildDraftPrompt();
    const contextMap: Record<StudioMode, string> = {
      character: 'character',
      merch: 'design',
      story: 'book_illustration',
      brand: 'logo',
      world: 'world',
      radar: 'design',
    };

    setIsGenerating(true);
    setGenerationError(null);
    setLoadingMessage(
      options.refine ? `Refining artwork: "${instruction}"...` : 'Generating fresh draft with Gemini...'
    );

    try {
      const payload: Record<string, any> = {
        prompt: basePrompt,
        context_type: contextMap[mode],
        user_id: currentUser.id,
        org_id: currentUser.org_id,
      };

      if (mode === 'character' && parentLinkId) {
        const parsed = parseInt(parentLinkId, 10);
        if (!Number.isNaN(parsed)) payload.brand_id = parsed;
      }

      if (options.refine) {
        payload.edit_instruction = instruction;
        if (mode === 'story') {
          const pg = storyPages[activePageIndex];
          if (pg?.draftBase64) {
            payload.reference_image_base64 = pg.draftBase64;
            payload.reference_image_mime_type = pg.draftMimeType || 'image/jpeg';
          } else if (pg?.illustration_url) {
            payload.reference_image_url = pg.illustration_url;
          }
        } else if (activeDraft) {
          payload.reference_image_base64 = activeDraft.base64;
          payload.reference_image_mime_type = activeDraft.mimeType;
        } else if (selectedNode?.image_url) {
          payload.reference_image_url = selectedNode.image_url;
        }
      }

      const resp = await fetch(`${API_URL}/ai/draft-image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();

      if (!resp.ok || data.error || !data.draft_data_url) {
        setGenerationError(data.error || data.detail || 'Could not generate draft image.');
        return;
      }

      if (mode === 'story') {
        setStoryPages((prev) =>
          prev.map((pg, idx) =>
            idx === activePageIndex
              ? {
                  ...pg,
                  draftDataUrl: data.draft_data_url,
                  draftBase64: data.image_base64,
                  draftMimeType: data.mime_type || 'image/jpeg',
                }
              : pg
          )
        );
      } else {
        const variant: DraftVariant = {
          id: `draft_${Date.now()}`,
          dataUrl: data.draft_data_url,
          base64: data.image_base64,
          mimeType: data.mime_type || 'image/jpeg',
          prompt: basePrompt,
          instruction: options.refine ? instruction : undefined,
          createdAt: Date.now(),
        };
        setDrafts((prev) => [...prev, variant]);
        setActiveDraftId(variant.id);
      }

      if (options.refine && !options.instructionOverride) {
        setRefineInput('');
      }
    } catch (e: any) {
      console.error(e);
      setGenerationError(e?.message || 'Network error contacting backend.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Draft Story Prose via Claude (ephemeral)
  const handleDraftStoryProse = async () => {
    if (!currentUser) return;
    setIsDraftingProse(true);
    try {
      const worldIdNum =
        parentLinkId && parentLinkId.startsWith('world_')
          ? parseInt(parentLinkId.replace('world_', ''), 10)
          : null;
      const pg = storyPages[activePageIndex];
      const resp = await fetch(`${API_URL}/books/draft-chapter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          book_title: title || 'Untitled Storybook',
          prompt: description || pg?.title || 'Write the opening scene of a fun adventure.',
          world_id: worldIdNum,
          user_id: currentUser.id,
          org_id: currentUser.org_id,
        }),
      });
      const data = await resp.json();
      if (data.text) {
        setStoryPages((prev) =>
          prev.map((p, idx) => (idx === activePageIndex ? { ...p, text: data.text } : p))
        );
      } else if (data.error) {
        setGenerationError(data.error);
      }
    } catch (e: any) {
      setGenerationError(e?.message || 'Could not draft story text.');
    } finally {
      setIsDraftingProse(false);
    }
  };

  // Draft World Lore via Gemini (ephemeral)
  const handleDraftWorldLore = async () => {
    if (!currentUser || !title.trim()) return;
    setIsDraftingLore(true);
    try {
      const resp = await fetch(`${API_URL}/worlds/draft-lore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: title,
          description: description || `A vibrant world called ${title}`,
          org_id: currentUser.org_id,
          user_id: currentUser.id,
        }),
      });
      const data = await resp.json();
      if (data.lore) setLoreSummary(data.lore);
    } catch (e) {
      console.error(e);
    } finally {
      setIsDraftingLore(false);
    }
  };

  // APPROVE & SAVE (only commits to Supabase Storage + PostgreSQL here!)
  const handleApproveSave = async () => {
    if (!currentUser) return;
    setIsSaving(true);
    setGenerationError(null);

    try {
      if (mode === 'character') {
        if (selectedNode?.type === 'character') {
          const charId = parseInt(selectedNode.id.replace('char_', ''), 10);
          const resp = await fetch(`${API_URL}/characters/${charId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: title,
              description,
              user_id: currentUser.id,
              ...(activeDraft
                ? {
                    approved_image_base64: activeDraft.base64,
                    approved_image_mime_type: activeDraft.mimeType,
                  }
                : {}),
            }),
          });
          if (resp.ok) {
            const updated = await resp.json();
            setSelectedNode({
              ...selectedNode,
              name: updated.name,
              description: updated.description,
              image_url: updated.image_url,
            });
            setDrafts([]);
            setActiveDraftId(null);
            await refreshWorkspaceData();
            showToast(`Saved updates to ${updated.name}!`);
          }
        } else {
          const parsedBrandId = parentLinkId ? parseInt(parentLinkId, 10) : null;
          const resp = await fetch(`${API_URL}/characters/create`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              brand_id: parsedBrandId && !Number.isNaN(parsedBrandId) ? parsedBrandId : null,
              name: title.trim() || 'Untitled Hero',
              description: description.trim() || title.trim(),
              user_id: currentUser.id,
              org_id: currentUser.org_id,
              approved_image_base64: activeDraft?.base64 || null,
              approved_image_mime_type: activeDraft?.mimeType || 'image/jpeg',
            }),
          });
          if (resp.ok) {
            const saved = await resp.json();
            setSelectedNode({
              id: `char_${saved.id}`,
              type: 'character',
              name: saved.name,
              description: saved.description,
              image_url: saved.image_url,
              brand_id: saved.brand_id,
            });
            setDrafts([]);
            setActiveDraftId(null);
            await refreshWorkspaceData();
            showToast(`${saved.name} saved to your Universe Tree!`);
          }
        }
      } else if (mode === 'merch') {
        const productMeta = {
          productType,
          productColor,
          artworkScale,
          selectedTemplateId,
          selectedAreas,
        };
        if (selectedNode?.type === 'design') {
          const designId = parseInt(selectedNode.id.replace('design_', ''), 10);
          const resp = await fetch(`${API_URL}/designs/${designId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title,
              prompt: description,
              product_metadata: productMeta,
              user_id: currentUser.id,
              ...(activeDraft
                ? {
                    approved_image_base64: activeDraft.base64,
                    approved_image_mime_type: activeDraft.mimeType,
                  }
                : {}),
            }),
          });
          if (resp.ok) {
            const updated = await resp.json();
            setSelectedNode({
              ...selectedNode,
              name: updated.title,
              description: updated.prompt,
              image_url: updated.image_url,
              ai_metadata: updated.ai_metadata,
            });
            setDrafts([]);
            setActiveDraftId(null);
            await refreshWorkspaceData();
            showToast(`Updated merch design "${updated.title}"!`);
          }
        } else {
          const resp = await fetch(`${API_URL}/designs/save`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: title.trim() || `Merch: ${description.slice(0, 24)}`,
              prompt: description.trim() || title.trim(),
              user_id: currentUser.id,
              org_id: currentUser.org_id,
              approved_image_base64: activeDraft?.base64 || null,
              approved_image_mime_type: activeDraft?.mimeType || 'image/jpeg',
              product_metadata: productMeta,
            }),
          });
          if (resp.ok) {
            const saved = await resp.json();
            setSelectedNode({
              id: `design_${saved.id}`,
              type: 'design',
              name: saved.title,
              description: saved.prompt,
              image_url: saved.image_url,
              ai_metadata: saved.ai_metadata,
            });
            setDrafts([]);
            setActiveDraftId(null);
            await refreshWorkspaceData();
            showToast(`Merch design saved to your Universe Tree!`);
          }
        }
      } else if (mode === 'brand') {
        const worldIdNum =
          parentLinkId && parentLinkId.startsWith('world_')
            ? parseInt(parentLinkId.replace('world_', ''), 10)
            : null;
        if (selectedNode?.type === 'brand') {
          const brandId = parseInt(selectedNode.id.replace('brand_', ''), 10);
          const resp = await fetch(`${API_URL}/brands/${brandId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: title,
              description,
              user_id: currentUser.id,
              ...(activeDraft
                ? {
                    approved_image_base64: activeDraft.base64,
                    approved_image_mime_type: activeDraft.mimeType,
                  }
                : {}),
            }),
          });
          if (resp.ok) {
            const updated = await resp.json();
            setSelectedNode({
              ...selectedNode,
              name: updated.name,
              description: updated.description,
              image_url: updated.ai_metadata?.image_url || selectedNode.image_url,
            });
            setDrafts([]);
            setActiveDraftId(null);
            await refreshWorkspaceData();
            showToast(`Updated brand "${updated.name}"!`);
          }
        } else {
          const resp = await fetch(`${API_URL}/brands/create`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: title.trim() || 'New Brand',
              description: description.trim() || title.trim(),
              world_id: worldIdNum,
              org_id: currentUser.org_id,
              user_id: currentUser.id,
              approved_image_base64: activeDraft?.base64 || null,
              approved_image_mime_type: activeDraft?.mimeType || 'image/jpeg',
            }),
          });
          if (resp.ok) {
            const saved = await resp.json();
            setSelectedNode({
              id: `brand_${saved.id}`,
              type: 'brand',
              name: saved.name,
              description: saved.description,
              image_url: saved.ai_metadata?.image_url || null,
              world_id: saved.world_id,
            });
            setDrafts([]);
            setActiveDraftId(null);
            await refreshWorkspaceData();
            showToast(`Brand "${saved.name}" saved!`);
          }
        }
      } else if (mode === 'world') {
        if (selectedNode?.type === 'world') {
          const worldId = parseInt(selectedNode.id.replace('world_', ''), 10);
          const resp = await fetch(`${API_URL}/worlds/${worldId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: title,
              description,
              lore_summary: loreSummary,
              user_id: currentUser.id,
              ...(activeDraft
                ? {
                    approved_image_base64: activeDraft.base64,
                    approved_image_mime_type: activeDraft.mimeType,
                  }
                : {}),
            }),
          });
          if (resp.ok) {
            const updated = await resp.json();
            setSelectedNode({
              ...selectedNode,
              name: updated.name,
              description: updated.description,
              lore_summary: updated.ai_metadata?.lore_summary,
              image_url: updated.ai_metadata?.image_url || selectedNode.image_url,
            });
            setDrafts([]);
            setActiveDraftId(null);
            await refreshWorkspaceData();
            showToast(`Updated world "${updated.name}"!`);
          }
        } else {
          const resp = await fetch(`${API_URL}/worlds/forge`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: title.trim() || 'New World',
              description: description.trim() || title.trim(),
              lore_summary: loreSummary.trim() || null,
              org_id: currentUser.org_id,
              user_id: currentUser.id,
              approved_image_base64: activeDraft?.base64 || null,
              approved_image_mime_type: activeDraft?.mimeType || 'image/jpeg',
            }),
          });
          if (resp.ok) {
            const saved = await resp.json();
            setSelectedNode({
              id: `world_${saved.id}`,
              type: 'world',
              name: saved.name,
              description: saved.description || description,
              lore_summary: saved.lore,
              image_url: saved.image_url || null,
            });
            if (saved.lore) setLoreSummary(saved.lore);
            setDrafts([]);
            setActiveDraftId(null);
            await refreshWorkspaceData();
            showToast(`World "${saved.name}" forged & saved!`);
          }
        }
      } else if (mode === 'story') {
        const bookId = selectedNode?.type === 'book' ? parseInt(selectedNode.id.replace('book_', ''), 10) : null;
        const worldIdNum =
          parentLinkId && parentLinkId.startsWith('world_')
            ? parseInt(parentLinkId.replace('world_', ''), 10)
            : null;
        const resp = await fetch(`${API_URL}/books/save`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            book_id: bookId,
            world_id: worldIdNum,
            title: title.trim() || 'Untitled Storybook',
            chapters: storyPages.map((p) => ({
              title: p.title,
              text: p.text,
              illustration_url: p.illustration_url,
              approved_image_base64: p.draftBase64 || null,
              approved_image_mime_type: p.draftMimeType || 'image/jpeg',
            })),
            user_id: currentUser.id,
            org_id: currentUser.org_id,
          }),
        });
        if (resp.ok) {
          const saved = await resp.json();
          const persistedChapters = saved.content?.chapters || [];
          setStoryPages(
            persistedChapters.length > 0
              ? persistedChapters.map((c: any, idx: number) => ({
                  title: c.title || `Page ${idx + 1}`,
                  text: c.text || '',
                  illustration_url: c.illustration_url || null,
                }))
              : [{ ...DEFAULT_STORY_PAGE }]
          );
          setSelectedNode({
            id: `book_${saved.id}`,
            type: 'book',
            name: saved.title,
            world_id: saved.world_id,
            content: saved.content,
          });
          await refreshWorkspaceData();
          showToast(`Book "${saved.title}" saved to your Universe Tree!`);
        }
      }
    } catch (e: any) {
      console.error(e);
      setGenerationError(e?.message || 'Could not save right now.');
    } finally {
      setIsSaving(false);
    }
  };

  // Discard draft or revert unsaved edits on a saved entity
  const handleDiscard = () => {
    if (selectedNode) {
      handleSelectTreeNode(selectedNode);
      showToast('Reverted unsaved changes.');
    } else {
      handleNewCreation(mode);
      showToast('Draft discarded — nothing was saved.');
    }
  };

  // Delete saved entity from tree
  const handleDeleteSaved = async () => {
    if (!selectedNode) return;
    if (!window.confirm(`Delete "${selectedNode.name}" from your Universe Tree?`)) return;

    const endpointMap: Record<string, string> = {
      character: 'characters',
      design: 'designs',
      brand: 'brands',
      world: 'worlds',
      book: 'books',
    };
    const [_, rawId] = selectedNode.id.split('_');
    const plural = endpointMap[selectedNode.type];
    if (!plural || !rawId) return;

    try {
      const resp = await fetch(`${API_URL}/${plural}/${rawId}`, { method: 'DELETE' });
      if (resp.ok) {
        await refreshWorkspaceData();
        handleNewCreation(mode);
        showToast(`Deleted "${selectedNode.name}".`);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleRemoveDraft = (id: string) => {
    setDrafts((prev) => {
      const next = prev.filter((d) => d.id !== id);
      if (activeDraftId === id) {
        setActiveDraftId(next.length > 0 ? next[next.length - 1].id : null);
      }
      return next;
    });
  };

  // Options for parent linking (always optional — standalone supported everywhere!)
  const worldOptions = useMemo(
    () =>
      tree
        .filter((n) => n.type === 'world' && n.id !== 'standalone_root')
        .map((w) => ({ id: w.id, label: `🌎 ${w.name}` })),
    [tree]
  );

  const brandOptions = useMemo(
    () =>
      brands
        .filter((b) => b.name !== 'Standalone Heroes')
        .map((b) => ({ id: String(b.id), label: `✨ ${b.name}` })),
    [brands]
  );

  // Determine whether Approve & Save is ready
  const canApproveSave = useMemo(() => {
    if (mode === 'character') return Boolean(title.trim() && (activeDraft || selectedNode?.image_url));
    if (mode === 'merch') return Boolean((title.trim() || description.trim()) && (activeDraft || selectedNode?.image_url));
    if (mode === 'story') return Boolean(title.trim());
    if (mode === 'brand' || mode === 'world') return Boolean(title.trim());
    return false;
  }, [mode, title, description, activeDraft, selectedNode]);

  const hasUnsavedChanges = useMemo(() => {
    if (!selectedNode) return Boolean(title || description || drafts.length > 0);
    if (drafts.length > 0) return true;
    if (mode === 'story') return storyPages.some((p) => Boolean(p.draftBase64));
    return title !== selectedNode.name || description !== (selectedNode.description || '');
  }, [selectedNode, title, description, drafts, mode, storyPages]);

  const breadcrumb = useMemo(() => {
    const modeLabel = MODE_META[mode].label;
    if (selectedNode) return `${modeLabel} Studio / ${selectedNode.name}`;
    return `${modeLabel} Studio / ${title.trim() || `New ${modeLabel}`}`;
  }, [mode, selectedNode, title]);

  if (isLoadingAuth || !currentUser) {
    return (
      <div className="min-h-screen bg-[#f3f6fd] flex items-center justify-center">
        <div className="text-xl font-black text-indigo-400 animate-pulse uppercase tracking-[0.2em]">
          Opening DropLab Studio...
        </div>
      </div>
    );
  }

  // Render active canvas by mode
  const renderCanvas = () => {
    if (mode === 'character') {
      const savedCharId =
        selectedNode?.type === 'character' ? parseInt(selectedNode.id.replace('char_', ''), 10) : null;
      return (
        <CharacterCanvas
          theme={theme}
          imageUrl={displayedImageUrl}
          characterName={title || selectedNode?.name || 'New Hero'}
          pose={pose}
          onPoseChange={setPose}
          isDraft={!selectedNode || Boolean(activeDraft)}
          isGenerating={isGenerating}
          loadingMessage={loadingMessage}
          savedCharacterId={savedCharId}
          currentUser={currentUser}
          onTreeRefresh={refreshWorkspaceData}
        />
      );
    }

    if (mode === 'merch') {
      return (
        <MerchCanvas
          theme={theme}
          imageUrl={displayedImageUrl}
          title={title}
          isDraft={!selectedNode || Boolean(activeDraft)}
          isGenerating={isGenerating}
          productType={productType}
          onProductTypeChange={setProductType}
          productColor={productColor}
          onProductColorChange={setProductColor}
          artworkScale={artworkScale}
          onArtworkScaleChange={setArtworkScale}
          availableTemplates={availableTemplates}
          selectedTemplateId={selectedTemplateId}
          onSelectTemplateId={setSelectedTemplateId}
          selectedAreas={selectedAreas}
          onToggleArea={(area) =>
            setSelectedAreas((prev) =>
              prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
            )
          }
          costAnalysis={costAnalysis}
        />
      );
    }

    if (mode === 'story') {
      const currentPage = storyPages[activePageIndex] || DEFAULT_STORY_PAGE;
      return (
        <StoryCanvas
          bookTitle={title}
          page={currentPage}
          pageIndex={activePageIndex}
          totalPages={storyPages.length}
          onUpdatePage={(patch) =>
            setStoryPages((prev) =>
              prev.map((pg, idx) => (idx === activePageIndex ? { ...pg, ...patch } : pg))
            )
          }
          isDraftingProse={isDraftingProse}
          isGeneratingArt={isGenerating}
          onDraftProse={handleDraftStoryProse}
          onGeneratePageArt={() => runDraftGeneration({ refine: false })}
        />
      );
    }

    if (mode === 'brand' || mode === 'world') {
      return (
        <BrandWorldCanvas
          kind={mode}
          name={title}
          description={description}
          imageUrl={displayedImageUrl}
          loreSummary={loreSummary}
          onLoreChange={mode === 'world' ? setLoreSummary : undefined}
          isDraft={!selectedNode || Boolean(activeDraft)}
          isGeneratingArt={isGenerating}
          isDraftingLore={isDraftingLore}
          onDraftLore={mode === 'world' ? handleDraftWorldLore : undefined}
        />
      );
    }

    return (
      <RadarCanvas
        currentUser={currentUser}
        onSendToMerch={(idea) => {
          handleNewCreation('merch');
          setTitle('Trending Drop');
          setDescription(idea);
          showToast('Loaded niche idea into Merch Canvas!');
        }}
      />
    );
  };

  // Render Right AI Co-Pilot Panel (hidden on Radar mode)
  const renderRightPanel = () => {
    if (mode === 'radar') return undefined;

    const fieldConfig: Record<
      Exclude<StudioMode, 'radar'>,
      {
        titleLabel: string;
        titlePlaceholder: string;
        descLabel: string;
        descPlaceholder: string;
        parentLabel?: string;
        parentOptions?: { id: string; label: string }[];
      }
    > = {
      character: {
        titleLabel: 'Character Name',
        titlePlaceholder: 'e.g. Ninja Hamster',
        descLabel: 'Appearance & Personality Prompt',
        descPlaceholder: 'Describe outfits, vibe, colors, props, and art style...',
        parentLabel: 'Link to Brand (Optional)',
        parentOptions: brandOptions,
      },
      merch: {
        titleLabel: 'Design Title',
        titlePlaceholder: 'e.g. Midnight Ninja Drop',
        descLabel: 'Merch Artwork Prompt',
        descPlaceholder: 'Describe the graphic you want printed on your merch...',
      },
      story: {
        titleLabel: 'Book Title',
        titlePlaceholder: 'e.g. The Midnight Bounce',
        descLabel: 'Scene / Illustration Prompt',
        descPlaceholder: 'What happens on this spread? Used by Claude & Gemini...',
        parentLabel: 'Link to World (Optional)',
        parentOptions: worldOptions,
      },
      brand: {
        titleLabel: 'Brand Name',
        titlePlaceholder: 'e.g. Galactic Guardians',
        descLabel: 'Brand Style & Mission',
        descPlaceholder: 'Describe visual style, colors, and target audience...',
        parentLabel: 'Link to World (Optional)',
        parentOptions: worldOptions,
      },
      world: {
        titleLabel: 'World Name',
        titlePlaceholder: 'e.g. Starlight Archipelago',
        descLabel: 'World Overview & Vibe',
        descPlaceholder: 'Floating crystal islands, playful sky-ships, ancient magic...',
      },
    };

    const cfg = fieldConfig[mode];

    const extraMerchControls =
      mode === 'merch' && availableTemplates.length > 0 ? (
        <div className="space-y-2">
          <label className="text-[11px] font-black uppercase tracking-wider block" style={{ color: 'var(--studio-text-muted)' }}>
            Fulfillable Vendor Template
          </label>
          <select
            value={selectedTemplateId}
            onChange={(e) => setSelectedTemplateId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border text-xs font-semibold outline-none focus:border-amber-500"
            style={{
              backgroundColor: 'var(--studio-surface-muted)',
              borderColor: 'var(--studio-border)',
              color: 'var(--studio-text)',
            }}
          >
            {availableTemplates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} (${t.base_cost})
              </option>
            ))}
          </select>
        </div>
      ) : undefined;

    return (
      <AICopilotPanel
        mode={mode}
        titleLabel={cfg.titleLabel}
        titleValue={title}
        onTitleChange={setTitle}
        titlePlaceholder={cfg.titlePlaceholder}
        descLabel={cfg.descLabel}
        descValue={description}
        onDescChange={setDescription}
        descPlaceholder={cfg.descPlaceholder}
        parentLabel={cfg.parentLabel}
        parentOptions={cfg.parentOptions}
        parentValue={parentLinkId}
        onParentChange={setParentLinkId}
        extraControls={extraMerchControls}
        hasActiveImage={Boolean(displayedImageUrl)}
        refineInput={refineInput}
        onRefineInputChange={setRefineInput}
        isGenerating={isGenerating}
        generationError={generationError}
        onGenerateFresh={() => runDraftGeneration({ refine: false })}
        onRefineCurrent={(chip) => runDraftGeneration({ refine: true, instructionOverride: chip })}
      />
    );
  };

  return (
    <>
      <StudioShell
        theme={theme}
        onToggleTheme={handleToggleTheme}
        mode={mode}
        onSelectMode={handleSelectMode}
        currentUser={currentUser}
        credits={credits}
        tree={tree}
        selectedNodeId={selectedNode?.id || null}
        onSelectTreeNode={handleSelectTreeNode}
        onNewCreation={handleNewCreation}
        onSignOut={async () => {
          await supabase.auth.signOut();
          router.push('/login');
        }}
        breadcrumb={breadcrumb}
        isSavedEntity={Boolean(selectedNode)}
        hasUnsavedChanges={hasUnsavedChanges}
        isSaving={isSaving}
        canApproveSave={canApproveSave}
        onApproveSave={handleApproveSave}
        onDiscard={handleDiscard}
        onDeleteSaved={selectedNode ? handleDeleteSaved : undefined}
        drafts={drafts}
        activeDraftId={activeDraftId}
        onSelectDraft={setActiveDraftId}
        onRemoveDraft={handleRemoveDraft}
        storyPages={mode === 'story' ? storyPages : undefined}
        activePageIndex={activePageIndex}
        onSelectStoryPage={setActivePageIndex}
        onAddStoryPage={() => {
          setStoryPages((prev) => [
            ...prev,
            { title: `Page ${prev.length + 1}`, text: '', illustration_url: null },
          ]);
          setActivePageIndex(storyPages.length);
        }}
        canvas={renderCanvas()}
        rightPanel={renderRightPanel()}
      />

      {/* Non-blocking Floating Toast */}
      {toast && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-slate-900 text-white text-xs font-black tracking-wide shadow-2xl border border-indigo-400/40">
          ✨ {toast}
        </div>
      )}
    </>
  );
}
