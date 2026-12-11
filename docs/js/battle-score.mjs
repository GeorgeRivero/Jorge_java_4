import { createSynth, noteFrequency } from './audio-synth.mjs';

const tempo = 140;
const stepsPerBar = 16;
const chordRoots = [29, 29, 25, 27, 29, 29, 22, 28];
const bassRhythms = [[0, 3, 6, 8, 10, 14], [0, 2, 6, 9, 12, 15]];
const leadPhrases = [
  [[2, 65], [7, 72], [10, 75]], [[3, 72], [11, 68]],
  [[2, 68], [6, 72], [13, 77]], [[4, 70], [7, 67], [13, 63]],
  [[2, 65], [7, 72], [10, 75], [14, 77]], [[3, 72], [10, 68], [13, 65]],
  [[2, 65], [6, 70], [11, 73]], [[1, 68], [5, 71], [10, 76], [14, 64]],
];

function drums(play, at, step, bar) {
  if (step % 4 === 0) {
    play({ at, duration: .226, level: .34, from: 122, to: 43, release: .218 });
    play({ at, duration: .025, level: .115, from: 470, to: 95, wave: 'triangle' });
  }
  if (step === 4 || step === 12 || (bar % 4 === 3 && step === 15)) {
    play({ at, duration: .13, level: .205, wave: 'noise', filter: { type: 'bandpass', from: 2250, to: 1120, q: .68 } });
    play({ at, duration: .081, level: .12, from: 205, to: 124, wave: 'triangle' });
  }
  const open = step % 4 === 2;
  play({
    at, duration: open ? .119 : .031, level: open ? .104 : (step % 2 ? .051 : .057),
    wave: 'noise', pan: step % 2 ? .28 : -.18,
    filter: { type: 'highpass', from: open ? 5900 : 7800 },
  });
}

function bass(play, start, stepTime, root, bar) {
  const rhythm = bassRhythms[bar % 2];
  for (let index = 0; index < rhythm.length; index++) {
    const step = rhythm[index];
    const nextStep = rhythm[index + 1] ?? stepsPerBar;
    const at = start + step * stepTime;
    const hold = Math.min(stepTime * 1.85, (nextStep - step) * stepTime * .86);
    const pitch = root + (index === 4 ? 12 : (index === 5 && bar % 2 ? 7 : 0));
    const from = noteFrequency(pitch);
    const cutoff = index % 3 === 0 ? 870 : 540;
    play({ at, duration: hold + .026, level: .23, from, release: hold * .42 });
    play({
      at, duration: hold, level: .16, from: from * 2, wave: 'sawtooth',
      filter: { type: 'lowpass', from: cutoff, to: 166, q: 1.05 },
    });
    play({ at, duration: hold * .79, level: .065, from: from * 2.012, wave: 'triangle', pan: -.18 });
  }
}

function synths(play, start, stepTime, root, bar) {
  const third = bar === 2 || bar === 3 || bar === 7 ? 4 : 3;
  for (const [interval, pan] of [[24, -.48], [24 + third, .48], [31, .14]]) {
    play({
      at: start, duration: stepTime * 18, level: .071, attack: .22, release: .62,
      from: noteFrequency(root + interval), wave: 'sawtooth', pan,
      filter: { type: 'lowpass', from: 440 + bar * 20, to: 780, q: .55 },
    });
  }

  for (const [step, note] of leadPhrases[bar]) {
    const at = start + step * stepTime;
    const from = noteFrequency(note);
    play({ at, duration: .218, level: .093, from, wave: 'triangle', pan: -.22 });
    play({
      at, duration: .145, level: .051, from: from * 2.008, wave: 'square', pan: .28,
      filter: { type: 'lowpass', from: 1800, to: 540 },
    });
    play({ at: at + stepTime * 3, duration: .15, level: .041, from, wave: 'triangle', pan: .62 });
  }
}

export async function renderBattleScore(OfflineContext) {
  // The loop ends on an integer sample. Fold the decaying notes at the seam over the first beat.
  const sampleRate = 44100;
  const framesPerStep = Math.round(sampleRate * 60 / (tempo * 4));
  const stepTime = framesPerStep / sampleRate;
  const loopFrames = chordRoots.length * stepsPerBar * framesPerStep;
  const tailFrames = Math.round(sampleRate * .75);
  const score = new OfflineContext(2, loopFrames + tailFrames, sampleRate);
  const play = createSynth(score, score.destination);

  for (const [bar, root] of chordRoots.entries()) {
    const start = bar * stepsPerBar * stepTime;
    for (let step = 0; step < stepsPerBar; step++) drums(play, start + step * stepTime, step, bar);
    bass(play, start, stepTime, root, bar);
    synths(play, start, stepTime, root, bar);
  }

  const render = await score.startRendering();
  for (let channel = 0; channel < render.numberOfChannels; channel++) {
    const samples = render.getChannelData(channel);
    for (let frame = 0; frame < tailFrames; frame++) {
      samples[frame] += samples[loopFrames + frame];
    }
  }
  return { buffer: render, loopEnd: loopFrames / sampleRate };
}
