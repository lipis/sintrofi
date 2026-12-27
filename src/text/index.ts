import type { Name } from '../data/figures';
import type { Street } from '../data/site';
import el from './el';
import en from './en';

export interface Text {
  language: string;
  flag: string;
  languages: string;
  title: string;
  description: string;
  /** Next to the time in Thessaloniki. */
  here: string;
  light: string;
  lead: string;
  game: string;
  play: string;
  pieces: string;
  /** What the pieces are at each moment. */
  figures: Record<Name, string>;
  book: string;
  michelin: string;
  waste: { title: string; text: string };
  menu: {
    title: string;
    text: string;
    missed: string;
    dishes: [dish: string, when: string][];
    today: string;
    /** The names of who wrote about them go in place of {press}. */
    press: string;
  };
  room: {
    title: string;
    text: string;
    less: string;
    more: string;
    /** For one, two, three and four people. */
    company: { name: string; text: string }[];
    you: string;
    /** For four, when no pieces are left. The number goes in place of {phone}. */
    full: string;
  };
  wine: {
    title: string;
    text: string;
    /** Links to the guest in place of {guest}. */
    guest: string;
  };
  visit: {
    title: string;
    text: string;
    hours: [days: string, time: string][];
    good: string[];
    map: string;
    streets: Record<Street, string>;
  };
  end: { title: string; text: string };
  draft: string;
  /** Lipis goes in place of {lipis}. */
  made: string;
}

export const languages: Record<string, Text> = { el, en };
