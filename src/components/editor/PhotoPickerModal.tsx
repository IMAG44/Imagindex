import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Camera,
  Crosshair,
  Film,
  Image as ImageIcon,
  Link2,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { EDITORIAL_PHOTO_LIBRARY } from '../../data/templates';
import type {
  PortfolioCategory,
  PortfolioMediaType,
  SiteMediaSettings,
} from '../../types/site';
import {
  IMAGE_MAX_WIDTHS,
  formatBytesShort,
  formatFocalPoint,
  optimizeFileToWebP,
  optimizeUrlToWebP,
  parseFocalPoint,
  type ImageOptimizationSection,
} from '../../utils/imageOptimization';
import {
  DEFAULT_PORTFOLIO_CATEGORIES,
  captureVideoFrameToWebP,
  formatVideoTimecode,
  parseVideoSource,
} from '../../utils/videoMedia';
import { EditorialImage } from '../EditorialImage';

export interface PhotoEditTarget {
  kind: 'hero' | 'portfolio' | 'reel' | 'beforeAfter';
  photoId?: string;
  reelId?: string;
  beforeAfterSlot?: 'before' | 'after';
  imageUrl: string;
  title: string;
  location?: string;
  year?: string;
  category?: PortfolioCategory;
  edition?: 'color' | 'monochrome';
  objectPosition?: string;
  mediaType?: PortfolioMediaType;
  videoUrl?: string;
}

interface PhotoPickerModalProps {
  target: PhotoEditTarget | null;
  categories?: readonly string[];
  mediaSettings: SiteMediaSettings;
  onUpdateMediaSettings: (patch: Partial<SiteMediaSettings>) => void;
  onClose: () => void;
  onApply: (updated: PhotoEditTarget) => void;
}

type PickerTab = 'upload' | 'videoFrame' | 'library' | 'url';

const FOCAL_PRESETS = [
  { label: 'Superior', value: '50% 20%' },
  { label: 'Centro', value: '50% 50%' },
  { label: 'Derecha', value: '66% 50%' },
  { label: 'Inferior', value: '50% 80%' },
] as const;

interface ProcessedBadgeInfo {
  mimeType: string;
  width: number;
  height: number;
  bytes: number;
  watermarked: boolean;
}

export function PhotoPickerModal({
  target,
  categories = DEFAULT_PORTFOLIO_CATEGORIES,
  mediaSettings,
  onUpdateMediaSettings,
  onClose,
  onApply,
}: PhotoPickerModalProps) {
  const [tab, setTab] = useState<PickerTab>('upload');
  const [draft, setDraft] = useState<PhotoEditTarget | null>(target);
  const [urlInput, setUrlInput] = useState(target?.imageUrl ?? '');
  const [uploadError, setUploadError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPickingFocal, setIsPickingFocal] = useState(false);
  const [resizeSection, setResizeSection] = useState<ImageOptimizationSection>(
    target?.kind === 'hero' ? 'hero' : 'gallery'
  );
  const [processedInfo, setProcessedInfo] = useState<ProcessedBadgeInfo | null>(null);

  // Local Video Frame Extractor state
  const [localVideoUrl, setLocalVideoUrl] = useState<string | null>(null);
  const [localVideoName, setLocalVideoName] = useState('');
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoTime, setVideoTime] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoError, setVideoError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const lastFileRef = useRef<File | null>(null);
  const previewBoxRef = useRef<HTMLDivElement | null>(null);

  const clearLocalVideo = () => {
    setLocalVideoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setLocalVideoName('');
    setVideoDuration(0);
    setVideoTime(0);
    setVideoPlaying(false);
    setVideoError('');
  };

  useEffect(() => {
    setDraft(target);
    setUrlInput(target?.imageUrl ?? '');
    setUploadError('');
    setProcessedInfo(null);
    lastFileRef.current = null;
    setTab('upload');
    setResizeSection(
      target?.kind === 'hero' ? 'hero' : target?.kind === 'reel' ? 'thumbnail' : 'gallery'
    );
    clearLocalVideo();
  }, [target]);

  useEffect(() => {
    return () => {
      if (localVideoUrl) {
        URL.revokeObjectURL(localVideoUrl);
      }
    };
  }, [localVideoUrl]);

  useEffect(() => {
    if (!target) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [target, onClose]);

  const parsedPortfolioVideo = useMemo(
    () => (draft?.mediaType === 'video' ? parseVideoSource(draft.videoUrl) : null),
    [draft?.mediaType, draft?.videoUrl]
  );

  const categoryOptions = useMemo(() => {
    const list = [...categories];
    if (draft?.category && !list.includes(draft.category)) {
      list.push(draft.category);
    }
    return list;
  }, [categories, draft?.category]);

  if (!target || !draft) return null;

  const focalCoords = parseFocalPoint(draft.objectPosition);
  const focalLabel = formatFocalPoint(focalCoords.x, focalCoords.y);

  const updateFocalFromPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = previewBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const xPct = ((event.clientX - rect.left) / rect.width) * 100;
    const yPct = ((event.clientY - rect.top) / rect.height) * 100;
    const nextPos = formatFocalPoint(xPct, yPct);
    setDraft((prev) => (prev ? { ...prev, objectPosition: nextPos } : prev));
  };

  const processFile = async (
    file: File | undefined,
    overrideQuality?: number,
    overrideSection?: ImageOptimizationSection
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Selecciona una imagen JPG, PNG o WebP válida.');
      return;
    }
    const activeSection = overrideSection ?? resizeSection;
    const qualityPercent = overrideQuality ?? mediaSettings.webpQuality;
    const applyWatermark =
      draft.kind === 'portfolio' && activeSection === 'gallery' && mediaSettings.watermarkEnabled;

    setIsProcessing(true);
    setUploadError('');
    try {
      lastFileRef.current = file;
      const optimized = await optimizeFileToWebP(file, {
        section: activeSection,
        qualityPercent,
        watermark: applyWatermark
          ? {
              enabled: true,
              text: mediaSettings.watermarkText,
              opacityPercent: mediaSettings.watermarkOpacity,
            }
          : undefined,
      });
      setDraft((prev) => (prev ? { ...prev, imageUrl: optimized.dataUrl } : prev));
      setUrlInput(optimized.dataUrl);
      setProcessedInfo({
        mimeType: optimized.mimeType,
        width: optimized.width,
        height: optimized.height,
        bytes: optimized.bytes,
        watermarked: applyWatermark,
      });
    } catch {
      setUploadError('No pudimos procesar esa imagen a WebP. Intenta con otro archivo.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReprocessCurrent = async () => {
    if (lastFileRef.current) {
      await processFile(lastFileRef.current);
      return;
    }
    if (!draft.imageUrl) return;
    const applyWatermark =
      draft.kind === 'portfolio' && resizeSection === 'gallery' && mediaSettings.watermarkEnabled;
    setIsProcessing(true);
    setUploadError('');
    try {
      const result = await optimizeUrlToWebP(draft.imageUrl, {
        section: resizeSection,
        qualityPercent: mediaSettings.webpQuality,
        watermark: applyWatermark
          ? {
              enabled: true,
              text: mediaSettings.watermarkText,
              opacityPercent: mediaSettings.watermarkOpacity,
            }
          : undefined,
      });
      if (!result) {
        setUploadError('No se pudo re-optimizar esta imagen desde su origen.');
      } else {
        setDraft((prev) => (prev ? { ...prev, imageUrl: result.dataUrl } : prev));
        setUrlInput(result.dataUrl);
        setProcessedInfo({
          mimeType: result.dataUrl.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg',
          width: IMAGE_MAX_WIDTHS[resizeSection],
          height: 0,
          bytes: Math.floor(((result.dataUrl.split(',')[1] || '').length * 3) / 4),
          watermarked: applyWatermark,
        });
      }
    } catch {
      setUploadError('No se pudo re-optimizar la imagen actual.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    void processFile(event.target.files?.[0]);
  };

  const handleLocalVideoFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setVideoError('Selecciona un archivo de video válido (MP4, WebM o MOV).');
      return;
    }
    setVideoError('');
    setLocalVideoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setLocalVideoName(file.name);
    setVideoDuration(0);
    setVideoTime(0);
    setVideoPlaying(false);
  };

  const handleSeekVideo = (nextSeconds: number) => {
    const video = videoElRef.current;
    if (!video) return;
    const clamped = Math.min(video.duration || videoDuration || 0, Math.max(0, nextSeconds));
    video.currentTime = clamped;
    setVideoTime(clamped);
  };

  const handleToggleVideoPlay = () => {
    const video = videoElRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch(() => {});
      setVideoPlaying(true);
    } else {
      video.pause();
      setVideoPlaying(false);
    }
  };

  const handleCaptureVideoFrame = () => {
    const video = videoElRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setVideoError('Espera a que cargue el primer fotograma del video antes de capturar.');
      return;
    }
    const captured = captureVideoFrameToWebP(video, resizeSection, mediaSettings.webpQuality);
    if (!captured) {
      setVideoError('No pudimos capturar ese fotograma. Intenta avanzar 0.5s en la barra de tiempo.');
      return;
    }
    setVideoError('');
    lastFileRef.current = null;
    setDraft((prev) => (prev ? { ...prev, imageUrl: captured.dataUrl } : prev));
    setUrlInput(captured.dataUrl);
    setProcessedInfo({
      mimeType: captured.mimeType,
      width: captured.width,
      height: captured.height,
      bytes: captured.bytes,
      watermarked: false,
    });
  };

  const modalHeading =
    draft.kind === 'hero'
      ? 'Cambiar foto de portada'
      : draft.kind === 'reel'
        ? 'Portada del Reel 9:16'
        : draft.kind === 'beforeAfter'
          ? draft.beforeAfterSlot === 'before'
            ? 'Foto "Antes" (Original)'
            : 'Foto "Después" (Edición final)'
          : draft.mediaType === 'video'
            ? 'Editar video del portafolio'
            : 'Editar fotografía del portafolio';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={modalHeading}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[#0F0F0F] border border-[#262626] text-[#F5F5F0]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#262626]">
          <div>
            <p className="text-[10px] tracking-[0.22em] uppercase text-[#C8A97E]">
              IMAG · Editor de Fotografía WebP y Video
            </p>
            <h2 className="font-serif text-2xl font-normal text-[#F5F5F0]">{modalHeading}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de fotos"
            className="inline-flex h-10 w-10 items-center justify-center border border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F0] hover:border-[#C8A97E] transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Live Preview & Interactive Focal Point Picker */}
          <div className="md:col-span-5 space-y-4">
            <div>
              <div
                ref={previewBoxRef}
                data-testid="focal-point-canvas"
                role="application"
                aria-label="Selector interactivo de punto focal. Haz clic sobre la foto para fijar el encuadre."
                onPointerDown={(event) => {
                  setIsPickingFocal(true);
                  event.currentTarget.setPointerCapture(event.pointerId);
                  updateFocalFromPointer(event);
                }}
                onPointerMove={(event) => {
                  if (!isPickingFocal) return;
                  updateFocalFromPointer(event);
                }}
                onPointerUp={(event) => {
                  if (isPickingFocal) {
                    setIsPickingFocal(false);
                    event.currentTarget.releasePointerCapture(event.pointerId);
                  }
                }}
                onPointerCancel={() => setIsPickingFocal(false)}
                className="relative aspect-[4/3] w-full overflow-hidden border border-[#C8A97E]/50 bg-[#141414] cursor-crosshair select-none touch-none"
              >
                <EditorialImage
                  src={draft.imageUrl}
                  alt={draft.title}
                  loading="eager"
                  edition={draft.edition}
                  objectPosition={draft.objectPosition || focalLabel}
                  className="h-full w-full object-cover pointer-events-none"
                />

                {/* Subtle Rule-of-Thirds Guides */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-25"
                >
                  <div className="border-r border-b border-white/30" />
                  <div className="border-r border-b border-white/30" />
                  <div className="border-b border-white/30" />
                  <div className="border-r border-b border-white/30" />
                  <div className="border-r border-b border-white/30" />
                  <div className="border-b border-white/30" />
                  <div className="border-r border-white/30" />
                  <div className="border-r border-white/30" />
                  <div />
                </div>

                {/* Live Focal Point Crosshair Pin */}
                <div
                  aria-hidden="true"
                  data-testid="focal-point-pin"
                  style={{ left: `${focalCoords.x}%`, top: `${focalCoords.y}%` }}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
                >
                  <span className="h-7 w-7 rounded-full border-2 border-[#C8A97E] bg-[#0A0A0A]/45 shadow-[0_0_0_2px_rgba(0,0,0,0.65)] flex items-center justify-center">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#C8A97E]" />
                  </span>
                </div>

                {/* Live Focal Coordinate Badge */}
                <div
                  data-testid="focal-point-badge"
                  className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium tabular-nums bg-[#0A0A0A]/85 border border-[#C8A97E]/60 text-[#F5F5F0]"
                >
                  <Crosshair className="h-3 w-3 text-[#C8A97E]" aria-hidden="true" />
                  <span>{focalLabel}</span>
                </div>
              </div>

              <p className="mt-1.5 text-[11px] text-[#A1A1AA]">
                Haz clic sobre cualquier zona de la foto para fijar el punto focal y evitar recortes en celular.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <span className="block text-[11px] uppercase tracking-[0.14em] text-[#A1A1AA] mb-1.5">
                  Acabado de color
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(['color', 'monochrome'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setDraft({ ...draft, edition: mode })}
                      className={`py-2 text-xs border transition-colors ${
                        (draft.edition ?? 'color') === mode
                          ? 'bg-[#C8A97E] text-[#0A0A0A] border-[#C8A97E] font-medium'
                          : 'bg-[#141414] text-[#F5F5F0] border-[#262626] hover:border-[#C8A97E]/50'
                      }`}
                    >
                      {mode === 'color' ? 'Color Editorial' : 'Monocromo B&N'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] uppercase tracking-[0.14em] text-[#A1A1AA] mb-1.5">
                  Atajos de encuadre
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {FOCAL_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setDraft({ ...draft, objectPosition: preset.value })}
                      className={`py-1.5 text-xs border transition-colors ${
                        focalLabel === preset.value
                          ? 'border-[#C8A97E] text-[#C8A97E] bg-[#1A1814]'
                          : 'border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F0]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Source Switcher + Video Frame Extractor + WebP Controls + Metadata */}
          <div className="md:col-span-7 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-[#141414] p-1 border border-[#262626]">
              {[
                { id: 'upload' as const, label: 'Subir foto', icon: Upload },
                { id: 'videoFrame' as const, label: 'Desde video', icon: Film },
                { id: 'library' as const, label: 'Biblioteca', icon: ImageIcon },
                { id: 'url' as const, label: 'Enlace URL', icon: Link2 },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`picker-tab-${item.id}`}
                    onClick={() => setTab(item.id)}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs transition-colors whitespace-nowrap ${
                      tab === item.id
                        ? 'bg-[#C8A97E] text-[#0A0A0A] font-medium'
                        : 'text-[#A1A1AA] hover:text-[#F5F5F0]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {tab === 'upload' && (
              <div className="space-y-3">
                {/* WebP Quality & Smart Resize Bar */}
                <div className="bg-[#141414] border border-[#262626] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="picker-webp-quality"
                      className="text-[11px] uppercase tracking-[0.12em] text-[#C8A97E]"
                    >
                      Conversión WebP · Calidad {mediaSettings.webpQuality}%
                    </label>
                    <span className="text-[11px] text-[#A1A1AA] tabular-nums">
                      Máx. {IMAGE_MAX_WIDTHS[resizeSection]}px
                    </span>
                  </div>

                  <input
                    id="picker-webp-quality"
                    type="range"
                    min={70}
                    max={90}
                    step={1}
                    value={mediaSettings.webpQuality}
                    onChange={(event) =>
                      onUpdateMediaSettings({ webpQuality: Number(event.target.value) })
                    }
                    className="w-full accent-[#C8A97E] cursor-pointer"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          { id: 'hero' as const, label: 'Portada 1920px' },
                          { id: 'gallery' as const, label: 'Galería 1200px' },
                          { id: 'thumbnail' as const, label: 'Miniatura 600px' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setResizeSection(opt.id)}
                          className={`px-2 py-1 text-[10px] border transition-colors ${
                            resizeSection === opt.id
                              ? 'border-[#C8A97E] bg-[#1E1B15] text-[#C8A97E]'
                              : 'border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F0]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => void handleReprocessCurrent()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] uppercase tracking-[0.1em] border border-[#262626] text-[#F5F5F0] hover:border-[#C8A97E] hover:text-[#C8A97E] disabled:opacity-50 transition-colors"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      <span>Re-optimizar WebP</span>
                    </button>
                  </div>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="sr-only"
                  aria-label="Seleccionar archivo de imagen desde tu dispositivo"
                />
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setIsDragging(false);
                    void processFile(event.dataTransfer.files?.[0]);
                  }}
                  className={`w-full border border-dashed p-6 text-center transition-colors disabled:opacity-60 ${
                    isDragging
                      ? 'border-[#C8A97E] bg-[#C8A97E]/10'
                      : 'border-[#333] bg-[#141414] hover:border-[#C8A97E]/60'
                  }`}
                >
                  {isProcessing ? (
                    <Loader2
                      className="h-6 w-6 mx-auto text-[#C8A97E] mb-2 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Upload
                      className="h-6 w-6 mx-auto text-[#C8A97E] mb-2 stroke-[1.5]"
                      aria-hidden="true"
                    />
                  )}
                  <p className="text-sm text-[#F5F5F0]">
                    {isProcessing
                      ? 'Optimizando a WebP en tu navegador...'
                      : 'Arrastra tu foto aquí o haz clic para subirla'}
                  </p>
                  <p className="mt-1 text-xs text-[#A1A1AA]">
                    JPG, PNG o WebP · Conversión local a WebP (máx. {IMAGE_MAX_WIDTHS[resizeSection]}px)
                    {draft.kind === 'portfolio' &&
                    resizeSection === 'gallery' &&
                    mediaSettings.watermarkEnabled
                      ? ` · Con marca de agua "${mediaSettings.watermarkText}"`
                      : ''}
                  </p>
                </button>

                {uploadError && <p className="text-xs text-red-400">{uploadError}</p>}
              </div>
            )}

            {/* Feature 5: Local Video Frame Extractor */}
            {tab === 'videoFrame' && (
              <div className="space-y-3 bg-[#141414] border border-[#262626] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#C8A97E]">
                      Extractor de miniatura desde video
                    </p>
                    <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                      Elige un clip local, busca el fotograma exacto y conviértelo a WebP.
                    </p>
                  </div>
                  <input
                    ref={videoFileInputRef}
                    data-testid="video-frame-file-input"
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/*"
                    onChange={handleLocalVideoFileChange}
                    className="sr-only"
                    aria-label="Seleccionar archivo de video local"
                  />
                  <button
                    type="button"
                    onClick={() => videoFileInputRef.current?.click()}
                    className="px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] border border-[#C8A97E] text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors whitespace-nowrap shrink-0"
                  >
                    {localVideoUrl ? 'Cambiar video' : 'Elegir video'}
                  </button>
                </div>

                {localVideoUrl ? (
                  <div className="space-y-3">
                    <div className="relative aspect-video w-full bg-black border border-[#262626] overflow-hidden">
                      <video
                        ref={videoElRef}
                        data-testid="video-frame-player"
                        src={localVideoUrl}
                        muted
                        playsInline
                        preload="auto"
                        onLoadedMetadata={(event) => {
                          const v = event.currentTarget;
                          setVideoDuration(Number.isFinite(v.duration) ? v.duration : 0);
                          setVideoTime(v.currentTime || 0);
                        }}
                        onTimeUpdate={(event) => {
                          setVideoTime(event.currentTarget.currentTime);
                        }}
                        onEnded={() => setVideoPlaying(false)}
                        className="h-full w-full object-contain"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#A1A1AA]">
                        <span className="truncate">{localVideoName}</span>
                        <span className="tabular-nums text-[#F5F5F0] shrink-0">
                          {formatVideoTimecode(videoTime)} / {formatVideoTimecode(videoDuration)}
                        </span>
                      </div>

                      <input
                        data-testid="video-frame-scrubber"
                        type="range"
                        aria-label="Barra de tiempo del video"
                        min={0}
                        max={Math.max(videoDuration, 0.1)}
                        step={0.05}
                        value={Math.min(videoTime, Math.max(videoDuration, 0.1))}
                        onChange={(event) => handleSeekVideo(Number(event.target.value))}
                        className="w-full accent-[#C8A97E] cursor-pointer"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleToggleVideoPlay}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] border border-[#262626] text-[#F5F5F0] hover:border-[#C8A97E]"
                          >
                            {videoPlaying ? (
                              <Pause className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Play className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>{videoPlaying ? 'Pausar' : 'Reproducir'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSeekVideo(videoTime - 0.5)}
                            className="px-2 py-1.5 text-[11px] border border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F0] tabular-nums"
                          >
                            -0.5s
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSeekVideo(videoTime + 0.5)}
                            className="px-2 py-1.5 text-[11px] border border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F0] tabular-nums"
                          >
                            +0.5s
                          </button>
                        </div>

                        <button
                          type="button"
                          data-testid="extract-video-frame-btn"
                          onClick={handleCaptureVideoFrame}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] font-medium bg-[#C8A97E] text-[#0A0A0A] hover:bg-[#d6ba93] transition-colors whitespace-nowrap"
                        >
                          <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Usar como portada/miniatura</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => videoFileInputRef.current?.click()}
                    className="w-full border border-dashed border-[#333] bg-[#0F0F0F] hover:border-[#C8A97E]/60 p-6 text-center transition-colors"
                  >
                    <Film className="h-6 w-6 mx-auto text-[#C8A97E] mb-2 stroke-[1.5]" aria-hidden="true" />
                    <p className="text-sm text-[#F5F5F0]">
                      Haz clic para seleccionar un video local (MP4, WebM o MOV)
                    </p>
                    <p className="mt-1 text-xs text-[#A1A1AA]">
                      El archivo se procesa 100% en tu navegador sin subirse a ningún servidor.
                    </p>
                  </button>
                )}

                {videoError && <p className="text-xs text-red-400">{videoError}</p>}
              </div>
            )}

            {tab === 'library' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto pr-1">
                {EDITORIAL_PHOTO_LIBRARY.map((asset) => {
                  const selected =
                    draft.imageUrl === asset.url && (draft.edition ?? 'color') === asset.edition;
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => {
                        lastFileRef.current = null;
                        setProcessedInfo(null);
                        setDraft({
                          ...draft,
                          imageUrl: asset.url,
                          edition: asset.edition,
                          objectPosition: asset.objectPosition,
                        });
                      }}
                      className={`group relative aspect-[4/3] overflow-hidden border text-left transition-colors ${
                        selected ? 'border-[#C8A97E] ring-1 ring-[#C8A97E]' : 'border-[#262626]'
                      }`}
                    >
                      <EditorialImage
                        src={asset.url}
                        alt={asset.label}
                        edition={asset.edition}
                        objectPosition={asset.objectPosition}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-black/75 px-1.5 py-1 text-[10px] text-[#F5F5F0] truncate">
                        {asset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'url' && (
              <div className="space-y-2.5">
                <label htmlFor="photo-url-input" className="block text-xs text-[#A1A1AA]">
                  Pega la URL directa de cualquier imagen (https://). Al publicar en imag.com.mx se respetará intacta.
                </label>
                <div className="flex gap-2">
                  <input
                    id="photo-url-input"
                    type="url"
                    value={urlInput}
                    onChange={(event) => setUrlInput(event.target.value)}
                    placeholder="https://..."
                    className="flex-1 bg-[#141414] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = urlInput.trim();
                      if (trimmed) {
                        lastFileRef.current = null;
                        setProcessedInfo(null);
                        setDraft({ ...draft, imageUrl: trimmed });
                      }
                    }}
                    className="px-4 py-2 text-xs bg-[#1E1C18] border border-[#C8A97E]/60 text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#0A0A0A] transition-colors whitespace-nowrap"
                  >
                    Cargar
                  </button>
                </div>
              </div>
            )}

            {processedInfo && (
              <p
                data-testid="webp-processed-badge"
                className="text-[11px] text-emerald-300 bg-emerald-950/35 border border-emerald-500/30 px-3 py-2 tabular-nums"
              >
                Optimizada a {processedInfo.mimeType === 'image/webp' ? 'WebP' : 'JPEG'} ·{' '}
                {processedInfo.height > 0
                  ? `${processedInfo.width}×${processedInfo.height}px · `
                  : ''}
                {formatBytesShort(processedInfo.bytes)}
                {processedInfo.watermarked ? ' · Marca de agua aplicada' : ''}
              </p>
            )}

            {/* Portfolio Item Quick Details + Facade Video Embed Controls */}
            {draft.kind === 'portfolio' && (
              <div className="pt-4 border-t border-[#262626] space-y-3">
                {/* Media Type Switcher: Photo vs Facade Video */}
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'photo' as const, label: 'Fotografía' },
                      { id: 'video' as const, label: 'Video (YouTube / Vimeo)' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      data-testid={`portfolio-media-type-${mode.id}`}
                      onClick={() => setDraft({ ...draft, mediaType: mode.id })}
                      className={`py-2 text-xs border transition-colors ${
                        (draft.mediaType ?? 'photo') === mode.id
                          ? 'bg-[#C8A97E] text-[#0A0A0A] border-[#C8A97E] font-medium'
                          : 'bg-[#141414] text-[#A1A1AA] border-[#262626] hover:text-[#F5F5F0]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {draft.mediaType === 'video' && (
                  <div className="bg-[#141414] border border-[#262626] p-3 space-y-2">
                    <label
                      htmlFor="portfolio-video-url-input"
                      className="block text-[11px] text-[#C8A97E]"
                    >
                      Enlace de YouTube o Vimeo (carga ligera Facade en Lightbox)
                    </label>
                    <input
                      id="portfolio-video-url-input"
                      data-testid="portfolio-video-url-input"
                      type="url"
                      value={draft.videoUrl ?? ''}
                      onChange={(event) =>
                        setDraft({ ...draft, videoUrl: event.target.value })
                      }
                      placeholder="https://www.youtube.com/watch?v=... o https://vimeo.com/..."
                      className="w-full bg-[#0D0D0D] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                    />
                    {draft.videoUrl?.trim() ? (
                      parsedPortfolioVideo ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="text-emerald-300">
                            {parsedPortfolioVideo.provider === 'youtube'
                              ? 'YouTube detectado · Se abrirá solo al hacer clic'
                              : parsedPortfolioVideo.provider === 'vimeo'
                                ? 'Vimeo detectado · Se abrirá solo al hacer clic'
                                : 'Video MP4/WebM detectado'}
                          </span>
                          {parsedPortfolioVideo.thumbnailUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  imageUrl: parsedPortfolioVideo.thumbnailUrl!,
                                })
                              }
                              className="text-[#C8A97E] underline hover:text-[#F5F5F0]"
                            >
                              Usar miniatura de YouTube
                            </button>
                          )}
                        </div>
                      ) : (
                        <p className="text-[11px] text-amber-300">
                          Pega un enlace válido de YouTube, Vimeo o archivo .mp4/.webm.
                        </p>
                      )
                    ) : (
                      <p className="text-[11px] text-[#A1A1AA]">
                        La página pública mostrará únicamente la miniatura optimizada con botón de Play.
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="photo-title-input"
                      className="block text-[11px] text-[#A1A1AA] mb-1"
                    >
                      {draft.mediaType === 'video' ? 'Título del video' : 'Título de la fotografía'}
                    </label>
                    <input
                      id="photo-title-input"
                      type="text"
                      value={draft.title}
                      onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                      className="w-full bg-[#141414] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="photo-cat-select"
                      className="block text-[11px] text-[#A1A1AA] mb-1"
                    >
                      Categoría del evento
                    </label>
                    <select
                      id="photo-cat-select"
                      value={draft.category ?? categoryOptions[0] ?? 'Bodas'}
                      onChange={(event) =>
                        setDraft({ ...draft, category: event.target.value as PortfolioCategory })
                      }
                      className="w-full bg-[#141414] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                    >
                      {categoryOptions.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="photo-loc-input"
                      className="block text-[11px] text-[#A1A1AA] mb-1"
                    >
                      Ubicación
                    </label>
                    <input
                      id="photo-loc-input"
                      type="text"
                      value={draft.location ?? ''}
                      onChange={(event) => setDraft({ ...draft, location: event.target.value })}
                      className="w-full bg-[#141414] border border-[#262626] px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#C8A97E]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#262626] bg-[#0A0A0A]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-xs uppercase tracking-[0.12em] border border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F0] transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => {
              onApply({ ...draft, objectPosition: focalLabel });
              onClose();
            }}
            className="px-6 py-2.5 text-xs uppercase tracking-[0.12em] font-medium bg-[#C8A97E] text-[#0A0A0A] hover:bg-[#d6ba93] disabled:opacity-60 transition-colors"
          >
            {draft.mediaType === 'video' ? 'Aplicar video' : 'Aplicar foto'}
          </button>
        </div>
      </div>
    </div>
  );
}
