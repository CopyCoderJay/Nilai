const PATHS = {
  today: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', chat: 'M4 5h16v11H9l-5 4V5Z', level: 'm6 12 6-6 6 6M6 19l6-6 6 6',
  plan: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', timer: 'M12 8v5l3 2M9 2h6M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z',
  workout: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12', book: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2Zm0 0v14', done: 'm5 12 5 5 9-10'
};
/** Always beside a word, so it is hidden from screen readers. */
export const Icon = ({ name }: { name: keyof typeof PATHS }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>;
