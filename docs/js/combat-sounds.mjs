import { noteFrequency } from './audio-synth.mjs';

const band = (from, to) => ({ type: 'bandpass', from, to });
const low = (from, to) => ({ type: 'lowpass', from, to });

export const weaponSounds = {
  plasma: {
    launch: [
      { from: 142, to: 920, wave: 'triangle', duration: .086, attack: .062, level: .24 },
      { from: 283, to: 1690, duration: .088, attack: .06, level: .10 },
      { delay: .076, from: 730, to: 138, wave: 'sawtooth', filter: low(2600, 670), duration: .155, level: .25 },
      { delay: .088, wave: 'noise', filter: band(3100, 880), duration: .186, level: .22 },
    ],
    hit: [
      { from: 194, to: 51, duration: .196, level: .31 },
      { wave: 'noise', filter: band(4200, 620), duration: .216, level: .32 },
      { delay: .024, from: 1260, to: 477, wave: 'triangle', duration: .21, level: .11 },
    ],
    miss: [
      { from: 870, to: 242, duration: .14, level: .10, attack: .024 },
      { wave: 'noise', filter: band(2940, 790), duration: .165, level: .17, attack: .023 },
    ],
  },
  laser: {
    launch: [
      { wave: 'noise', filter: band(6100, 1050), duration: .16, attack: .018, level: .31 },
      { from: 1720, to: 318, wave: 'triangle', duration: .139, attack: .012, level: .20 },
      { delay: .021, from: 2710, to: 851, duration: .115, level: .087 },
    ],
    hit: [
      { wave: 'noise', filter: band(6200, 2850), duration: .071, level: .27, attack: .002 },
      { from: 1330, to: 864, wave: 'triangle', duration: .13, level: .15 },
      { from: 2027, to: 1367, duration: .132, level: .112 },
      { from: 207, to: 98, duration: .09, level: .14 },
    ],
    miss: [
      { wave: 'noise', filter: band(5600, 1800), duration: .14, attack: .02, level: .23 },
      { from: 962, to: 455, duration: .09, attack: .016, level: .071 },
    ],
  },
  pulse: {
    launch: [
      { from: 211, to: 103, wave: 'triangle', duration: .073, level: .20 },
      { delay: .074, from: 168, to: 81, wave: 'square', filter: low(950, 390), duration: .078, level: .14 },
      { delay: .102, wave: 'noise', filter: band(455, 1160), duration: .232, attack: .056, level: .33 },
      { delay: .122, from: 106, to: 221, wave: 'triangle', duration: .188, attack: .105, level: .18 },
    ],
    hit: [
      { from: 98, to: 30, duration: .423, level: .52, release: .4 },
      { from: 376, to: 185, wave: 'triangle', duration: .152, level: .24 },
      { from: 672, to: 439, wave: 'triangle', duration: .209, level: .14 },
      { wave: 'noise', filter: low(3100, 310), duration: .212, level: .34 },
    ],
    miss: [
      { from: 136, to: 64, wave: 'triangle', duration: .174, level: .13, attack: .033 },
      { wave: 'noise', filter: band(835, 230), duration: .211, level: .25, attack: .041 },
    ],
  },
};

function chime(notes, spacing, duration, wave, level) {
  return notes.map((note, index) => ({ from: noteFrequency(note), delay: index * spacing, duration, wave, level }));
}

export const resultSounds = {
  player: [
    ...chime([67, 72, 76, 79], .104, .23, 'triangle', .245),
    ...chime([48, 55, 60, 64], .035, .41, 'sine', .125),
    { delay: .312, from: noteFrequency(84), wave: 'sine', duration: .38, level: .096 },
  ],
  enemy: [
    ...chime([72, 66, 60, 53], .133, .269, 'triangle', .225),
    { delay: .23, from: 91, to: 41, duration: .58, attack: .11, level: .32 },
    { delay: .33, from: 154, to: 77, wave: 'sawtooth', filter: low(610, 290), duration: .49, level: .11 },
  ],
};
