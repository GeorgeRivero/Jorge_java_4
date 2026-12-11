export const noteFrequency = (note) => 440 * 2 ** ((note - 69) / 12);
const noiseByContext = new WeakMap();

function noiseBuffer(context) {
  const cached = noiseByContext.get(context);
  if (cached) return cached;

  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = buffer.getChannelData(0);
  // A separate, deterministic seed keeps audio from consuming any combat rolls.
  let seed = 73129;
  for (let index = 0; index < samples.length; index++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    samples[index] = seed / 2 ** 31 - 1;
  }
  noiseByContext.set(context, buffer);
  return buffer;
}

export function createSynth(context, destination) {
  let noise;
  return function play({
    at, duration, level, wave = 'sine', from, to = from, attack = .005, release = duration * .8,
    filter, pan = 0,
  }) {
    const end = at + duration;
    const loudest = at + Math.min(attack, duration * .49);
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.linearRampToValueAtTime(level, loudest);
    envelope.gain.setValueAtTime(level, Math.max(loudest, end - release));
    envelope.gain.exponentialRampToValueAtTime(.0001, end);

    let source;
    if (wave === 'noise') {
      noise ??= noiseBuffer(context);
      source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
    } else {
      source = context.createOscillator();
      source.type = wave;
      source.frequency.setValueAtTime(from, at);
      source.frequency.exponentialRampToValueAtTime(to, end);
    }

    if (filter) {
      const shaping = context.createBiquadFilter();
      shaping.type = filter.type;
      shaping.Q.value = filter.q ?? .75;
      shaping.frequency.setValueAtTime(filter.from, at);
      if (filter.to) shaping.frequency.exponentialRampToValueAtTime(filter.to, end);
      source.connect(shaping).connect(envelope);
    } else {
      source.connect(envelope);
    }

    if (pan !== 0 && context.createStereoPanner) {
      const panner = context.createStereoPanner();
      panner.pan.value = pan;
      envelope.connect(panner).connect(destination);
    } else {
      envelope.connect(destination);
    }

    if (wave === 'noise') source.start(at, (at * .317) % noise.duration);
    else source.start(at);
    source.stop(end);
    return source;
  };
}
