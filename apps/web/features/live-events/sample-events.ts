import type { LiveEvent } from './types';

/** Invented events, for showing the design until a data provider is connected. */
export const SAMPLE_EVENTS: LiveEvent[] = [
  {
    id: 'harbour-northgate',
    sport: 'Football',
    competition: 'Sample League',
    status: 'live',
    clock: '67 min',
    home: { name: 'Harbour City', score: 2, price: '1.45' },
    away: { name: 'Northgate', score: 1, price: '6.50' },
    market: 'suspended',
    timeline: [
      { at: '64 min', text: 'Goal. Harbour City lead 2–1.' },
      { at: '41 min', text: 'Goal. Northgate level at 1–1.' },
      { at: '12 min', text: 'Goal. Harbour City lead 1–0.' },
    ],
  },
  {
    id: 'ember-static',
    sport: 'CS2',
    competition: 'Sample Invitational',
    status: 'live',
    clock: 'Map 2, round 19',
    home: { name: 'Ember', score: 1, price: '1.90' },
    away: { name: 'Static', score: 0, price: '1.90' },
    market: 'open',
    timeline: [
      { at: 'Map 2', text: 'Static lead 10–8.' },
      { at: 'Map 1', text: 'Ember win 13–9.' },
    ],
  },
  {
    id: 'rivermen-summit',
    sport: 'Basketball',
    competition: 'Sample Cup',
    status: 'upcoming',
    clock: 'Today, 20:00',
    home: { name: 'Rivermen', score: null, price: '2.10' },
    away: { name: 'Summit', score: null, price: '1.75' },
    market: 'open',
    timeline: [],
  },
  {
    id: 'okoro-lindqvist',
    sport: 'Tennis',
    competition: 'Sample Open',
    status: 'finished',
    clock: 'Final',
    home: { name: 'Okoro', score: 2, price: '2.40' },
    away: { name: 'Lindqvist', score: 1, price: '1.55' },
    market: 'closed',
    timeline: [
      { at: 'Set 3', text: 'Okoro win 7–5.' },
      { at: 'Set 2', text: 'Lindqvist win 6–3.' },
      { at: 'Set 1', text: 'Okoro win 6–4.' },
    ],
  },
];
