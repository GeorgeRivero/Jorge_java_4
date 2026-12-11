export const robots = {
  assault: {
    name: 'AssaultBot', mark: 'AS', role: 'Midrange',
    health: [100, 149], strength: [75, 104], dexterity: [50, 69],
  },
  tank: {
    name: 'TankBot', mark: 'TK', role: 'Heavyweight',
    health: [250, 324], strength: [175, 244], dexterity: [20, 39],
  },
  speed: {
    name: 'SpeedBot', mark: 'SP', role: 'High precision',
    health: [150, 199], strength: [75, 104], dexterity: [150, 199],
  },
};

export const weapons = {
  laser: {
    name: 'LaserBlade', damage: 50, dexterityCost: 20,
    baseThreshold: 50, accuracyDivisor: 10, strengthDivisor: 10,
  },
  plasma: {
    name: 'PlasmaCannon', damage: 70, dexterityCost: 30,
    baseThreshold: 55, accuracyDivisor: 9, strengthDivisor: 8,
    bonus: { minimumRoll: 90, damage: 10 },
  },
  pulse: {
    name: 'PulseHammer', damage: 110, dexterityCost: 50,
    baseThreshold: 58, accuracyDivisor: 8, strengthDivisor: 7,
    // Java checks a constant 20 against 95, so the hammer bonus is unreachable.
  },
};

export const armours = {
  light: { name: 'LightShield', protection: 30 },
  energy: { name: 'EnergyShield', protection: 50 },
  titanium: { name: 'TitaniumArmor', protection: 70 },
};

export const attacks = {
  basic: { name: 'Basic', choice: 1 },
  power: { name: 'Power', choice: 2 },
  ultimate: { name: 'Ultimate', choice: 3 },
};
