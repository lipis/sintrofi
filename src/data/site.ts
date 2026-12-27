/** Everything here is public. The sources are in the Less is More docs. */
export const name = '+Τροφή';
export const latin = 'Sintrofi';

export const phone = '+302310540260';
export const phoneText = '2310 540 260';
/** The page for reservations, as on their Google Maps profile. */
export const booking = 'https://bit.ly/3YAlc3X';
export const instagram = 'https://www.instagram.com/sin_trofi/';
export const map =
  'https://www.google.com/maps/search/?api=1&query=Sintrofi%2C+Doxis+7%2C+Thessaloniki&query_place_id=ChIJpV6XO0Y5qBQRFwWWH6tJr8M';
export const michelin =
  'https://guide.michelin.com/en/central-macedonia/thessaloniki_1773462/restaurant/sintrofi';

/** The guest of the wine list. It leaves the page by itself after its last day. */
export const guest = {
  name: 'Habiba Wine',
  link: 'https://www.instagram.com/habiba.wine/',
  until: '2027-01-15',
};

/** Who wrote about the dishes, for the line under the list. */
export const press = [
  [
    'LiFO',
    'https://www.lifo.gr/tropos-zois/gefsi/giati-einai-toso-kalo-fagito-sti-thessaloniki-o-logos-einai-ayta-ta-4-estiatoria',
  ],
  [
    'News 24/7',
    'https://news247.gr/sunday-edition/gi-ayta-ta-tessera-estiatoria-milaei-oli-i-thessaloniki.9357266.html',
  ],
  [
    'Athens Voice',
    'https://www.athensvoice.gr/life/geusi/resto/836353/estiatorio-trofi-sta-ladadika-sti-thessaloniki/',
  ],
  ['FlagInLife', 'https://flaginlife.gr/syn-trofi-estiatorio-sta-ladadika/'],
  ['MICHELIN Guide', michelin],
];

/**
 * The names on the map, which is to scale: one unit is about 18 meters. `at` is
 * in the units of the figure, and `turn` in degrees. A name is centered there,
 * or starts there.
 */
export const streets: {
  name: Street;
  at: [number, number];
  turn?: number;
  starts?: boolean;
}[] = [
  { name: 'waterfront', at: [-1.5, 3.25], turn: 42 },
  { name: 'tsimiski', at: [5.05, -6.7], turn: 36 },
  { name: 'dragoumi', at: [7.55, 4.85], turn: -55 },
  { name: 'katouni', at: [1.55, 2.9], turn: 42 },
  { name: 'eleftherias', at: [7.7, 8.6] },
  { name: 'illusions', at: [-0.3, -4], starts: true },
  { name: 'here', at: [0.75, -1.35], starts: true },
  { name: 'port', at: [-5, 5.4] },
];
export type Street =
  | 'waterfront'
  | 'tsimiski'
  | 'dragoumi'
  | 'katouni'
  | 'eleftherias'
  | 'illusions'
  | 'here'
  | 'port';

/** Their own domain. Until there is one, search engines stay out. */
export const domain: string = '';
