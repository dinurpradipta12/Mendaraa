import { create } from 'zustand';
import type {
  Breakpoint,
  CanvasComponent,
  ComponentAnimation,
  ComponentType,
  CustomFontAsset,
  Frame,
  InvitationDocument,
  InvitationPage,
  MediaAssetRef,
  PageBackground,
  ThemeConfig,
} from '../../core/document/schema';
import {
  autoAdjustPageFromMobile,
  type ContentBounds,
  createBlankPage,
  createComponent,
  getPageContentBounds,
  getUniformBreakpointScale,
  resolveEffectiveBreakpoint,
  resolveFrame,
} from '../../core/document/defaults';
import { generateId } from '../../core/utils/tokens';
import { removeImageBackgroundAI } from '../../services/aiBackgroundRemover';

const MAX_HISTORY = 100;

export type SaveStatus = 'saved' | 'saving' | 'dirty' | 'error';
export type RulerUnit = 'px' | 'cm' | 'mm' | 'in';

interface EditorState {
  document: InvitationDocument | null;
  activePageId: string;
  selectedIds: string[];
  isolatedGroupId: string | null;
  breakpoint: Breakpoint;
  zoom: number;
  autoFit: boolean;
  showGrid: boolean;
  snapToGrid: boolean;
  snapToElements: boolean;
  showRulers: boolean;
  rulerUnit: RulerUnit;
  gridSize: number;
  nudgeStep: number;
  clipboard: CanvasComponent[];
  history: InvitationDocument[];
  future: InvitationDocument[];
  saveStatus: SaveStatus;
  lastSavedAt: string | null;
  animationPlayKey: number;
  pageTransitionPlayKey: number;
  backgroundSelectTick: number;
  openAnimationsPanelTick: number;
  aiProcessing: Record<string, { progress: number; stage: string; error?: string }>;
  refineCutoutComponentId: string | null;
  openCutoutRefiner: (componentId: string) => void;
  closeCutoutRefiner: () => void;
  runAiBackgroundRemoval: (componentId: string) => Promise<void>;
  restoreOriginalImage: (componentId: string) => void;

  // Lifecycle
  loadDocument: (doc: InvitationDocument) => void;
  setSaveStatus: (status: SaveStatus, savedAt?: string) => void;

  // View controls
  setActivePage: (pageId: string) => void;
  setSelectedIds: (ids: string[]) => void;
  enterGroupIsolation: (groupId: string, focusComponentId?: string) => void;
  exitGroupIsolation: (reselectGroup?: boolean) => void;
  selectCanvasBackground: () => void;
  toggleSelectId: (id: string) => void;
  setBreakpoint: (bp: Breakpoint) => void;
  setZoom: (zoom: number) => void;
  setFitZoom: (zoom: number) => void;
  setAutoFit: (autoFit: boolean) => void;
  openAnimationsPanel: () => void;
  toggleGrid: () => void;
  toggleSnapToGrid: () => void;
  toggleSnapToElements: () => void;
  toggleRulers: () => void;
  setRulerUnit: (unit: RulerUnit) => void;
  setGridSize: (size: number) => void;
  setNudgeStep: (step: number) => void;
  triggerReplay: () => void;

  // History
  pushSnapshot: () => void;
  undo: () => void;
  redo: () => void;

  // Components
  addComponent: (type: ComponentType, overrides?: Partial<CanvasComponent>) => CanvasComponent | null;
  addComponentGroup: (
    items: Array<{ type: ComponentType; overrides?: Partial<CanvasComponent> }>,
    groupName?: string
  ) => CanvasComponent[];
  updateComponent: (
    id: string,
    updater: (cmp: CanvasComponent) => CanvasComponent,
    recordHistory?: boolean
  ) => void;
  updateComponentFrame: (
    id: string,
    patch: Partial<Frame>,
    recordHistory?: boolean
  ) => void;
  setComponentBreakpointVisibility: (
    id: string,
    targetBp: Breakpoint,
    visible: boolean
  ) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  copySelected: () => void;
  cutSelected: () => void;
  pasteClipboard: (inPlace?: boolean) => void;
  toggleLock: (id: string) => void;
  toggleHide: (id: string) => void;
  renameComponent: (id: string, name: string) => void;
  reorderLayer: (id: string, direction: 'up' | 'down' | 'front' | 'back') => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  alignSelected: (
    alignment: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom'
  ) => void;
  distributeSelected: (axis: 'horizontal' | 'vertical') => void;

  // Pages
  addPage: (name?: string) => void;
  duplicatePage: (pageId: string) => void;
  deletePage: (pageId: string) => void;
  renamePage: (pageId: string, name: string) => void;
  reorderPages: (fromIndex: number, toIndex: number) => void;
  updatePageBackground: (patch: Partial<PageBackground>) => void;
  updatePageCanvasSize: (patch: { width?: number; height?: number }) => void;
  updatePageTransition: (transition: InvitationPage['transition']) => void;
  updatePageTransitionConfig: (
    patch: Partial<
      Pick<
        InvitationPage,
        'transition' | 'transitionDurationMs' | 'transitionDelayMs' | 'transitionEasing'
      >
    >
  ) => void;
  applyPageTransitionToAll: () => void;
  triggerPageTransitionPreview: () => void;
  syncBreakpointFromDesktop: (bp: 'tablet' | 'mobile') => void;
  autoAdjustFromMobile: (
    target: 'tablet' | 'desktop',
    scope?: 'active-page' | 'all-pages',
    pageId?: string
  ) => void;

  // Theme, Media, Audio, Fonts, Publish
  applyTheme: (theme: ThemeConfig, selective: boolean) => void;
  updateAudio: (patch: Partial<InvitationDocument['audio']>) => void;
  setCoverGateEnabled: (enabled: boolean) => void;
  setViewEnabled: (view: 'desktop' | 'tablet', enabled: boolean) => void;
  setMobileOnlyMode: (mobileOnly: boolean) => void;
  updateCoverGateConfig: (
    patch: Partial<
      Pick<
        InvitationDocument['publish'],
        'coverGateEnabled' | 'coverGateAnimation' | 'coverGateDurationMs' | 'coverGateEasing'
      >
    >
  ) => void;
  addMediaAsset: (asset: MediaAssetRef) => void;
  removeMediaAsset: (assetId: string) => void;
  addCustomFont: (font: CustomFontAsset) => void;
  updateDocumentMeta: (patch: Partial<Pick<InvitationDocument, 'name' | 'publish'>>) => void;

  // Animations
  addAnimation: (componentId: string, anim: Omit<ComponentAnimation, 'id'>) => void;
  updateAnimation: (
    componentId: string,
    animId: string,
    patch: Partial<ComponentAnimation>
  ) => void;
  deleteAnimation: (componentId: string, animId: string) => void;
}

function mutateActivePage(
  doc: InvitationDocument,
  activePageId: string,
  fn: (page: InvitationPage) => InvitationPage
): InvitationDocument {
  return {
    ...doc,
    pages: doc.pages.map((p) => (p.id === activePageId ? fn(p) : p)),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Applies a frame patch to a single breakpoint while freezing the other breakpoints'
 * resolved frames & font sizes so editing Desktop never shifts Tablet/Mobile (and vice versa).
 */
function applyIsolatedFramePatch(
  cmp: CanvasComponent,
  page: InvitationPage,
  breakpoint: Breakpoint,
  patch: Partial<Frame>,
  contentBounds: ContentBounds
): CanvasComponent {
  if (breakpoint === 'desktop') {
    const needsTabletFreeze = !cmp.layout.tablet || cmp.layout.tablet.y === undefined;
    const needsMobileFreeze = !cmp.layout.mobile || cmp.layout.mobile.y === undefined;
    const frozenTablet = needsTabletFreeze
      ? resolveFrame(cmp.layout, 'tablet', page.canvas, contentBounds)
      : cmp.layout.tablet;
    const frozenMobile = needsMobileFreeze
      ? resolveFrame(cmp.layout, 'mobile', page.canvas, contentBounds)
      : cmp.layout.mobile;

    let nextStyle = cmp.style;
    if (cmp.style.typography) {
      const typo = cmp.style.typography;
      const tabletScale = getUniformBreakpointScale('tablet', page.canvas, contentBounds);
      const mobileScale = getUniformBreakpointScale('mobile', page.canvas, contentBounds);
      const nextTabletFont =
        typo.tabletFontSize ?? Math.max(8, Math.round(typo.fontSize * tabletScale));
      const nextMobileFont =
        typo.mobileFontSize !== undefined && (!needsMobileFreeze || typo.mobileFontSize !== 28)
          ? typo.mobileFontSize
          : Math.max(8, Math.round(typo.fontSize * mobileScale));
      if (typo.tabletFontSize === undefined || typo.mobileFontSize === undefined) {
        nextStyle = {
          ...cmp.style,
          typography: {
            ...typo,
            tabletFontSize: nextTabletFont,
            mobileFontSize: nextMobileFont,
          },
        };
      }
    }

    return {
      ...cmp,
      layout: {
        desktop: { ...cmp.layout.desktop, ...patch },
        tablet: frozenTablet,
        mobile: frozenMobile,
      },
      style: nextStyle,
    };
  }

  const resolved = resolveFrame(cmp.layout, breakpoint, page.canvas, contentBounds);
  return {
    ...cmp,
    layout: {
      ...cmp.layout,
      [breakpoint]: {
        ...resolved,
        ...patch,
      },
    },
  };
}

/**
 * Scopes a newly added component/ornament to ONLY the active breakpoint so adding an element
 * in Desktop, Tablet, or Mobile never leaks into the other views.
 */
function scopeComponentToBreakpoint(
  cmp: CanvasComponent,
  page: InvitationPage | undefined,
  breakpoint: Breakpoint,
  hadExplicitBpFrame: boolean
): CanvasComponent {
  const canvasDims = page?.canvas ?? {
    desktop: { width: 1024, height: 760 },
    tablet: { width: 768, height: 860 },
    mobile: { width: 390, height: 760 },
  };
  const base = cmp.layout.desktop;
  const tabletBase = resolveFrame(cmp.layout, 'tablet', canvasDims);
  const mobileBase = resolveFrame(cmp.layout, 'mobile', canvasDims);

  if (breakpoint === 'desktop') {
    return {
      ...cmp,
      layout: {
        desktop: { ...base, visible: true },
        tablet: { ...tabletBase, visible: false },
        mobile: { ...mobileBase, visible: false },
      },
    };
  }

  const targetDims = canvasDims[breakpoint];
  let activeFrame: Frame;
  if (hadExplicitBpFrame) {
    activeFrame = { ...(breakpoint === 'tablet' ? tabletBase : mobileBase), visible: true };
  } else {
    // Fit nicely inside Tablet/Mobile canvas if default desktop box is wider
    const maxW = Math.max(40, targetDims.width - 32);
    const maxH = Math.max(40, targetDims.height - 32);
    const fitScale = Math.min(1, maxW / Math.max(1, base.width), maxH / Math.max(1, base.height));
    const w = Math.max(24, Math.round(base.width * fitScale));
    const h = Math.max(24, Math.round(base.height * fitScale));
    const x = Math.max(0, Math.min(targetDims.width - w, Math.round((targetDims.width - w) / 2)));
    const y = Math.max(0, Math.min(targetDims.height - h, Math.round((targetDims.height - h) / 2)));
    activeFrame = {
      ...base,
      x,
      y,
      width: w,
      height: h,
      visible: true,
    };
  }

  return {
    ...cmp,
    layout: {
      desktop: { ...base, visible: false },
      tablet: breakpoint === 'tablet' ? activeFrame : { ...tabletBase, visible: false },
      mobile: breakpoint === 'mobile' ? activeFrame : { ...mobileBase, visible: false },
    },
  };
}

export const useEditorStore = create<EditorState>((set, get) => ({
  document: null,
  activePageId: '',
  selectedIds: [],
  isolatedGroupId: null,
  breakpoint: 'desktop',
  zoom: 0.85,
  autoFit: true,
  showGrid: false,
  snapToGrid: true,
  snapToElements: true,
  showRulers: true,
  rulerUnit: 'px',
  gridSize: 10,
  nudgeStep: 1,
  clipboard: [],
  history: [],
  future: [],
  saveStatus: 'saved',
  lastSavedAt: null,
  animationPlayKey: 0,
  pageTransitionPlayKey: 0,
  backgroundSelectTick: 0,
  openAnimationsPanelTick: 0,
  aiProcessing: {},
  refineCutoutComponentId: null,
  openCutoutRefiner: (componentId) => set({ refineCutoutComponentId: componentId }),
  closeCutoutRefiner: () => set({ refineCutoutComponentId: null }),

  runAiBackgroundRemoval: async (componentId) => {
    const state = get();
    if (state.aiProcessing[componentId]) return;
    const doc = state.document;
    if (!doc) return;
    let targetCmp: CanvasComponent | undefined;
    for (const pg of doc.pages) {
      const found = pg.components.find((c) => c.id === componentId);
      if (found) {
        targetCmp = found;
        break;
      }
    }
    if (!targetCmp || targetCmp.type !== 'image') return;
    const props = (targetCmp.props ?? {}) as Record<string, unknown>;
    const currentSrc = typeof props.src === 'string' ? props.src.trim() : '';
    if (!currentSrc) return;

    set((s) => ({
      aiProcessing: {
        ...s.aiProcessing,
        [componentId]: { progress: 6, stage: 'Menyiapkan AI...' },
      },
    }));

    try {
      const transparentDataUrl = await removeImageBackgroundAI(currentSrc, ({ progress, stage }) => {
        set((s) => ({
          aiProcessing: {
            ...s.aiProcessing,
            [componentId]: { progress, stage },
          },
        }));
      });

      get().updateComponent(
        componentId,
        (cmp) => {
          const existingOrig =
            typeof cmp.props.originalSrc === 'string' && cmp.props.originalSrc
              ? cmp.props.originalSrc
              : currentSrc;
          return {
            ...cmp,
            props: {
              ...cmp.props,
              originalSrc: existingOrig,
              src: transparentDataUrl,
              bgRemoved: true,
            },
          };
        },
        true
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus background';
      set((s) => ({
        aiProcessing: {
          ...s.aiProcessing,
          [componentId]: { progress: 0, stage: msg, error: msg },
        },
      }));
      window.setTimeout(() => {
        set((s) => {
          const next = { ...s.aiProcessing };
          delete next[componentId];
          return { aiProcessing: next };
        });
      }, 3600);
      return;
    }

    // Brief celebration pause so the user sees 100% shimmer completion fade out smoothly
    window.setTimeout(() => {
      set((s) => {
        const next = { ...s.aiProcessing };
        delete next[componentId];
        return { aiProcessing: next };
      });
    }, 550);
  },

  restoreOriginalImage: (componentId) => {
    get().updateComponent(
      componentId,
      (cmp) => {
        const orig = typeof cmp.props.originalSrc === 'string' ? cmp.props.originalSrc : '';
        if (!orig) return cmp;
        return {
          ...cmp,
          props: {
            ...cmp.props,
            src: orig,
            bgRemoved: false,
          },
        };
      },
      true
    );
  },

  loadDocument: (doc) => {
    set({
      document: structuredClone(doc),
      activePageId: doc.pages[0]?.id ?? '',
      selectedIds: [],
      isolatedGroupId: null,
      breakpoint: resolveEffectiveBreakpoint('desktop', doc.publish),
      history: [],
      future: [],
      saveStatus: 'saved',
      lastSavedAt: doc.updatedAt,
    });
  },

  setSaveStatus: (saveStatus, savedAt) =>
    set((s) => ({ saveStatus, lastSavedAt: savedAt ?? s.lastSavedAt })),

  setActivePage: (activePageId) => set({ activePageId, selectedIds: [], isolatedGroupId: null }),
  setSelectedIds: (selectedIds) => set({ selectedIds }),
  enterGroupIsolation: (groupId, focusComponentId) =>
    set((s) => ({
      isolatedGroupId: groupId,
      selectedIds: focusComponentId ? [focusComponentId] : s.selectedIds,
    })),
  exitGroupIsolation: (reselectGroup = false) =>
    set((s) => {
      if (!s.isolatedGroupId) return s;
      let nextSel: string[] = [];
      if (reselectGroup && s.document) {
        const pg = s.document.pages.find((p) => p.id === s.activePageId);
        if (pg) {
          nextSel = pg.components
            .filter((c) => c.groupId === s.isolatedGroupId && !c.hidden)
            .map((c) => c.id);
        }
      }
      return {
        isolatedGroupId: null,
        selectedIds: nextSel,
      };
    }),
  selectCanvasBackground: () =>
    set((s) => ({ selectedIds: [], backgroundSelectTick: s.backgroundSelectTick + 1 })),
  toggleSelectId: (id) =>
    set((s) => ({
      selectedIds: s.selectedIds.includes(id)
        ? s.selectedIds.filter((x) => x !== id)
        : [...s.selectedIds, id],
    })),
  setBreakpoint: (breakpoint) => set({ breakpoint }),
  setZoom: (zoom) =>
    set({
      zoom: Math.max(0.2, Math.min(3, Number(zoom.toFixed(2)))),
      autoFit: false,
    }),
  setFitZoom: (zoom) =>
    set({
      zoom: Math.max(0.2, Math.min(3, Number(zoom.toFixed(2)))),
    }),
  setAutoFit: (autoFit) => set({ autoFit }),
  openAnimationsPanel: () =>
    set((s) => ({ openAnimationsPanelTick: s.openAnimationsPanelTick + 1 })),
  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
  toggleSnapToGrid: () => set((s) => ({ snapToGrid: !s.snapToGrid })),
  toggleSnapToElements: () => set((s) => ({ snapToElements: !s.snapToElements })),
  toggleRulers: () => set((s) => ({ showRulers: !s.showRulers })),
  setRulerUnit: (rulerUnit) => set({ rulerUnit }),
  setGridSize: (gridSize) => set({ gridSize: Math.max(2, Math.min(100, gridSize)) }),
  setNudgeStep: (nudgeStep) => set({ nudgeStep: Math.max(1, Math.min(20, nudgeStep)) }),
  triggerReplay: () => set((s) => ({ animationPlayKey: s.animationPlayKey + 1 })),

  pushSnapshot: () => {
    const { document, history } = get();
    if (!document) return;
    const nextHistory = [...history.slice(-(MAX_HISTORY - 1)), structuredClone(document)];
    set({ history: nextHistory, future: [] });
  },

  undo: () => {
    const { history, future, document } = get();
    if (history.length === 0 || !document) return;
    const prev = history[history.length - 1];
    set({
      document: prev,
      history: history.slice(0, -1),
      future: [structuredClone(document), ...future].slice(0, MAX_HISTORY),
      saveStatus: 'dirty',
    });
  },

  redo: () => {
    const { history, future, document } = get();
    if (future.length === 0 || !document) return;
    const next = future[0];
    set({
      document: next,
      history: [...history, structuredClone(document)].slice(-MAX_HISTORY),
      future: future.slice(1),
      saveStatus: 'dirty',
    });
  },

  addComponent: (type, overrides) => {
    const { document, activePageId, breakpoint, pushSnapshot } = get();
    if (!document) return null;
    pushSnapshot();
    const page = document.pages.find((p) => p.id === activePageId);
    const maxZ = page ? Math.max(0, ...page.components.map((c) => c.zIndex)) : 0;
    const raw = createComponent(type, document.theme, {
      ...overrides,
      zIndex: maxZ + 1,
    });
    const hadExplicitBp = Boolean(
      breakpoint !== 'desktop' && overrides?.layout?.[breakpoint] && overrides.layout[breakpoint]?.y !== undefined
    );
    const cmp = scopeComponentToBreakpoint(raw, page, breakpoint, hadExplicitBp);
    const nextDoc = mutateActivePage(document, activePageId, (p) => ({
      ...p,
      components: [...p.components, cmp],
    }));
    set({ document: nextDoc, selectedIds: [cmp.id], saveStatus: 'dirty' });
    return cmp;
  },

  addComponentGroup: (items, groupName) => {
    const { document, activePageId, breakpoint, pushSnapshot } = get();
    if (!document || items.length === 0) return [];
    pushSnapshot();
    const page = document.pages.find((p) => p.id === activePageId);
    let maxZ = page ? Math.max(0, ...page.components.map((c) => c.zIndex)) : 0;
    const groupId = items.length > 1 ? generateId('grp') : null;
    const rawCreated: CanvasComponent[] = items.map((item) =>
      createComponent(item.type, document.theme, {
        ...item.overrides,
        groupId,
        zIndex: ++maxZ,
      })
    );

    // Scope the whole group to the active breakpoint while preserving internal relative layout
    const canvasDims = page?.canvas ?? {
      desktop: { width: 1024, height: 760 },
      tablet: { width: 768, height: 860 },
      mobile: { width: 390, height: 760 },
    };
    const created: CanvasComponent[] = rawCreated.map((raw) => {
      if (breakpoint === 'desktop') {
        return scopeComponentToBreakpoint(raw, page, 'desktop', false);
      }
      const targetDims = canvasDims[breakpoint];
      const scale = Math.min(
        1,
        (targetDims.width - 32) / Math.max(1, canvasDims.desktop.width),
        (targetDims.height - 32) / Math.max(1, canvasDims.desktop.height)
      );
      const d = raw.layout.desktop;
      const nextW = Math.max(16, Math.round(d.width * scale));
      const nextH = Math.max(8, Math.round(d.height * scale));
      const cx = targetDims.width / 2 + (d.x + d.width / 2 - canvasDims.desktop.width / 2) * scale;
      const cy = targetDims.height / 2 + (d.y + d.height / 2 - canvasDims.desktop.height / 2) * scale;
      const bpFrame: Frame = {
        ...d,
        x: Math.round(cx - nextW / 2),
        y: Math.round(cy - nextH / 2),
        width: nextW,
        height: nextH,
        visible: true,
      };
      return {
        ...raw,
        layout: {
          desktop: { ...d, visible: false },
          tablet:
            breakpoint === 'tablet'
              ? bpFrame
              : { ...resolveFrame(raw.layout, 'tablet', canvasDims), visible: false },
          mobile:
            breakpoint === 'mobile'
              ? bpFrame
              : { ...resolveFrame(raw.layout, 'mobile', canvasDims), visible: false },
        },
      };
    });

    const nextDoc = mutateActivePage(document, activePageId, (p) => ({
      ...p,
      groups: groupId
        ? [
            ...p.groups,
            {
              id: groupId,
              name: groupName?.trim() || `Monogram ${p.groups.length + 1}`,
              parentGroupId: null,
              locked: false,
              hidden: false,
              collapsed: false,
            },
          ]
        : p.groups,
      components: [...p.components, ...created],
    }));
    set({
      document: nextDoc,
      selectedIds: created.map((c) => c.id),
      saveStatus: 'dirty',
    });
    return created;
  },

  updateComponent: (id, updater, recordHistory = true) => {
    const { document, activePageId, pushSnapshot } = get();
    if (!document) return;
    if (recordHistory) pushSnapshot();
    const nextDoc = mutateActivePage(document, activePageId, (p) => ({
      ...p,
      components: p.components.map((c) => (c.id === id ? updater(c) : c)),
    }));
    set({ document: nextDoc, saveStatus: 'dirty' });
  },

  updateComponentFrame: (id, patch, recordHistory = false) => {
    const { document, activePageId, breakpoint, pushSnapshot } = get();
    if (!document) return;
    if (recordHistory) pushSnapshot();
    const nextDoc = mutateActivePage(document, activePageId, (p) => {
      const contentBounds = getPageContentBounds(p);
      return {
        ...p,
        components: p.components.map((c) =>
          c.id === id ? applyIsolatedFramePatch(c, p, breakpoint, patch, contentBounds) : c
        ),
      };
    });
    set({ document: nextDoc, saveStatus: 'dirty' });
  },

  setComponentBreakpointVisibility: (id, targetBp, visible) => {
    const { document, activePageId, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    const nextDoc = mutateActivePage(document, activePageId, (p) => {
      const contentBounds = getPageContentBounds(p);
      return {
        ...p,
        components: p.components.map((c) =>
          c.id === id
            ? applyIsolatedFramePatch(c, p, targetBp, { visible }, contentBounds)
            : c
        ),
      };
    });
    set({ document: nextDoc, saveStatus: 'dirty' });
  },

  deleteSelected: () => {
    const { document, activePageId, selectedIds, breakpoint, pushSnapshot } = get();
    if (!document || selectedIds.length === 0) return;
    pushSnapshot();
    const sel = new Set(selectedIds);
    const nextDoc = mutateActivePage(document, activePageId, (p) => {
      const contentBounds = getPageContentBounds(p);
      const nextComponents: CanvasComponent[] = [];
      for (const c of p.components) {
        if (!sel.has(c.id) || c.locked) {
          nextComponents.push(c);
          continue;
        }
        // Check if this element is also visible on any OTHER breakpoint
        const otherBps = (['desktop', 'tablet', 'mobile'] as const).filter((b) => b !== breakpoint);
        const visibleElsewhere = otherBps.some(
          (b) => resolveFrame(c.layout, b, p.canvas, contentBounds).visible
        );
        if (visibleElsewhere) {
          // Hide ONLY on the active breakpoint so other views stay untouched!
          nextComponents.push(
            applyIsolatedFramePatch(c, p, breakpoint, { visible: false }, contentBounds)
          );
        }
        // Otherwise it's only on this breakpoint -> delete completely
      }
      return { ...p, components: nextComponents };
    });
    set({ document: nextDoc, selectedIds: [], saveStatus: 'dirty' });
  },

  duplicateSelected: () => {
    const { document, activePageId, selectedIds, pushSnapshot } = get();
    if (!document || selectedIds.length === 0) return;
    pushSnapshot();
    const sel = new Set(selectedIds);
    const newIds: string[] = [];
    const nextDoc = mutateActivePage(document, activePageId, (p) => {
      let maxZ = Math.max(0, ...p.components.map((c) => c.zIndex));
      const clones: CanvasComponent[] = [];
      for (const c of p.components) {
        if (!sel.has(c.id)) continue;
        const clone = structuredClone(c);
        clone.id = generateId('cmp');
        clone.name = `${c.name} Copy`;
        clone.zIndex = ++maxZ;
        clones.push(clone);
        newIds.push(clone.id);
      }
      return { ...p, components: [...p.components, ...clones] };
    });
    set({ document: nextDoc, selectedIds: newIds, saveStatus: 'dirty' });
  },

  copySelected: () => {
    const { document, activePageId, selectedIds } = get();
    if (!document || selectedIds.length === 0) return;
    const page = document.pages.find((p) => p.id === activePageId);
    if (!page) return;
    const sel = new Set(selectedIds);
    const copied = page.components.filter((c) => sel.has(c.id)).map((c) => structuredClone(c));
    set({ clipboard: copied });
  },

  cutSelected: () => {
    const { copySelected, deleteSelected } = get();
    copySelected();
    deleteSelected();
  },

  pasteClipboard: (inPlace = false) => {
    const { document, activePageId, clipboard, pushSnapshot } = get();
    if (!document || clipboard.length === 0) return;
    pushSnapshot();
    const newIds: string[] = [];
    const nextDoc = mutateActivePage(document, activePageId, (p) => {
      let maxZ = Math.max(0, ...p.components.map((c) => c.zIndex));
      const pasted = clipboard.map((c) => {
        const clone = structuredClone(c);
        clone.id = generateId('cmp');
        clone.zIndex = ++maxZ;
        if (!inPlace) {
          clone.layout.desktop.x += 20;
          clone.layout.desktop.y += 20;
        }
        newIds.push(clone.id);
        return clone;
      });
      return { ...p, components: [...p.components, ...pasted] };
    });
    set({ document: nextDoc, selectedIds: newIds, saveStatus: 'dirty' });
  },

  toggleLock: (id) =>
    get().updateComponent(id, (c) => ({ ...c, locked: !c.locked }), true),

  toggleHide: (id) =>
    get().updateComponent(id, (c) => ({ ...c, hidden: !c.hidden }), true),

  renameComponent: (id, name) =>
    get().updateComponent(id, (c) => ({ ...c, name: name.trim() || c.name }), true),

  reorderLayer: (id, direction) => {
    const { document, activePageId, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    const nextDoc = mutateActivePage(document, activePageId, (p) => {
      const sorted = [...p.components].sort((a, b) => a.zIndex - b.zIndex);
      const idx = sorted.findIndex((c) => c.id === id);
      if (idx === -1) return p;

      const [item] = sorted.splice(idx, 1);
      if (direction === 'front') sorted.push(item);
      else if (direction === 'back') sorted.unshift(item);
      else if (direction === 'up') sorted.splice(Math.min(sorted.length, idx + 1), 0, item);
      else if (direction === 'down') sorted.splice(Math.max(0, idx - 1), 0, item);

      return {
        ...p,
        components: sorted.map((c, i) => ({ ...c, zIndex: i + 1 })),
      };
    });
    set({ document: nextDoc, saveStatus: 'dirty' });
  },

  groupSelected: () => {
    const { document, activePageId, selectedIds, pushSnapshot } = get();
    if (!document || selectedIds.length < 2) return;
    pushSnapshot();
    const groupId = generateId('grp');
    const sel = new Set(selectedIds);
    const nextDoc = mutateActivePage(document, activePageId, (p) => ({
      ...p,
      groups: [
        ...p.groups,
        {
          id: groupId,
          name: `Group ${p.groups.length + 1}`,
          parentGroupId: null,
          locked: false,
          hidden: false,
          collapsed: false,
        },
      ],
      components: p.components.map((c) => (sel.has(c.id) ? { ...c, groupId } : c)),
    }));
    set({ document: nextDoc, saveStatus: 'dirty' });
  },

  ungroupSelected: () => {
    const { document, activePageId, selectedIds, isolatedGroupId, pushSnapshot } = get();
    if (!document || selectedIds.length === 0) return;
    pushSnapshot();
    const sel = new Set(selectedIds);
    let touchedIsolated = false;
    const nextDoc = mutateActivePage(document, activePageId, (p) => {
      const touchedGroups = new Set(
        p.components.filter((c) => sel.has(c.id) && c.groupId).map((c) => c.groupId!)
      );
      if (isolatedGroupId && touchedGroups.has(isolatedGroupId)) {
        touchedIsolated = true;
      }
      const updatedComponents = p.components.map((c) =>
        c.groupId && touchedGroups.has(c.groupId) ? { ...c, groupId: null } : c
      );
      return {
        ...p,
        groups: p.groups.filter((g) => !touchedGroups.has(g.id)),
        components: updatedComponents,
      };
    });
    set({
      document: nextDoc,
      isolatedGroupId: touchedIsolated ? null : isolatedGroupId,
      saveStatus: 'dirty',
    });
  },

  alignSelected: (alignment) => {
    const { document, activePageId, selectedIds, breakpoint, pushSnapshot } = get();
    if (!document || selectedIds.length === 0) return;
    const page = document.pages.find((p) => p.id === activePageId);
    if (!page) return;
    pushSnapshot();

    const canvasDims = page.canvas[breakpoint];
    const contentBounds = getPageContentBounds(page);
    const selected = page.components.filter((c) => selectedIds.includes(c.id) && !c.locked);
    if (selected.length === 0) return;

    // Treat each shared groupId as ONE rigid unit so internal member spacing is preserved on align
    const unitMap = new Map<
      string,
      Array<{ id: string; frame: Frame }>
    >();
    for (const c of selected) {
      const unitKey = c.groupId ? `grp:${c.groupId}` : `cmp:${c.id}`;
      const list = unitMap.get(unitKey) ?? [];
      list.push({ id: c.id, frame: resolveFrame(c.layout, breakpoint, page.canvas, contentBounds) });
      unitMap.set(unitKey, list);
    }

    const units = Array.from(unitMap.values()).map((members) => {
      const uMinX = Math.min(...members.map((m) => m.frame.x));
      const uMinY = Math.min(...members.map((m) => m.frame.y));
      const uMaxX = Math.max(...members.map((m) => m.frame.x + m.frame.width));
      const uMaxY = Math.max(...members.map((m) => m.frame.y + m.frame.height));
      return {
        members,
        x: uMinX,
        y: uMinY,
        width: uMaxX - uMinX,
        height: uMaxY - uMinY,
      };
    });

    // If aligning 1 standalone item or 1 group, align relative to the Canvas; otherwise relative to selection bounds
    const minX = units.length === 1 ? 0 : Math.min(...units.map((u) => u.x));
    const maxX =
      units.length === 1 ? canvasDims.width : Math.max(...units.map((u) => u.x + u.width));
    const minY = units.length === 1 ? 0 : Math.min(...units.map((u) => u.y));
    const maxY =
      units.length === 1 ? canvasDims.height : Math.max(...units.map((u) => u.y + u.height));

    const patches = new Map<string, Partial<Frame>>();
    for (const unit of units) {
      let dx = 0;
      let dy = 0;
      if (alignment === 'left') dx = Math.round(minX - unit.x);
      if (alignment === 'right') dx = Math.round(maxX - unit.width - unit.x);
      if (alignment === 'center-h') dx = Math.round((minX + maxX) / 2 - unit.width / 2 - unit.x);
      if (alignment === 'top') dy = Math.round(minY - unit.y);
      if (alignment === 'bottom') dy = Math.round(maxY - unit.height - unit.y);
      if (alignment === 'center-v') dy = Math.round((minY + maxY) / 2 - unit.height / 2 - unit.y);

      for (const m of unit.members) {
        if (alignment === 'left' || alignment === 'right' || alignment === 'center-h') {
          patches.set(m.id, { x: Math.round(m.frame.x + dx) });
        } else {
          patches.set(m.id, { y: Math.round(m.frame.y + dy) });
        }
      }
    }

    const nextDoc = mutateActivePage(document, activePageId, (p) => ({
      ...p,
      components: p.components.map((c) => {
        const patch = patches.get(c.id);
        if (!patch) return c;
        return applyIsolatedFramePatch(c, p, breakpoint, patch, contentBounds);
      }),
    }));
    set({ document: nextDoc, saveStatus: 'dirty' });
  },

  distributeSelected: (axis) => {
    const { document, activePageId, selectedIds, breakpoint, pushSnapshot } = get();
    if (!document || selectedIds.length < 3) return;
    const page = document.pages.find((p) => p.id === activePageId);
    if (!page) return;
    pushSnapshot();

    const contentBounds = getPageContentBounds(page);
    const items = page.components
      .filter((c) => selectedIds.includes(c.id) && !c.locked)
      .map((c) => ({ id: c.id, frame: resolveFrame(c.layout, breakpoint, page.canvas, contentBounds) }))
      .sort((a, b) => (axis === 'horizontal' ? a.frame.x - b.frame.x : a.frame.y - b.frame.y));

    if (items.length < 3) return;
    const first = items[0];
    const last = items[items.length - 1];
    const patches = new Map<string, Partial<Frame>>();

    if (axis === 'horizontal') {
      const totalWidth = items.reduce((s, i) => s + i.frame.width, 0);
      const span = last.frame.x + last.frame.width - first.frame.x;
      const gap = (span - totalWidth) / (items.length - 1);
      let cursor = first.frame.x;
      for (const item of items) {
        patches.set(item.id, { x: Math.round(cursor) });
        cursor += item.frame.width + gap;
      }
    } else {
      const totalHeight = items.reduce((s, i) => s + i.frame.height, 0);
      const span = last.frame.y + last.frame.height - first.frame.y;
      const gap = (span - totalHeight) / (items.length - 1);
      let cursor = first.frame.y;
      for (const item of items) {
        patches.set(item.id, { y: Math.round(cursor) });
        cursor += item.frame.height + gap;
      }
    }

    const nextDoc = mutateActivePage(document, activePageId, (p) => ({
      ...p,
      components: p.components.map((c) => {
        const patch = patches.get(c.id);
        if (!patch) return c;
        return applyIsolatedFramePatch(c, p, breakpoint, patch, contentBounds);
      }),
    }));
    set({ document: nextDoc, saveStatus: 'dirty' });
  },

  addPage: (name) => {
    const { document, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    const page = createBlankPage(
      name || `Page ${document.pages.length + 1}`,
      document.pages.length,
      document.theme
    );
    set({
      document: {
        ...document,
        pages: [...document.pages, page],
        updatedAt: new Date().toISOString(),
      },
      activePageId: page.id,
      selectedIds: [],
      saveStatus: 'dirty',
    });
  },

  duplicatePage: (pageId) => {
    const { document, pushSnapshot } = get();
    if (!document) return;
    const source = document.pages.find((p) => p.id === pageId);
    if (!source) return;
    pushSnapshot();
    const copy = structuredClone(source);
    copy.id = generateId('page');
    copy.name = `${source.name} Copy`;
    copy.order = document.pages.length;
    copy.components = copy.components.map((c) => ({ ...c, id: generateId('cmp') }));
    set({
      document: {
        ...document,
        pages: [...document.pages, copy],
        updatedAt: new Date().toISOString(),
      },
      activePageId: copy.id,
      selectedIds: [],
      saveStatus: 'dirty',
    });
  },

  deletePage: (pageId) => {
    const { document, activePageId, pushSnapshot } = get();
    if (!document || document.pages.length <= 1) return;
    pushSnapshot();
    const remaining = document.pages
      .filter((p) => p.id !== pageId)
      .map((p, idx) => ({ ...p, order: idx }));
    set({
      document: { ...document, pages: remaining, updatedAt: new Date().toISOString() },
      activePageId: activePageId === pageId ? remaining[0].id : activePageId,
      selectedIds: [],
      saveStatus: 'dirty',
    });
  },

  renamePage: (pageId, name) => {
    const { document, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    set({
      document: {
        ...document,
        pages: document.pages.map((p) =>
          p.id === pageId ? { ...p, name: name.trim() || p.name } : p
        ),
        updatedAt: new Date().toISOString(),
      },
      saveStatus: 'dirty',
    });
  },

  reorderPages: (fromIndex, toIndex) => {
    const { document, pushSnapshot } = get();
    if (!document) return;
    if (toIndex < 0 || toIndex >= document.pages.length) return;
    pushSnapshot();
    const list = [...document.pages];
    const [moved] = list.splice(fromIndex, 1);
    list.splice(toIndex, 0, moved);
    set({
      document: {
        ...document,
        pages: list.map((p, i) => ({ ...p, order: i })),
        updatedAt: new Date().toISOString(),
      },
      saveStatus: 'dirty',
    });
  },

  updatePageBackground: (patch) => {
    const { document, activePageId, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    const nextDoc = mutateActivePage(document, activePageId, (p) => ({
      ...p,
      background: { ...p.background, ...patch },
    }));
    set({ document: nextDoc, saveStatus: 'dirty' });
  },

  updatePageCanvasSize: (patch) => {
    const { document, activePageId, breakpoint, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    const nextDoc = mutateActivePage(document, activePageId, (p) => ({
      ...p,
      canvas: {
        ...p.canvas,
        [breakpoint]: {
          ...p.canvas[breakpoint],
          ...patch,
        },
      },
    }));
    set({ document: nextDoc, saveStatus: 'dirty' });
  },

  updatePageTransition: (transition) => {
    const { document, activePageId, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    const nextDoc = mutateActivePage(document, activePageId, (p) => ({
      ...p,
      transition,
    }));
    set((s) => ({
      document: nextDoc,
      saveStatus: 'dirty',
      pageTransitionPlayKey: s.pageTransitionPlayKey + 1,
    }));
  },

  updatePageTransitionConfig: (patch) => {
    const { document, activePageId, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    const nextDoc = mutateActivePage(document, activePageId, (p) => ({
      ...p,
      ...patch,
    }));
    set((s) => ({
      document: nextDoc,
      saveStatus: 'dirty',
      pageTransitionPlayKey: s.pageTransitionPlayKey + 1,
    }));
  },

  applyPageTransitionToAll: () => {
    const { document, activePageId, pushSnapshot } = get();
    if (!document) return;
    const src = document.pages.find((p) => p.id === activePageId);
    if (!src) return;
    pushSnapshot();
    const nextDoc: InvitationDocument = {
      ...document,
      pages: document.pages.map((p) => ({
        ...p,
        transition: src.transition,
        transitionDurationMs: src.transitionDurationMs,
        transitionDelayMs: src.transitionDelayMs,
        transitionEasing: src.transitionEasing,
      })),
      updatedAt: new Date().toISOString(),
    };
    set((s) => ({
      document: nextDoc,
      saveStatus: 'dirty',
      pageTransitionPlayKey: s.pageTransitionPlayKey + 1,
    }));
  },

  triggerPageTransitionPreview: () =>
    set((s) => ({ pageTransitionPlayKey: s.pageTransitionPlayKey + 1 })),

  syncBreakpointFromDesktop: (bp) => {
    const { document, activePageId, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    const nextDoc = mutateActivePage(document, activePageId, (p) => ({
      ...p,
      components: p.components.map((c) => {
        const nextLayout = { ...c.layout, [bp]: undefined };
        const nextTypo = c.style.typography
          ? {
              ...c.style.typography,
              ...(bp === 'mobile' ? { mobileFontSize: undefined } : { tabletFontSize: undefined }),
            }
          : undefined;
        return {
          ...c,
          layout: nextLayout,
          style: { ...c.style, typography: nextTypo },
        };
      }),
    }));
    set({ document: nextDoc, saveStatus: 'dirty' });
  },

  autoAdjustFromMobile: (target, scope = 'active-page', pageId) => {
    const { document, activePageId, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    const targetPageId = pageId ?? activePageId;
    const nextDoc: InvitationDocument = {
      ...document,
      pages: document.pages.map((p) => {
        if (scope === 'all-pages' || p.id === targetPageId) {
          return autoAdjustPageFromMobile(p, target);
        }
        return p;
      }),
      updatedAt: new Date().toISOString(),
    };
    set({ document: nextDoc, saveStatus: 'dirty' });
  },

  applyTheme: (theme, selective) => {
    const { document, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    const prevTheme = document.theme;
    const nextPages = document.pages.map((page) => ({
      ...page,
      background:
        !selective || page.background.color === prevTheme.backgroundColor
          ? { ...page.background, color: theme.backgroundColor }
          : page.background,
      components: page.components.map((c) => {
        if (selective) {
          // Only update colors/fonts that still match the previous theme
          return {
            ...c,
            style: {
              ...c.style,
              color: c.style.color === prevTheme.textColor ? theme.textColor : c.style.color,
              backgroundColor:
                c.style.backgroundColor === prevTheme.surfaceColor
                  ? theme.surfaceColor
                  : c.style.backgroundColor === prevTheme.primaryColor
                    ? theme.primaryColor
                    : c.style.backgroundColor,
              typography: c.style.typography
                ? {
                    ...c.style.typography,
                    fontFamily:
                      c.style.typography.fontFamily === prevTheme.headingFont
                        ? theme.headingFont
                        : c.style.typography.fontFamily === prevTheme.bodyFont
                          ? theme.bodyFont
                          : c.style.typography.fontFamily,
                  }
                : undefined,
            },
          };
        }
        return {
          ...c,
          style: {
            ...c.style,
            color: c.type === 'button' ? '#ffffff' : theme.textColor,
            backgroundColor:
              c.type === 'button'
                ? theme.primaryColor
                : c.style.backgroundColor
                  ? theme.surfaceColor
                  : undefined,
            borderColor: c.style.borderWidth ? theme.secondaryColor : c.style.borderColor,
            typography: c.style.typography
              ? {
                  ...c.style.typography,
                  fontFamily: c.type === 'text' ? theme.headingFont : theme.bodyFont,
                }
              : undefined,
          },
        };
      }),
    }));

    set({
      document: {
        ...document,
        theme,
        pages: nextPages,
        updatedAt: new Date().toISOString(),
      },
      saveStatus: 'dirty',
    });
  },

  updateAudio: (patch) => {
    const { document, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    set({
      document: {
        ...document,
        audio: { ...document.audio, ...patch },
        updatedAt: new Date().toISOString(),
      },
      saveStatus: 'dirty',
    });
  },

  setCoverGateEnabled: (enabled) => {
    const { document, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    set({
      document: {
        ...document,
        publish: { ...document.publish, coverGateEnabled: enabled },
        updatedAt: new Date().toISOString(),
      },
      saveStatus: 'dirty',
    });
  },

  setViewEnabled: (view, enabled) => {
    const { document, breakpoint, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    const nextPublish = {
      ...document.publish,
      ...(view === 'desktop' ? { desktopViewEnabled: enabled } : { tabletViewEnabled: enabled }),
    };
    const nextBp = resolveEffectiveBreakpoint(breakpoint, nextPublish);
    set({
      document: {
        ...document,
        publish: nextPublish,
        updatedAt: new Date().toISOString(),
      },
      breakpoint: nextBp,
      saveStatus: 'dirty',
    });
  },

  setMobileOnlyMode: (mobileOnly) => {
    const { document, breakpoint, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    const nextPublish = {
      ...document.publish,
      desktopViewEnabled: !mobileOnly,
      tabletViewEnabled: !mobileOnly,
    };
    set({
      document: {
        ...document,
        publish: nextPublish,
        updatedAt: new Date().toISOString(),
      },
      breakpoint: mobileOnly ? 'mobile' : breakpoint,
      saveStatus: 'dirty',
    });
  },

  updateCoverGateConfig: (patch) => {
    const { document, pushSnapshot } = get();
    if (!document) return;
    pushSnapshot();
    set({
      document: {
        ...document,
        publish: { ...document.publish, ...patch },
        updatedAt: new Date().toISOString(),
      },
      saveStatus: 'dirty',
    });
  },

  addMediaAsset: (asset) => {
    const { document } = get();
    if (!document) return;
    set({
      document: {
        ...document,
        mediaAssets: [asset, ...document.mediaAssets],
        updatedAt: new Date().toISOString(),
      },
      saveStatus: 'dirty',
    });
  },

  removeMediaAsset: (assetId) => {
    const { document } = get();
    if (!document) return;
    set({
      document: {
        ...document,
        mediaAssets: document.mediaAssets.filter((a) => a.id !== assetId),
        updatedAt: new Date().toISOString(),
      },
      saveStatus: 'dirty',
    });
  },

  addCustomFont: (font) => {
    const { document } = get();
    if (!document) return;
    set({
      document: {
        ...document,
        customFonts: [font, ...document.customFonts],
        updatedAt: new Date().toISOString(),
      },
      saveStatus: 'dirty',
    });
  },

  updateDocumentMeta: (patch) => {
    const { document } = get();
    if (!document) return;
    set({
      document: {
        ...document,
        ...patch,
        updatedAt: new Date().toISOString(),
      },
      saveStatus: 'dirty',
    });
  },

  addAnimation: (componentId, anim) => {
    const full: ComponentAnimation = { ...anim, id: generateId('anim') };
    get().updateComponent(
      componentId,
      (c) => ({ ...c, animations: [...c.animations, full] }),
      true
    );
  },

  updateAnimation: (componentId, animId, patch) => {
    get().updateComponent(
      componentId,
      (c) => ({
        ...c,
        animations: c.animations.map((a) => (a.id === animId ? { ...a, ...patch } : a)),
      }),
      true
    );
  },

  deleteAnimation: (componentId, animId) => {
    get().updateComponent(
      componentId,
      (c) => ({
        ...c,
        animations: c.animations.filter((a) => a.id !== animId),
      }),
      true
    );
  },
}));
