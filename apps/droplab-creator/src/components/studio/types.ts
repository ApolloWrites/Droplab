import { CharacterPose } from '@/components/CharacterViewer';

export type StudioMode = 'character' | 'merch' | 'story' | 'brand' | 'world' | 'radar';
export type ThemeMode = 'light' | 'dark';

export interface DraftVariant {
  id: string;
  dataUrl: string;
  base64: string;
  mimeType: string;
  prompt: string;
  instruction?: string;
  createdAt: number;
}

export interface StoryPage {
  title: string;
  text: string;
  illustration_url?: string | null;
  draftDataUrl?: string | null;
  draftBase64?: string | null;
  draftMimeType?: string | null;
}

export interface TreeNodeData {
  id: string;
  type: 'world' | 'brand' | 'character' | 'book' | 'design';
  name: string;
  description?: string;
  image_url?: string | null;
  lore_summary?: string | null;
  brand_id?: number | null;
  world_id?: number | null;
  status?: string;
  content?: { chapters?: StoryPage[] };
  ai_metadata?: Record<string, any>;
  children?: TreeNodeData[];
}

export interface CreatorUser {
  id: number;
  org_id: number;
  username: string;
  email?: string;
  full_name?: string;
  role: string;
  require_approval?: boolean;
}

export const MODE_META: Record<
  StudioMode,
  { label: string; shortLabel: string; icon: string; accent: string; description: string }
> = {
  character: {
    label: 'Character',
    shortLabel: 'Hero',
    icon: '🐱',
    accent: 'from-violet-500 to-indigo-500',
    description: 'Design & animate 2D characters',
  },
  merch: {
    label: 'Merch',
    shortLabel: 'Merch',
    icon: '👕',
    accent: 'from-amber-500 to-orange-500',
    description: 'Mockup shirts, mugs & stickers',
  },
  story: {
    label: 'Story',
    shortLabel: 'Story',
    icon: '📖',
    accent: 'from-sky-500 to-indigo-500',
    description: 'Write & illustrate two-page spreads',
  },
  brand: {
    label: 'Brand',
    shortLabel: 'Brand',
    icon: '✨',
    accent: 'from-blue-500 to-cyan-500',
    description: 'Create logos & franchise identities',
  },
  world: {
    label: 'World',
    shortLabel: 'World',
    icon: '🌎',
    accent: 'from-emerald-500 to-teal-500',
    description: 'Forge universes, lore & cover art',
  },
  radar: {
    label: 'Radar',
    shortLabel: 'Radar',
    icon: '📡',
    accent: 'from-fuchsia-500 to-pink-500',
    description: 'Discover trending merch niches',
  },
};

export const CHARACTER_POSES: CharacterPose[] = ['idle', 'heroic', 'stealth', 'victory', 'flying'];
