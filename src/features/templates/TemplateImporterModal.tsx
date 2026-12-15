import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCode2,
  FileJson,
  FolderArchive,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import type { Breakpoint, TemplateCategory } from '../../core/document/schema';
import type { TemplateDefinition } from '../../core/templates/catalog';
import { runTemplateImportPipeline } from '../../core/importer/converter';
import { buildCanvaPagesImportResult } from '../../core/importer/canvaPagesImporter';
import {
  SAMPLE_EXTERNAL_HTML_FILENAME,
  SAMPLE_EXTERNAL_HTML_TEMPLATE,
  SAMPLE_EXTERNAL_JSON_FILENAME,
  SAMPLE_EXTERNAL_JSON_TEMPLATE,
} from '../../core/importer/sampleExternalTemplates';
import {
  KNOWN_LICENSE_PRESETS,
  resolveLicenseMetadata,
  type TemplateImportMetadata,
  type TemplateImportResult,
} from '../../core/importer/types';
import { repository, type AuthUser } from '../../services/repository';
import { PageRenderer } from '../../components/renderer/PageRenderer';
import { FontLoader } from '../../components/renderer/FontLoader';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { SlidingPillGroup } from '../../components/ui/SlidingPillGroup';

interface TemplateImporterModalProps {
  open: boolean;
  user: AuthUser | null;
  onClose: () => void;
  onImported: (template: TemplateDefinition, openInEditor?: boolean) => void;
  onBulkImported?: (count: number) => void;
}

type ImporterTab = 'upload' | 'pipeline' | 'metadata' | 'preview';

const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  'wedding',
  'engagement',
  'birthday',
  'graduation',
  'corporate',
  'traditional',
  'minimalist',
  'luxury',
  'modern',
  'custom',
];

export function TemplateImporterModal({
  open,
  user,
  onClose,
  onImported,
  onBulkImported,
}: TemplateImporterModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<ImporterTab>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteFileName, setPasteFileName] = useState('external-template.json');
  const [result, setResult] = useState<TemplateImportResult | null>(null);
  const [bulkResults, setBulkResults] = useState<TemplateImportResult[]>([]);
  const [metadata, setMetadata] = useState<TemplateImportMetadata | null>(null);
  const [tagsInput, setTagsInput] = useState('');
  const [previewDevice, setPreviewDevice] = useState<Breakpoint>('desktop');
  const [statusError, setStatusError] = useState<string | null>(null);

  const resetImporter = () => {
    setActiveTab('upload');
    setResult(null);
    setBulkResults([]);
    setMetadata(null);
    setTagsInput('');
    setPasteText('');
    setStatusError(null);
    setIsProcessing(false);
    setIsSaving(false);
  };

  const handleClose = () => {
    resetImporter();
    onClose();
  };

  const processInput = async (input: {
    fileName: string;
    mimeType?: string;
    bytes?: ArrayBuffer;
    text?: string;
  }) => {
    setIsProcessing(true);
    setStatusError(null);
    try {
      const res = await runTemplateImportPipeline(input);
      setResult(res);
      setMetadata(res.metadata);
      setTagsInput(res.metadata.tags.join(', '));
      setActiveTab('pipeline');

      if (user && (!res.report.isValid || res.report.hasSecurityBlockingIssues)) {
        repository.recordFailedImportJob(user, {
          templateName: res.metadata.name,
          report: res.report,
          license: res.metadata.license,
        });
      }
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to inspect template package.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFilesSelected = async (files: FileList | File[]) => {
    const fileArr = Array.from(files);
    if (fileArr.length === 0) return;

    // Detect Canva exported page images (PNG/JPG/WebP) — convert into hybrid Canva Background + Editable Placeholders
    const allImages = fileArr.every(
      (f) =>
        f.type.startsWith('image/') ||
        /\.(png|jpe?g|webp)$/i.test(f.name)
    );
    if (allImages) {
      setIsProcessing(true);
      setStatusError(null);
      setBulkResults([]);
      try {
        const sorted = [...fileArr].sort((a, b) => a.name.localeCompare(b.name));
        const pageImages = await Promise.all(
          sorted.map(async (file) => {
            const dataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result));
              reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
              reader.readAsDataURL(file);
            });
            return {
              fileName: file.name,
              dataUrl,
              mimeType: file.type || 'image/png',
              sizeBytes: file.size,
            };
          })
        );
        const baseName = sorted[0].name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
        const res = buildCanvaPagesImportResult(pageImages, {
          templateName: baseName ? `${baseName} (Canva)` : 'Canva Invitation Template',
          category: 'wedding',
          includePlaceholders: true,
        });
        setResult(res);
        setMetadata(res.metadata);
        setTagsInput(res.metadata.tags.join(', '));
        setActiveTab('pipeline');
      } catch (err) {
        setStatusError(err instanceof Error ? err.message : 'Failed to import Canva page images.');
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    if (fileArr.length === 1) {
      setBulkResults([]);
      const buffer = await fileArr[0].arrayBuffer();
      await processInput({
        fileName: fileArr[0].name,
        mimeType: fileArr[0].type,
        bytes: buffer,
      });
      return;
    }

    setIsProcessing(true);
    setStatusError(null);
    setResult(null);
    setMetadata(null);
    try {
      const processed: TemplateImportResult[] = [];
      for (const f of fileArr) {
        const buffer = await f.arrayBuffer();
        const res = await runTemplateImportPipeline({
          fileName: f.name,
          mimeType: f.type,
          bytes: buffer,
        });
        processed.push(res);
      }
      setBulkResults(processed);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Bulk import inspection failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveBulkValid = async () => {
    if (!user || bulkResults.length === 0) return;
    setIsSaving(true);
    setStatusError(null);
    let importedCount = 0;
    try {
      for (const item of bulkResults) {
        if (item.document && item.report.isValid && !item.report.hasSecurityBlockingIssues) {
          await repository.saveImportedTemplate(user, {
            document: item.document,
            metadata: item.metadata,
            report: item.report,
          });
          importedCount += 1;
        } else {
          repository.recordFailedImportJob(user, {
            templateName: item.metadata.name,
            report: item.report,
            license: item.metadata.license,
          });
        }
      }
      resetImporter();
      onBulkImported?.(importedCount);
      onClose();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to save bulk templates.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadSampleJson = async () => {
    const jsonText = JSON.stringify(SAMPLE_EXTERNAL_JSON_TEMPLATE, null, 2);
    setPasteFileName(SAMPLE_EXTERNAL_JSON_FILENAME);
    setPasteText(jsonText);
    await processInput({
      fileName: SAMPLE_EXTERNAL_JSON_FILENAME,
      mimeType: 'application/json',
      text: jsonText,
    });
  };

  const handleLoadSampleHtml = async () => {
    setPasteFileName(SAMPLE_EXTERNAL_HTML_FILENAME);
    setPasteText(SAMPLE_EXTERNAL_HTML_TEMPLATE);
    await processInput({
      fileName: SAMPLE_EXTERNAL_HTML_FILENAME,
      mimeType: 'text/html',
      text: SAMPLE_EXTERNAL_HTML_TEMPLATE,
    });
  };

  const handleDownloadSampleJson = () => {
    const blob = new Blob([JSON.stringify(SAMPLE_EXTERNAL_JSON_TEMPLATE, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = SAMPLE_EXTERNAL_JSON_FILENAME;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLicensePresetChange = (presetId: string) => {
    if (!metadata) return;
    const preset = KNOWN_LICENSE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const nextLicense = resolveLicenseMetadata({
      licenseName: preset.id === 'Unknown' ? 'Unknown / Unverified License' : preset.id,
      spdxId: preset.spdxId,
      licenseUrl: preset.licenseUrl,
      sourceRepository: metadata.license.sourceRepository,
      originalAuthor: metadata.license.originalAuthor || metadata.author,
      attributionRequired: preset.attributionRequired,
      commercialUseAllowed: preset.commercialUseAllowed,
      modificationAllowed: preset.modificationAllowed,
      redistributionAllowed: preset.redistributionAllowed,
    });
    setMetadata({
      ...metadata,
      license: nextLicense,
    });
  };

  const handleSaveToLibrary = async (openInEditor = false) => {
    if (!user || !result?.document || !metadata) return;
    if (!result.report.isValid || result.report.hasSecurityBlockingIssues) {
      setStatusError('Cannot save template while security or schema errors remain.');
      return;
    }

    setIsSaving(true);
    setStatusError(null);
    try {
      const cleanTags = Array.from(
        new Set(
          tagsInput
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean)
        )
      );
      const finalMetadata: TemplateImportMetadata = {
        ...metadata,
        tags: cleanTags.length > 0 ? cleanTags : [metadata.category],
      };

      const { template } = await repository.saveImportedTemplate(user, {
        document: result.document,
        metadata: finalMetadata,
        report: result.report,
      });

      resetImporter();
      onImported(template, openInEditor);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to save imported template.');
    } finally {
      setIsSaving(false);
    }
  };

  const canProceedToSave = Boolean(
    result?.document &&
      metadata &&
      metadata.name.trim().length > 0 &&
      result.report.isValid &&
      !result.report.hasSecurityBlockingIssues
  );

  const selectedLicensePresetId = useMemo(() => {
    if (!metadata) return 'Unknown';
    if (metadata.license.isUnknownLicense) return 'Unknown';
    const found = KNOWN_LICENSE_PRESETS.find(
      (p) =>
        p.id === metadata.license.spdxId ||
        p.label.toLowerCase() === metadata.license.licenseName.toLowerCase()
    );
    return found?.id ?? 'Proprietary';
  }, [metadata]);

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title="Mendaraa Template Importer"
      subtitle="Import native JSON, external invitation JSON schemas, HTML/CSS packages, or ZIP archives into Mendaraa's native editable format."
      maxWidthClass="max-w-5xl"
    >
      <div className="space-y-5">
        {/* Stepper / Tab Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
          <SlidingPillGroup
            ariaLabel="Template importer steps"
            value={activeTab}
            onChange={(val) => {
              if (val !== 'upload' && !result) return;
              setActiveTab(val);
            }}
            variant="dark-pill"
            options={[
              { value: 'upload', label: '1. Upload Source' },
              { value: 'pipeline', label: '2. Inspect & Validate' },
              { value: 'metadata', label: '3. License & Metadata' },
              { value: 'preview', label: '4. Live Preview' },
            ]}
          />

          {result && (
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  result.report.hasSecurityBlockingIssues || !result.report.isValid
                    ? 'bg-rose-100 text-rose-800'
                    : result.report.compatibilityStatus === 'partial'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {result.report.hasSecurityBlockingIssues ? (
                  <>
                    <ShieldAlert className="h-3.5 w-3.5" /> Security Blocked
                  </>
                ) : result.report.isValid ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" /> {result.report.compatibilityStatus}
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5" /> Needs Review
                  </>
                )}
              </span>
            </div>
          )}
        </div>

        {statusError && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{statusError}</span>
          </div>
        )}

        {/* TAB 1: UPLOAD SOURCE */}
        {activeTab === 'upload' && (
          <div className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.length) {
                  void handleFilesSelected(e.dataTransfer.files);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                isDragging
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--line-strong)] bg-[var(--card-2)] hover:border-[var(--ink-2)]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".json,.zip,.html,.htm,.png,.jpg,.jpeg,.webp,application/json,application/zip,text/html,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void handleFilesSelected(e.target.files);
                  }
                  e.target.value = '';
                }}
              />
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--panel)] text-white shadow-sm">
                <Upload className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-semibold text-[var(--ink)]">
                {isProcessing
                  ? 'Inspecting & converting template package...'
                  : 'Drop a template file here, or click to browse'}
              </p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Supports Mendaraa JSON, External JSON, HTML/CSS, ZIP packages, and <strong>Canva exported PNG/JPG pages</strong> (auto-adds editable placeholders).
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium text-[var(--muted)]">
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 shadow-xs">
                  <FileJson className="h-3.5 w-3.5 text-amber-600" /> .json
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 shadow-xs">
                  <FolderArchive className="h-3.5 w-3.5 text-indigo-600" /> .zip package
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 shadow-xs">
                  <FileCode2 className="h-3.5 w-3.5 text-emerald-600" /> .html / css
                </span>
              </div>
            </div>

            {/* Bulk Import Batch Summary */}
            {bulkResults.length > 0 && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-emerald-950">
                      Bulk Batch Ready: {bulkResults.filter((r) => r.report.isValid && !r.report.hasSecurityBlockingIssues).length} / {bulkResults.length} valid templates
                    </p>
                    <p className="mt-0.5 text-[11px] text-emerald-800">
                      Click any template below to inspect individually, or import all valid templates at once.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSaving || bulkResults.every((r) => !r.report.isValid || r.report.hasSecurityBlockingIssues)}
                    onClick={() => void handleSaveBulkValid()}
                    className="inv-btn-primary h-9 px-4 text-xs disabled:opacity-40"
                  >
                    {isSaving
                      ? 'Importing Batch...'
                      : `Import All ${bulkResults.filter((r) => r.report.isValid && !r.report.hasSecurityBlockingIssues).length} Valid Templates`}
                  </button>
                </div>
                <div className="mt-3 max-h-44 space-y-1.5 overflow-y-auto pr-1">
                  {bulkResults.map((item, idx) => (
                    <button
                      key={`${item.report.fileName}-${idx}`}
                      type="button"
                      onClick={() => {
                        setResult(item);
                        setMetadata(item.metadata);
                        setTagsInput(item.metadata.tags.join(', '));
                        setActiveTab('pipeline');
                      }}
                      className="flex w-full items-center justify-between rounded-xl bg-white px-3 py-2 text-left text-xs shadow-xs hover:bg-emerald-50"
                    >
                      <span className="truncate font-semibold text-[var(--ink)]">
                        {item.metadata.name}{' '}
                        <span className="font-normal text-[var(--muted)]">
                          ({item.report.fileName})
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          item.report.isValid && !item.report.hasSecurityBlockingIssues
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {item.report.isValid ? item.report.compatibilityStatus : 'blocked'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Sample Actions */}
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--card-2)] p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-semibold text-[var(--ink)]">
                    Test with a free MIT / CC0 external template
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                    Try the full conversion pipeline with a sample external JSON schema or HTML/CSS invitation.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleLoadSampleJson()}
                    className="inv-btn-primary h-8 px-3.5 text-xs"
                  >
                    Load Free External JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLoadSampleHtml()}
                    className="rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--ink)] shadow-xs hover:bg-[var(--well)]"
                  >
                    Load Sample HTML/CSS
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSampleJson}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink-2)] shadow-xs hover:bg-[var(--well)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download JSON
                  </button>
                </div>
              </div>
            </div>

            {/* Paste Raw JSON or HTML */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[var(--ink)]">
                  Or paste external JSON / HTML directly
                </label>
                <input
                  type="text"
                  value={pasteFileName}
                  onChange={(e) => setPasteFileName(e.target.value)}
                  className="inv-input h-7 w-52 px-2.5 text-[11px]"
                  placeholder="template.json"
                />
              </div>
              <textarea
                rows={5}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder='{"schema": "open-invite/v2", "name": "My Wedding", "sections": [...]}'
                className="inv-input w-full resize-y p-3 font-mono text-xs"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!pasteText.trim() || isProcessing}
                  onClick={() =>
                    void processInput({
                      fileName: pasteFileName || 'pasted-template.json',
                      text: pasteText,
                    })
                  }
                  className="inv-btn-primary h-9 px-4 text-xs disabled:opacity-40"
                >
                  Inspect & Convert Source
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PIPELINE INSPECTION & VALIDATION */}
        {activeTab === 'pipeline' && result && (
          <div className="space-y-4">
            {/* Summary Metrics */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--card-2)] p-3">
                <p className="text-[11px] font-medium text-[var(--muted)]">Detected Schema</p>
                <p className="mt-1 truncate text-xs font-semibold text-[var(--ink)]">
                  {result.report.sourceSchemaName}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--line)] bg-[var(--card-2)] p-3">
                <p className="text-[11px] font-medium text-[var(--muted)]">Converted Layers</p>
                <p className="mt-1 text-xs font-semibold text-[var(--ink)]">
                  {result.report.mappedComponentCount} layers · {result.report.mappedPageCount} pages
                </p>
              </div>
              <div className="rounded-xl border border-[var(--line)] bg-[var(--card-2)] p-3">
                <p className="text-[11px] font-medium text-[var(--muted)]">Assets & Fonts</p>
                <p className="mt-1 text-xs font-semibold text-[var(--ink)]">
                  {result.report.extractedAssetCount} media · {result.report.extractedFontCount} fonts
                </p>
              </div>
              <div className="rounded-xl border border-[var(--line)] bg-[var(--card-2)] p-3">
                <p className="text-[11px] font-medium text-[var(--muted)]">Unsupported Items</p>
                <p className="mt-1 text-xs font-semibold text-[var(--ink)]">
                  {result.report.unsupportedItems.length} reported
                </p>
              </div>
            </div>

            {/* 9-Stage Conversion Pipeline */}
            <div className="rounded-2xl border border-[var(--line)] bg-white p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                Conversion Pipeline Trace
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {result.report.stages.map((stage) => (
                  <div
                    key={stage.key}
                    className="flex items-start gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--card-2)] p-2.5"
                  >
                    {stage.status === 'completed' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : stage.status === 'warning' ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--ink)]">{stage.label}</p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[var(--muted)]">
                        {stage.summary}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Unsupported Components Report */}
            {result.report.unsupportedItems.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="h-4 w-4" />
                  Unsupported External Components Reported ({result.report.unsupportedItems.length})
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs text-amber-900/90">
                  {result.report.unsupportedItems.map((item, idx) => (
                    <li key={`${item.sourceType}-${idx}`} className="rounded-lg bg-white/80 px-3 py-2">
                      <span className="font-mono font-semibold">{item.sourceType}</span>{' '}
                      <span className="text-amber-700">({item.location})</span> — {item.reason}{' '}
                      <span className="italic text-amber-800">{item.fallbackApplied}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Validation & Security Findings */}
            <div className="rounded-2xl border border-[var(--line)] bg-white p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                Validation & Security Report ({result.report.validationIssues.length} findings)
              </h3>
              {result.report.validationIssues.length === 0 ? (
                <p className="mt-2 text-xs font-medium text-emerald-700">
                  All schema, component, asset, font, animation, responsive, and security checks passed with zero issues.
                </p>
              ) : (
                <div className="mt-2.5 max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {result.report.validationIssues.map((issue) => (
                    <div
                      key={issue.id}
                      className={`flex items-start gap-2 rounded-lg px-3 py-2 text-xs ${
                        issue.severity === 'error'
                          ? 'bg-rose-50 text-rose-900'
                          : issue.severity === 'warning'
                            ? 'bg-amber-50 text-amber-900'
                            : 'bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-bold uppercase">
                        {issue.category}
                      </span>
                      <span className="flex-1">{issue.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setActiveTab('upload')}
                className="rounded-full bg-[var(--card-2)] px-4 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--well)]"
              >
                Back to Upload
              </button>
              <button
                type="button"
                disabled={!result.document}
                onClick={() => setActiveTab('metadata')}
                className="inv-btn-primary h-9 px-5 text-xs disabled:opacity-40"
              >
                Continue to License & Metadata
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: LICENSE & METADATA */}
        {activeTab === 'metadata' && metadata && result && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-white p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Template Metadata
                </h3>

                <div>
                  <label className="text-[11px] font-semibold text-[var(--ink-2)]">
                    Template Name *
                  </label>
                  <input
                    type="text"
                    value={metadata.name}
                    onChange={(e) => setMetadata({ ...metadata, name: e.target.value })}
                    className="inv-input mt-1 h-9 w-full px-3 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-[var(--ink-2)]">
                      Category
                    </label>
                    <select
                      value={metadata.category}
                      onChange={(e) =>
                        setMetadata({
                          ...metadata,
                          category: e.target.value as TemplateCategory,
                        })
                      }
                      className="inv-input mt-1 h-9 w-full px-2.5 text-xs capitalize"
                    >
                      {TEMPLATE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[var(--ink-2)]">
                      Version
                    </label>
                    <input
                      type="text"
                      value={metadata.version}
                      onChange={(e) => setMetadata({ ...metadata, version: e.target.value })}
                      className="inv-input mt-1 h-9 w-full px-3 text-xs"
                      placeholder="1.0.0"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-[var(--ink-2)]">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={metadata.description}
                    onChange={(e) => setMetadata({ ...metadata, description: e.target.value })}
                    className="inv-input mt-1 w-full p-2.5 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-[var(--ink-2)]">
                    Style Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    className="inv-input mt-1 h-9 w-full px-3 text-xs"
                    placeholder="luxury, floral, wedding"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-[var(--ink-2)]">
                    Source URL
                  </label>
                  <input
                    type="url"
                    value={metadata.sourceUrl}
                    onChange={(e) => setMetadata({ ...metadata, sourceUrl: e.target.value })}
                    className="inv-input mt-1 h-9 w-full px-3 text-xs"
                    placeholder="https://github.com/..."
                  />
                </div>
              </div>

              {/* License Governance Panel */}
              <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-white p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                  License Management
                </h3>

                {metadata.license.isUnknownLicense && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] font-medium text-amber-900">
                    Unknown license detected — commercial use, modification, and redistribution are disabled by default. Verify the source license before commercial publishing.
                  </div>
                )}

                <div>
                  <label className="text-[11px] font-semibold text-[var(--ink-2)]">
                    License Type
                  </label>
                  <select
                    value={selectedLicensePresetId}
                    onChange={(e) => handleLicensePresetChange(e.target.value)}
                    className="inv-input mt-1 h-9 w-full px-2.5 text-xs"
                  >
                    {KNOWN_LICENSE_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-[var(--ink-2)]">
                      Original Author
                    </label>
                    <input
                      type="text"
                      value={metadata.license.originalAuthor}
                      onChange={(e) =>
                        setMetadata({
                          ...metadata,
                          author: e.target.value,
                          license: { ...metadata.license, originalAuthor: e.target.value },
                        })
                      }
                      className="inv-input mt-1 h-9 w-full px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[var(--ink-2)]">
                      Source Repository
                    </label>
                    <input
                      type="text"
                      value={metadata.license.sourceRepository}
                      onChange={(e) =>
                        setMetadata({
                          ...metadata,
                          sourceRepository: e.target.value,
                          license: { ...metadata.license, sourceRepository: e.target.value },
                        })
                      }
                      className="inv-input mt-1 h-9 w-full px-3 text-xs"
                      placeholder="https://github.com/org/repo"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                  <label className="flex items-center gap-2 rounded-lg bg-[var(--card-2)] px-2.5 py-2">
                    <input
                      type="checkbox"
                      checked={metadata.license.attributionRequired}
                      onChange={(e) =>
                        setMetadata({
                          ...metadata,
                          license: { ...metadata.license, attributionRequired: e.target.checked },
                        })
                      }
                    />
                    <span>Attribution Required</span>
                  </label>
                  <label className="flex items-center gap-2 rounded-lg bg-[var(--card-2)] px-2.5 py-2">
                    <input
                      type="checkbox"
                      disabled={metadata.license.isUnknownLicense}
                      checked={metadata.license.commercialUseAllowed}
                      onChange={(e) =>
                        setMetadata({
                          ...metadata,
                          license: { ...metadata.license, commercialUseAllowed: e.target.checked },
                        })
                      }
                    />
                    <span>Commercial Use</span>
                  </label>
                  <label className="flex items-center gap-2 rounded-lg bg-[var(--card-2)] px-2.5 py-2">
                    <input
                      type="checkbox"
                      checked={metadata.license.modificationAllowed}
                      onChange={(e) =>
                        setMetadata({
                          ...metadata,
                          license: { ...metadata.license, modificationAllowed: e.target.checked },
                        })
                      }
                    />
                    <span>Modification Allowed</span>
                  </label>
                  <label className="flex items-center gap-2 rounded-lg bg-[var(--card-2)] px-2.5 py-2">
                    <input
                      type="checkbox"
                      checked={metadata.license.redistributionAllowed}
                      onChange={(e) =>
                        setMetadata({
                          ...metadata,
                          license: { ...metadata.license, redistributionAllowed: e.target.checked },
                        })
                      }
                    />
                    <span>Redistribution Allowed</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setActiveTab('pipeline')}
                className="rounded-full bg-[var(--card-2)] px-4 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--well)]"
              >
                Back to Validation
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className="inv-btn-primary h-9 px-5 text-xs"
              >
                Preview Before Saving
              </button>
            </div>
          </div>
        )}

        {/* TAB 4: LIVE MULTI-DEVICE PREVIEW & COMPONENT INSPECTOR */}
        {activeTab === 'preview' && result?.document && metadata && (
          <div className="space-y-4">
            <FontLoader document={result.document} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SlidingPillGroup
                ariaLabel="Imported template preview device"
                value={previewDevice}
                onChange={setPreviewDevice}
                variant="accent"
                options={[
                  { value: 'desktop', label: 'Desktop' },
                  { value: 'tablet', label: 'Tablet' },
                  { value: 'mobile', label: 'Mobile' },
                ]}
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!canProceedToSave || isSaving}
                  onClick={() => void handleSaveToLibrary(false)}
                  className="rounded-full bg-[var(--panel)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--panel-2)] disabled:opacity-40"
                >
                  {isSaving ? 'Saving...' : 'Save to Template Library'}
                </button>
                <button
                  type="button"
                  disabled={!canProceedToSave || isSaving}
                  onClick={() => void handleSaveToLibrary(true)}
                  className="inv-btn-primary h-9 px-4 text-xs disabled:opacity-40"
                >
                  Save & Open in Editor
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Live Scaled Multi-Device Canvas */}
              <div className="flex max-h-[540px] flex-col items-center gap-5 overflow-auto rounded-2xl border border-[var(--line)] bg-stone-200/70 p-5 lg:col-span-2">
                {result.document.pages.map((page) => {
                  const targetW = page.canvas[previewDevice].width;
                  const scale = previewDevice === 'desktop' ? Math.min(1, 580 / targetW) : previewDevice === 'tablet' ? Math.min(1, 520 / targetW) : 1;
                  return (
                    <div key={page.id} className="shrink-0 space-y-1.5">
                      <p className="text-center text-[11px] font-semibold text-stone-600">
                        {page.name} ({previewDevice})
                      </p>
                      <div className="overflow-hidden rounded-xl shadow-md">
                        <PageRenderer
                          page={page}
                          theme={result.document!.theme}
                          breakpoint={previewDevice}
                          mode="preview"
                          scale={scale}
                          guest={{ displayName: 'Budi Santoso' }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Component Inspector & Compatibility Summary */}
              <div className="flex max-h-[540px] flex-col gap-3 overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--card-2)] p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                  <Layers className="h-4 w-4" />
                  <span>Component Inspector ({result.report.mappedComponentCount})</span>
                </div>

                {result.document.pages.map((page) => (
                  <div key={page.id} className="rounded-xl bg-white p-3 shadow-xs">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                      {page.name} ({page.components.length})
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {page.components.map((comp) => (
                        <li
                          key={comp.id}
                          className="flex items-center justify-between gap-2 rounded-lg bg-[var(--card-2)] px-2.5 py-1.5 text-[11px]"
                        >
                          <span className="truncate font-medium text-[var(--ink)]">
                            {comp.name}
                          </span>
                          <span className="shrink-0 rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--ink-2)]">
                            {comp.type}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}

                {result.report.unsupportedItems.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
                    <p className="font-semibold">
                      Compatibility Warnings ({result.report.unsupportedItems.length})
                    </p>
                    <ul className="mt-1 list-disc space-y-1 pl-4">
                      {result.report.unsupportedItems.map((u, idx) => (
                        <li key={idx}>
                          <span className="font-mono">{u.sourceType}</span>: {u.fallbackApplied}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
