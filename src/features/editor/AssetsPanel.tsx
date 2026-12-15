import { useEffect, useMemo, useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Search, Sparkles, Trash2, Upload } from 'lucide-react';
import type { MediaAssetRef } from '../../core/document/schema';
import {
  VECTOR_ASSET_CATEGORIES,
  VECTOR_ASSETS,
  type VectorAssetCategory,
  type VectorAssetDef,
} from '../../core/assets/vectorLibrary';
import {
  DECORATIVE_GRAPHICS,
  GRAPHIC_CATEGORIES,
  type DecorativeGraphicDef,
  type GraphicCategory,
} from '../../core/assets/graphicsLibrary';
import {
  COLOR_GRAPHICS_QUICK_QUERIES,
  CURATED_STOCK_PHOTOS,
  ICONIFY_QUICK_QUERIES,
  STOCK_PHOTO_CATEGORIES,
  fetchIconifySvgPayload,
  searchColorGraphics,
  searchIconifyIcons,
  searchStockPhotos,
  type IconifySearchResult,
  type StockPhotoItem,
} from '../../core/assets/assetHubService';
import { repository } from '../../services/repository';
import { useAuthStore } from '../../services/authStore';
import { useEditorStore } from './editorStore';
import { serializeDragAsset } from './canvasMediaIntake';

type HubSourceTab = 'graphics' | 'vectors' | 'icons' | 'photos' | 'uploads';

const CUSTOM_ASSET_FOLDER = 'Custom PNG Assets';

export function AssetsPanel() {
  const { user } = useAuthStore();
  const {
    document,
    activePageId,
    addComponent,
    addMediaAsset,
    removeMediaAsset,
    updatePageBackground,
  } = useEditorStore();

  const [hubTab, setHubTab] = useState<HubSourceTab>('graphics');
  const [graphicCategory, setGraphicCategory] = useState<'all' | GraphicCategory | 'stickers'>('all');
  const [graphicQuery, setGraphicQuery] = useState('');
  const [stickerResults, setStickerResults] = useState<IconifySearchResult[]>([]);
  const [stickerLoading, setStickerLoading] = useState(false);

  const [vectorCategory, setVectorCategory] = useState<VectorAssetCategory>('borders');
  const [query, setQuery] = useState('');

  // Iconify 200k+ live vector search state
  const [iconQuery, setIconQuery] = useState('flower');
  const [iconResults, setIconResults] = useState<IconifySearchResult[]>([]);
  const [iconLoading, setIconLoading] = useState(false);
  const [iconError, setIconError] = useState<string | null>(null);
  const [insertingIconId, setInsertingIconId] = useState<string | null>(null);

  // Stock Photos & Textures state
  const [photoCategory, setPhotoCategory] = useState<'all' | StockPhotoItem['category']>('all');
  const [photoQuery, setPhotoQuery] = useState('');
  const [photoResults, setPhotoResults] = useState<StockPhotoItem[]>(CURATED_STOCK_PHOTOS);
  const [photoSource, setPhotoSource] = useState<'unsplash' | 'pexels' | 'curated'>('curated');
  const [photoLoading, setPhotoLoading] = useState(false);

  // Local PNG Uploads state
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const customPngAssets = useMemo(
    () =>
      (document?.mediaAssets ?? []).filter(
        (a) =>
          a.kind === 'image' &&
          (a.folder === CUSTOM_ASSET_FOLDER ||
            a.mimeType === 'image/png' ||
            a.mimeType === 'image/svg+xml' ||
            a.mimeType === 'image/webp' ||
            a.name.toLowerCase().endsWith('.png'))
      ),
    [document?.mediaAssets]
  );

  const filteredVectors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return VECTOR_ASSETS.filter((asset) => {
      if (q) {
        return asset.name.toLowerCase().includes(q) || asset.category.includes(q);
      }
      return asset.category === vectorCategory;
    });
  }, [vectorCategory, query]);

  const filteredCustomPngs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customPngAssets;
    return customPngAssets.filter((a) => a.name.toLowerCase().includes(q));
  }, [customPngAssets, query]);

  const filteredGraphics = useMemo(() => {
    if (graphicCategory === 'stickers') return [];
    const q = graphicQuery.trim().toLowerCase();
    return DECORATIVE_GRAPHICS.filter((g) => {
      const catMatch = graphicCategory === 'all' || g.category === graphicCategory;
      const qMatch = !q || g.name.toLowerCase().includes(q) || g.category.includes(q);
      return catMatch && qMatch;
    });
  }, [graphicCategory, graphicQuery]);

  // Live Multi-Color Stickers/Graphics search when Graphics tab is active (on 'stickers' or search query)
  useEffect(() => {
    if (hubTab !== 'graphics') return;
    const shouldFetch = graphicCategory === 'stickers' || graphicQuery.trim().length > 0;
    if (!shouldFetch) {
      setStickerResults([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setStickerLoading(true);
      try {
        const items = await searchColorGraphics(graphicQuery || 'bouquet', 24);
        if (!cancelled) setStickerResults(items);
      } catch {
        if (!cancelled) setStickerResults([]);
      } finally {
        if (!cancelled) setStickerLoading(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [hubTab, graphicCategory, graphicQuery]);

  // Live Iconify search (debounced) when Icons tab is active
  useEffect(() => {
    if (hubTab !== 'icons') return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIconLoading(true);
      setIconError(null);
      try {
        const items = await searchIconifyIcons(iconQuery || 'flower', 36);
        if (!cancelled) setIconResults(items);
      } catch {
        if (!cancelled) {
          setIconError('Gagal memuat Iconify. Cek koneksi internet atau coba kata kunci lain.');
        }
      } finally {
        if (!cancelled) setIconLoading(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [hubTab, iconQuery]);

  // Stock Photos search (debounced) when Photos tab is active
  useEffect(() => {
    if (hubTab !== 'photos') return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setPhotoLoading(true);
      try {
        const res = await searchStockPhotos(photoQuery, photoCategory);
        if (!cancelled) {
          setPhotoResults(res.items);
          setPhotoSource(res.source);
        }
      } finally {
        if (!cancelled) setPhotoLoading(false);
      }
    }, 240);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [hubTab, photoQuery, photoCategory]);

  if (!document) return null;
  const page = document.pages.find((p) => p.id === activePageId);
  if (!page) return null;

  const theme = document.theme;

  const handleUploadFiles = async (files: FileList | File[]) => {
    if (!user) return;
    const list = Array.from(files);
    if (list.length === 0) return;

    setUploading(true);
    setUploadError(null);
    try {
      for (const file of list) {
        const isAllowed =
          file.type === 'image/png' ||
          file.type === 'image/webp' ||
          file.type === 'image/svg+xml' ||
          file.type === 'image/jpeg' ||
          /\.(png|webp|svg|jpe?g)$/i.test(file.name);
        if (!isAllowed) {
          throw new Error(`Format "${file.name}" tidak didukung. Gunakan PNG, WebP, atau SVG.`);
        }
        const asset = await repository.uploadAsset(user, file, 'image', CUSTOM_ASSET_FOLDER);
        addMediaAsset(asset);
      }
      setHubTab('uploads');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah aset PNG.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleInsertGraphic = (gfx: DecorativeGraphicDef) => {
    const dims = page.canvas.desktop;
    const x = Math.max(20, Math.round((dims.width - gfx.defaultWidth) / 2));
    const y = Math.max(20, Math.round((dims.height - gfx.defaultHeight) / 2));

    addComponent('shape', {
      name: gfx.name,
      layout: {
        desktop: {
          x,
          y,
          width: gfx.defaultWidth,
          height: gfx.defaultHeight,
          rotation: 0,
          visible: true,
        },
      },
      style: {
        color: undefined,
        backgroundColor: 'transparent',
        borderColor: undefined,
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 0,
        objectFit: 'contain',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        shapeKind: 'decorative-graphic',
        graphicId: gfx.id,
      },
    });
  };

  const handleInsertVector = (asset: VectorAssetDef) => {
    const dims = page.canvas.desktop;
    const x = Math.max(20, Math.round((dims.width - asset.defaultWidth) / 2));
    const y = Math.max(20, Math.round((dims.height - asset.defaultHeight) / 2));

    addComponent('shape', {
      name: asset.name,
      layout: {
        desktop: {
          x,
          y,
          width: asset.defaultWidth,
          height: asset.defaultHeight,
          rotation: 0,
          visible: true,
        },
      },
      style: {
        color: undefined,
        backgroundColor: 'transparent',
        borderColor: undefined,
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 0,
        objectFit: 'contain',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        shapeKind: 'vector-asset',
        assetId: asset.id,
      },
    });
  };

  const handleInsertIconify = async (icon: IconifySearchResult) => {
    setInsertingIconId(icon.id);
    setIconError(null);
    try {
      const payload = await fetchIconifySvgPayload(icon.id);
      const dims = page.canvas.desktop;
      const size = 110;
      addComponent('shape', {
        name: icon.label,
        layout: {
          desktop: {
            x: Math.max(20, Math.round((dims.width - size) / 2)),
            y: Math.max(20, Math.round((dims.height - size) / 2)),
            width: size,
            height: size,
            rotation: 0,
            visible: true,
          },
        },
        style: {
          color: theme.primaryColor,
          backgroundColor: 'transparent',
          borderWidth: 0,
          borderStyle: 'solid',
          borderRadius: 0,
          opacity: 1,
          padding: 0,
          objectFit: 'contain',
          objectPosition: 'center',
          imageMask: 'none',
        },
        props: {
          shapeKind: 'iconify-svg',
          iconifyId: icon.id,
          svgViewBox: payload.viewBox,
          svgInner: payload.innerSvg,
        },
      });
    } catch (err) {
      setIconError(err instanceof Error ? err.message : 'Gagal menyisipkan ikon SVG.');
    } finally {
      setInsertingIconId(null);
    }
  };

  const handleInsertStockPhoto = (photo: StockPhotoItem) => {
    const dims = page.canvas.desktop;
    const w = 360;
    const h = Math.max(180, Math.min(420, Math.round((photo.height / Math.max(1, photo.width)) * w)));
    addComponent('image', {
      name: photo.title,
      layout: {
        desktop: {
          x: Math.max(20, Math.round((dims.width - w) / 2)),
          y: Math.max(20, Math.round((dims.height - h) / 2)),
          width: w,
          height: h,
          rotation: 0,
          visible: true,
        },
      },
      style: {
        backgroundColor: 'transparent',
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 14,
        opacity: 1,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'rounded',
      },
      props: {
        src: photo.url,
        alt: photo.title,
      },
    });
  };

  const handleSetStockBackground = (photo: StockPhotoItem) => {
    updatePageBackground({
      type: 'image',
      imageUrl: photo.url,
    });
  };

  const handleInsertPngAsset = (asset: MediaAssetRef) => {
    const dims = page.canvas.desktop;
    const insertWithSize = (w: number, h: number) => {
      const maxDim = 280;
      const ratio = w > 0 && h > 0 ? Math.min(1, maxDim / Math.max(w, h)) : 1;
      const finalW = Math.max(60, Math.round((w || 240) * ratio));
      const finalH = Math.max(60, Math.round((h || 240) * ratio));
      const x = Math.max(20, Math.round((dims.width - finalW) / 2));
      const y = Math.max(20, Math.round((dims.height - finalH) / 2));

      addComponent('image', {
        name: asset.name.replace(/\.[^.]+$/, ''),
        layout: {
          desktop: {
            x,
            y,
            width: finalW,
            height: finalH,
            rotation: 0,
            visible: true,
          },
        },
        style: {
          backgroundColor: 'transparent',
          borderWidth: 0,
          borderStyle: 'solid',
          borderRadius: 0,
          opacity: 1,
          padding: 0,
          objectFit: 'contain',
          objectPosition: 'center',
          imageMask: 'none',
        },
        props: {
          src: asset.url,
          alt: asset.name,
          assetId: asset.id,
        },
      });
    };

    const probe = new window.Image();
    probe.onload = () => insertWithSize(probe.naturalWidth, probe.naturalHeight);
    probe.onerror = () => insertWithSize(240, 240);
    probe.src = asset.url;
  };

  return (
    <div className="space-y-3">
      {/* Header + Quick Upload Button */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            Design Asset Hub
          </p>
          <p className="mt-0.5 text-[10px] text-[var(--muted)]">
            Vectors, 200k+ Icons, Stock Photos &amp; PNGs
          </p>
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          title="Upload PNG / WebP / SVG lokal"
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[10px] font-semibold text-white shadow-xs transition hover:opacity-90 disabled:opacity-50"
        >
          <Upload className="h-3 w-3" />
          {uploading ? '...' : 'PNG'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".png,image/png,image/webp,image/svg+xml"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void handleUploadFiles(e.target.files);
          }}
        />
      </div>

      {/* 5-Source Hub Switcher */}
      <div className="grid grid-cols-5 gap-1 rounded-xl bg-[var(--card-2)] p-1">
        {(
          [
            { id: 'graphics', label: 'Graphics' },
            { id: 'vectors', label: 'Vectors' },
            { id: 'icons', label: 'Icons' },
            { id: 'photos', label: 'Photos' },
            { id: 'uploads', label: `PNG` },
          ] as Array<{ id: HubSourceTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setHubTab(tab.id)}
            className={`rounded-lg px-1 py-1.5 text-[9.5px] font-semibold transition ${
              hubTab === tab.id
                ? 'bg-[var(--panel)] text-white shadow-xs'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ===================== TAB 0: RICH GRAPHICS & COLOR STICKERS ===================== */}
      {hubTab === 'graphics' && (
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              value={graphicQuery}
              onChange={(e) => setGraphicQuery(e.target.value)}
              placeholder="Search wax seal, foil, bouquet, cake..."
              className="inv-input h-8 w-full pl-8 pr-2.5 text-[11px]"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => {
                setGraphicCategory('all');
                setGraphicQuery('');
              }}
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                graphicCategory === 'all' && !graphicQuery.trim()
                  ? 'bg-[var(--panel)] text-white'
                  : 'bg-[var(--card-2)] text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]'
              }`}
            >
              All
            </button>
            {GRAPHIC_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setGraphicCategory(cat.id);
                  setGraphicQuery('');
                }}
                className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                  graphicCategory === cat.id && !graphicQuery.trim()
                    ? 'bg-[var(--panel)] text-white'
                    : 'bg-[var(--card-2)] text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]'
                }`}
              >
                {cat.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setGraphicCategory('stickers');
                if (!graphicQuery.trim()) setGraphicQuery('bouquet');
              }}
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                graphicCategory === 'stickers'
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--card-2)] text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]'
              }`}
            >
              Color Stickers
            </button>
          </div>

          {graphicCategory === 'stickers' && (
            <div className="flex flex-wrap gap-1">
              {COLOR_GRAPHICS_QUICK_QUERIES.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setGraphicQuery(tag)}
                  className={`rounded-full px-2 py-0.5 text-[9.5px] font-medium capitalize transition ${
                    graphicQuery.toLowerCase() === tag
                      ? 'bg-[var(--panel)] text-white'
                      : 'bg-[var(--card-2)] text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {tag.replace('-', ' ')}
                </button>
              ))}
            </div>
          )}

          {/* Curated Decorative Graphics Grid */}
          {filteredGraphics.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {filteredGraphics.map((gfx) => (
                <button
                  key={gfx.id}
                  type="button"
                  onClick={() => handleInsertGraphic(gfx)}
                  title={`Click to add "${gfx.name}"`}
                  className="group flex flex-col items-center rounded-xl border border-[var(--line)] bg-white p-2 text-center transition hover:border-[var(--accent)] hover:shadow-sm"
                >
                  <div
                    className="flex h-16 w-full items-center justify-center overflow-hidden rounded-lg p-1.5"
                    style={{ backgroundColor: theme.backgroundColor }}
                  >
                    <svg
                      viewBox={gfx.viewBox}
                      preserveAspectRatio="xMidYMid meet"
                      className="h-full w-full transition-transform duration-200 group-hover:scale-105"
                      dangerouslySetInnerHTML={{
                        __html: gfx.renderInner({
                          primary: theme.primaryColor,
                          secondary: theme.secondaryColor,
                          accent: theme.accentColor,
                          uid: `lib-gfx-${gfx.id}`,
                        }),
                      }}
                    />
                  </div>
                  <span className="mt-1.5 line-clamp-1 w-full text-[10px] font-medium text-[var(--ink-2)] group-hover:text-[var(--ink)]">
                    {gfx.name}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Live Multi-Color Stickers/Illustrations Results */}
          {stickerLoading && (
            <div className="flex items-center justify-center gap-2 py-4 text-[11px] text-[var(--muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading color graphics...</span>
            </div>
          )}
          {!stickerLoading && stickerResults.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                Color Illustrations &amp; Stickers ({stickerResults.length})
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {stickerResults.map((icon) => {
                  const isAdding = insertingIconId === icon.id;
                  return (
                    <button
                      key={icon.id}
                      type="button"
                      disabled={Boolean(insertingIconId)}
                      onClick={() => void handleInsertIconify(icon)}
                      title={`${icon.label} — click to add graphic`}
                      className="group flex flex-col items-center rounded-xl border border-[var(--line)] bg-white p-2 text-center transition hover:border-[var(--accent)] hover:shadow-sm disabled:opacity-50"
                    >
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-lg"
                        style={{ backgroundColor: theme.backgroundColor }}
                      >
                        {isAdding ? (
                          <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                        ) : (
                          <img
                            src={icon.previewUrl}
                            alt={icon.label}
                            loading="lazy"
                            className="h-8 w-8 object-contain transition-transform group-hover:scale-110"
                          />
                        )}
                      </div>
                      <span className="mt-1 line-clamp-1 w-full text-[9px] font-medium text-[var(--muted)] group-hover:text-[var(--ink)]">
                        {icon.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================== TAB 1: CURATED VECTORS ===================== */}
      {hubTab === 'vectors' && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card-2)] px-2.5 py-1.5">
            <span className="text-[10px] font-semibold text-[var(--muted)]">Theme</span>
            <div className="flex items-center gap-1">
              <span
                className="h-3.5 w-3.5 rounded-full border border-black/15"
                style={{ backgroundColor: theme.primaryColor }}
                title={`Primary: ${theme.primaryColor}`}
              />
              <span
                className="h-3.5 w-3.5 rounded-full border border-black/15"
                style={{ backgroundColor: theme.secondaryColor }}
                title={`Secondary: ${theme.secondaryColor}`}
              />
              <span
                className="h-3.5 w-3.5 rounded-full border border-black/15"
                style={{ backgroundColor: theme.accentColor }}
                title={`Accent: ${theme.accentColor}`}
              />
            </div>
            <span className="ml-auto text-[10px] font-medium text-[var(--muted)]">Auto-tint</span>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search floral, border, watercolor..."
              className="inv-input h-8 w-full pl-8 pr-2.5 text-[11px]"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {VECTOR_ASSET_CATEGORIES.map((cat) => {
              const active = vectorCategory === cat.id && !query.trim();
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setVectorCategory(cat.id);
                  }}
                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                    active
                      ? 'bg-[var(--panel)] text-white shadow-xs'
                      : 'bg-[var(--card-2)] text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {filteredVectors.map((asset) => (
              <button
                key={asset.id}
                type="button"
                onClick={() => handleInsertVector(asset)}
                title={`Click to add "${asset.name}"`}
                className="group flex flex-col items-center rounded-xl border border-[var(--line)] bg-white p-2 text-center transition hover:border-[var(--accent)] hover:shadow-sm"
              >
                <div
                  className="flex h-16 w-full items-center justify-center overflow-hidden rounded-lg p-1.5"
                  style={{ backgroundColor: theme.backgroundColor }}
                >
                  <svg
                    viewBox={asset.viewBox}
                    preserveAspectRatio={
                      asset.category === 'borders' ? 'xMidYMid meet' : 'xMidYMid meet'
                    }
                    className="h-full w-full transition-transform duration-200 group-hover:scale-105"
                    dangerouslySetInnerHTML={{
                      __html: asset.renderInner({
                        primary: theme.primaryColor,
                        secondary: theme.secondaryColor,
                        accent: theme.accentColor,
                        uid: `lib-${asset.id}`,
                      }),
                    }}
                  />
                </div>
                <span className="mt-1.5 line-clamp-1 w-full text-[10px] font-medium text-[var(--ink-2)] group-hover:text-[var(--ink)]">
                  {asset.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ===================== TAB 2: 200,000+ ICONIFY VECTORS ===================== */}
      {hubTab === 'icons' && (
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              value={iconQuery}
              onChange={(e) => setIconQuery(e.target.value)}
              placeholder="Search 200k+ SVG icons (flower, ring, heart)..."
              className="inv-input h-8 w-full pl-8 pr-2.5 text-[11px]"
            />
          </div>

          {/* Quick Topic Chips */}
          <div className="flex flex-wrap gap-1">
            {ICONIFY_QUICK_QUERIES.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setIconQuery(tag)}
                className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize transition ${
                  iconQuery.toLowerCase() === tag
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--card-2)] text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>

          {iconError && (
            <div className="rounded-lg bg-rose-50 px-2.5 py-2 text-[10px] text-rose-700">
              {iconError}
            </div>
          )}

          {iconLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-[11px] text-[var(--muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Searching Iconify...</span>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {iconResults.map((icon) => {
                const isAdding = insertingIconId === icon.id;
                return (
                  <button
                    key={icon.id}
                    type="button"
                    disabled={Boolean(insertingIconId)}
                    onClick={() => void handleInsertIconify(icon)}
                    title={`${icon.label} (${icon.prefix}) — click to add`}
                    className="group flex flex-col items-center rounded-xl border border-[var(--line)] bg-white p-2 text-center transition hover:border-[var(--accent)] hover:shadow-sm disabled:opacity-50"
                  >
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-lg"
                      style={{ backgroundColor: theme.backgroundColor }}
                    >
                      {isAdding ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                      ) : (
                        <img
                          src={`${icon.previewUrl}?color=${encodeURIComponent(theme.primaryColor)}`}
                          alt={icon.label}
                          loading="lazy"
                          className="h-6 w-6 object-contain transition-transform group-hover:scale-110"
                        />
                      )}
                    </div>
                    <span className="mt-1 line-clamp-1 w-full text-[9px] font-medium text-[var(--muted)] group-hover:text-[var(--ink)]">
                      {icon.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <p className="flex items-center gap-1 text-[9px] text-[var(--muted)]">
            <Sparkles className="h-3 w-3 shrink-0" />
            Powered by Iconify (Open-Source SVG) — recolor anytime in Inspector.
          </p>
        </div>
      )}

      {/* ===================== TAB 3: STOCK PHOTOS & TEXTURES ===================== */}
      {hubTab === 'photos' && (
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              value={photoQuery}
              onChange={(e) => setPhotoQuery(e.target.value)}
              placeholder="Search floral, paper texture, venue..."
              className="inv-input h-8 w-full pl-8 pr-2.5 text-[11px]"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {STOCK_PHOTO_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setPhotoCategory(cat.id);
                  setPhotoQuery('');
                }}
                className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                  photoCategory === cat.id && !photoQuery.trim()
                    ? 'bg-[var(--panel)] text-white'
                    : 'bg-[var(--card-2)] text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {photoLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-[11px] text-[var(--muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading stock photos...</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {photoResults.map((photo) => (
                <div
                  key={photo.id}
                  className="group relative overflow-hidden rounded-xl border border-[var(--line)] bg-white transition hover:border-[var(--accent)] hover:shadow-sm"
                >
                  <button
                    type="button"
                    draggable
                    onDragStart={(e) =>
                      serializeDragAsset(e.dataTransfer, {
                        kind: 'image',
                        name: photo.title,
                        url: photo.url,
                        alt: photo.title,
                        width: photo.width,
                        height: photo.height,
                        isTransparent: false,
                      })
                    }
                    onClick={() => handleInsertStockPhoto(photo)}
                    title={`Klik atau drag "${photo.title}" ke kanvas`}
                    className="block w-full cursor-grab text-left active:cursor-grabbing"
                  >
                    <div className="relative h-20 w-full overflow-hidden bg-stone-100">
                      <img
                        src={photo.thumbUrl}
                        alt={photo.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="px-2 py-1.5">
                      <p className="line-clamp-1 text-[10px] font-medium text-[var(--ink-2)]">
                        {photo.title}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSetStockBackground(photo);
                    }}
                    title="Set as Page Background"
                    className="absolute right-1.5 top-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[9px] font-semibold text-white opacity-0 backdrop-blur-xs transition group-hover:opacity-100 hover:bg-[var(--accent)]"
                  >
                    Set BG
                  </button>
                </div>
              ))}
            </div>
          )}

          <p className="flex items-center gap-1 text-[9px] text-[var(--muted)]">
            <ImageIcon className="h-3 w-3 shrink-0" />
            {photoSource === 'curated'
              ? 'Curated Commercial-Free Editorial Photos (add UNSPLASH_ACCESS_KEY or PEXELS_API_KEY in Worker for unlimited search).'
              : `Live results from ${photoSource.toUpperCase()} (Free Commercial License).`}
          </p>
        </div>
      )}

      {/* ===================== TAB 4: LOCAL PNG UPLOADS ===================== */}
      {hubTab === 'uploads' && (
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search uploaded PNGs..."
              className="inv-input h-8 w-full pl-8 pr-2.5 text-[11px]"
            />
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (e.dataTransfer.files?.length) {
                void handleUploadFiles(e.dataTransfer.files);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--card-2)] px-3 py-4 text-center transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/30"
          >
            <Upload className="h-4 w-4 text-[var(--accent)]" />
            <span className="mt-1.5 text-[11px] font-semibold text-[var(--ink)]">
              {uploading ? 'Mengunggah aset...' : 'Upload PNG Lokal'}
            </span>
            <span className="mt-0.5 text-[10px] text-[var(--muted)]">
              Klik atau drag &amp; drop file PNG transparan (WebP / SVG juga didukung)
            </span>
          </div>

          {uploadError && (
            <div className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[10px] font-medium text-rose-700">
              {uploadError}
            </div>
          )}

          {filteredCustomPngs.length > 0 ? (
            <div className="grid grid-cols-2 gap-2">
              {filteredCustomPngs.map((asset) => (
                <div
                  key={asset.id}
                  className="group relative flex flex-col items-center rounded-xl border border-[var(--line)] bg-white p-2 text-center transition hover:border-[var(--accent)] hover:shadow-sm"
                >
                  <button
                    type="button"
                    draggable
                    onDragStart={(e) =>
                      serializeDragAsset(e.dataTransfer, {
                        kind: 'image',
                        name: asset.name.replace(/\.[^.]+$/, ''),
                        url: asset.url,
                        alt: asset.name,
                        isTransparent: true,
                      })
                    }
                    onClick={() => handleInsertPngAsset(asset)}
                    title={`Klik atau drag "${asset.name}" ke kanvas`}
                    className="flex w-full cursor-grab flex-col items-center active:cursor-grabbing"
                  >
                    <div
                      className="flex h-16 w-full items-center justify-center overflow-hidden rounded-lg p-1.5"
                      style={{
                        backgroundImage:
                          'linear-gradient(45deg, #eee 25%, transparent 25%), linear-gradient(-45deg, #eee 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #eee 75%), linear-gradient(-45deg, transparent 75%, #eee 75%)',
                        backgroundSize: '12px 12px',
                        backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                        backgroundColor: '#fafafa',
                      }}
                    >
                      <img
                        src={asset.url}
                        alt={asset.name}
                        className="max-h-full max-w-full object-contain transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                    <span className="mt-1.5 line-clamp-1 w-full text-[10px] font-medium text-[var(--ink-2)] group-hover:text-[var(--ink)]">
                      {asset.name.replace(/\.[^.]+$/, '')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeMediaAsset(asset.id);
                    }}
                    title="Hapus aset PNG"
                    aria-label={`Hapus ${asset.name}`}
                    className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-stone-500 opacity-0 shadow-xs transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-2 text-center text-[10px] text-[var(--muted)]">
              Belum ada aset PNG lokal. Upload file PNG transparan kamu di atas.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
