import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Check,
  CloudUpload,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileUp,
  GitBranch,
  Globe,
  Loader2,
  X,
} from 'lucide-react';
import type { EditorDocument } from '../../types/site';
import { exportStandaloneHtml } from '../../utils/editor';
import { buildSelfContainedHtml } from '../../utils/htmlPackager';
import {
  optimizeUrlToWebP,
  prepareDocumentForGitHubAssetsPublish,
} from '../../utils/imageOptimization';
import { ROOT_DOMAIN, sanitizeSafeHref } from '../../utils/publish';

const PUBLIC_ROOT_URL = `https://${ROOT_DOMAIN}`;

interface ExportModalProps {
  isOpen: boolean;
  documentState: EditorDocument;
  onClose: () => void;
  onImportDocument: (doc: EditorDocument) => void;
}

interface GitHubStatusResponse {
  configured: boolean;
  owner: string;
  repo: string;
  branch: string;
  rootDomain: string;
  liveUrl?: string;
  missingVars: string[];
}

interface PublishSuccessState {
  url: string;
  repo?: string;
  branch?: string;
  commitUrl?: string;
  convertedCount: number;
  uploadedAssetsCount: number;
  reusedAssetsCount: number;
  preservedExternalCount: number;
}

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function safeParseJson<T>(response: Response): Promise<{ okJson: boolean; data: T | null }> {
  const rawText = await response.text();
  try {
    return { okJson: true, data: JSON.parse(rawText) as T };
  } catch {
    return { okJson: false, data: null };
  }
}

export function ExportModal({
  isOpen,
  documentState,
  onClose,
  onImportDocument,
}: ExportModalProps) {
  const [githubStatus, setGithubStatus] = useState<GitHubStatusResponse | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishProgress, setPublishProgress] = useState('');
  const [publishError, setPublishError] = useState('');
  const [publishWarning, setPublishWarning] = useState('');
  const [publishSuccess, setPublishSuccess] = useState<PublishSuccessState | null>(null);
  const [copiedLiveUrl, setCopiedLiveUrl] = useState(false);

  const [isPackagingHtml, setIsPackagingHtml] = useState(false);
  const [packagingProgress, setPackagingProgress] = useState('');
  const [htmlDownloadFeedback, setHtmlDownloadFeedback] = useState<{
    kind: 'success' | 'warning';
    message: string;
  } | null>(null);

  const [copiedConfig, setCopiedConfig] = useState(false);
  const [importFeedback, setImportFeedback] = useState('');

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const loadGitHubStatus = useCallback(async () => {
    try {
      const statusRes = await fetch('/api/github/status');
      if (!statusRes.ok) return;
      const parsed = await safeParseJson<GitHubStatusResponse>(statusRes);
      if (parsed.okJson && parsed.data) {
        setGithubStatus(parsed.data);
      }
    } catch {
      // Non-fatal in offline/static mode
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setPublishError('');
    void loadGitHubStatus();
  }, [isOpen, loadGitHubStatus]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPublishing) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isPublishing, onClose]);

  if (!isOpen) return null;

  const handlePublishToRoot = async () => {
    if (isPublishing) return;

    setIsPublishing(true);
    setPublishProgress('Optimizando imágenes WebP...');
    setPublishError('');
    setPublishWarning('');
    setPublishSuccess(null);
    setCopiedLiveUrl(false);

    try {
      const prepared = await prepareDocumentForGitHubAssetsPublish(
        documentState,
        async (url, opts) =>
          optimizeUrlToWebP(url, {
            section: opts.section,
            qualityPercent: opts.qualityPercent,
            includeLqip: opts.includeLqip,
          }),
        (completed, total) => {
          setPublishProgress(`Optimizando WebP (${completed}/${total})...`);
        }
      );

      if (prepared.failedImages.length > 0) {
        const names = prepared.failedImages.map((item) => item.label).join(', ');
        setPublishWarning(
          `${prepared.failedImages.length} imagen(es) no se pudieron optimizar (${names}).`
        );
      }

      const html = exportStandaloneHtml(prepared.document, {
        canonicalUrl: PUBLIC_ROOT_URL,
        lqipBySrc: prepared.lqipBySrc,
      });

      setPublishProgress('Subiendo assets/ e index.html a imag.com.mx...');

      const response = await fetch('/api/github/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          html,
          assets: prepared.assets.map((asset) => ({
            path: asset.path,
            contentBase64: asset.contentBase64,
          })),
        }),
      });

      const parsed = await safeParseJson<{
        ok?: boolean;
        url?: string;
        repo?: string;
        branch?: string;
        commitUrl?: string;
        uploadedAssetsCount?: number;
        reusedAssetsCount?: number;
        error?: string;
      }>(response);

      if (!parsed.okJson || !parsed.data) {
        if (response.status === 413) {
          setPublishError(
            'El conjunto de fotografías excede el límite permitido por el servidor (HTTP 413). Reduce el peso de las fotos e intenta de nuevo.'
          );
        } else {
          setPublishError(
            `El servidor devolvió una respuesta inesperada (HTTP ${response.status}).`
          );
        }
        return;
      }

      if (!response.ok || !parsed.data.ok) {
        setPublishError(
          parsed.data.error ||
            `No se pudo publicar index.html en GitHub (HTTP ${response.status}).`
        );
        return;
      }

      const finalUrl = sanitizeSafeHref(parsed.data.url || PUBLIC_ROOT_URL);
      setPublishSuccess({
        url: finalUrl,
        repo: parsed.data.repo,
        branch: parsed.data.branch,
        commitUrl: parsed.data.commitUrl ? sanitizeSafeHref(parsed.data.commitUrl) : undefined,
        convertedCount: prepared.convertedCount,
        uploadedAssetsCount: parsed.data.uploadedAssetsCount ?? prepared.assets.length,
        reusedAssetsCount: parsed.data.reusedAssetsCount ?? 0,
        preservedExternalCount: prepared.preservedExternalCount,
      });
    } catch {
      setPublishError(
        'No se pudo establecer conexión con el servidor de publicación. Verifica tu red e intenta nuevamente.'
      );
    } finally {
      setIsPublishing(false);
      setPublishProgress('');
    }
  };

  const handleCopyPublishedUrl = async () => {
    const targetUrl = publishSuccess?.url || PUBLIC_ROOT_URL;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedLiveUrl(true);
      setTimeout(() => setCopiedLiveUrl(false), 2200);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleDownloadStandaloneHtml = async () => {
    if (isPackagingHtml) return;
    setIsPackagingHtml(true);
    setPackagingProgress('Empaquetando imágenes...');
    setHtmlDownloadFeedback(null);

    try {
      const result = await buildSelfContainedHtml(documentState, {
        canonicalUrl: PUBLIC_ROOT_URL,
        onProgress: (completed, total) => {
          setPackagingProgress(`Empaquetando imágenes... (${completed}/${total})`);
        },
      });

      downloadBlob(result.html, 'index.html', 'text/html;charset=utf-8');

      if (result.failedImages.length > 0) {
        const names = result.failedImages.map((item) => item.label).join(', ');
        setHtmlDownloadFeedback({
          kind: 'warning',
          message: `Se descargó index.html, pero ${result.failedImages.length} imagen(es) no se pudieron incrustar (${names}). Reemplázalas desde tu dispositivo para garantizar que nunca aparezcan rotas.`,
        });
      } else {
        setHtmlDownloadFeedback({
          kind: 'success',
          message: `index.html descargado con ${result.convertedCount} imagen(es) incrustadas en Base64 (100% autocontenido).`,
        });
      }
    } catch {
      setHtmlDownloadFeedback({
        kind: 'warning',
        message: 'No se pudo completar el empaquetado de imágenes. Intenta nuevamente.',
      });
    } finally {
      setIsPackagingHtml(false);
      setPackagingProgress('');
    }
  };

  const siteConfigCode = `export const SITE_CONFIG = ${JSON.stringify(documentState.config, null, 2)};`;

  const handleCopyConfig = async () => {
    try {
      await navigator.clipboard.writeText(siteConfigCode);
      setCopiedConfig(true);
      setTimeout(() => setCopiedConfig(false), 2000);
    } catch {
      downloadBlob(siteConfigCode, 'site-config-imag.ts', 'text/plain;charset=utf-8');
    }
  };

  const handleDownloadBackup = () => {
    downloadBlob(
      JSON.stringify(documentState, null, 2),
      `imag-proyecto-${documentState.templateId}.json`,
      'application/json;charset=utf-8'
    );
  };

  const handleImportBackup = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as EditorDocument;
        if (parsed && parsed.config && parsed.theme && parsed.sections) {
          onImportDocument(parsed);
          setImportFeedback('Proyecto cargado correctamente.');
          setTimeout(() => {
            setImportFeedback('');
            onClose();
          }, 800);
        } else {
          setImportFeedback('El archivo JSON no corresponde a un proyecto IMAG.');
        }
      } catch {
        setImportFeedback('No pudimos leer el archivo JSON.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Publicar y exportar imag.com.mx"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isPublishing) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#0F0F0F] border border-[#262626] text-[#F5F5F0]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#262626] shrink-0">
          <div>
            <p className="text-[10px] tracking-[0.22em] uppercase text-[#C8A97E]">
              GitHub · Cloudflare Pages · {ROOT_DOMAIN}
            </p>
            <h2 className="font-serif text-2xl font-normal text-[#F5F5F0]">
              Publicar en {ROOT_DOMAIN}
            </h2>
          </div>
          <button
            type="button"
            disabled={isPublishing}
            onClick={onClose}
            aria-label="Cerrar ventana de publicación"
            className="inline-flex h-10 w-10 items-center justify-center border border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F0] hover:border-[#C8A97E] disabled:opacity-40 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Primary Publishing Section: Direct Root GitHub Upload */}
          <section className="bg-[#141414] border border-[#C8A97E]/45 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#C8A97E] flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Publicación directa en la raíz</span>
                </p>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  Optimiza tus fotos en WebP, las sube como archivos independientes en{' '}
                  <code className="text-[#F5F5F0]">assets/</code> (reutilizando las que no
                  cambiaron) y actualiza <code className="text-[#F5F5F0]">index.html</code> limpio
                  en GitHub para reflejarse en{' '}
                  <strong className="text-[#F5F5F0] font-medium">{PUBLIC_ROOT_URL}</strong>.
                </p>
              </div>
            </div>

            {/* Destination Summary */}
            <div className="bg-[#0A0A0A] border border-[#262626] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[#A1A1AA]">URL pública:</span>
                <strong className="font-mono text-[#C8A97E] font-normal">
                  {PUBLIC_ROOT_URL}
                </strong>
              </div>
              {githubStatus?.configured ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#A1A1AA] font-mono">
                  <GitBranch className="h-3.5 w-3.5 text-[#C8A97E]" aria-hidden="true" />
                  <span>
                    {githubStatus.owner}/{githubStatus.repo} ({githubStatus.branch})
                  </span>
                </span>
              ) : (
                <span className="font-mono text-[11px] text-[#71717A]">index.html</span>
              )}
            </div>

            {/* Server Env Hint when secrets are missing */}
            {githubStatus && !githubStatus.configured && (
              <div className="border border-[#262626] bg-[#0A0A0A] px-4 py-3 text-xs text-[#A1A1AA] space-y-1">
                <p className="text-[#F5F5F0] font-medium">
                  Variables de entorno pendientes en el servidor:
                </p>
                <p>
                  Configura{' '}
                  {githubStatus.missingVars.map((varName, index) => (
                    <span key={varName}>
                      {index > 0 ? ', ' : ''}
                      <code className="text-[#C8A97E]">{varName}</code>
                    </span>
                  ))}{' '}
                  (y opcionalmente <code className="text-[#C8A97E]">GITHUB_BRANCH</code>) en los
                  secretos del servidor para activar la subida automática.
                </p>
              </div>
            )}

            {/* Primary Publish & HTML Download Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={isPublishing}
                onClick={() => void handlePublishToRoot()}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs uppercase tracking-[0.14em] font-medium bg-[#C8A97E] text-[#0A0A0A] hover:bg-[#d6ba93] disabled:opacity-60 disabled:cursor-wait transition-colors"
              >
                {isPublishing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{publishProgress || 'Publicando en imag.com.mx...'}</span>
                  </>
                ) : (
                  <>
                    <CloudUpload className="h-4 w-4" aria-hidden="true" />
                    <span>Publicar ahora</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isPackagingHtml || isPublishing}
                onClick={() => void handleDownloadStandaloneHtml()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs border border-[#262626] text-[#F5F5F0] hover:border-[#C8A97E] disabled:opacity-60 disabled:cursor-wait transition-colors"
              >
                {isPackagingHtml ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin text-[#C8A97E]"
                      aria-hidden="true"
                    />
                    <span>{packagingProgress || 'Empaquetando imágenes...'}</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5 text-[#C8A97E]" aria-hidden="true" />
                    <span>Descargar HTML (index.html)</span>
                  </>
                )}
              </button>
            </div>

            {/* Optional Non-fatal Image Warning */}
            {publishWarning && (
              <div className="border border-[#B45309] bg-[#1F1507] px-4 py-2.5 text-xs text-[#FCD34D]">
                {publishWarning}
              </div>
            )}

            {/* GitHub API Error Banner */}
            {publishError && (
              <div
                role="alert"
                className="border border-[#7F1D1D] bg-[#1C0D0D] px-4 py-3 text-xs text-[#FCA5A5] flex items-start gap-2"
              >
                <AlertCircle
                  className="h-4 w-4 shrink-0 mt-0.5 text-[#F87171]"
                  aria-hidden="true"
                />
                <span>{publishError}</span>
              </div>
            )}

            {/* Publish Success Confirmation */}
            {publishSuccess && (
              <div
                role="status"
                className="border border-[#C8A97E] bg-[#0A0A0A] p-4 space-y-3"
              >
                <p className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#C8A97E] font-medium">
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Publicado con éxito en {ROOT_DOMAIN}</span>
                </p>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  Se actualizó <code className="text-[#F5F5F0]">index.html</code> con{' '}
                  <strong className="text-[#F5F5F0] font-medium">
                    {publishSuccess.uploadedAssetsCount} imagen(es) WebP
                  </strong>{' '}
                  en <code className="text-[#F5F5F0]">assets/</code>
                  {publishSuccess.reusedAssetsCount > 0
                    ? ` (${publishSuccess.reusedAssetsCount} reutilizada(s) sin cambios)`
                    : ''}
                  {publishSuccess.preservedExternalCount > 0
                    ? ` y ${publishSuccess.preservedExternalCount} enlace(s) https:// intactos`
                    : ''}
                  . Cloudflare tarda{' '}
                  <strong className="text-[#F5F5F0] font-medium">~30 segundos</strong> en
                  reflejar el cambio en vivo.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <a
                    href={publishSuccess.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs uppercase tracking-[0.12em] font-medium bg-[#C8A97E] text-[#0A0A0A] hover:bg-[#d6ba93] transition-colors"
                  >
                    <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Abrir imag.com.mx</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyPublishedUrl()}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs uppercase tracking-[0.12em] border border-[#262626] text-[#F5F5F0] hover:border-[#C8A97E] transition-colors"
                  >
                    {copiedLiveUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#C8A97E]" aria-hidden="true" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#C8A97E]" aria-hidden="true" />
                        <span>Copiar enlace</span>
                      </>
                    )}
                  </button>
                </div>
                {publishSuccess.commitUrl && (
                  <p className="pt-1 text-[11px] text-[#71717A]">
                    <a
                      href={publishSuccess.commitUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#A1A1AA] hover:text-[#C8A97E] transition-colors"
                    >
                      <span>Ver commit en GitHub</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </p>
                )}
              </div>
            )}

            {/* HTML Download Feedback / Warning */}
            {htmlDownloadFeedback && (
              <div
                role={htmlDownloadFeedback.kind === 'warning' ? 'alert' : 'status'}
                className={
                  htmlDownloadFeedback.kind === 'warning'
                    ? 'border border-[#B45309] bg-[#1F1507] px-4 py-3 text-xs text-[#FCD34D] flex items-start gap-2'
                    : 'border border-[#C8A97E]/60 bg-[#0A0A0A] px-4 py-3 text-xs text-[#F5F5F0] flex items-start gap-2'
                }
              >
                {htmlDownloadFeedback.kind === 'warning' ? (
                  <AlertCircle
                    className="h-4 w-4 shrink-0 mt-0.5 text-[#F59E0B]"
                    aria-hidden="true"
                  />
                ) : (
                  <Check
                    className="h-4 w-4 shrink-0 mt-0.5 text-[#C8A97E]"
                    aria-hidden="true"
                  />
                )}
                <span>{htmlDownloadFeedback.message}</span>
              </div>
            )}
          </section>

          {/* Secondary Actions: Copy SITE_CONFIG & JSON Project Backup */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-[#141414] border border-[#262626] p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Code2
                  className="h-4 w-4 text-[#C8A97E] mt-0.5 shrink-0 stroke-[1.5]"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <h3 className="text-xs font-medium text-[#F5F5F0]">Copiar SITE_CONFIG</h3>
                  <p className="mt-0.5 text-[11px] text-[#A1A1AA]">
                    Código TypeScript editable.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyConfig()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] border border-[#C8A97E]/60 text-[#F5F5F0] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors whitespace-nowrap shrink-0"
              >
                {copiedConfig ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copiar</span>
                  </>
                )}
              </button>
            </div>

            <div className="bg-[#141414] border border-[#262626] p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <FileUp
                  className="h-4 w-4 text-[#C8A97E] mt-0.5 shrink-0 stroke-[1.5]"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <h3 className="text-xs font-medium text-[#F5F5F0]">Respaldo (.json)</h3>
                  <p className="mt-0.5 text-[11px] text-[#A1A1AA]">Guardar o restaurar.</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="px-2.5 py-1.5 text-[11px] border border-[#262626] text-[#F5F5F0] hover:border-[#C8A97E] transition-colors"
                >
                  Guardar
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleImportBackup}
                  className="sr-only"
                  aria-label="Importar archivo de proyecto JSON"
                />
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="px-2.5 py-1.5 text-[11px] border border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F0] hover:border-[#C8A97E] transition-colors"
                >
                  Importar
                </button>
              </div>
            </div>
          </div>

          {importFeedback && (
            <p className="text-xs text-[#C8A97E] text-center">{importFeedback}</p>
          )}
        </div>
      </div>
    </div>
  );
}
