import { WAIT_BANDS } from '../shared/board.ts'
import type { Band } from '../shared/queue.ts'

type Child = Node | string | null | undefined | false

interface Props {
  className?: string
  attrs?: Record<string, string | boolean>
  /** Plain text for the element. It becomes a text node, never markup. */
  text?: string
  onClick?: () => void
}

function append(parent: Node, child: Child): void {
  if (child === null || child === undefined || child === false) return
  parent.appendChild(
    typeof child === 'string' ? document.createTextNode(child) : child,
  )
}

/** Builds one element. Everything a feed sends goes in as text nodes, so none of it can be parsed as markup. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props | null = null,
  ...children: readonly Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (props?.className) node.className = props.className
  for (const [name, value] of Object.entries(props?.attrs ?? {})) {
    if (value !== false)
      node.setAttribute(name, value === true ? '' : String(value))
  }
  if (props?.text !== undefined) node.textContent = props.text
  for (const child of children) append(node, child)
  if (props?.onClick) {
    const onClick = (): void => props.onClick?.()
    node.addEventListener('click', onClick)
  }
  return node
}

/**
 * Replaces a region's content only when its key changes, and says whether it did.
 * An unchanged region keeps its nodes, so focus inside it is not lost and screen readers are
 * not told the same thing twice.
 */
export function paint(
  region: Element,
  key: string,
  ...nodes: readonly Child[]
): boolean {
  if (region.getAttribute('data-key') === key) return false
  region.setAttribute('data-key', key)
  region.replaceChildren()
  for (const node of nodes) append(region, node)
  return true
}

/**
 * Sets `--fit` on a status sticker whose band's word is wider than its line, so that the word sits on one
 * line whatever face the device has. A word that fits is left at its full size. The long words are left
 * alone: their rule keeps them smaller and lets them wrap, so they are never measured.
 */
export function fitStatus(sticker: HTMLElement | null): void {
  if (sticker === null || !WAIT_BANDS.has(sticker.dataset.band as Band)) return
  const word = sticker.querySelector<HTMLElement>('.status-word')
  if (word === null || word.parentElement === null) return
  const box = word.parentElement
  // A sticker is stamped in at a scale, and an engine may scale a line of text and its box alike or not.
  // Measured mid-stamp the word came out a little too wide, so the scale is set aside while it is measured.
  sticker.style.setProperty('transform', 'none', 'important')
  sticker.style.removeProperty('--fit')
  // Measured on one line, the word's text is the need. Pushed far past its line, the box it sits in is
  // exactly the room, where a word that fits would make the box as narrow as itself.
  word.style.whiteSpace = 'nowrap'
  word.style.paddingRight = '1000px'
  // Half a pixel is left spare, so no rounding on the device puts the word on a second line.
  const room = box.getBoundingClientRect().width - 0.5
  word.style.paddingRight = ''
  const text = document.createRange()
  const need = (): number => {
    text.selectNodeContents(word)
    return text.getBoundingClientRect().width
  }
  let size = parseFloat(getComputedStyle(word).fontSize)
  // A word's width is close to proportional to its size, so the first pass does nearly all of it. Each
  // pass looks at what the last one set, which also settles a letter-spacing that does not scale.
  for (let wanted = need(), pass = 0; wanted > room && pass < 8; pass++) {
    size *= room / wanted
    sticker.style.setProperty('--fit', `${size}px`)
    wanted = need()
  }
  word.style.whiteSpace = ''
  sticker.style.removeProperty('transform')
}

const SVG = 'http://www.w3.org/2000/svg'
const ICON_PATHS: Record<Band, readonly string[]> = {
  normal: ['M4.5 12.5l5 5 10-11'],
  busy: ['M12 4 21.5 20h-19z'],
  'very-busy': [
    'M8 3h8l5 5v8l-5 5H8l-5-5V8z',
    'M8.5 8.5l7 7',
    'M15.5 8.5l-7 7',
  ],
  maintenance: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M7.5 12h9'],
  'non-service': ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M5.8 5.8l12.4 12.4'],
  unavailable: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    'M9.8 9.6a2.3 2.3 0 1 1 3.3 2.1c-.7.3-1.1.9-1.1 1.7',
    'M12 16.4v.2',
  ],
}

/** A shape for each band, so the meaning does not depend on colour. */
export function icon(band: Band): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('stroke-dasharray', band === 'unavailable' ? '3 2' : 'none')
  for (const d of ICON_PATHS[band]) {
    const path = document.createElementNS(SVG, 'path')
    path.setAttribute('d', d)
    svg.appendChild(path)
  }
  return svg
}
