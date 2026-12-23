import { useEffect, useRef, useState } from 'react';
import { ComponentTypeIconBadge, getComponentDisplayLabel } from './layerDisplay';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Calendar,
  CalendarCheck,
  ChevronLeft,
  Clock,
  Code2,
  Compass,
  Copy,
  Crown,
  Eye,
  EyeOff,
  FilePlus2,
  Flower2,
  FolderOpen,
  GalleryHorizontal,
  Gift,
  Grid2x2,
  Heart,
  Image as ImageIcon,
  Layers,
  LayoutPanelTop,
  Lock,
  Mail,
  MailCheck,
  MapPin,
  Minus,
  MousePointerClick,
  Music,
  Palette,
  Plus,
  Settings,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  Trash2,
  Type,
  Unlock,
  Upload,
  Video,
  Wand2,
} from 'lucide-react';
import type { ComponentType, InvitationPage } from '../../core/document/schema';
import { resolveFrame } from '../../core/document/defaults';
import { EASING_PRESETS } from '../../core/animation/engine';
import { parseYouTubeUrl } from '../../core/utils/youtube';
import { generateId } from '../../core/utils/tokens';
import { repository } from '../../services/repository';
import { useAuthStore } from '../../services/authStore';
import { useEditorStore } from './editorStore';
import { SlidingPillGroup } from '../../components/ui/SlidingPillGroup';
import { InspectorContent } from './RightInspector';
import { AnimationsPanel } from './AnimationsPanel';
import { SettingsPanel } from './SettingsPanel';
import { AssetsPanel } from './AssetsPanel';
import { AudioSegmentEditor } from './AudioSegmentEditor';
import { MonogramGenerator } from './MonogramGenerator';
import { serializeDragAsset } from './canvasMediaIntake';
import { getToolCatalog, SHAPE_SVG_PATHS } from './toolPresets';

type DrawerTab =
  | 'picker'
  | 'inspector'
  | 'assets'
  | 'animations'
  | 'pages'
  | 'layers'
  | 'uploads'
  | 'audio'
  | 'background'
  | 'theme'
  | 'settings';

const PICKER_ICON_MAP: Record<string, typeof Sparkles> = {
  sparkles: Sparkles,
  heart: Heart,
  calendar: Calendar,
  'map-pin': MapPin,
  music: Music,
  gift: Gift,
  star: Star,
  flower: Flower2,
  crown: Crown,
  award: Award,
  mail: Mail,
};

/**
 * Photoshop-style permanent slim icon-only component toolbox.
 */
const TOOLBOX_COMPONENTS: Array<{
  type: ComponentType;
  label: string;
  icon: typeof Type;
}> = [
  { type: 'text', label: 'Add Text', icon: Type },
  { type: 'image', label: 'Add Image', icon: ImageIcon },
  { type: 'shape', label: 'Add Shape', icon: Square },
  { type: 'button', label: 'Add Button', icon: MousePointerClick },
  { type: 'divider', label: 'Add Divider', icon: Minus },
  { type: 'icon', label: 'Add Icon', icon: Sparkles },
  { type: 'countdown', label: 'Add Countdown', icon: Clock },
  { type: 'event-info', label: 'Add Event Info', icon: Calendar },
  { type: 'map', label: 'Add Map', icon: MapPin },
  { type: 'calendar', label: 'Add Calendar Button', icon: CalendarCheck },
  { type: 'rsvp', label: 'Add RSVP Form', icon: MailCheck },
  { type: 'couple-profile', label: 'Add Couple Profile', icon: Heart },
  { type: 'gallery', label: 'Add Photo Gallery', icon: Grid2x2 },
  { type: 'slider', label: 'Add Image Slider', icon: GalleryHorizontal },
  { type: 'video', label: 'Add Video', icon: Video },
  { type: 'audio', label: 'Add Audio Player', icon: Music },
  { type: 'banner', label: 'Add Hero Banner', icon: LayoutPanelTop },
  { type: 'navigation', label: 'Add Navigation', icon: Compass },
  { type: 'reusable-block', label: 'Add Reusable Card', icon: Shapes },
  { type: 'custom-html', label: 'Add Custom HTML', icon: Code2 },
];

const GRADIENT_PRESETS = [
  'linear-gradient(135deg, #faf7f2 0%, #efe6d5 100%)',
  'linear-gradient(135deg, #f6f8f5 0%, #dce5dc 100%)',
  'linear-gradient(135deg, #18181b 0%, #2e2620 100%)',
  'linear-gradient(135deg, #fdf2ee 0%, #f3d7cc 100%)',
  'linear-gradient(135deg, #f3ede2 0%, #e8dec9 100%)',
  'linear-gradient(135deg, #171f31 0%, #22304d 100%)',
];

const SOLID_SWATCHES = [
  '#faf7f2',
  '#f3ede2',
  '#ffffff',
  '#f6f8f5',
  '#fdf8f5',
  '#e9ebef',
  '#171f31',
  '#141416',
];

export function TopToolsBar({
  activeTool,
  onSelectTool,
}: {
  activeTool: ComponentType | null;
  onSelectTool: (type: ComponentType) => void;
}) {
  return (
    <div
      role="toolbar"
      aria-label="Canvas tools"
      className="flex h-10 shrink-0 items-center justify-center border-b border-white/10 bg-[var(--panel)] px-3"
    >
      <div
        className="flex max-w-full items-center gap-1 overflow-x-auto"
        style={{ scrollbarWidth: 'none' }}
      >
        <span className="mr-1 shrink-0 text-[9px] font-bold uppercase tracking-widest text-[var(--panel-muted)]/75">
          Tools
        </span>
        <span className="mr-1 h-4 w-px shrink-0 bg-white/10" aria-hidden="true" />
        {TOOLBOX_COMPONENTS.map((tool) => {
          const Icon = tool.icon;
          const active = activeTool === tool.type;
          return (
            <button
              key={tool.type}
              type="button"
              onClick={() => onSelectTool(tool.type)}
              title={tool.label}
              aria-label={tool.label}
              className={`flex h-7 w-8 shrink-0 items-center justify-center rounded-[8px] transition-colors ${
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'text-[var(--panel-muted)] hover:bg-[var(--panel-2)] hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function LeftSidebar({
  externalToolRequest,
  onActiveToolChange,
}: {
  externalToolRequest?: { type: ComponentType; seq: number } | null;
  onActiveToolChange?: (type: ComponentType | null) => void;
} = {}) {
  const { user } = useAuthStore();
  const {
    document,
    activePageId,
    selectedIds,
    backgroundSelectTick,
    openAnimationsPanelTick,
    breakpoint,
    setActivePage,
    setSelectedIds,
    addComponent,
    toggleLock,
    toggleHide,
    setComponentBreakpointVisibility,
    reorderLayer,
    groupSelected,
    ungroupSelected,
    addPage,
    duplicatePage,
    deletePage,
    reorderPages,
    updatePageBackground,
    updatePageCanvasSize,
    updatePageTransitionConfig,
    applyPageTransitionToAll,
    triggerPageTransitionPreview,
    applyTheme,
    updateAudio,
    addMediaAsset,
    addCustomFont,
  } = useEditorStore();

  const [drawerTab, setDrawerTab] = useState<DrawerTab>('picker');
  const [activeToolType, setActiveToolType] = useState<ComponentType>('shape');
  const [textPickerMode, setTextPickerMode] = useState<'styles' | 'monogram'>('styles');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [uploadFolder, setUploadFolder] = useState('All Media');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [selectiveTheme, setSelectiveTheme] = useState(true);
  const [customThemeName, setCustomThemeName] = useState('');
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fontInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const prevSelectionKey = useRef('');
  const prevBgTick = useRef(backgroundSelectTick);
  const prevAnimTick = useRef(openAnimationsPanelTick);
  const prevToolReqSeq = useRef(0);

  // Auto-open Edit inspector when any object is selected on canvas
  useEffect(() => {
    const key = selectedIds.join(',');
    if (key && key !== prevSelectionKey.current) {
      setDrawerTab('inspector');
      setDrawerOpen(true);
    }
    prevSelectionKey.current = key;
  }, [selectedIds]);

  // Auto-open Canvas Background settings when user clicks empty background on canvas
  useEffect(() => {
    if (backgroundSelectTick > prevBgTick.current) {
      setDrawerTab('background');
      setDrawerOpen(true);
    }
    prevBgTick.current = backgroundSelectTick;
  }, [backgroundSelectTick]);

  // Open dedicated Animations panel when requested from Inspector or elsewhere
  useEffect(() => {
    if (openAnimationsPanelTick > prevAnimTick.current) {
      setDrawerTab('animations');
      setDrawerOpen(true);
    }
    prevAnimTick.current = openAnimationsPanelTick;
  }, [openAnimationsPanelTick]);

  // Respond when user clicks a tool icon in the horizontal TopToolsBar
  useEffect(() => {
    if (!externalToolRequest || externalToolRequest.seq === prevToolReqSeq.current) return;
    prevToolReqSeq.current = externalToolRequest.seq;
    const toolType = externalToolRequest.type;
    if (drawerOpen && drawerTab === 'picker' && activeToolType === toolType) {
      setDrawerOpen(false);
    } else {
      setActiveToolType(toolType);
      setDrawerTab('picker');
      setDrawerOpen(true);
    }
  }, [externalToolRequest, drawerOpen, drawerTab, activeToolType]);

  // Keep TopToolsBar highlight in sync with drawer state
  useEffect(() => {
    onActiveToolChange?.(drawerOpen && drawerTab === 'picker' ? activeToolType : null);
  }, [drawerOpen, drawerTab, activeToolType, onActiveToolChange]);

  if (!document) return null;
  const activePage = document.pages.find((p) => p.id === activePageId);
  if (!activePage) return null;

  const themes = repository.listThemes(user);

  const handleBatchImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !user) return;
    setUploading(true);
    setUploadError(null);
    try {
      for (const file of Array.from(files)) {
        const asset = await repository.uploadAsset(user, file, 'image', uploadFolder);
        addMediaAsset(asset);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleFontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    setUploadError(null);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase();
      const format =
        ext === 'woff2' || ext === 'woff' || ext === 'ttf' || ext === 'otf' ? ext : 'woff2';
      const asset = await repository.uploadAsset(user, file, 'font', 'Fonts');
      const familyName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      addMediaAsset(asset);
      const savedFont = await repository.saveCustomFont(user, {
        id: generateId('fnt'),
        familyName,
        format,
        url: asset.url,
        weight: '400',
        style: 'normal',
        sizeBytes: file.size,
        source: 'upload',
      });
      addCustomFont(savedFont);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Font upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    setUploadError(null);
    try {
      const asset = await repository.uploadAsset(user, file, 'audio', 'Audio');
      addMediaAsset(asset);
      updateAudio({
        enabled: true,
        sourceType: 'upload',
        audioUrl: asset.url,
        title: file.name.replace(/\.[^.]+$/, ''),
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Audio upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const panelTabs: Array<{ id: DrawerTab; label: string; icon: typeof SlidersHorizontal }> = [
    { id: 'inspector', label: 'Object Properties', icon: SlidersHorizontal },
    { id: 'assets', label: 'Vector Asset Library', icon: Flower2 },
    { id: 'animations', label: 'Animations', icon: Wand2 },
    { id: 'background', label: 'Background & Canvas', icon: ImageIcon },
    { id: 'pages', label: 'Pages', icon: FilePlus2 },
    { id: 'layers', label: 'Layers', icon: Layers },
    { id: 'uploads', label: 'Media & Fonts', icon: Upload },
    { id: 'audio', label: 'Music & Audio', icon: Music },
    { id: 'theme', label: 'Global Theme', icon: Palette },
    { id: 'settings', label: 'Editor Settings & Shortcuts', icon: Settings },
  ];

  const handlePanelClick = (nextTab: DrawerTab) => {
    if (drawerOpen && drawerTab === nextTab) {
      setDrawerOpen(false);
    } else {
      setDrawerTab(nextTab);
      setDrawerOpen(true);
    }
  };

  const toolCatalog = getToolCatalog(activeToolType, document.theme);

  const sortedLayers = [...activePage.components].sort((a, b) => b.zIndex - a.zIndex);
  const ytValidation = document.audio.youtubeUrl
    ? parseYouTubeUrl(document.audio.youtubeUrl)
    : null;

  return (
    <aside className="relative flex h-full shrink-0 border-r border-[var(--line)] bg-[var(--card)]">
      {/* Slim Single-Column Vertical Panels Rail (1 row vertically) */}
      <div className="flex h-full w-[48px] shrink-0 flex-col items-center overflow-y-auto bg-[var(--panel)] px-1 py-2.5">
        <div className="mb-2 text-center text-[8px] font-bold uppercase tracking-widest text-[var(--panel-muted)]/70">
          Panels
        </div>
        <div className="flex flex-col items-center gap-1">
          {panelTabs.map((t) => {
            const Icon = t.icon;
            const active = drawerOpen && drawerTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handlePanelClick(t.id)}
                title={t.label}
                aria-label={t.label}
                className={`flex h-8 w-8 items-center justify-center rounded-[8px] transition-colors ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--panel-muted)] hover:bg-[var(--panel-2)] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Smooth Collapsible Contextual Drawer (Properties, Background, Layers, Pages, etc.) */}
      <div
        aria-hidden={!drawerOpen}
        className={`relative h-full overflow-hidden transition-[width,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          drawerOpen ? 'w-60 opacity-100' : 'pointer-events-none w-0 opacity-0'
        }`}
      >
        <div
          className={`h-full w-60 overflow-y-auto p-3 text-xs transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            drawerOpen ? 'translate-x-0' : '-translate-x-3'
          }`}
        >
          {drawerTab === 'picker' && (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink)]">
                    {toolCatalog.title}
                  </h3>
                  <p className="mt-0.5 text-[10.5px] leading-snug text-[var(--muted)]">
                    {toolCatalog.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close tool picker"
                  className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--card-2)] hover:text-[var(--ink)]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              </div>

              {activeToolType === 'text' && (
                <SlidingPillGroup
                  ariaLabel="Mode teks"
                  value={textPickerMode}
                  onChange={setTextPickerMode}
                  size="sm"
                  fullWidth
                  options={[
                    { value: 'styles', label: 'Text Styles' },
                    { value: 'monogram', label: 'Inisial & Lockup' },
                  ]}
                />
              )}

              {activeToolType === 'text' && textPickerMode === 'monogram' ? (
                <MonogramGenerator />
              ) : (
                <div
                  className={
                    toolCatalog.layout === 'grid-3'
                      ? 'grid grid-cols-3 gap-1.5'
                      : toolCatalog.layout === 'grid-2'
                        ? 'grid grid-cols-2 gap-2'
                        : 'space-y-1.5'
                  }
                >
                {toolCatalog.presets.map((preset) => {
                  if (preset.previewKind === 'shape') {
                    const sk = preset.shapeKind ?? 'rectangle';
                    const svgPath = SHAPE_SVG_PATHS[sk];
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => addComponent(toolCatalog.type, preset.overrides)}
                        className="group flex flex-col items-center gap-1 rounded-[12px] border border-[var(--line)] bg-[var(--card-2)]/60 p-2 text-center transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                      >
                        <div className="flex h-9 w-9 items-center justify-center">
                          {svgPath ? (
                            <svg
                              viewBox="0 0 100 100"
                              preserveAspectRatio={sk === 'ribbon' ? 'none' : 'xMidYMid meet'}
                              className="h-7 w-7 text-[var(--ink)] transition-transform group-hover:scale-105"
                            >
                              <path d={svgPath} fill="currentColor" />
                            </svg>
                          ) : sk === 'frame-outline' ? (
                            <span className="h-7 w-7 rounded-[5px] border-2 border-[var(--ink)]" />
                          ) : (
                            <span
                              className="bg-[var(--ink)] transition-transform group-hover:scale-105"
                              style={{
                                width: sk === 'pill' || sk === 'oval' ? 30 : sk === 'arch' ? 22 : 26,
                                height: sk === 'pill' ? 14 : sk === 'oval' ? 18 : sk === 'arch' ? 28 : 26,
                                borderRadius:
                                  sk === 'circle' || sk === 'oval' || sk === 'pill'
                                    ? '9999px'
                                    : sk === 'rounded'
                                      ? '7px'
                                      : sk === 'arch'
                                        ? '9999px 9999px 3px 3px'
                                        : '2px',
                              }}
                            />
                          )}
                        </div>
                        <span className="truncate text-[10px] font-medium text-[var(--ink-2)]">
                          {preset.label}
                        </span>
                      </button>
                    );
                  }

                  if (preset.previewKind === 'icon') {
                    const IconComp = PICKER_ICON_MAP[preset.iconName ?? 'sparkles'] ?? Sparkles;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => addComponent(toolCatalog.type, preset.overrides)}
                        className="flex flex-col items-center gap-1 rounded-[12px] border border-[var(--line)] bg-[var(--card-2)]/60 p-2 text-center transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                      >
                        <IconComp className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.6} />
                        <span className="truncate text-[10px] font-medium text-[var(--ink-2)]">
                          {preset.label}
                        </span>
                      </button>
                    );
                  }

                  if (preset.previewKind === 'divider') {
                    const dv = preset.dividerVariant ?? 'line';
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => addComponent(toolCatalog.type, preset.overrides)}
                        className="flex w-full flex-col gap-1.5 rounded-[12px] border border-[var(--line)] bg-[var(--card-2)]/60 px-3 py-2.5 text-left transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                      >
                        <div className="flex h-4 w-full items-center gap-2 text-[var(--ink)]">
                          {dv === 'dotted' ? (
                            <span className="w-full border-t-2 border-dotted border-current" />
                          ) : dv === 'double' ? (
                            <span className="w-full border-t-[3px] border-double border-current" />
                          ) : dv === 'thick' ? (
                            <span className="h-1 w-full rounded-full bg-current" />
                          ) : (
                            <>
                              <span className="h-px flex-1 bg-current" />
                              {dv === 'ornament' && <Sparkles className="h-3 w-3 shrink-0" />}
                              <span className="h-px flex-1 bg-current" />
                            </>
                          )}
                        </div>
                        <span className="text-[10.5px] font-semibold text-[var(--ink-2)]">
                          {preset.label}
                        </span>
                      </button>
                    );
                  }

                  if (preset.previewKind === 'button') {
                    const st = preset.overrides.style;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => addComponent(toolCatalog.type, preset.overrides)}
                        className="flex w-full flex-col items-start gap-1.5 rounded-[12px] border border-[var(--line)] bg-[var(--card-2)]/60 p-2.5 text-left transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                      >
                        <span
                          className="inline-flex h-7 items-center px-3 text-[11px] font-semibold"
                          style={{
                            backgroundColor: st?.backgroundColor ?? 'var(--panel)',
                            color: st?.color ?? '#ffffff',
                            borderRadius: st?.borderRadius ?? 999,
                            border: st?.borderWidth
                              ? `${st.borderWidth}px solid ${st.borderColor ?? 'currentColor'}`
                              : undefined,
                          }}
                        >
                          {String(preset.overrides.props?.label ?? preset.label)}
                        </span>
                        <span className="text-[10px] font-medium text-[var(--muted)]">
                          {preset.label}
                        </span>
                      </button>
                    );
                  }

                  if (preset.previewKind === 'text') {
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => addComponent(toolCatalog.type, preset.overrides)}
                        className="flex w-full flex-col gap-0.5 rounded-[12px] border border-[var(--line)] bg-[var(--card-2)]/60 px-3 py-2.5 text-left transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                      >
                        <div className="truncate text-sm font-semibold text-[var(--ink)]">
                          {preset.sampleText ?? preset.label}
                        </div>
                        <div className="text-[10px] font-semibold text-[var(--accent-text)]">
                          {preset.label}
                        </div>
                        {preset.description && (
                          <div className="text-[10px] leading-snug text-[var(--muted)]">
                            {preset.description}
                          </div>
                        )}
                      </button>
                    );
                  }

                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => addComponent(toolCatalog.type, preset.overrides)}
                      className="flex w-full flex-col gap-0.5 rounded-[12px] border border-[var(--line)] bg-[var(--card-2)]/60 px-2.5 py-2 text-left transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                    >
                      <span className="text-[11px] font-semibold text-[var(--ink)]">
                        {preset.label}
                      </span>
                      {preset.description && (
                        <span className="text-[10px] leading-snug text-[var(--muted)]">
                          {preset.description}
                        </span>
                      )}
                    </button>
                  );
                })}
                </div>
              )}
            </div>
          )}

          {drawerTab === 'inspector' && <InspectorContent />}

          {drawerTab === 'assets' && <AssetsPanel />}

          {drawerTab === 'animations' && <AnimationsPanel />}

          {drawerTab === 'settings' && <SettingsPanel />}

          {drawerTab === 'pages' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Pages ({document.pages.length})
                </h3>
                <button
                  type="button"
                  onClick={() => addPage()}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-ink)]"
                >
                  <Plus className="h-3 w-3" />
                  Add
                </button>
              </div>

              <div className="space-y-1.5">
                {document.pages.map((p, idx) => (
                  <div
                    key={p.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setActivePage(p.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActivePage(p.id);
                      }
                    }}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border p-2.5 transition-colors ${
                      p.id === activePageId
                        ? 'border-[var(--panel)] bg-[var(--panel)] text-white'
                        : 'border-[var(--line)] bg-white text-[var(--ink-2)] hover:bg-[var(--card-2)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">
                        {idx + 1}. {p.name}
                      </div>
                      <div className="text-[10px] opacity-65">{p.components.length} layers</div>
                    </div>
                    <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        aria-label="Move page up"
                        onClick={() => reorderPages(idx, idx - 1)}
                        disabled={idx === 0}
                        className="rounded p-1 opacity-75 hover:opacity-100 disabled:opacity-25"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="Move page down"
                        onClick={() => reorderPages(idx, idx + 1)}
                        disabled={idx === document.pages.length - 1}
                        className="rounded p-1 opacity-75 hover:opacity-100 disabled:opacity-25"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="Duplicate page"
                        onClick={() => duplicatePage(p.id)}
                        className="rounded p-1 opacity-75 hover:opacity-100"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      {document.pages.length > 1 && (
                        <button
                          type="button"
                          aria-label="Delete page"
                          onClick={() => deletePage(p.id)}
                          className="rounded p-1 opacity-75 hover:text-rose-400 hover:opacity-100"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 border-t border-[var(--line)] pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                    Page Transition
                  </span>
                  <button
                    type="button"
                    onClick={triggerPageTransitionPreview}
                    className="rounded-full bg-[var(--panel)] px-2.5 py-0.5 text-[10px] font-semibold text-white hover:bg-[var(--panel-2)]"
                  >
                    Preview
                  </button>
                </div>

                <label className="block text-[10px] font-medium text-[var(--muted)]">
                  Efek Perpindahan
                  <select
                    value={activePage.transition}
                    onChange={(e) =>
                      updatePageTransitionConfig({
                        transition: e.target.value as InvitationPage['transition'],
                      })
                    }
                    className="mt-0.5 w-full rounded-lg border border-[var(--line-2)] bg-white px-2.5 py-1.5 text-xs text-[var(--ink)]"
                  >
                    <option value="none">None</option>
                    <option value="fade">Fade</option>
                    <option value="slide-up">Slide Up</option>
                    <option value="slide-down">Slide Down</option>
                    <option value="slide-left">Slide Left</option>
                    <option value="slide-right">Slide Right</option>
                    <option value="zoom">Zoom</option>
                    <option value="blur">Focus Blur</option>
                    <option value="flip">3D Flip</option>
                  </select>
                </label>

                {activePage.transition !== 'none' && (
                  <>
                    <label className="block text-[10.5px] text-[var(--ink-2)]">
                      <span className="flex justify-between">
                        <span>Duration</span>
                        <span className="tabular-nums text-[var(--muted)]">
                          {activePage.transitionDurationMs ?? 520}ms
                        </span>
                      </span>
                      <input
                        type="range"
                        min={150}
                        max={2000}
                        step={50}
                        value={activePage.transitionDurationMs ?? 520}
                        onChange={(e) =>
                          updatePageTransitionConfig({
                            transitionDurationMs: Number(e.target.value),
                          })
                        }
                        className="mt-1 w-full accent-[var(--accent)]"
                      />
                    </label>

                    <label className="block text-[10.5px] text-[var(--ink-2)]">
                      <span className="flex justify-between">
                        <span>Delay</span>
                        <span className="tabular-nums text-[var(--muted)]">
                          {activePage.transitionDelayMs ?? 0}ms
                        </span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={1000}
                        step={50}
                        value={activePage.transitionDelayMs ?? 0}
                        onChange={(e) =>
                          updatePageTransitionConfig({
                            transitionDelayMs: Number(e.target.value),
                          })
                        }
                        className="mt-1 w-full accent-[var(--accent)]"
                      />
                    </label>

                    <label className="block text-[10px] font-medium text-[var(--muted)]">
                      Easing
                      <select
                        value={
                          activePage.transitionEasing ?? 'cubic-bezier(0.22, 1, 0.36, 1)'
                        }
                        onChange={(e) =>
                          updatePageTransitionConfig({ transitionEasing: e.target.value })
                        }
                        className="mt-0.5 w-full rounded-lg border border-[var(--line-2)] bg-white px-2.5 py-1.5 text-xs text-[var(--ink)]"
                      >
                        {EASING_PRESETS.map((ep) => (
                          <option key={ep.value} value={ep.value}>
                            {ep.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}

                {document.pages.length > 1 && (
                  <button
                    type="button"
                    onClick={applyPageTransitionToAll}
                    className="w-full rounded-xl border border-[var(--line-2)] bg-[var(--card-2)] py-1.5 text-[11px] font-semibold text-[var(--ink-2)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]"
                  >
                    Terapkan ke Semua Halaman ({document.pages.length})
                  </button>
                )}
              </div>
            </div>
          )}

          {drawerTab === 'layers' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Layers ({sortedLayers.length})
                </h3>
                <div className="flex gap-1">
                  {selectedIds.length >= 2 && (
                    <button
                      type="button"
                      onClick={groupSelected}
                      className="rounded bg-[var(--card-2)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-2)] hover:bg-[var(--well)]"
                    >
                      Group
                    </button>
                  )}
                  {selectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={ungroupSelected}
                      className="rounded bg-[var(--card-2)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-2)] hover:bg-[var(--well)]"
                    >
                      Ungroup
                    </button>
                  )}
                </div>
              </div>

              {sortedLayers.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--line-2)] p-4 text-center text-[var(--muted)]">
                  No layers on this page yet.
                </p>
              ) : (
                <div className="space-y-1">
                  {sortedLayers.map((cmp) => {
                    const selected = selectedIds.includes(cmp.id);
                    const visD = resolveFrame(cmp.layout, 'desktop', activePage?.canvas).visible;
                    const visT = resolveFrame(cmp.layout, 'tablet', activePage?.canvas).visible;
                    const visM = resolveFrame(cmp.layout, 'mobile', activePage?.canvas).visible;
                    const visCurrent =
                      breakpoint === 'desktop' ? visD : breakpoint === 'tablet' ? visT : visM;
                    return (
                      <div
                        key={cmp.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedIds([cmp.id])}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedIds([cmp.id]);
                          }
                        }}
                        className={`flex cursor-pointer items-center justify-between gap-1 rounded-lg border px-2 py-1.5 transition-opacity ${
                          !visCurrent || cmp.hidden ? 'opacity-50' : ''
                        } ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]'
                            : 'border-[var(--line)] bg-white text-[var(--ink-2)] hover:bg-[var(--card-2)]'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <ComponentTypeIconBadge cmp={cmp} active={selected} />
                          <div className="min-w-0 flex-1">
                            <div
                              title={getComponentDisplayLabel(cmp)}
                              className="truncate font-semibold"
                            >
                              {getComponentDisplayLabel(cmp)}
                            </div>
                            <div className="flex items-center gap-1 text-[10px] text-[var(--muted)]">
                              <span>
                                {cmp.type}
                                {cmp.groupId ? ' · grp' : ''}
                              </span>
                              <span
                                className="inline-flex items-center gap-0.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {(
                                  [
                                    ['desktop', 'D', visD],
                                    ['tablet', 'T', visT],
                                    ['mobile', 'M', visM],
                                  ] as const
                                ).map(([bpKey, letter, active]) => (
                                  <button
                                    key={bpKey}
                                    type="button"
                                    onClick={() =>
                                      setComponentBreakpointVisibility(cmp.id, bpKey, !active)
                                    }
                                    title={`${active ? 'Tampil' : 'Tersembunyi'} di ${bpKey} — klik untuk toggle`}
                                    className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded text-[8.5px] font-bold transition ${
                                      active
                                        ? 'bg-[var(--accent)]/15 text-[var(--accent-text)]'
                                        : 'bg-stone-100 text-stone-300 hover:text-stone-500'
                                    }`}
                                  >
                                    {letter}
                                  </button>
                                ))}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            aria-label="Bring forward"
                            onClick={() => reorderLayer(cmp.id, 'up')}
                            className="rounded p-1 text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            aria-label="Send backward"
                            onClick={() => reorderLayer(cmp.id, 'down')}
                            className="rounded p-1 text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            aria-label={cmp.locked ? 'Unlock layer' : 'Lock layer'}
                            onClick={() => toggleLock(cmp.id)}
                            className="rounded p-1 text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]"
                          >
                            {cmp.locked ? (
                              <Lock className="h-3 w-3 text-[var(--accent-text)]" />
                            ) : (
                              <Unlock className="h-3 w-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label={cmp.hidden ? 'Show layer' : 'Hide layer'}
                            onClick={() => toggleHide(cmp.id)}
                            className="rounded p-1 text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]"
                          >
                            {cmp.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {drawerTab === 'uploads' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Media & Custom Fonts
                </h3>

                <div className="flex items-center gap-1.5">
                  <FolderOpen className="h-3.5 w-3.5 text-[var(--muted)]" />
                  <input
                    type="text"
                    value={uploadFolder}
                    onChange={(e) => setUploadFolder(e.target.value)}
                    placeholder="Collection folder"
                    className="w-full rounded-lg border border-[var(--line-2)] px-2 py-1 text-xs"
                  />
                </div>

                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleBatchImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => imageInputRef.current?.click()}
                  className="inv-btn-primary h-9 w-full text-xs"
                >
                  {uploading ? 'Uploading...' : 'Upload Images'}
                </button>

                <input
                  ref={fontInputRef}
                  type="file"
                  accept=".woff2,.woff,.ttf,.otf"
                  onChange={handleFontUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fontInputRef.current?.click()}
                  className="inv-btn-secondary h-9 w-full text-xs"
                >
                  Upload Custom Font
                </button>

                {uploadError && (
                  <p className="rounded-lg bg-[var(--bad-soft)] p-2 text-[11px] text-[var(--bad)]">
                    {uploadError}
                  </p>
                )}
              </div>

              {document.customFonts.length > 0 && (
                <div>
                  <h4 className="mb-1.5 text-[11px] font-semibold text-[var(--muted)]">
                    Custom Fonts
                  </h4>
                  <div className="space-y-1">
                    {document.customFonts.map((f) => (
                      <div
                        key={f.id}
                        className="rounded-lg border border-[var(--line)] px-2.5 py-1.5"
                        style={{ fontFamily: f.familyName }}
                      >
                        <div className="font-medium text-[var(--ink)]">{f.familyName}</div>
                        <div className="font-sans text-[10px] uppercase text-[var(--muted)]">
                          {f.format}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h4 className="mb-1.5 text-[11px] font-semibold text-[var(--muted)]">
                  Uploaded Images ({document.mediaAssets.filter((a) => a.kind === 'image').length})
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {document.mediaAssets
                    .filter((a) => a.kind === 'image')
                    .map((asset) => (
                      <button
                        key={asset.id}
                        type="button"
                        draggable
                        onDragStart={(e) =>
                          serializeDragAsset(e.dataTransfer, {
                            kind: 'image',
                            name: asset.name,
                            url: asset.url,
                            alt: asset.name,
                            isTransparent: /\.(png|svg|webp)$/i.test(asset.name),
                          })
                        }
                        onClick={() =>
                          addComponent('image', {
                            name: asset.name,
                            props: { src: asset.url, alt: asset.name, caption: '' },
                          })
                        }
                        className="group relative aspect-square overflow-hidden rounded-lg border border-[var(--line)]"
                      >
                        <img
                          src={asset.url}
                          alt={asset.name}
                          className="h-full w-full object-cover transition-transform group-hover:scale-105"
                        />
                      </button>
                    ))}
                </div>
              </div>
            </div>
          )}

          {drawerTab === 'audio' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Project Music
                </h3>
                <label className="flex items-center gap-1.5 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={document.audio.enabled}
                    onChange={(e) => updateAudio({ enabled: e.target.checked })}
                  />
                  <span>Enabled</span>
                </label>
              </div>

              <SlidingPillGroup
                ariaLabel="Audio source type"
                value={document.audio.sourceType === 'youtube' ? 'youtube' : 'upload'}
                onChange={(src) => updateAudio({ sourceType: src })}
                variant="accent"
                size="sm"
                fullWidth
                options={[
                  { value: 'upload', label: 'Audio File' },
                  { value: 'youtube', label: 'YouTube' },
                ]}
              />

              {document.audio.sourceType === 'upload' ? (
                <div className="space-y-2">
                  <input
                    ref={audioInputRef}
                    type="file"
                    accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4"
                    onChange={handleAudioUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => audioInputRef.current?.click()}
                    className="inv-btn-secondary h-9 w-full text-xs"
                  >
                    Upload MP3 / WAV Track
                  </button>
                  <input
                    type="url"
                    value={document.audio.audioUrl}
                    onChange={(e) => updateAudio({ audioUrl: e.target.value, enabled: true })}
                    placeholder="Or paste direct audio URL"
                    className="w-full rounded-lg border border-[var(--line-2)] px-2.5 py-1.5 text-xs"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold text-[var(--muted)]">
                    YouTube Video URL
                  </label>
                  <input
                    type="url"
                    value={document.audio.youtubeUrl}
                    onChange={(e) => updateAudio({ youtubeUrl: e.target.value, enabled: true })}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full rounded-lg border border-[var(--line-2)] px-2.5 py-1.5 text-xs"
                  />
                  {ytValidation && (
                    <p
                      className={`text-[11px] ${
                        ytValidation.valid ? 'text-[var(--good)]' : 'text-[var(--bad)]'
                      }`}
                    >
                      {ytValidation.valid
                        ? `Valid YouTube video (${ytValidation.videoId})`
                        : ytValidation.error}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-[var(--muted)]">
                  Track Title
                </label>
                <input
                  type="text"
                  value={document.audio.title}
                  onChange={(e) => updateAudio({ title: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[var(--line-2)] px-2.5 py-1.5 text-xs"
                />
              </div>

              {/* Audio Clip / Segment Trimmer (works for Upload, URL, and YouTube) */}
              <AudioSegmentEditor audio={document.audio} onUpdate={updateAudio} />

              <div className="space-y-2">
                <label className="flex items-center justify-between text-xs">
                  <span>Autoplay after cover</span>
                  <input
                    type="checkbox"
                    checked={document.audio.autoplayAfterCover}
                    onChange={(e) => updateAudio({ autoplayAfterCover: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between text-xs">
                  <span>Loop playback</span>
                  <input
                    type="checkbox"
                    checked={document.audio.loop}
                    onChange={(e) => updateAudio({ loop: e.target.checked })}
                  />
                </label>
                <label className="block text-xs">
                  <span className="flex justify-between">
                    <span>Volume</span>
                    <span>{Math.round(document.audio.volume * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={document.audio.volume}
                    onChange={(e) => updateAudio({ volume: Number(e.target.value) })}
                    className="mt-1 w-full"
                  />
                </label>
              </div>
            </div>
          )}

          {drawerTab === 'background' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Canvas Background
                </h3>
                <p className="mt-0.5 text-[10.5px] text-[var(--muted)]">
                  Editing {activePage.name} ({breakpoint})
                </p>
              </div>

              <SlidingPillGroup
                ariaLabel="Background type"
                value={activePage.background.type}
                onChange={(t) => updatePageBackground({ type: t })}
                variant="accent"
                size="sm"
                fullWidth
                options={[
                  { value: 'color', label: 'Color' },
                  { value: 'gradient', label: 'Gradient' },
                  { value: 'image', label: 'Image' },
                  { value: 'video', label: 'Video' },
                ]}
              />

              {activePage.background.type === 'color' && (
                <div className="space-y-2.5">
                  <label className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-white px-3 py-2">
                    <span className="font-semibold text-[var(--ink-2)]">Background Color</span>
                    <input
                      type="color"
                      value={activePage.background.color}
                      onChange={(e) => updatePageBackground({ color: e.target.value })}
                      className="h-7 w-10 cursor-pointer rounded border border-[var(--line-2)]"
                    />
                  </label>
                  <div>
                    <div className="mb-1.5 text-[10.5px] font-semibold text-[var(--muted)]">
                      Quick Swatches
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {SOLID_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updatePageBackground({ color: hex })}
                          title={hex}
                          className={`h-7 rounded-lg border transition-transform hover:scale-105 ${
                            activePage.background.color === hex
                              ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                              : 'border-[var(--line-2)]'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activePage.background.type === 'gradient' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    {GRADIENT_PRESETS.map((g, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => updatePageBackground({ gradient: g })}
                        className="h-10 rounded-lg border border-[var(--line-2)]"
                        style={{ backgroundImage: g }}
                      />
                    ))}
                  </div>
                  <input
                    type="text"
                    value={activePage.background.gradient ?? ''}
                    onChange={(e) => updatePageBackground({ gradient: e.target.value })}
                    placeholder="CSS linear-gradient(...)"
                    className="w-full rounded-lg border border-[var(--line-2)] px-2.5 py-1.5 text-xs"
                  />
                </div>
              )}

              {activePage.background.type === 'image' && (
                <div className="space-y-2">
                  <input
                    type="url"
                    value={activePage.background.imageUrl ?? ''}
                    onChange={(e) => updatePageBackground({ imageUrl: e.target.value })}
                    placeholder="Background image URL"
                    className="w-full rounded-lg border border-[var(--line-2)] px-2.5 py-1.5 text-xs"
                  />
                  <label className="block text-[11px] font-semibold text-[var(--muted)]">
                    Background Motion
                  </label>
                  <select
                    value={activePage.background.animation}
                    onChange={(e) =>
                      updatePageBackground({
                        animation: e.target.value as
                          | 'none'
                          | 'ken-burns'
                          | 'gradient-shift'
                          | 'subtle-float',
                      })
                    }
                    className="w-full rounded-lg border border-[var(--line-2)] bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="none">Static</option>
                    <option value="ken-burns">Slow Ken Burns</option>
                    <option value="subtle-float">Subtle Float</option>
                  </select>
                </div>
              )}

              {activePage.background.type === 'video' && (
                <input
                  type="url"
                  value={activePage.background.videoUrl ?? ''}
                  onChange={(e) => updatePageBackground({ videoUrl: e.target.value })}
                  placeholder="Background MP4/WebM URL"
                  className="w-full rounded-lg border border-[var(--line-2)] px-2.5 py-1.5 text-xs"
                />
              )}

              <label className="block text-xs">
                <span className="flex justify-between font-medium">
                  <span>Overlay Opacity</span>
                  <span>{Math.round(activePage.background.overlayOpacity * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.05}
                  value={activePage.background.overlayOpacity}
                  onChange={(e) => updatePageBackground({ overlayOpacity: Number(e.target.value) })}
                  className="mt-1 w-full"
                />
              </label>

              <div className="border-t border-[var(--line)] pt-3">
                <label className="block text-[11px] font-semibold text-[var(--muted)]">
                  Canvas Height (px)
                </label>
                <input
                  type="number"
                  min={400}
                  max={4000}
                  step={20}
                  value={activePage.canvas[breakpoint].height}
                  onChange={(e) =>
                    updatePageCanvasSize({ height: Math.max(400, Number(e.target.value)) })
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--line-2)] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          )}

          {drawerTab === 'theme' && (
            <div className="space-y-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                Global Theme System
              </h3>

              <label className="flex items-start gap-2 rounded-xl bg-[var(--card-2)] p-2.5 text-[11px] text-[var(--ink-2)]">
                <input
                  type="checkbox"
                  checked={selectiveTheme}
                  onChange={(e) => setSelectiveTheme(e.target.checked)}
                  className="mt-0.5"
                />
                <span>Selective apply (preserve custom component-level overrides)</span>
              </label>

              <div className="space-y-2">
                {themes.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => applyTheme(t, selectiveTheme)}
                    className={`flex w-full items-center justify-between rounded-xl border p-2.5 text-left transition-colors ${
                      document.theme.id === t.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--line)] bg-white hover:bg-[var(--card-2)]'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-[var(--ink)]">{t.name}</div>
                      <div className="text-[10px] text-[var(--muted)]">
                        {t.headingFont} + {t.bodyFont}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <span
                        className="h-4 w-4 rounded-full border border-[var(--line-2)]"
                        style={{ backgroundColor: t.backgroundColor }}
                      />
                      <span className="h-4 w-4 rounded-full" style={{ backgroundColor: t.primaryColor }} />
                      <span className="h-4 w-4 rounded-full" style={{ backgroundColor: t.accentColor }} />
                    </div>
                  </button>
                ))}
              </div>

              <div className="space-y-2 border-t border-[var(--line)] pt-3">
                <div className="text-[11px] font-semibold text-[var(--muted)]">
                  Customize Active Theme
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['Primary', 'primaryColor'],
                      ['Accent', 'accentColor'],
                      ['Background', 'backgroundColor'],
                      ['Text', 'textColor'],
                    ] as const
                  ).map(([label, key]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-white px-2 py-1"
                    >
                      <span className="text-[11px]">{label}</span>
                      <input
                        type="color"
                        value={document.theme[key]}
                        onChange={(e) =>
                          applyTheme({ ...document.theme, [key]: e.target.value }, selectiveTheme)
                        }
                        className="h-5 w-6 cursor-pointer border-0"
                      />
                    </label>
                  ))}
                </div>

                <div className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={customThemeName}
                    onChange={(e) => setCustomThemeName(e.target.value)}
                    placeholder="Save theme name..."
                    className="flex-1 rounded-lg border border-[var(--line-2)] bg-white px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!user || !customThemeName.trim()) return;
                      repository.saveCustomTheme(user, {
                        ...document.theme,
                        name: customThemeName.trim(),
                      });
                      setCustomThemeName('');
                    }}
                    className="rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-ink)]"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Canva-style Edge Collapse Handle for Contextual Drawer */}
      <button
        type="button"
        onClick={() => setDrawerOpen(false)}
        aria-label="Hide panel"
        title="Hide panel"
        tabIndex={drawerOpen ? 0 : -1}
        className={`absolute -right-3.5 top-1/2 z-20 flex h-12 w-3.5 -translate-y-1/2 items-center justify-center rounded-r-lg border border-l-0 border-[var(--line-2)] bg-[var(--card)] text-[var(--muted)] shadow-sm transition-opacity duration-200 hover:bg-[var(--card-2)] hover:text-[var(--ink)] motion-reduce:transition-none ${
          drawerOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <ChevronLeft className="h-3 w-3" />
      </button>
    </aside>
  );
}
