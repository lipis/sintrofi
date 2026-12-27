/** Takes the pieces from one place of the page to the next, as it scrolls. */
import picture from '../assets/wall.webp';
import { layout, lengths, width, type Name } from '../data/figures';
import { wall, type Mode } from './light';
import { deep, gap, metal, type Piece } from './metal';

const root = document.documentElement;
const canvas = document.querySelector<HTMLCanvasElement>('#metal')!;
const slots = [...document.querySelectorAll<HTMLElement>('.slot')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** How long a piece flies, and how much later it leaves than the last one. */
const flight = 900;
const later = 24;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const nameOf = (slot: HTMLElement) => slot.dataset.figure as Name;

let art: ReturnType<typeof metal>;
try {
  art = metal(canvas, lengths);
} catch (error) {
  console.warn(error);
}

let ask: Mode | undefined;
let now = wall(new Date());

/** The part of the page that the canvas covers. */
const view = { top: 0, width: 0, height: 0 };
/** What the pieces are, or what they are about to become. */
let slot = slots[0];
let name = nameOf(slot);
let unit = 20;
/** In the pixels of the page. */
let pieces: Piece[] = [];
let from: Piece[] = [];
let to: Piece[] = [];
let start = 0;
let moving = false;
/** The shadows are drawn again only when they change. */
let stale = true;
let waiting = 0;
const look = { x: 0, y: 0, toX: 0, toY: 0 };

const wake = () => {
  waiting ||= requestAnimationFrame(frame);
};

/** Where the pieces are when they rest. */
function rest(): Piece[] {
  const box = slot.getBoundingClientRect();
  unit = box.width / width;
  const x = box.left + scrollX + box.width / 2;
  const y = box.top + scrollY + box.height / 2;
  return layout(name).spots.map((spot, i) => ({
    x: x + spot.x * unit,
    y: y + spot.y * unit,
    // Not all at the same height, or they would flicker where they cross.
    z: (gap + deep / 2 + i * 0.003) * unit,
    angle: spot.angle,
    roll: 0,
    flip: 0,
  }));
}

/** They cover the drawing on the wall, so it goes away until they leave. */
function land() {
  slot.classList.toggle('full', name === nameOf(slot));
}

/** Puts the pieces in their places at once. */
function put() {
  pieces = rest();
  moving = false;
  stale = true;
  land();
  wake();
}

/** Lets them fly there. */
function send(next: HTMLElement) {
  slot.classList.remove('full');
  slot = next;
  name = nameOf(next);
  if (calm.matches) return put();
  from = pieces.map((piece) => ({ ...piece }));
  // The metal looks the same after half a turn, so take the short way.
  const half = (x: number) => Math.round(x / Math.PI) * Math.PI;
  to = rest().map((piece, i) => ({
    ...piece,
    angle: piece.angle + half(from[i].angle - piece.angle),
    roll: half(from[i].roll) + (i % 2 ? Math.PI : -Math.PI),
    flip: half(from[i].flip) + (i % 3 ? 0 : Math.PI),
  }));
  start = performance.now();
  moving = true;
  wake();
}

/** The page has changed around them. */
function follow() {
  if (!moving) return put();
  rest().forEach(({ x, y, z }, i) => Object.assign(to[i], { x, y, z }));
}

function fly(time: number) {
  moving = false;
  pieces.forEach((piece, i) => {
    const [a, b] = [from[i], to[i]];
    const t = clamp((time - start - i * later) / flight);
    if (t < 1) moving = true;
    // Most of the time in the air, and then a small bounce on the wall.
    const air = clamp(t / 0.86);
    const bounce = clamp((t - 0.86) / 0.14);
    const e = air < 0.5 ? 4 * air ** 3 : 1 - (2 - 2 * air) ** 3 / 2;
    const far = Math.hypot(b.x - a.x, b.y - a.y) / unit;
    piece.x = mix(a.x, b.x, e);
    piece.y = mix(a.y, b.y, e);
    piece.z =
      mix(a.z, b.z, e) +
      unit * (2.5 + Math.min(far / 5, 5)) * 4 * air * (1 - air) +
      unit * 0.5 * 4 * bounce * (1 - bounce);
    for (const key of ['angle', 'roll', 'flip'] as const)
      piece[key] = mix(a[key], b[key], e);
  });
}

/** Keeps the canvas over what is on the screen. */
function cover() {
  const end = scrollY + innerHeight;
  if (scrollY >= view.top - 1 && end <= view.top + view.height + 1) return;
  const last = Math.max(root.scrollHeight - view.height, 0);
  const spare = (view.height - innerHeight) / 2;
  view.top = Math.round(clamp(scrollY - spare, 0, last));
  canvas.style.top = `${view.top}px`;
  stale = true;
}

function frame(time: number) {
  waiting = 0;
  if (!art) return;
  if (moving) {
    fly(time);
    stale = true;
    if (!moving) land();
  }
  look.x = mix(look.x, look.toX, 0.12);
  look.y = mix(look.y, look.toY, 0.12);
  const looking = Math.hypot(look.toX - look.x, look.toY - look.y) > 0.5;
  cover();
  art.draw(
    {
      pieces: pieces.map((piece) => ({ ...piece, y: piece.y - view.top })),
      unit,
      light: now.light,
      eye: [
        view.width / 2 + look.x,
        scrollY - view.top + innerHeight / 2 + look.y,
        1100,
      ],
      top: view.top,
    },
    stale,
  );
  stale = false;
  if (moving || looking) wake();
}

/** The place where the pieces should be: the one nearest to the eyes. */
function nearest() {
  const away = (slot: HTMLElement) => {
    const { top, height } = slot.getBoundingClientRect();
    return Math.abs(top + height / 2 - innerHeight * 0.4);
  };
  return slots.reduce((a, b) => (away(b) < away(a) ? b : a));
}

function measure() {
  if (!art) return;
  const wide = root.clientWidth;
  const high = Math.round(innerHeight * 1.5);
  // The bars of a phone's browser come and go. That's not a new size.
  if (wide !== view.width || Math.abs(high - view.height) > 180) {
    Object.assign(view, { top: -1e6, width: wide, height: high });
    canvas.style.height = `${high}px`;
    const most = Math.sqrt(5e6 / (wide * high));
    art.resize(wide, high, Math.min(devicePixelRatio, 2, Math.max(most, 1)));
  }
  follow();
}

function shine() {
  now = wall(new Date(), ask);
  const [x, y, z] = now.light.to;
  root.dataset.light = now.mode;
  root.style.setProperty('--wall', now.color);
  root.style.setProperty('--sx', (-x / z).toFixed(3));
  root.style.setProperty('--sy', (-y / z).toFixed(3));
  document.querySelector<HTMLMetaElement>('[name=theme-color]')!.content =
    now.color;
  stale = true;
  wake();
}

/** Shows another figure: first its drawing on the wall, then the metal. */
export function show(slot: HTMLElement, name: Name) {
  slot.dataset.figure = name;
  for (const drawing of slot.querySelectorAll<SVGElement>('[data-drawing]'))
    drawing.toggleAttribute('hidden', drawing.dataset.drawing !== name);
  if (art) send(slot);
}

/** Changes the light by hand, and then back to the one outside. */
export function lights() {
  const outside = wall(new Date()).mode;
  ask = ask ? undefined : outside === 'night' ? 'sun' : 'night';
  shine();
}

root.classList.toggle('metal', !!art);
shine();
setInterval(() => ask || shine(), 60_000);

if (art) {
  const image = new Image();
  image.src = picture.src;
  image.decode().then(() => {
    art?.paint(image);
    stale = true;
    wake();
  });

  slot = nearest();
  // At the top, first they are in order, as they came, and then the sign.
  const intro = slot === slots[0] && !calm.matches;
  name = intro ? 'sorted' : nameOf(slot);
  measure();
  if (intro) setTimeout(() => slot === slots[0] && !moving && send(slot), 500);

  addEventListener(
    'scroll',
    () => {
      const next = nearest();
      if (next === slot) wake();
      else send(next);
    },
    { passive: true },
  );
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(document.body);
  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || calm.matches) return;
    look.toX = (event.clientX - innerWidth / 2) * 0.5;
    look.toY = (event.clientY - innerHeight / 2) * 0.5;
    wake();
  });
  canvas.addEventListener('webglcontextlost', () => {
    art = undefined;
    root.classList.remove('metal');
  });
}
