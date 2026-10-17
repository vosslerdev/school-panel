'use client'

import type { SoundPatch } from '@web-kits/audio'
import { SoundProvider, usePatch } from '@web-kits/audio/react'
import { useCallback, useEffect, useId, useRef, useSyncExternalStore } from 'react'

import { cn } from '@/lib/utils'

const STORAGE_KEY = 'kobra-sound-muted'
const VOLUME_KEY = 'kobra-sound-volume'
const DEFAULT_VOLUME = 0.5

// Звуковой слой в 8-битном стиле: квадратная и треугольная волны на
// «чиптюнных» частотах, короткие арпеджио из слоёв с задержкой и биткрашер,
// который срезает разрядность — как у старых картриджей. Названия сигналов те
// же, что и в исходном патче Kobra: слушатель их не различает, он только
// выбирает cue по data-slot/data-sound.
const PATCH = {
  name: 'kobra-ui-8bit',
  sounds: {
    tap: {
      layers: [
        {
          source: { type: 'square', frequency: { start: 880, end: 660 } },
          envelope: { decay: 0.028 },
          gain: 0.14,
        },
        {
          source: { type: 'noise', color: 'white' },
          filter: { type: 'highpass', frequency: 2400 },
          envelope: { decay: 0.012 },
          gain: 0.05,
          delay: 0.004,
        },
      ],
    },
    select: {
      layers: [
        {
          source: { type: 'square', frequency: 659 },
          envelope: { decay: 0.035 },
          gain: 0.15,
        },
        {
          source: { type: 'square', frequency: 880 },
          envelope: { decay: 0.05 },
          gain: 0.15,
          delay: 0.045,
        },
      ],
    },
    toggleOn: {
      layers: [
        { source: { type: 'square', frequency: 523 }, envelope: { decay: 0.03 }, gain: 0.14 },
        { source: { type: 'square', frequency: 659 }, envelope: { decay: 0.03 }, gain: 0.14, delay: 0.05 },
        { source: { type: 'square', frequency: 1047 }, envelope: { decay: 0.07 }, gain: 0.13, delay: 0.1 },
      ],
    },
    toggleOff: {
      layers: [
        { source: { type: 'square', frequency: 784 }, envelope: { decay: 0.03 }, gain: 0.14 },
        { source: { type: 'square', frequency: 587 }, envelope: { decay: 0.03 }, gain: 0.14, delay: 0.05 },
        { source: { type: 'square', frequency: 392 }, envelope: { decay: 0.07 }, gain: 0.13, delay: 0.1 },
      ],
    },
    open: {
      layers: [
        {
          source: { type: 'triangle', frequency: { start: 392, end: 784 } },
          envelope: { decay: 0.09 },
          gain: 0.16,
          effects: [{ type: 'bitcrusher', bits: 6, sampleRateReduction: 1 }],
        },
        {
          source: { type: 'noise', color: 'white' },
          filter: { type: 'bandpass', frequency: 3200, resonance: 2 },
          envelope: { decay: 0.05 },
          gain: 0.05,
        },
      ],
    },
    close: {
      layers: [
        {
          source: { type: 'triangle', frequency: { start: 784, end: 330 } },
          envelope: { decay: 0.08 },
          gain: 0.15,
          effects: [{ type: 'bitcrusher', bits: 6, sampleRateReduction: 1 }],
        },
      ],
    },
    tick: {
      source: { type: 'square', frequency: 1175 },
      envelope: { decay: 0.012 },
      gain: 0.07,
    },
    sliderTick: {
      layers: [
        {
          source: { type: 'square', frequency: 784 },
          envelope: { decay: 0.014 },
          gain: 0.09,
        },
        {
          source: { type: 'noise', color: 'white' },
          filter: { type: 'bandpass', frequency: 3800, resonance: 3 },
          envelope: { decay: 0.014 },
          gain: 0.06,
        },
      ],
    },
    destructive: {
      layers: [
        {
          source: { type: 'square', frequency: { start: 330, end: 110 } },
          filter: { type: 'lowpass', frequency: 1600 },
          envelope: { decay: 0.16 },
          gain: 0.2,
          effects: [{ type: 'bitcrusher', bits: 5, sampleRateReduction: 2 }],
        },
        {
          source: { type: 'noise', color: 'brown' },
          filter: { type: 'bandpass', frequency: 800, resonance: 1 },
          envelope: { decay: 0.09 },
          gain: 0.07,
        },
      ],
    },
    blocked: {
      layers: [
        {
          source: { type: 'square', frequency: 165 },
          envelope: { decay: 0.07 },
          gain: 0.16,
          effects: [{ type: 'bitcrusher', bits: 5, sampleRateReduction: 1 }],
        },
        {
          source: { type: 'square', frequency: 147 },
          envelope: { decay: 0.07 },
          gain: 0.12,
          delay: 0.055,
        },
      ],
    },
    key: {
      layers: [
        {
          source: { type: 'square', frequency: 1047 },
          envelope: { decay: 0.022 },
          gain: 0.1,
        },
        {
          source: { type: 'noise', color: 'white' },
          filter: { type: 'highpass', frequency: 3600 },
          envelope: { decay: 0.01 },
          gain: 0.03,
        },
      ],
    },
    success: {
      layers: [
        { source: { type: 'square', frequency: 523 }, envelope: { decay: 0.055 }, gain: 0.15 },
        { source: { type: 'square', frequency: 659 }, envelope: { decay: 0.055 }, gain: 0.15, delay: 0.07 },
        { source: { type: 'square', frequency: 784 }, envelope: { decay: 0.055 }, gain: 0.15, delay: 0.14 },
        { source: { type: 'square', frequency: 1047 }, envelope: { decay: 0.16 }, gain: 0.16, delay: 0.21 },
      ],
      effects: [{ type: 'bitcrusher', bits: 6, sampleRateReduction: 1 }],
    },
    error: {
      layers: [
        { source: { type: 'square', frequency: 311 }, envelope: { decay: 0.1 }, gain: 0.16 },
        { source: { type: 'square', frequency: 233 }, envelope: { decay: 0.17 }, gain: 0.16, delay: 0.11 },
        {
          source: { type: 'noise', color: 'white' },
          filter: { type: 'bandpass', frequency: 1200, resonance: 1.5 },
          envelope: { decay: 0.06 },
          gain: 0.05,
          delay: 0.11,
        },
      ],
    },
    warning: {
      layers: [
        { source: { type: 'square', frequency: 784 }, envelope: { decay: 0.06 }, gain: 0.14 },
        { source: { type: 'square', frequency: 784 }, envelope: { decay: 0.06 }, gain: 0.14, delay: 0.1 },
        { source: { type: 'square', frequency: 784 }, envelope: { decay: 0.12 }, gain: 0.14, delay: 0.2 },
      ],
    },
    copy: {
      layers: [
        { source: { type: 'square', frequency: 1319 }, envelope: { decay: 0.03 }, gain: 0.12 },
        { source: { type: 'square', frequency: 1760 }, envelope: { decay: 0.05 }, gain: 0.11, delay: 0.05 },
      ],
    },
    notification: {
      layers: [
        { source: { type: 'triangle', frequency: 880 }, envelope: { decay: 0.09 }, gain: 0.14 },
        { source: { type: 'triangle', frequency: 1319 }, envelope: { decay: 0.14 }, gain: 0.13, delay: 0.1 },
      ],
      effects: [{ type: 'bitcrusher', bits: 6, sampleRateReduction: 1 }],
    },
    swoosh: {
      layers: [
        {
          source: { type: 'noise', color: 'white' },
          filter: { type: 'bandpass', frequency: 2600, resonance: 4 },
          envelope: { decay: 0.1 },
          gain: 0.08,
        },
        {
          source: { type: 'square', frequency: { start: 523, end: 1568 } },
          envelope: { decay: 0.08 },
          gain: 0.07,
        },
      ],
    },
    chirp: {
      source: { type: 'square', frequency: { start: 1568, end: 2093 } },
      envelope: { decay: 0.028 },
      gain: 0.07,
    },
    command: {
      layers: [
        { source: { type: 'square', frequency: 1047 }, envelope: { decay: 0.03 }, gain: 0.14 },
        { source: { type: 'square', frequency: 784 }, envelope: { decay: 0.06 }, gain: 0.14, delay: 0.04 },
      ],
    },
  },
} as const satisfies SoundPatch

export type SoundName = keyof (typeof PATCH)['sounds']

type Cue = { sound: SoundName; detune?: number; velocity?: number }

/** Разброс шага в центах: у 8-битных сигналов он маленький, иначе
 *  «чиптюн» превращается в расстроенный термен. */
const JITTER: Record<SoundName, number> = {
  tap: 6,
  select: 5,
  toggleOn: 4,
  toggleOff: 4,
  open: 4,
  close: 4,
  tick: 6,
  sliderTick: 4,
  key: 5,
  destructive: 4,
  blocked: 8,
  chirp: 6,
  command: 4,

  copy: 3,

  notification: 2,
  swoosh: 5,

  success: 3,
  error: 3,
  warning: 3,
}

/** Шаг квантуется до 5 центов — иначе «чиптюн» превращается в расстроенный термен. */
function jitter(cents: number) {
  return Math.round(((Math.random() * 2 - 1) * cents) / 5) * 5
}

function play(patch: { play: (name: string, opts?: object) => unknown }, cue: Cue) {
  patch.play(cue.sound, {
    detune: (cue.detune ?? 0) + jitter(JITTER[cue.sound]),

    velocity: (cue.velocity ?? 1) * (0.9 + Math.random() * 0.1),
  })
}

const TOGGLE_SLOTS = new Set([
  'switch',
  'checkbox',
  'toggle',
  'toggle-group-item',
  'radio-group-item',
  'context-menu-checkbox-item',
  'context-menu-radio-item',
  'dropdown-menu-checkbox-item',
  'dropdown-menu-radio-item',
  'menubar-checkbox-item',
  'menubar-radio-item',
])

const INTERACTIVE =
  '[data-slot], button, a[href], [role="button"], [role="option"], [role="menuitem"], input[type="checkbox"], input[type="radio"]'

const TEXT_ENTRY =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea, [contenteditable]'

function isOn(el: Element) {

  if (el instanceof HTMLInputElement) return el.checked
  return (
    el.getAttribute('aria-checked') === 'true' ||
    el.getAttribute('aria-pressed') === 'true' ||
    el.getAttribute('data-checked') !== null
  )
}

function classify(el: HTMLElement): Cue | null {
  const slot = el.dataset.slot ?? ''

  const named = el.dataset.sound
  if (named && named in PATCH.sounds) return { sound: named as SoundName }

  if (
    TOGGLE_SLOTS.has(slot) ||
    el.matches(

      'input[type="checkbox"], input[type="radio"], [aria-pressed], [role="menuitemcheckbox"], [role="menuitemradio"]',
    )
  ) {

    return { sound: isOn(el) ? 'toggleOff' : 'toggleOn' }
  }

  if (el.dataset.variant === 'destructive') return { sound: 'destructive' }
  if (slot.endsWith('-close')) return { sound: 'close' }

  if (slot.endsWith('-clear') || slot.endsWith('-remove')) return { sound: 'chirp' }
  if (slot.endsWith('-trigger')) {

    const expanded = el.getAttribute('aria-expanded')
    if (expanded === null) return { sound: 'select' }
    return { sound: expanded === 'true' ? 'close' : 'open' }
  }
  if (slot.endsWith('-item') || slot.endsWith('-link') || slot.endsWith('-option')) {
    return { sound: 'select', detune: rowPitch(el) }
  }
  if (slot === 'slider-thumb' || slot === 'slider-track') return { sound: 'tick' }
  if (slot === 'button' || el.matches('button, a[href], [role="button"]')) {
    const soft = el.dataset.variant === 'ghost' || el.dataset.variant === 'link'
    return { sound: 'tap', velocity: soft ? 0.78 : 1 }
  }
  return null
}

function rowPitch(el: HTMLElement) {
  const siblings = el.parentElement?.children
  if (!siblings) return 0
  return Math.min([...siblings].indexOf(el), 7) * 55
}

function soundFor(target: Element, keyed = false): Cue | null {

  if (target.closest('.command-overlay')) {

    const pointed = keyed ? target.getAttribute('aria-activedescendant') : null
    const row = pointed ? document.getElementById(pointed) : target.closest('.command-option')
    if (!row) return null
    return { sound: row.querySelector('.command-option-more') ? 'chirp' : 'command' }
  }

  const labeled = target.closest('label')?.control ?? target

  if (labeled.closest(TEXT_ENTRY)) return null

  let el = labeled.closest<HTMLElement>(INTERACTIVE)
  while (el) {

    if (el.matches(':disabled, [aria-disabled="true"], [data-disabled]')) {
      return { sound: 'blocked' }
    }
    const cue = classify(el)
    if (cue) return cue
    el = el.parentElement?.closest<HTMLElement>(INTERACTIVE) ?? null
  }
  return null
}

function span(min: number, max: number, value: number) {
  return max === min ? 0 : Math.min(1, Math.max(0, (value - min) / (max - min)))
}

function sliderRange(el: HTMLElement) {
  if (el instanceof HTMLInputElement) {
    return {
      min: Number(el.min || 0),
      max: Number(el.max || 100),
      step: Math.abs(Number(el.step)) || 1,
    }
  }
  const read = (name: string, fallback: number) => {
    const value = Number(el.getAttribute(name))
    return Number.isFinite(value) ? value : fallback
  }
  return { min: read('aria-valuemin', 0), max: read('aria-valuemax', 100), step: 1 }
}

function SoundEffectListener() {
  const patch = usePatch(PATCH)
  const muted = useSoundMuted()

  const wasMuted = useRef(muted)
  useEffect(() => {
    const cameBack = wasMuted.current && !muted
    wasMuted.current = muted
    if (cameBack) play(patch, { sound: 'swoosh' })
  }, [muted, patch])

  useEffect(() => {
    if (!patch.ready) return

    const TICK_GAP_MS = 28
    const TICK_LAG_MS = 60
    const DRAG_SLOP_PX = 3

    let grab: { x: number; y: number; dragged: boolean } | null = null
    let nextTickAt = 0
    const queued = new Set<ReturnType<typeof setTimeout>>()

    const stopTicking = () => {
      for (const timer of queued) clearTimeout(timer)
      queued.clear()
      nextTickAt = 0
    }

    const tick = (detune: number, now: number) => {
      if (nextTickAt - now > TICK_LAG_MS) return false
      const wait = nextTickAt - now
      nextTickAt += TICK_GAP_MS
      const cue = { sound: 'sliderTick', detune } as const
      if (wait <= 0) {
        play(patch, cue)
        return true
      }
      const timer = setTimeout(() => {
        queued.delete(timer)
        play(patch, cue)
      }, wait)
      queued.add(timer)
      return true
    }

    const ratchet = (el: HTMLElement, from: number, to: number) => {
      const { min, max, step } = sliderRange(el)
      const crossed = Math.round(Math.abs(to - from) / step)
      if (!Number.isFinite(crossed) || crossed < 1) return

      const now = performance.now()
      nextTickAt = Math.max(nextTickAt, now)
      const direction = Math.sign(to - from)

      for (let i = 1; i <= crossed; i++) {

        const value = from + direction * step * i
        if (!tick(span(min, max, value) * 900, now)) break
      }
    }

    const onPointerDown = (event: PointerEvent) => {

      if (event.button !== 0 || !(event.target instanceof Element)) return
      const cue = soundFor(event.target)
      if (!cue) return
      if (cue.sound === 'tick') grab = { x: event.clientX, y: event.clientY, dragged: false }
      play(patch, cue)
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      if (event.repeat || !(event.target instanceof Element)) return
      const typing = event.target.matches(TEXT_ENTRY)

      const driving = event.key === 'Enter' && event.target.closest('.command-overlay')
      if (typing && !driving) return
      const cue = soundFor(event.target, true)
      if (cue) play(patch, cue)
    }

    const onPointerMove = (event: PointerEvent) => {
      if (!grab || grab.dragged) return
      if (Math.hypot(event.clientX - grab.x, event.clientY - grab.y) > DRAG_SLOP_PX)
        grab.dragged = true
    }

    const onPointerUp = () => {
      if (grab) stopTicking()
      grab = null
    }

    const onContextMenu = () => play(patch, { sound: 'open' })

    const onInput = (event: Event) => {

      if (!event.isTrusted) return
      const el = event.target
      if (!(el instanceof HTMLInputElement) || !el.closest('[data-slot="input-otp"]')) return
      const deleting = (event as InputEvent).inputType?.startsWith('delete') ?? false
      play(patch, { sound: 'key', detune: el.value.length * 45 - (deleting ? 260 : 0) })
    }

    const observer = new MutationObserver((records) => {
      let slid = false

      for (const record of records) {
        const el = record.target
        if (!(el instanceof HTMLElement)) continue
        const value = el.getAttribute(record.attributeName ?? '')

        const entered = value !== null && value !== 'false' && value !== record.oldValue

        switch (record.attributeName) {
          case 'aria-valuenow': {
            if (slid || !el.matches('input[type="range"], [role="slider"]')) break

            if (value === null || record.oldValue === null) break

            if (grab && !grab.dragged) break
            slid = true
            if (grab) {
              ratchet(el, Number(record.oldValue), Number(value))
              break
            }
            const { min, max } = sliderRange(el)
            const now = performance.now()
            nextTickAt = Math.max(nextTickAt, now)
            tick(span(min, max, Number(value)) * 900, now)
            break
          }
          case 'data-success': {
            if (entered) play(patch, { sound: 'success' })
            break
          }
          case 'aria-invalid': {
            if (entered) play(patch, { sound: 'error' })
            break
          }
          default:
            break
        }
      }
    })

    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ['aria-valuenow', 'aria-invalid', 'data-success'],
    })

    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('pointermove', onPointerMove, true)
    document.addEventListener('pointerup', onPointerUp, true)
    document.addEventListener('pointercancel', onPointerUp, true)
    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('contextmenu', onContextMenu, true)
    document.addEventListener('input', onInput, true)
    return () => {
      observer.disconnect()
      stopTicking()
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('pointermove', onPointerMove, true)
      document.removeEventListener('pointerup', onPointerUp, true)
      document.removeEventListener('pointercancel', onPointerUp, true)
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('contextmenu', onContextMenu, true)
      document.removeEventListener('input', onInput, true)
    }
  }, [patch])

  return null
}

const listeners = new Set<() => void>()

function subscribeMuted(onChange: () => void) {
  listeners.add(onChange)
  window.addEventListener('storage', onChange)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('storage', onChange)
  }
}

function notify() {
  for (const onChange of listeners) onChange()
}

export function setSoundMuted(muted: boolean) {
  localStorage.setItem(STORAGE_KEY, muted ? '1' : '0')
  notify()
}

export function useSoundMuted() {
  return useSyncExternalStore(
    subscribeMuted,
    () => localStorage.getItem(STORAGE_KEY) === '1',
    () => false,
  )
}

export function setSoundVolume(volume: number) {
  localStorage.setItem(VOLUME_KEY, String(volume))
  notify()
}

export function useSoundVolume() {
  return useSyncExternalStore(
    subscribeMuted,
    () => {
      const stored = Number(localStorage.getItem(VOLUME_KEY))

      return Number.isFinite(stored) && stored > 0 && stored <= 1 ? stored : DEFAULT_VOLUME
    },
    () => DEFAULT_VOLUME,
  )
}

export function SoundEffects({ children }: { children: React.ReactNode }) {
  const muted = useSoundMuted()
  const volume = useSoundVolume()

  return (
    <SoundProvider enabled={!muted} volume={volume}>
      <SoundEffectListener />
      {children}
    </SoundProvider>
  )
}

/**
 * Программный сигнал для случаев, когда нажатия нет: результат операции
 * (тосты sonner), отправка формы, печать. Работает только внутри
 * <SoundEffects /> и уважает mute и громкость из настроек.
 */
export function useSoundCue() {
  const patch = usePatch(PATCH)

  return useCallback(
    (name: SoundName, opts?: { velocity?: number; detune?: number }) => {
      if (!patch.ready) return
      play(patch, { sound: name, ...opts })
    },
    [patch],
  )
}

const SPEAKER =
  'M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z'
const WAVE_INNER = 'M16 9a5 5 0 0 1 0 6'
const WAVE_OUTER = 'M19.364 18.364a9 9 0 0 0 0-12.728'
const SLASH = 'M2 2 22 22'

export function SoundToggle({ className, onClick, ...props }: React.ComponentProps<'button'>) {

  const muted = useSoundMuted()
  const maskId = useId()

  return (
    <button
      type="button"
      aria-label={muted ? 'Unmute interface sounds' : 'Mute interface sounds'}
      aria-pressed={muted}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) setSoundMuted(!muted)
      }}

      data-sound="swoosh"
      {...props}
      className={cn(
        'flex size-7 cursor-pointer items-center justify-center rounded text-shell-fg-faint transition-[transform,box-shadow] duration-100 ease-out outline-none hover:bg-foreground/5 hover:text-shell-fg-muted focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.96] motion-reduce:transition-none',
        className,
      )}
    >
      <svg
        data-muted={muted}
        viewBox="0 0 24 24"
        width={17}
        height={17}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >

        <mask id={maskId}>
          <rect width="24" height="24" fill="white" />
          <path className="sound-slash" d={SLASH} pathLength={1} stroke="black" strokeWidth={4} />
        </mask>
        <g mask={`url(#${maskId})`}>
          <path className="sound-speaker" d={SPEAKER} />
          <path className="sound-wave sound-wave-inner" d={WAVE_INNER} />
          <path className="sound-wave sound-wave-outer" d={WAVE_OUTER} />
        </g>
        <path className="sound-slash" d={SLASH} pathLength={1} />
      </svg>
    </button>
  )
}
