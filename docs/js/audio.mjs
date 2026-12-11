import { createSynth } from './audio-synth.mjs';
import { renderBattleScore } from './battle-score.mjs';
import { resultSounds, weaponSounds } from './combat-sounds.mjs';

const AudioContextType = window.AudioContext || window.webkitAudioContext;
const OfflineContextType = window.OfflineAudioContext || window.webkitOfflineAudioContext;
const available = { music: Boolean(AudioContextType && OfflineContextType), sfx: Boolean(AudioContextType) };
const volume = { music: .49, sfx: .79 };
const controls = {
  music: document.getElementById('music-toggle'),
  sfx: document.getElementById('sfx-toggle'),
};
const preferenceKey = (channel) => `robot-arena.${channel}`;
const preferences = {};

let scene = 'hangar';
let context;
let buses;
let score;
let renderingScore = false;
let playingMusic;
let activeCue;

function savedPreference(channel) {
  try {
    return window.sessionStorage.getItem(preferenceKey(channel)) !== 'off';
  } catch {
    return true;
  }
}

function updateToggle(channel) {
  const control = controls[channel];
  const enabled = available[channel] && preferences[channel];
  control.disabled = !available[channel];
  control.setAttribute('aria-pressed', String(enabled));
  control.querySelector('.audio-state').textContent = available[channel] ? (enabled ? 'On' : 'Off') : 'N/A';
  control.title = available[channel] ? '' : `${control.firstElementChild.textContent} unavailable`;
}

function setBusLevel(channel) {
  if (!context || !buses) return;
  buses[channel].gain.value = preferences[channel] ? volume[channel] : 0;
}

function startMusic() {
  if (scene !== 'arena' || playingMusic || !available.music || !preferences.music || context?.state !== 'running') return;

  if (!score) {
    if (!renderingScore) {
      renderingScore = true;
      void renderBattleScore(OfflineContextType).then((render) => {
        score = render;
        startMusic();
      }).catch(() => {
        available.music = false;
        updateToggle('music');
      });
    }
    return;
  }

  const source = context.createBufferSource();
  const envelope = context.createGain();
  const now = context.currentTime;
  source.buffer = score.buffer;
  source.loop = true;
  source.loopEnd = score.loopEnd;
  envelope.gain.setValueAtTime(0, now);
  envelope.gain.linearRampToValueAtTime(1, now + .16);
  source.connect(envelope).connect(buses.music);
  const track = { source, envelope };
  playingMusic = track;
  source.onended = () => {
    envelope.disconnect();
    if (playingMusic === track) playingMusic = undefined;
  };
  source.start(now);
}

function stopMusic(fade = 0) {
  if (!playingMusic) return;

  const { source, envelope } = playingMusic;
  const now = context.currentTime;
  if (fade > 0) {
    const level = envelope.gain.value;
    envelope.gain.cancelScheduledValues(now);
    envelope.gain.setValueAtTime(level, now);
    envelope.gain.linearRampToValueAtTime(0, now + fade);
  } else {
    envelope.disconnect();
    playingMusic = undefined;
  }
  source.stop(now + fade);
}

function stopCue() {
  if (!activeCue) return;
  const { bus, sources } = activeCue;
  activeCue = undefined;
  bus.disconnect();
  sources.forEach((source) => source.stop(context.currentTime));
}

function playCue(parts, append = false) {
  if (!available.sfx || !preferences.sfx || context?.state !== 'running') return;
  if (!append) stopCue();

  if (!activeCue) {
    const bus = context.createGain();
    bus.connect(buses.sfx);
    activeCue = { bus, play: createSynth(context, bus), sources: new Set(), endsAt: 0 };
  }

  const cue = activeCue;
  const start = Math.max(context.currentTime + .004, cue.endsAt);
  for (const { notes, offset = 0, scale = 1, pan = 0 } of parts) {
    for (const { delay = 0, duration, attack = .005, release = duration * .8, ...voice } of notes) {
      const at = start + offset + delay * scale;
      const source = cue.play({
        ...voice, at, pan, duration: duration * scale, attack: attack * scale, release: release * scale,
      });
      cue.sources.add(source);
      cue.endsAt = Math.max(cue.endsAt, at + duration * scale);
      source.onended = () => {
        cue.sources.delete(source);
        if (cue.sources.size === 0) {
          cue.bus.disconnect();
          if (activeCue === cue) activeCue = undefined;
        }
      };
    }
  }
}

export function unlockAudio() {
  if (!Object.keys(preferences).some((channel) => available[channel] && preferences[channel])) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;

  try {
    if (!context) {
      context = new AudioContextType();
      const mix = context.createDynamicsCompressor();
      mix.threshold.value = -14;
      mix.knee.value = 14;
      mix.ratio.value = 4;
      mix.connect(context.destination);
      buses = { music: context.createGain(), sfx: context.createGain() };
      for (const channel of Object.keys(buses)) {
        buses[channel].connect(mix);
        setBusLevel(channel);
      }
    }

    if (context.state === 'running') startMusic();
    else void context.resume().then(startMusic).catch(() => {});
  } catch {
    // Audio support is optional. A failed context must leave the game fully playable.
    for (const channel of Object.keys(controls)) {
      available[channel] = false;
      updateToggle(channel);
    }
  }
}

export function initializeAudio() {
  for (const [channel, control] of Object.entries(controls)) {
    preferences[channel] = savedPreference(channel);
    updateToggle(channel);
    control.addEventListener('click', () => {
      if (!available[channel]) return;
      preferences[channel] = !preferences[channel];
      try {
        window.sessionStorage.setItem(preferenceKey(channel), preferences[channel] ? 'on' : 'off');
      } catch {
        // The in-memory preferences remain active when storage is disabled.
      }
      updateToggle(channel);
      setBusLevel(channel);
      if (preferences[channel]) unlockAudio();
      else if (channel === 'music') stopMusic();
      else stopCue();
    });
  }

  window.addEventListener('pagehide', (event) => {
    stopCue();
    stopMusic();
    if (context && context.state !== 'closed') {
      void (event.persisted ? context.suspend() : context.close()).catch(() => {});
    }
  });
}

export function startBattleAudio() {
  scene = 'arena';
  unlockAudio();
}

export function playWeaponLaunch(weapon, attacker) {
  playCue([{ notes: weaponSounds[weapon].launch, pan: attacker === 'player' ? -.28 : .28 }]);
}

export function playWeaponContact(weapon, attacker, hit, animated) {
  const sounds = weaponSounds[weapon];
  const pan = attacker === 'player' ? .28 : -.28;
  const contact = { notes: hit ? sounds.hit : sounds.miss, pan };
  if (animated) {
    playCue([contact]);
  } else {
    // Reduced motion resolves the visuals immediately. Keep a brief audible wind-up before contact.
    playCue([{ notes: sounds.launch, scale: .25, pan: -pan }, { ...contact, offset: .09, scale: .38 }]);
  }
}

export function finishBattleAudio(winner) {
  scene = 'results';
  stopMusic(.45);
  playCue([{ notes: resultSounds[winner] }], true);
}

export function resetBattleAudio() {
  scene = 'hangar';
  stopMusic();
  stopCue();
}
