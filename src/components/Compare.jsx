import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { clamp } from '../lib/motion.js'

/*
  The centrepiece mechanic: one photo, two worlds. The guest stays exactly where they
  stood — a gold hairline sweeps across and the hall behind them becomes the studio scene.
  `--p` (0…1) is how much of the frame already shows the AFTER. It grows from the
  reading-start edge, so the sweep mirrors itself in Arabic/Hebrew.

  Works with drag (mouse / finger), keyboard (arrow keys on the handle) and from outside
  through the ref: set(p) / get().  Vertical swipes still scroll the page: a touch only
  takes hold once it has clearly moved sideways.
*/
const Compare = forwardRef(function Compare(
  { pair, sizes = '(max-width: 720px) 80vw, 520px', initial = 0.5, eager = false, labels, sliderLabel, onGrab, onChange, className = '' },
  ref,
) {
  const root = useRef(null)
  const knob = useRef(null)
  const p = useRef(initial)
  const drag = useRef(null)

  const set = (v, fromUser = false) => {
    p.current = clamp(v)
    root.current?.style.setProperty('--p', p.current.toFixed(4))
    knob.current?.setAttribute('aria-valuenow', String(Math.round(p.current * 100)))
    if (fromUser) onChange?.(p.current)
  }

  useImperativeHandle(ref, () => ({ set: (v) => set(v), get: () => p.current, el: () => root.current }), [])
  useEffect(() => { set(p.current) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const rtl = () => document.documentElement.dir === 'rtl'
  const at = (e) => {
    const r = root.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    return rtl() ? 1 - x : x
  }

  const onPointerDown = (e) => {
    if (e.button > 0) return
    const touch = e.pointerType === 'touch'
    drag.current = { id: e.pointerId, x: e.clientX, armed: !touch }
    if (!touch) {
      root.current.setPointerCapture?.(e.pointerId)
      onGrab?.()
      set(at(e), true)
    }
  }
  const onPointerMove = (e) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    if (!d.armed) {
      if (Math.abs(e.clientX - d.x) < 8) return
      d.armed = true
      root.current.setPointerCapture?.(e.pointerId)
      onGrab?.()
    }
    set(at(e), true)
  }
  const end = (e) => {
    if (drag.current?.id === e.pointerId) drag.current = null
  }

  const onKeyDown = (e) => {
    const fwd = rtl() ? 'ArrowLeft' : 'ArrowRight'
    const back = rtl() ? 'ArrowRight' : 'ArrowLeft'
    let v = null
    if (e.key === fwd) v = p.current + 0.06
    else if (e.key === back) v = p.current - 0.06
    else if (e.key === 'Home') v = 0
    else if (e.key === 'End') v = 1
    if (v == null) return
    e.preventDefault()
    onGrab?.()
    set(v, true)
  }

  const load = eager ? { loading: 'eager', fetchpriority: 'high' } : { loading: 'lazy' }
  const srcset = (lg, sm) => `${sm} 640w, ${lg} 1080w`

  return (
    <div
      ref={root}
      className={`cmp ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <img className="cmp__img cmp__before" src={pair.before} srcSet={srcset(pair.before, pair.beforeSm)} sizes={sizes}
        alt={labels?.beforeAlt || ''} width="1080" height="1620" draggable="false" decoding="async" {...load} />
      <img className="cmp__img cmp__after" src={pair.after} srcSet={srcset(pair.after, pair.afterSm)} sizes={sizes}
        alt={labels?.afterAlt || ''} width="1080" height="1620" draggable="false" decoding="async" {...load} />
      {labels && (
        <>
          <span className="cmp__tag cmp__tag--after" aria-hidden="true">{labels.after}</span>
          <span className="cmp__tag cmp__tag--before" aria-hidden="true">{labels.before}</span>
        </>
      )}
      <span className="cmp__line" aria-hidden="true" />
      <button
        ref={knob}
        type="button"
        className="cmp__knob"
        role="slider"
        aria-label={sliderLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(initial * 100)}
        onKeyDown={onKeyDown}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 7 4.5 12 9 17M15 7l4.500 5-4.500 5" />
        </svg>
      </button>
    </div>
  )
})

export default Compare
