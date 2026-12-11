const layer = document.getElementById('arena-effects');
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const svgNamespace = 'http://www.w3.org/2000/svg';
const sprite = new URL('../assets/arena/combat-effects.svg', import.meta.url);

const graphicBounds = {
  plasma: '0 0 204 64',
  laser: '0 0 184 144',
  pulse: '0 0 176 144',
  flash: '0 0 160 160',
  shockwave: '0 0 240 240',
};

function graphic(name) {
  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('class', `effect-graphic effect-${name}`);
  svg.setAttribute('viewBox', graphicBounds[name]);
  const symbol = document.createElementNS(svgNamespace, 'use');
  symbol.setAttribute('href', `${sprite.href}#${name}`);
  svg.append(symbol);
  return svg;
}

function robotPoint(image, side, x, y) {
  // The element spans its column, but object-fit centers the actual illustration inside it.
  const box = image.getBoundingClientRect();
  const ratio = Number(image.getAttribute('width')) / Number(image.getAttribute('height'));
  const width = Math.min(box.width, box.height * ratio);
  const height = width / ratio;
  return {
    x: box.left + (box.width - width) / 2 + (side === 'player' ? x : 1 - x) * width,
    y: box.top + (box.height - height) / 2 + y * height,
  };
}

function placeEffect(effect, point) {
  const bounds = layer.getBoundingClientRect();
  effect.style.left = `${point.x - bounds.left}px`;
  effect.style.top = `${point.y - bounds.top}px`;
}

function waitForAnimation(...elements) {
  // CSS animations can be cancelled by a preference change. A cancellation also ends the wait.
  const animations = elements.flatMap((element) => element.getAnimations({ subtree: true }));
  return Promise.allSettled(animations.map((animation) => animation.finished));
}

async function playTravel(weapon, source, target, attacker, defender, hit) {
  const flight = document.createElement('div');
  flight.className = 'effect-flight';
  flight.dataset.weapon = weapon;
  flight.dataset.side = attacker;
  flight.dataset.outcome = hit ? 'hit' : 'miss';
  const mover = document.createElement('div');
  mover.className = 'effect-mover';
  mover.append(graphic(weapon));
  flight.append(mover);

  function align() {
    const start = robotPoint(source, attacker, 0.72, 0.43);
    // A miss sails above the target's shoulder rather than stopping at its chest.
    const end = robotPoint(target, defender, hit ? 0.53 : 0.33, hit ? 0.37 : 0.13);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    placeEffect(flight, start);
    flight.style.setProperty('--reach', `${Math.hypot(dx, dy)}px`);
    flight.style.setProperty('--angle', `${Math.atan2(dy, dx)}rad`);
  }

  align();
  layer.append(flight);
  const resize = new ResizeObserver(align);
  resize.observe(layer);
  resize.observe(source);
  resize.observe(target);
  try {
    await waitForAnimation(mover);
  } finally {
    resize.disconnect();
    flight.remove();
  }
}

async function playImpact(weapon, target, defender) {
  const impact = document.createElement('div');
  impact.className = 'effect-contact';
  impact.dataset.weapon = weapon;
  impact.dataset.side = defender;
  impact.append(graphic('flash'));
  if (weapon === 'pulse') impact.append(graphic('shockwave'));
  placeEffect(impact, robotPoint(target, defender, 0.53, 0.37));
  layer.append(impact);

  target.dataset.hitBy = weapon;
  try {
    await waitForAnimation(impact, target);
  } finally {
    delete target.dataset.hitBy;
    impact.remove();
  }
}

export async function playAttackEffect(match, { onLaunch, onContact }) {
  if (motionPreference.matches) {
    onContact(false);
    return;
  }

  const { attacker, damage } = match.lastAttack;
  const defender = attacker === 'player' ? 'enemy' : 'player';
  const weapon = match[attacker].weapon;
  const source = document.querySelector(`#${attacker}-fighter .fighter-art`);
  const target = document.querySelector(`#${defender}-fighter .fighter-art`);
  const hit = damage > 0;

  onLaunch();
  await playTravel(weapon, source, target, attacker, defender, hit);
  onContact(true);
  if (hit && !motionPreference.matches) await playImpact(weapon, target, defender);
}
