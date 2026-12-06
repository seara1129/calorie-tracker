import { useEffect, useRef, useState } from 'react'
import { ScanBarcode } from 'lucide-react'
import { Field, TextInput } from '../fields'
import { cx } from '../../lib/format'

// BarcodeDetector isn't in TypeScript's DOM types yet (it's not in Safari), so describe what we use.
interface DetectedBarcode {
  rawValue: string
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>
}
interface BarcodeDetectorCtor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike
  getSupportedFormats(): Promise<string[]>
}

const RETAIL_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']

/** The native detector when it can read retail barcodes (Chrome/Android), else null. */
async function nativeDetector(): Promise<BarcodeDetectorLike | null> {
  const BD = (globalThis as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector
  if (!BD) return null
  try {
    const supported = await BD.getSupportedFormats()
    const formats = RETAIL_FORMATS.filter((f) => supported.includes(f))
    return formats.length ? new BD({ formats }) : null
  } catch {
    return null
  }
}

type CameraState = 'starting' | 'scanning' | 'denied' | 'no-camera' | 'error'

const MESSAGES: Record<Exclude<CameraState, 'scanning'>, string> = {
  starting: 'Starting the camera…',
  denied: 'Camera access is off. Allow it for this app in your phone’s settings, or type the barcode below.',
  'no-camera': 'No camera available. Type the barcode below.',
  error: 'The camera couldn’t start. Type the barcode below.',
}

const validCode = (s: string) => /^\d{8,14}$/.test(s)

/**
 * Rear-camera barcode scanner: native BarcodeDetector where available, otherwise ZXing (iOS Safari).
 * Calls onCode once with the digits, then stops the camera.
 */
export function BarcodeScanner({ onCode }: { onCode: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const onCodeRef = useRef(onCode)
  onCodeRef.current = onCode
  const [state, setState] = useState<CameraState>('starting')
  const [typed, setTyped] = useState('')
  const [error, setError] = useState<string>()

  useEffect(() => {
    let cancelled = false
    let done = false
    let stop = () => {}

    const finish = (raw: string) => {
      const code = raw.replace(/\D/g, '')
      if (done || !validCode(code)) return
      done = true
      navigator.vibrate?.(40)
      stop()
      onCodeRef.current(code)
    }

    void (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setState('no-camera')
        return
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
        const stopStream = () => stream.getTracks().forEach((t) => t.stop())
        stop = stopStream
        if (cancelled) return stopStream()
        const video = videoRef.current
        if (!video) return stopStream()
        video.srcObject = stream
        await video.play()
        setState('scanning')

        const native = await nativeDetector()
        if (native) {
          const timer = window.setInterval(async () => {
            if (video.readyState < 2) return
            try {
              const found = await native.detect(video)
              const hit = found.find((b) => validCode(b.rawValue))
              if (hit) finish(hit.rawValue)
            } catch {
              /* a dropped frame; keep scanning */
            }
          }, 250)
          stop = () => {
            window.clearInterval(timer)
            stopStream()
          }
        } else {
          const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import('@zxing/browser'), import('@zxing/library')])
          const hints = new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]]])
          const reader = new BrowserMultiFormatReader(hints)
          const controls = await reader.decodeFromStream(stream, video, (result) => {
            if (result) finish(result.getText())
          })
          stop = () => {
            controls.stop()
            stopStream()
          }
        }
        if (cancelled || done) stop()
      } catch (e) {
        const name = e instanceof DOMException ? e.name : ''
        setState(name === 'NotAllowedError' ? 'denied' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'no-camera' : 'error')
      }
    })()

    return () => {
      cancelled = true
      stop()
    }
  }, [])

  const submitTyped = () => {
    const code = typed.replace(/\D/g, '')
    if (!validCode(code)) {
      setError('Barcodes are 8 to 14 digits')
      return
    }
    onCodeRef.current(code)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-ink">
        <video ref={videoRef} playsInline muted autoPlay aria-label="Camera preview" className={cx('size-full object-cover', state !== 'scanning' && 'opacity-0')} />
        {state === 'scanning' ? (
          <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="h-1/3 w-4/5 rounded-2xl border-2 border-lime shadow-[0_0_0_999px_rgb(20_22_19/0.35)]" />
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center text-cream">
            <ScanBarcode size={32} strokeWidth={1.6} aria-hidden className="text-lime" />
            <p role="status" className="text-[15px]">
              {MESSAGES[state]}
            </p>
          </div>
        )}
      </div>
      {state === 'scanning' && <p className="-mt-2 text-center text-[15px] text-muted">Hold the barcode inside the frame</p>}

      <form
        noValidate
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          submitTyped()
        }}
      >
        <Field label="Or type the barcode" error={error} className="flex-1">
          {({ inputId, describedBy, invalid }) => (
            <TextInput
              id={inputId}
              aria-describedby={describedBy}
              invalid={invalid}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={typed}
              onChange={(v) => {
                setTyped(v)
                setError(undefined)
              }}
              placeholder="e.g. 9300650658516"
              enterKeyHint="search"
            />
          )}
        </Field>
        <button type="submit" className={cx('on-dark h-14 shrink-0 rounded-full bg-ink px-5 text-[15px] font-semibold text-cream', error && 'mb-[26px]')}>
          Look up
        </button>
      </form>
      <p className="px-1 text-[13px] text-muted">
        New barcodes are looked up on Open Food Facts when you’re online. Barcodes you’ve saved work offline.
      </p>
    </div>
  )
}
