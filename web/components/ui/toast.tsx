"use client"

import {
  AnimatePresence,
  motion,
  MotionConfig,
  useIsPresent,
  useReducedMotion,
} from "motion/react"
import { CircleCheck, CircleX, Info, TriangleAlert } from "lucide-react"
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react"

import { Spinner } from "@/components/ui/spinner"
import { cn } from "cn"

// Уведомления по образцу kobra.systems/components/toast: стопка «таблеток»
// с прогрессом жизни, описанием и действием, сжатием в стопку при наведении
// и смахиванием мышью. Отличия от исходника Kobra, которого здесь нет:
// вместо @base-ui/react — только LTR (интерфейс русский), вместо их alert и
// spinner — наши иконки lucide и наш Spinner, «дымовое» растворение при
// смахивании заменено обычным уходом карточки. API и тайминги сохранены.

const EVENT = "nm:toast"
const DISMISS = "nm:toast-dismiss"

const LIFETIME = 2400
const DETAIL_LIFETIME = 4000
const ACTION_LIFETIME = 6000
const GAP = 8
const PEEK = 10
const SHRINK = 0.03
const DEPTH = 3
const FADE = 0.15
const REACH = 10
const SWIPE = 44
const FLICK = 380

const MORPH = { type: "spring", duration: 0.3, bounce: 0 } as const
const EXIT = { type: "spring", duration: 0.2, bounce: 0 } as const

export const LINE_HEIGHT = 36
const CARD_WIDTH = 340

export type ToastSide = "top" | "bottom"
export type ToastAlign = "start" | "center" | "end" | "left" | "right"
export type ToastPosition = `${ToastSide}-${ToastAlign}`

export const toastPositions = [
  "top-start",
  "top-center",
  "top-end",
  "bottom-start",
  "bottom-center",
  "bottom-end",
] as const satisfies readonly ToastPosition[]

type ToastEdge = "start" | "center" | "end"

const JUSTIFY: Record<ToastEdge, string> = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end",
}

export type ToastState = "pending" | "success" | "error" | "warning" | "info"
export type ToastAction = { label: string; run: () => void }

export type ToastInput = {
  id?: string
  message: string
  description?: string
  state?: ToastState
  action?: ToastAction
  /** Явное время жизни в мс: по умолчанию Depends от состояния и описания. */
  lifetime?: number
}

export type Note = ToastInput & { id: string }
export type ToastClock = { waits: Map<string, number>; since: number | null }
export type StackSlot = { y: number; scale: number; opacity: number }
export type StackCard = { id: string; render: (behind: boolean) => ReactNode }

let nextId = 0

/** Показать уведомление: `toast("Готово")` или `toast({ message, state })`. */
export function toast(input: string | ToastInput) {
  const detail = typeof input === "string" ? { message: input } : input
  window.dispatchEvent(
    new CustomEvent(EVENT, {
      detail: { ...detail, id: detail.id ?? `toast-${++nextId}` },
    }),
  )
}

export function dismissToast(id: string) {
  window.dispatchEvent(new CustomEvent(DISMISS, { detail: id }))
}

export function upsertToast(notes: readonly Note[], note: Note): Note[] {
  const index = notes.findIndex((item) => item.id === note.id)
  return index === -1 ? [note, ...notes] : notes.map((item, at) => (at === index ? note : item))
}

/** Сколько живёт уведомление: «pending» — до отзыва, остальное — по типу. */
export function dismissDelay(
  state: ToastState | undefined,
  hasAction: boolean,
  lifetime?: number,
  hasDetail = false,
): number | null {
  if (state === "pending") return null
  if (lifetime !== undefined) return lifetime
  return hasAction ? ACTION_LIFETIME : hasDetail ? DETAIL_LIFETIME : LIFETIME
}

export function tick(clock: ToastClock, at: number) {
  if (clock.since === null) return
  const spent = at - clock.since
  clock.since = at
  for (const [id, left] of clock.waits) clock.waits.set(id, left - spent)
}

/** Раскладка стопки: дальние карточки приподняты, уменьшены и приглушены. */
export function pileSlot(index: number): StackSlot {
  const depth = Math.min(index, DEPTH - 1)
  return {
    y: depth * PEEK,
    scale: 1 - depth * SHRINK,
    opacity: index < DEPTH ? 1 - depth * FADE : 0,
  }
}

export function fanSlot(index: number, heights: readonly number[]): StackSlot {
  let y = 0
  for (let at = 0; at < index; at++) y += (heights[at] ?? LINE_HEIGHT) + GAP
  return { y, scale: 1, opacity: 1 }
}

function ToastGlyph({ state }: { state: ToastState }) {
  switch (state) {
    case "pending":
      return <Spinner className="size-4 text-muted-foreground" />
    case "success":
      return <CircleCheck className="size-4 shrink-0 text-success" aria-hidden />
    case "error":
      return <CircleX className="size-4 shrink-0 text-error" aria-hidden />
    case "warning":
      return <TriangleAlert className="size-4 shrink-0 text-warning" aria-hidden />
    case "info":
      return <Info className="size-4 shrink-0 text-info" aria-hidden />
  }
}

const GLYPH_POP = {
  initial: { opacity: 0, scale: 0.25, filter: "blur(4px)" },
  animate: { opacity: 1, scale: 1, filter: "blur(0px)" },
  exit: { opacity: 0, scale: 0.25, filter: "blur(4px)", transition: EXIT },
} as const

const REVEAL = {
  delay: 0.04,
  sweep: 0.16,
  step: 0.02,
  duration: 0.24,
  after: 0.06,
  ease: [0.23, 1, 0.32, 1],
} as const

// Текст проявляется по буквам — но только если там есть что проявлять:
// в русском сообщении это десятки элементов анимации, ради чистоты DOM
// для коротких служебных строк оставляем обычный текст.
const LETTERS = /[A-Za-zА-Яа-яЁё]{4,}/

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" })

function RevealText({ text, words = false, after = 0 }: { text: string; words?: boolean; after?: number }) {
  const reduceMotion = useReducedMotion()
  const parts =
    words || !LETTERS.test(text)
      ? text.split(/(\s+)/).filter(Boolean)
      : [...graphemes.segment(text)].map(({ segment }) => segment)
  const step = Math.min(REVEAL.step, REVEAL.sweep / Math.max(parts.length - 1, 1))

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {parts.map((part, index) => (
          <motion.span
            key={index}
            initial={reduceMotion ? false : { opacity: 0, filter: "blur(4px)" }}
            animate={{ opacity: 1, filter: "blur(0px)" }}
            transition={{
              duration: REVEAL.duration,
              ease: REVEAL.ease,
              delay: REVEAL.delay + after + index * step,
            }}
          >
            {part}
          </motion.span>
        ))}
      </span>
    </>
  )
}

function ToastLine({ message, reveal = false, from = 0 }: { message: string; reveal?: boolean; from?: number }) {
  const [revealed] = useState(reveal)
  const fading = !useIsPresent()
  return (
    <motion.div
      initial={{ width: from }}
      animate={{ width: "auto" }}
      exit={{ opacity: 0, filter: "blur(4px)", transition: EXIT }}
      transition={MORPH}
      className={cn("flex items-center overflow-hidden", fading && "absolute inset-y-0 start-0")}
    >
      <span className="w-max max-w-lg shrink-0 truncate">
        {revealed ? <RevealText text={message} /> : message}
      </span>
    </motion.div>
  )
}

function ToastDetail({ text, reveal, from }: { text: string; reveal: boolean; from: number }) {
  const [revealed] = useState(reveal)
  const swapping = !useIsPresent()
  return (
    <motion.div
      initial={{ height: from, opacity: revealed ? 1 : 0, filter: revealed ? "blur(0px)" : "blur(4px)" }}
      animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
      exit={{ height: swapping ? "auto" : 0, opacity: 0, filter: "blur(4px)", transition: EXIT }}
      transition={MORPH}
      className="overflow-hidden"
    >
      <p className="pb-0.75 text-pretty text-muted-foreground">
        {revealed ? <RevealText text={text} words after={REVEAL.after} /> : text}
      </p>
    </motion.div>
  )
}

const glyphKey = (state: ToastState) => (state === "pending" || state === "success" ? "badge" : state)

function ToastPill({
  state,
  message,
  description,
  action,
  onAction,
  onDismiss,
  behind,
}: {
  state?: ToastState
  message: string
  description?: string
  action?: ToastAction
  onAction: () => void
  onDismiss: () => void
  behind: boolean
}) {
  const pill = useRef<HTMLDivElement>(null)
  const lines = useRef<HTMLDivElement>(null)
  const details = useRef<HTMLDivElement>(null)
  const [lineWidth, setLineWidth] = useState(0)
  const [detailHeight, setDetailHeight] = useState(0)

  useLayoutEffect(() => {
    const line = lines.current
    const detail = details.current
    if (!line || !detail) return
    const observer = new ResizeObserver(() => {
      setLineWidth(line.offsetWidth)
      setDetailHeight(detail.offsetHeight)
    })
    observer.observe(line)
    observer.observe(detail)
    return () => observer.disconnect()
  }, [])

  const [last, setLast] = useState({ message, state, description })
  const [reveal, setReveal] = useState(false)
  const [revealDetail, setRevealDetail] = useState(false)
  if (last.message !== message || last.state !== state || last.description !== description) {
    setReveal(last.message !== message)
    setRevealDetail(last.description !== description)
    setLast({ message, state, description })
  }

  return (
    <motion.div
      ref={pill}
      style={{ borderRadius: LINE_HEIGHT / 2 }}
      drag={behind ? false : true}
      dragSnapToOrigin
      dragElastic={0.6}
      dragMomentum={false}
      dragTransition={{ bounceStiffness: 520, bounceDamping: 42 }}
      onDragEnd={(_, info) => {
        const far = Math.hypot(info.offset.x, info.offset.y) > SWIPE
        const fast = Math.hypot(info.velocity.x, info.velocity.y) > FLICK
        if (far || fast) onDismiss()
      }}
      className={cn(
        "toast-pill relative flex max-w-lg overflow-hidden bg-popover/80 text-sm text-foreground backdrop-blur-md",
        behind ? "pointer-events-none" : "pointer-events-auto cursor-grab active:cursor-grabbing",
        action ? "pe-2" : "pe-4",
        state ? "ps-3" : "ps-4",
        description && "pt-0.5",
      )}
    >
      <motion.div
        animate={{ opacity: behind ? 0 : 1 }}
        transition={MORPH}
        className="grid min-w-max grid-cols-[auto_minmax(0,1fr)_auto] items-center"
      >
        <div className="col-start-1 row-start-1 flex">
          <AnimatePresence initial={false}>
            {state ? (
              <motion.div
                key="glyph"
                initial={{ width: 0 }}
                animate={{ width: "auto" }}
                exit={{ width: 0 }}
                transition={MORPH}
                className="flex justify-end"
              >
                <div className="flex w-max items-center pe-3">
                  <AnimatePresence initial={false} mode="popLayout">
                    <motion.span
                      key={glyphKey(state)}
                      {...GLYPH_POP}
                      transition={MORPH}
                      className="flex size-4 shrink-0 items-center justify-center"
                    >
                      <ToastGlyph state={state} />
                    </motion.span>
                  </AnimatePresence>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <div
          ref={lines}
          className={cn(
            "relative col-start-2 row-start-1 flex h-9 items-center justify-self-start",
            description && "font-bold",
          )}
        >
          <AnimatePresence initial={false}>
            <ToastLine key={message} message={message} reveal={reveal} from={lineWidth} />
          </AnimatePresence>
        </div>

        <div className="col-start-3 row-start-1 flex">
          <AnimatePresence initial={false}>
            {action ? (
              <motion.div
                key="action"
                initial={{ width: 0 }}
                animate={{ width: "auto" }}
                exit={{ width: 0 }}
                transition={MORPH}
                className="-my-1 -me-1 flex items-center overflow-hidden rounded-full py-1 pe-1"
              >
                <div className="w-max ps-7">
                  <button
                    type="button"
                    onClick={onAction}
                    className="inline-flex h-7 items-center rounded-full border border-border bg-background px-2.5 text-sm font-medium transition-colors hover:bg-muted"
                  >
                    {action.label}
                  </button>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <div
          ref={details}
          className={cn(
            "toast-detail relative -top-1.5 col-span-2 col-start-2 row-start-2 w-0 min-w-full",
            action ? "pe-2" : "pe-0",
          )}
        >
          <AnimatePresence initial={false}>
            {description ? (
              <ToastDetail
                key={description}
                text={description}
                reveal={revealDetail}
                from={Boolean(description) ? detailHeight : 0}
              />
            ) : null}
          </AnimatePresence>
        </div>

        <motion.div
          aria-hidden
          initial={false}
          animate={{ width: description ? CARD_WIDTH - (state ? 12 : 16) - (action ? 8 : 16) : 0 }}
          transition={MORPH}
          className="col-span-3 col-start-1 row-start-3"
        />
      </motion.div>
    </motion.div>
  )
}

function ToastStack({
  cards,
  onOpen,
  position,
}: {
  cards: StackCard[]
  onOpen: (open: boolean) => void
  position: ToastPosition
}) {
  const [pointing, setPointing] = useState(false)
  const [focused, setFocused] = useState(false)
  const [holding, setHolding] = useState(false)
  const [boxes, setBoxes] = useState<Record<string, { width: number; height: number }>>({})
  const measured = useRef(new Map<string, HTMLElement>())
  const root = useRef<HTMLDivElement>(null)

  const open = pointing || focused || holding
  const piled = cards.length > 1 && !open

  useEffect(() => onOpen(open), [onOpen, open])

  useEffect(() => {
    if (!holding) return
    const release = () => setHolding(false)
    const check = (event: PointerEvent) => {
      if (event.buttons === 0) release()
    }
    window.addEventListener("pointerup", release)
    window.addEventListener("pointercancel", release)
    window.addEventListener("pointermove", check)
    return () => {
      window.removeEventListener("pointerup", release)
      window.removeEventListener("pointercancel", release)
      window.removeEventListener("pointermove", check)
    }
  }, [holding])

  const at = useRef<{ x: number; y: number } | null>(null)
  const overCards = useCallback(
    () =>
      at.current !== null &&
      [...measured.current.values()].some((element) => {
        const box = element.getBoundingClientRect()
        return (
          at.current!.x >= box.left - REACH &&
          at.current!.x <= box.right + REACH &&
          at.current!.y >= box.top - REACH &&
          at.current!.y <= box.bottom + REACH
        )
      }),
    [],
  )

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      at.current = { x: event.clientX, y: event.clientY }
      setPointing(overCards())
    }
    const onLeave = () => {
      at.current = null
      setPointing(false)
    }
    window.addEventListener("pointermove", onMove)
    document.documentElement.addEventListener("pointerleave", onLeave)
    return () => {
      window.removeEventListener("pointermove", onMove)
      document.documentElement.removeEventListener("pointerleave", onLeave)
    }
  }, [overCards])

  useEffect(() => {
    if (!pointing) return
    let raf = requestAnimationFrame(function check() {
      if (!overCards()) {
        setPointing(false)
        return
      }
      raf = requestAnimationFrame(check)
    })
    return () => cancelAnimationFrame(raf)
  }, [pointing, overCards])

  useEffect(() => {
    if (!focused) return
    let raf = requestAnimationFrame(function check() {
      if (!root.current?.contains(document.activeElement)) {
        setFocused(false)
        return
      }
      raf = requestAnimationFrame(check)
    })
    return () => cancelAnimationFrame(raf)
  }, [focused])

  const measure = useCallback(() => {
    const next: Record<string, { width: number; height: number }> = {}
    for (const [id, element] of measured.current) {
      next[id] = { width: element.offsetWidth, height: element.offsetHeight }
    }
    setBoxes((current) =>
      Object.keys(next).length === Object.keys(current).length &&
      Object.entries(next).every(([id, box]) => current[id]?.width === box.width && current[id]?.height === box.height)
        ? current
        : next,
    )
  }, [])

  useLayoutEffect(measure, [cards, measure])

  const sizes = useRef<ResizeObserver | null>(null)
  useEffect(() => {
    const observer = new ResizeObserver(measure)
    for (const element of measured.current.values()) observer.observe(element)
    sizes.current = observer
    return () => observer.disconnect()
  }, [measure])

  const heights = cards.map((card) => boxes[card.id]?.height ?? LINE_HEIGHT)
  const [side, align] = position.split("-") as [ToastSide, ToastAlign]
  const edge: ToastEdge = align === "left" ? "start" : align === "right" ? "end" : align
  const fall = side === "top" ? 1 : -1

  return (
    <motion.div
      ref={root}
      aria-live="polite"
      onPointerDown={() => setHolding(true)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
      }}
      className={cn("pointer-events-none fixed inset-x-0 z-100", side === "top" ? "top-4" : "bottom-4")}
    >
      <AnimatePresence initial={false}>
        {cards.map((card, index) => {
          const slot = piled ? pileSlot(index) : fanSlot(index, heights)
          const drop =
            piled && index > 0
              ? Math.max(0, (heights[0] ?? LINE_HEIGHT) - (heights[index] ?? LINE_HEIGHT))
              : 0
          const y = (slot.y + drop) * fall
          const from = (slot.y + drop - 8) * fall
          return (
            <motion.div
              key={card.id}
              initial={{ opacity: 0, y: from, scale: slot.scale * 0.98 }}
              animate={{ opacity: slot.opacity, y, scale: slot.scale }}
              exit={{ opacity: 0, y: from, scale: slot.scale * 0.96, transition: EXIT }}
              transition={MORPH}
              className={cn(
                "absolute inset-x-0 flex px-4",
                side === "top" ? "top-0" : "bottom-0",
                JUSTIFY[edge],
              )}
              aria-hidden={slot.opacity === 0 || undefined}
            >
              <div
                ref={(element) => {
                  if (element) {
                    measured.current.set(card.id, element)
                    sizes.current?.observe(element)
                    return
                  }
                  const gone = measured.current.get(card.id)
                  if (gone) sizes.current?.unobserve(gone)
                  measured.current.delete(card.id)
                }}
              >
                {card.render(piled && index > 0)}
              </div>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </motion.div>
  )
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange)
  return () => document.removeEventListener("visibilitychange", onChange)
}

// В фоновой вкладке уведомления не исчезают: таймеры там идут рывками,
// поэтому время жизни «замораживается» до возврата на страницу.
function useDocumentHidden() {
  return useSyncExternalStore(
    subscribeVisibility,
    () => document.hidden,
    () => false,
  )
}

export function Toasts({ position = "top-center" }: { position?: ToastPosition }) {
  const [notes, setNotes] = useState<Note[]>([])
  const [reading, setReading] = useState(false)
  const hidden = useDocumentHidden()

  const paused = reading || hidden
  const clock = useRef<ToastClock>({ waits: new Map(), since: null })
  const issued = useRef<string | null>(null)

  useEffect(() => {
    clock.current.since = performance.now()

    const onToast = (event: Event) => {
      const note = (event as CustomEvent<Note>).detail
      issued.current = note.id
      setNotes((current) => upsertToast(current, note))
      tick(clock.current, performance.now())
      const delay = dismissDelay(
        note.state,
        note.action !== undefined,
        note.lifetime,
        note.description !== undefined,
      )
      if (delay === null) clock.current.waits.delete(note.id)
      else clock.current.waits.set(note.id, delay)
    }
    const onDismiss = (event: Event) => {
      const id = (event as CustomEvent<string>).detail
      clock.current.waits.delete(id)
      setNotes((current) => current.filter((note) => note.id !== id))
    }

    window.addEventListener(EVENT, onToast)
    window.addEventListener(DISMISS, onDismiss)
    return () => {
      window.removeEventListener(EVENT, onToast)
      window.removeEventListener(DISMISS, onDismiss)
    }
  }, [])

  useEffect(() => {
    tick(clock.current, performance.now())
    clock.current.since = paused ? null : performance.now()
  }, [paused])

  useEffect(() => {
    if (paused) return

    tick(clock.current, performance.now())
    const waits = [...clock.current.waits.values()]
    if (waits.length === 0) return

    const timer = window.setTimeout(
      () => {
        tick(clock.current, performance.now())
        const expired = new Set<string>()
        for (const [id, left] of clock.current.waits) {
          if (left <= 0) expired.add(id)
        }
        for (const id of expired) clock.current.waits.delete(id)
        setNotes((current) => current.filter((note) => !expired.has(note.id)))
      },
      Math.max(0, Math.min(...waits)),
    )
    return () => window.clearTimeout(timer)
  }, [notes, paused])

  return (
    <MotionConfig reducedMotion="user">
      <ToastStack
        position={position}
        onOpen={setReading}
        cards={notes.map((note) => {
          const drop = () => {
            clock.current.waits.delete(note.id)
            setNotes((current) => current.filter((item) => item.id !== note.id))
          }
          const act = () => {
            issued.current = null
            note.action?.run()
            if (issued.current !== note.id) drop()
          }
          return {
            id: note.id,
            render: (behind) => (
              <ToastPill
                state={note.state}
                message={note.message}
                description={note.description}
                action={note.action}
                onAction={act}
                onDismiss={drop}
                behind={behind}
              />
            ),
          }
        })}
      />
    </MotionConfig>
  )
}