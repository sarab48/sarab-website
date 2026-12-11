import mark from '../assets/brand/logo-mark.webp'
import word from '../assets/brand/logo-word.webp'
import lockup from '../assets/brand/logo-lockup.webp'

/*
  The SARAB logo — the owner's own gold-foil artwork, lifted off its silk card onto a
  transparent ground (tools · see docs/08). Never redrawn, never mirrored: the logo
  keeps its left-to-right order in every language.
*/
export function LogoInline({ className = '' }) {
  return (
    <span className={`logo-inline ${className}`} dir="ltr">
      <img className="logo-inline__mark" src={mark} alt="" width="300" height="114" decoding="async" />
      <img className="logo-inline__word" src={word} alt="SARAB" width="520" height="83" decoding="async" />
    </span>
  )
}

export function LogoLockup({ className = '' }) {
  return (
    <img
      className={`logo-lockup ${className}`}
      src={lockup}
      alt="SARAB · AI Photobooth"
      width="760"
      height="440"
      loading="lazy"
      decoding="async"
    />
  )
}

export function LogoMark({ className = '' }) {
  return <img className={`logo-mark ${className}`} src={mark} alt="" width="300" height="114" loading="lazy" decoding="async" />
}
