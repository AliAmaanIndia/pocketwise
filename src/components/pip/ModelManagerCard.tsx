import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Download,
  HardDrive,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Square,
  Trash2,
  WifiOff,
} from 'lucide-react'
import { LOCAL_MODEL_CATALOG, LocalModelSpec } from '../../ai/modelCatalog'
import {
  DownloadProgressEvent,
  isAndroidLocalLlmPluginAvailable,
  pipLocalLlmBridge,
} from '../../ai/native/pipLocalLlmBridge'
import {
  AndroidRuntimeSnapshot,
  initializeAndroidModel,
  inspectAndroidLlmRuntime,
  unloadAndroidModel,
} from '../../ai/providers/androidLocalProvider'
import { PlayProgressBar } from '../ui/PlayUI'

interface ModelManagerCardProps {
  compact?: boolean
  onRuntimeChanged?: () => void
}

function formatMb(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`
  return `${Math.round(mb)} MB`
}

export function ModelManagerCard({
  compact = false,
  onRuntimeChanged,
}: ModelManagerCardProps) {
  const [snapshot, setSnapshot] = useState<AndroidRuntimeSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [progressMap, setProgressMap] = useState<
    Record<string, DownloadProgressEvent>
  >({})
  const [busyModelId, setBusyModelId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [confirmDownloadId, setConfirmDownloadId] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const next = await inspectAndroidLlmRuntime()
      setSnapshot(next)
      onRuntimeChanged?.()
    } finally {
      setLoading(false)
    }
  }, [onRuntimeChanged])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (!isAndroidLocalLlmPluginAvailable()) return
    let removed = false
    const handles: { remove: () => Promise<void> }[] = []

    void (async () => {
      const dlHandle = await pipLocalLlmBridge.addListener(
        'downloadProgress',
        (evt) => {
          if (removed) return
          setProgressMap((prev) => ({ ...prev, [evt.modelId]: evt }))
          if (evt.status === 'error' && evt.error) {
            setErrorMsg(evt.error)
          }
          if (
            evt.status === 'completed' ||
            evt.status === 'cancelled' ||
            evt.status === 'error'
          ) {
            void refresh()
          }
        }
      )
      handles.push(dlHandle)

      const unloadHandle = await pipLocalLlmBridge.addListener(
        'modelUnloaded',
        () => {
          if (!removed) void refresh()
        }
      )
      handles.push(unloadHandle)
    })()

    return () => {
      removed = true
      for (const h of handles) {
        void h.remove()
      }
    }
  }, [refresh])

  const handleStartDownload = async (spec: LocalModelSpec) => {
    setErrorMsg(null)
    setConfirmDownloadId(null)
    setBusyModelId(spec.id)
    try {
      await pipLocalLlmBridge.downloadModel({
        modelId: spec.id,
        url: spec.downloadUrl,
        fileName: spec.fileName,
        expectedSha256: spec.sha256,
        expectedSizeBytes: spec.sizeBytes,
      })
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not start model download.'
      )
    } finally {
      setBusyModelId(null)
    }
  }

  const handleCancelDownload = async (spec: LocalModelSpec) => {
    setErrorMsg(null)
    await pipLocalLlmBridge.cancelDownload({
      modelId: spec.id,
      fileName: spec.fileName,
      deletePartial: false,
    })
    void refresh()
  }

  const handleDeleteModel = async (spec: LocalModelSpec) => {
    setErrorMsg(null)
    setBusyModelId(spec.id)
    try {
      await pipLocalLlmBridge.deleteModel({
        modelId: spec.id,
        fileName: spec.fileName,
      })
      setProgressMap((prev) => {
        const next = { ...prev }
        delete next[spec.id]
        return next
      })
      await refresh()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not remove model.')
    } finally {
      setBusyModelId(null)
    }
  }

  const handleInitialize = async (spec: LocalModelSpec) => {
    setErrorMsg(null)
    setBusyModelId(spec.id)
    try {
      await initializeAndroidModel(spec)
      await refresh()
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not initialize on-device model. Falling back to Guided Assistant.'
      )
    } finally {
      setBusyModelId(null)
    }
  }

  const handleUnload = async () => {
    setErrorMsg(null)
    setBusyModelId('__unload__')
    try {
      await unloadAndroidModel()
      await refresh()
    } finally {
      setBusyModelId(null)
    }
  }

  const pluginAvailable = snapshot?.pluginAvailable ?? false
  const caps = snapshot?.capabilities ?? null

  return (
    <div className="space-y-3">
      {/* Header & Device Capability Status */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#DCD0FF] text-[#1E1539]">
            <Cpu className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold text-[#263B30]">
              On-Device AI Model Manager (LiteRT-LM)
            </h3>
            <p className="text-[11px] text-[#4D6357]">
              Voluntary private downloads · SHA-256 verified · Offline capable
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          aria-label="Refresh AI model status"
          className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#D0E8D8] bg-white px-3 py-1 text-[11px] font-semibold text-[#263B30] hover:bg-[#EEF2EB] disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Refresh
        </button>
      </div>

      {/* Hardware / Platform Status Strip */}
      {!pluginAvailable ? (
        <div className="rounded-2xl border border-[#C5B3FF] bg-[#F6F2FF] p-3.5 text-xs text-[#1E1539]">
          <div className="flex items-start gap-2">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-display font-bold">
                Android APK required for on-device LiteRT-LM models
              </p>
              <p className="mt-0.5 leading-relaxed opacity-85">
                You are currently running in a web browser. On compatible 64-bit
                Android devices (4 GB+ RAM), you can download any ungated Apache
                2.0 model below into private app storage. Here on web, Pip runs
                locally via <strong>Guided Financial Assistant (Deterministic)</strong>.
              </p>
            </div>
          </div>
        </div>
      ) : caps ? (
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#E3EBDF] bg-[#FFF9F0] p-3 text-center text-[11px]">
          <div>
            <span className="block text-[#4D6357]">Device RAM</span>
            <strong className="font-display text-xs text-[#263B30] tabular-nums">
              {formatMb(caps.totalRamMb)}
            </strong>
          </div>
          <div>
            <span className="block text-[#4D6357]">Free Storage</span>
            <strong className="font-display text-xs text-[#263B30] tabular-nums">
              {formatMb(caps.availableStorageMb)}
            </strong>
          </div>
          <div>
            <span className="block text-[#4D6357]">Compatibility</span>
            <strong
              className={`font-display text-xs ${
                caps.supported ? 'text-[#367E50]' : 'text-[#BA1A1A]'
              }`}
            >
              {caps.supported ? `Ready (${caps.recommendedTier})` : 'Unsupported'}
            </strong>
          </div>
        </div>
      ) : null}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-[#FFB8A9] bg-[#FFF0EE] p-3 text-xs font-semibold text-[#BA1A1A]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Curated Model Cards */}
      <div className="space-y-2.5">
        {LOCAL_MODEL_CATALOG.map((spec) => {
          const st = snapshot?.modelStatuses[spec.id]
          const dl = progressMap[spec.id]
          const isInstalled = Boolean(st?.installed)
          const isLoaded = Boolean(st?.loaded)
          const isDownloading =
            Boolean(st?.downloading) ||
            dl?.status === 'downloading' ||
            dl?.status === 'verifying'
          const hasPartial = !isInstalled && (st?.partialBytes ?? 0) > 0
          const deviceFitsRam = !caps || caps.totalRamMb >= spec.minRamMb
          const deviceFitsStorage =
            !caps || caps.availableStorageMb >= spec.requiredStorageMb
          const compatible = Boolean(
            pluginAvailable && caps?.supported && deviceFitsRam && deviceFitsStorage
          )

          return (
            <div
              key={spec.id}
              className={`rounded-2xl border-[1.5px] p-3.5 text-xs ${
                isLoaded
                  ? 'border-[#367E50] bg-[#EEF9F1]'
                  : 'border-[#E3EBDF] bg-[#FFF9F0]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-display text-sm font-bold text-[#263B30]">
                      {spec.name}
                    </span>
                    {spec.recommendedBadge && (
                      <span className="rounded-full bg-[#DCD0FF] px-2 py-0.5 text-[10px] font-bold text-[#1E1539]">
                        {spec.recommendedBadge}
                      </span>
                    )}
                    {isLoaded && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#367E50] px-2 py-0.5 text-[10px] font-bold text-white">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Active ({st?.backend || 'CPU'})
                      </span>
                    )}
                    {isInstalled && !isLoaded && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#B9EBC5] px-2 py-0.5 text-[10px] font-bold text-[#07381E]">
                        <WifiOff className="h-3 w-3" aria-hidden="true" />
                        Offline Ready
                      </span>
                    )}
                  </div>
                  {!compact && (
                    <p className="mt-1 leading-relaxed text-[#4D6357]">
                      {spec.summary}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#4D6357]">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <HardDrive className="h-3 w-3" aria-hidden="true" />
                      Download: <strong>{spec.sizeLabel}</strong>
                    </span>
                    <span className="tabular-nums">
                      Min RAM: <strong>{formatMb(spec.minRamMb)}</strong>
                    </span>
                    <span>
                      License: <strong>{spec.license}</strong>
                    </span>
                    <span>{spec.languages}</span>
                  </div>
                </div>
              </div>

              {/* Active Download / Integrity Verification Progress */}
              {isDownloading && (
                <div className="mt-3 space-y-1.5 rounded-xl bg-white p-2.5 border border-[#D0E8D8]">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#263B30]">
                    <span>
                      {dl?.status === 'verifying'
                        ? 'Verifying SHA-256 checksum...'
                        : `Downloading (${dl?.percent ?? 0}%)...`}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCancelDownload(spec)}
                      className="inline-flex items-center gap-1 font-bold text-[#BA1A1A]"
                    >
                      <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                      Pause / Cancel
                    </button>
                  </div>
                  <PlayProgressBar
                    percent={dl?.percent ?? 0}
                    tone="primary"
                    label={`Downloading ${spec.name}`}
                  />
                </div>
              )}

              {/* Explicit Voluntary Download Confirmation */}
              {confirmDownloadId === spec.id && (
                <div className="mt-3 rounded-xl border border-[#367E50] bg-white p-3 text-[11px] text-[#263B30]">
                  <p className="font-semibold">
                    Download {spec.name} ({spec.sizeLabel}) over Wi-Fi into private
                    app storage? SHA-256 will be verified automatically.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleStartDownload(spec)}
                      className="play-btn-primary rounded-full px-3.5 py-1.5 font-display text-xs font-bold"
                    >
                      Confirm Download ({spec.sizeLabel})
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDownloadId(null)}
                      className="rounded-full border border-[#D0E8D8] px-3 py-1.5 font-semibold text-[#4D6357]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Action Controls (Android only when plugin is present) */}
              {pluginAvailable && !isDownloading && confirmDownloadId !== spec.id && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {!isInstalled ? (
                    <button
                      type="button"
                      disabled={!compatible || busyModelId === spec.id}
                      onClick={() => setConfirmDownloadId(spec.id)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#367E50] px-3.5 py-1.5 font-display text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      {hasPartial
                        ? `Resume Download (${spec.sizeLabel})`
                        : `Download (${spec.sizeLabel})`}
                    </button>
                  ) : isLoaded ? (
                    <button
                      type="button"
                      disabled={busyModelId !== null}
                      onClick={() => void handleUnload()}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#D0E8D8] bg-white px-3.5 py-1.5 text-xs font-bold text-[#263B30]"
                    >
                      Unload From RAM
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyModelId !== null}
                      onClick={() => void handleInitialize(spec)}
                      className="play-btn-primary inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-4 py-1.5 font-display text-xs font-bold disabled:opacity-50"
                    >
                      {busyModelId === spec.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {busyModelId === spec.id ? 'Loading...' : 'Load On-Device AI'}
                    </button>
                  )}

                  {(isInstalled || hasPartial) && (
                    <button
                      type="button"
                      disabled={busyModelId !== null}
                      onClick={() => void handleDeleteModel(spec)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#FFB8A9] bg-white px-3 py-1.5 text-xs font-bold text-[#BA1A1A] hover:bg-[#FFF0EE]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  )}

                  {!compatible && !isInstalled && (
                    <span className="text-[11px] font-semibold text-[#BA1A1A]">
                      {!deviceFitsRam
                        ? `Requires ${formatMb(spec.minRamMb)} RAM`
                        : !deviceFitsStorage
                          ? `Needs ${formatMb(spec.requiredStorageMb)} free space`
                          : 'Device unsupported'}
                    </span>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="flex items-start gap-2 rounded-2xl bg-[#F6F0E7] px-3.5 py-2.5 text-[11px] text-[#4D6357]">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#367E50]" aria-hidden="true" />
        <span>
          Fallback protection: If no model is downloaded, RAM is low, or
          inference fails, Pip switches automatically to{' '}
          <strong>Guided Financial Assistant (Deterministic)</strong> — never
          to external cloud APIs.
        </span>
      </div>
    </div>
  )
}
