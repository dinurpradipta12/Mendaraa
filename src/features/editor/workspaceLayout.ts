export type TimelineDockPosition = 'bottom' | 'left' | 'right';
export type PreviewDockPosition = 'right' | 'left' | 'bottom';

export interface StudioLayoutConfig {
  showTopTools: boolean;
  showLeftPanels: boolean;
  showTimeline: boolean;
  showPreview: boolean;
  timelineDock: TimelineDockPosition;
  previewDock: PreviewDockPosition;
}

export interface SavedStudioLayout {
  id: string;
  name: string;
  config: StudioLayoutConfig;
  isActive?: boolean;
  updatedAt?: string;
}

export const DEFAULT_STUDIO_LAYOUT: StudioLayoutConfig = {
  showTopTools: true,
  showLeftPanels: true,
  showTimeline: true,
  showPreview: true,
  timelineDock: 'bottom',
  previewDock: 'right',
};

export const BUILTIN_STUDIO_PRESETS: Array<{
  id: string;
  name: string;
  desc: string;
  config: StudioLayoutConfig;
}> = [
  {
    id: 'default',
    name: 'Default Studio',
    desc: 'Tools atas, Panels kiri, Timeline bawah, Preview kanan',
    config: DEFAULT_STUDIO_LAYOUT,
  },
  {
    id: 'mobile-portrait',
    name: 'Mobile Portrait Focus',
    desc: 'Kanvas tinggi penuh 100%, Timeline di samping kanan, Preview di samping',
    config: {
      showTopTools: true,
      showLeftPanels: true,
      showTimeline: true,
      showPreview: true,
      timelineDock: 'right',
      previewDock: 'right',
    },
  },
  {
    id: 'canvas-left',
    name: 'Canvas Kiri + Side Dock',
    desc: 'Panels & Preview di kiri, Kanvas & Timeline berdampingan penuh',
    config: {
      showTopTools: true,
      showLeftPanels: true,
      showTimeline: true,
      showPreview: true,
      timelineDock: 'right',
      previewDock: 'left',
    },
  },
  {
    id: 'zen-canvas',
    name: 'Zen / Full Canvas',
    desc: 'Sembunyikan Preview & Timeline agar kanvas maksimal',
    config: {
      showTopTools: true,
      showLeftPanels: true,
      showTimeline: false,
      showPreview: false,
      timelineDock: 'bottom',
      previewDock: 'right',
    },
  },
];

const ACTIVE_LAYOUT_STORAGE_KEY = 'mendaraa_active_studio_layout_v1';

export function loadActiveStudioLayout(): StudioLayoutConfig {
  try {
    const raw = localStorage.getItem(ACTIVE_LAYOUT_STORAGE_KEY);
    if (!raw) return DEFAULT_STUDIO_LAYOUT;
    const parsed = JSON.parse(raw) as Partial<StudioLayoutConfig>;
    return {
      showTopTools: parsed.showTopTools ?? true,
      showLeftPanels: parsed.showLeftPanels ?? true,
      showTimeline: parsed.showTimeline ?? true,
      showPreview: parsed.showPreview ?? true,
      timelineDock:
        parsed.timelineDock === 'left' ||
        parsed.timelineDock === 'right' ||
        parsed.timelineDock === 'bottom'
          ? parsed.timelineDock
          : 'bottom',
      previewDock:
        parsed.previewDock === 'left' ||
        parsed.previewDock === 'right' ||
        parsed.previewDock === 'bottom'
          ? parsed.previewDock
          : 'right',
    };
  } catch {
    return DEFAULT_STUDIO_LAYOUT;
  }
}

export function persistActiveStudioLayout(config: StudioLayoutConfig): void {
  try {
    localStorage.setItem(ACTIVE_LAYOUT_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota
  }
}
