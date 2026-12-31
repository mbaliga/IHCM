// Line drawings for the kinds of request, drawn for this app. One ink line, one flat fill, hard corners.
import { T, svg } from './kit.js';

const FILL = '#9cc9f5';
const DRAW = {
  attendance: (ink) => `<path d="M14 22L76 16L80 74L20 80Z" fill="none" stroke="${ink}" stroke-width="2.4"/><path d="M15 34L77 28" stroke="${ink}" stroke-width="2.4"/><path d="M52 40L70 46L68 62L52 72L40 58Z" fill="${FILL}" stroke="${ink}" stroke-width="2"/><path d="M54 48V57H62" fill="none" stroke="${ink}" stroke-width="2.4"/><path d="M28 46L40 45M29 54L36 53.4" stroke="${ink}" stroke-width="2.4"/>`,
  leave: (ink) => `<path d="M16 66L36 40L52 46L40 72Z" fill="${FILL}" stroke="${ink}" stroke-width="2.4"/><path d="M36 40L42 18M42 18C56 12 70 18 74 30L42 18M42 18C32 14 22 18 18 28L42 18" fill="none" stroke="${ink}" stroke-width="2.4"/><path d="M10 80H82M40 72L48 80M24 76L20 80" stroke="${ink}" stroke-width="2.4"/><path d="M68 52L78 56L74 66L64 62Z" fill="none" stroke="${ink}" stroke-width="2"/>`,
  holiday: (ink) => `<path d="M24 12V82" stroke="${ink}" stroke-width="2.6"/><path d="M24 16L74 22L62 34L74 48L24 44Z" fill="${FILL}" stroke="${ink}" stroke-width="2.4"/><path d="M16 82H44" stroke="${ink}" stroke-width="2.6"/><path d="M60 62L66 68M74 60L70 66M56 74L64 74M76 72L72 78" stroke="${ink}" stroke-width="2.4"/>`,
  overtime: (ink) => `<path d="M46 14L74 24L80 52L62 76L32 78L14 58L16 30Z" fill="none" stroke="${ink}" stroke-width="2.4"/><path d="M46 28V48L62 56" fill="none" stroke="${ink}" stroke-width="3"/><path d="M64 10C80 10 88 24 82 36C80 24 74 18 64 10Z" fill="${FILL}" stroke="${ink}" stroke-width="2"/>`,
  encash: (ink) => `<path d="M14 40L60 34L64 70L18 76Z" fill="${FILL}" stroke="${ink}" stroke-width="2.4"/><path d="M22 32L68 26L72 62L64 63" fill="none" stroke="${ink}" stroke-width="2.4"/><path d="M34 50L46 49L40 58L48 57M38 48L38 64" fill="none" stroke="${ink}" stroke-width="2"/><path d="M66 18L80 10M80 10L70 10M80 10L78 20" fill="none" stroke="${ink}" stroke-width="2.4"/>`,
};
export const art = (name, size = 92) => svg(size, size, `<g transform="scale(${size / 92})">${DRAW[name](T.ink)}</g>`);
