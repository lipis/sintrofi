import type { Light } from './metal';

/** The sun on the wall, the wall in the shade, or the lights of the sign. */
export type Mode = 'sun' | 'shade' | 'night';

const place = { lat: 40.635, long: 22.936 };
/** The wall looks a little west of south, so the sun is on it from midday on. */
const facing = 205;
const rad = Math.PI / 180;

/** Where the sun of Thessaloniki is, in radians. Good to about a degree. */
function sun(date: Date) {
  const day = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 864e5;
  const year = ((day - 0.5) / 365.25) * 2 * Math.PI;
  const tilt =
    0.006918 -
    0.399912 * Math.cos(year) +
    0.070257 * Math.sin(year) -
    0.006758 * Math.cos(2 * year) +
    0.000907 * Math.sin(2 * year);
  // Minutes that the sun is ahead of the clock.
  const ahead =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(year) -
      0.032077 * Math.sin(year) -
      0.014615 * Math.cos(2 * year) -
      0.040849 * Math.sin(2 * year));
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes() + ahead;
  const hour = (minutes / 4 + place.long - 180) * rad;
  const lat = place.lat * rad;
  const height = Math.asin(
    Math.sin(lat) * Math.sin(tilt) +
      Math.cos(lat) * Math.cos(tilt) * Math.cos(hour),
  );
  const side =
    Math.PI +
    Math.atan2(
      Math.sin(hour),
      Math.cos(hour) * Math.sin(lat) - Math.tan(tilt) * Math.cos(lat),
    );
  return { height, side };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = <T extends number[]>(a: T, b: T, t: number) =>
  a.map((x, i) => mix(x, b[i], t)) as T;
const steep = 1.5;

export interface Wall {
  mode: Mode;
  /** The color of the concrete. */
  color: string;
  light: Light;
}

const night: Wall = {
  mode: 'night',
  color: 'rgb(45 40 36)',
  light: {
    to: [0.24, -0.72, 0.65],
    size: 0.13,
    color: [0.72, 0.6, 0.47],
    sky: [0.25, 0.26, 0.31],
    shadow: [0.3, 0],
    glow: [2.4, 1.45, 0.78],
  },
};
const shade: Wall = {
  mode: 'shade',
  color: 'rgb(98 90 83)',
  light: {
    to: [-0.25, -0.7, 0.66],
    size: 0.5,
    color: [0.62, 0.64, 0.68],
    sky: [0.76, 0.79, 0.84],
    shadow: [0.46, 0.34],
    glow: [0, 0, 0],
  },
};

/** The light at a moment, or the one that the visitor asked for. */
export function wall(date: Date, ask?: Mode): Wall {
  if (ask === 'night') return night;
  let { height, side } = sun(date);
  // At night, the sun that the visitor asks for is the one of the afternoon.
  if (ask === 'sun') [height, side] = [32 * rad, 238 * rad];
  const turn = side - facing * rad;
  const out = Math.cos(height) * Math.cos(turn);
  if (height < -1 * rad) return night;
  if (height < 3 * rad || out < 0.2) return shade;

  let x = (-Math.cos(height) * Math.sin(turn)) / out;
  let y = -Math.sin(height) / out;
  // Close to the wall, the shadows would never end.
  const long = Math.hypot(x, y);
  if (long > steep) [x, y] = [(x / long) * steep, (y / long) * steep];
  const z = 1 / Math.hypot(x, y, 1);
  const low = Math.min(Math.max((20 * rad - height) / (15 * rad), 0), 1);
  return {
    mode: 'sun',
    color: `rgb(${blend([110, 100, 91], [109, 92, 77], low).map(Math.round).join(' ')})`,
    light: {
      to: [x * z, y * z, z],
      size: mix(0.03, 0.055, low),
      color: blend([1.25, 1.14, 0.98], [1.32, 1, 0.7], low),
      sky: blend([0.62, 0.67, 0.76], [0.5, 0.54, 0.66], low),
      shadow: [0.62, 0.34],
      glow: [0, 0, 0],
    },
  };
}
