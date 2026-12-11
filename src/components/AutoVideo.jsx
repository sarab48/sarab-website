import { useEffect, useRef, useState } from 'react'
import { hit } from '../lib/analytics.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { PlayIcon } from './Icons.jsx'

/*
  A silent clip that plays only while it is on screen (and never downloads before that).
  Poster first, so nothing pops in. With motion reduced it waits for a tap instead.
*/
export default function AutoVideo({ clip, label, playLabel, className = '' }) {
  const ref = useRef(null)
  const counted = useRef(false)
  const [manual] = useState(prefersReducedMotion)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const v = ref.current
    if (!v || manual) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          v.play().then(() => {
            if (!counted.current) { counted.current = true; hit('reel', undefined, clip.id) }
          }).catch(() => {})
        } else v.pause()
      },
      { threshold: 0.35 },
    )
    io.observe(v)
    return () => io.disconnect()
  }, [manual, clip.id])

  const toggle = () => {
    const v = ref.current
    if (!v) return
    if (v.paused) v.play().catch(() => {})
    else v.pause()
  }

  return (
    <div className={`clip ${className}`}>
      <video
        ref={ref}
        src={clip.src}
        poster={clip.poster}
        muted
        loop
        playsInline
        preload="none"
        aria-label={label}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      {manual && !playing && (
        <button type="button" className="clip__play" onClick={toggle} aria-label={playLabel}>
          <PlayIcon />
        </button>
      )}
    </div>
  )
}
