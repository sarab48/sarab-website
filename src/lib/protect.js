/*
  Makes saving a photo or clip from the page inconvenient (owner's request, 2026-12-08):
  no "Save image" menu on right-click / long-press, no dragging a picture out of the page.
  The matching CSS (base.css: img, video) covers the iPhone long-press sheet, which fires
  no event we could cancel.

  This is a deterrent, not a lock — a screenshot still works, and the files stay web-size
  copies. Text, links and form fields keep their normal menu.
*/
const MEDIA = 'img, video, .cmp, .lightbox__frame'

function overMedia(e) {
  if (e.target instanceof Element && e.target.closest(MEDIA)) return true
  // a label, handle or play button lying on top of the picture
  if (typeof e.clientX !== 'number' || !document.elementsFromPoint) return false
  return document.elementsFromPoint(e.clientX, e.clientY).some((el) => el.matches(MEDIA))
}

export function initProtect() {
  document.addEventListener('contextmenu', (e) => { if (overMedia(e)) e.preventDefault() })
  document.addEventListener('dragstart', (e) => {
    if (e.target instanceof Element && e.target.closest('img, video')) e.preventDefault()
  })
}
