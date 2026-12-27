import type { Name } from '../data/figures';
import { lights, show } from './wall';

const find = <T extends HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;

// The time in Thessaloniki, on the button that changes the light.
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Athens',
  hour: '2-digit',
  minute: '2-digit',
});
const tick = () => {
  find('#time').textContent = clock.format(new Date());
};
tick();
setInterval(tick, 5000);
find('#light').addEventListener('click', lights);

const play = find('#play');
const toys: [Name, string][] = JSON.parse(play.dataset.names!);
let toy = 0;
play.addEventListener('click', () => {
  toy = (toy + 1) % toys.length;
  const [name, text] = toys[toy];
  find('#made').textContent = text;
  show(find('#sign'), name);
});

const tables: Name[] = ['one', 'two', 'three', 'four'];
const less = find<HTMLButtonElement>('#less');
const more = find<HTMLButtonElement>('#more');
let people = 1;
function seat(change: number) {
  people += change;
  less.disabled = people === 1;
  more.disabled = people === tables.length;
  for (const text of document.querySelectorAll<HTMLElement>('[data-people]'))
    text.hidden = Number(text.dataset.people) !== people;
  if (change) show(find('#table'), tables[people - 1]);
}
seat(0);
less.addEventListener('click', () => seat(-1));
more.addEventListener('click', () => seat(1));

// The guests leave the page after their last day in Thessaloniki.
const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Athens',
}).format(new Date());
for (const guest of document.querySelectorAll<HTMLElement>('[data-until]'))
  guest.hidden = today > guest.dataset.until!;
