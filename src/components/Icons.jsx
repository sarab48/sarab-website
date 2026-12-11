// Small inline icons — thin strokes, inherit colour. Decorative unless a title is passed.
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }

export function WhatsAppIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
      <path d="M12.04 2.5a9.42 9.42 0 0 0-8.1 14.26L2.6 21.5l4.86-1.28a9.42 9.42 0 1 0 4.58-17.72zm0 1.7a7.72 7.72 0 1 1-3.93 14.37l-.28-.17-2.88.76.77-2.8-.19-.3A7.72 7.72 0 0 1 12.04 4.2zm-3.2 3.63c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.23.9 2.42 1.03 2.6.12.16 1.74 2.78 4.3 3.79 2.12.83 2.56.67 3.02.63.46-.05 1.49-.61 1.7-1.2.2-.58.2-1.08.14-1.19-.06-.1-.23-.16-.48-.29-.25-.12-1.49-.73-1.72-.82-.23-.08-.4-.12-.56.13-.17.25-.65.82-.8.98-.14.17-.29.19-.54.07-.25-.13-1.06-.4-2.02-1.25a7.6 7.6 0 0 1-1.4-1.74c-.14-.25-.01-.38.11-.5.11-.12.25-.3.37-.44.13-.15.17-.25.25-.42.09-.17.05-.31-.02-.44-.06-.12-.55-1.36-.77-1.86-.2-.47-.4-.41-.56-.42l-.5-.04z" />
    </svg>
  )
}

export function InstagramIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" {...base}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.3" cy="6.7" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  )
}

// Arrow that points "forward" in the reading direction (CSS flips it in RTL).
export function ArrowIcon({ className }) {
  return (
    <svg className={`icon-arrow ${className || ''}`} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" {...base}>
      <path d="M4 12h15M13.5 6.5 19 12l-5.5 5.5" />
    </svg>
  )
}

export function PlusIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" {...base}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

export function CheckIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" {...base}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  )
}

export function CloseIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" {...base}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

export function ShareIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" {...base}>
      <path d="M12 15V4M8 7.500 12 3.500l4 4M5.500 12v6.500a1.500 1.500 0 0 0 1.500 1.500h10a1.500 1.500 0 0 0 1.500-1.500V12" />
    </svg>
  )
}

export function PlayIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">
      <path d="M8 5.5v13l11-6.5-11-6.5z" />
    </svg>
  )
}

// The four-point star from the brand's confirmation card, between two hairlines.
export function Ornament({ className }) {
  return (
    <span className={`ornament ${className || ''}`} aria-hidden="true">
      <i />
      <svg viewBox="0 0 16 16" width="11" height="11" fill="currentColor">
        <path d="M8 0c.5 4.4 3.6 7.5 8 8-4.4.5-7.5 3.600-8 8-.5-4.400-3.600-7.500-8-8 4.400-.5 7.500-3.600 8-8z" />
      </svg>
      <i />
    </span>
  )
}

export function Star({ className }) {
  return (
    <svg className={className} viewBox="0 0 16 16" width="9" height="9" fill="currentColor" aria-hidden="true">
      <path d="M8 0c.5 4.4 3.6 7.5 8 8-4.4.5-7.5 3.600-8 8-.5-4.400-3.600-7.500-8-8 4.400-.5 7.500-3.600 8-8z" />
    </svg>
  )
}
