export const STEPS_PER_BAR = 16;

export const TRACKS = [
  { id: 'kick', name: 'KICK', color: '#ef4444' },
  { id: 'snare', name: 'SNARE', color: '#f59e0b' },
  { id: 'hat', name: 'CLOSED HAT', color: '#38bdf8' },
  { id: 'bass', name: 'SUB BASS', color: '#10b981' },
  { id: 'arp', name: 'LEAD PULSE', color: '#a855f7' },
];

export function createEmptyGrid() {
  const grid = {};
  for (const track of TRACKS) {
    grid[track.id] = Array(STEPS_PER_BAR).fill(false);
  }
  return grid;
}

function fromPatternString(str) {
  return str
    .trim()
    .split('')
    .slice(0, STEPS_PER_BAR)
    .map((ch) => ch === 'x' || ch === 'X' || ch === '1');
}

export const PRESETS = {
  techno: {
    kick: fromPatternString('x...x...x...x...'),
    snare: fromPatternString('....x.......x...'),
    hat: fromPatternString('..x...x...x...x.'),
    bass: fromPatternString('x..xx...x..xx...'),
    arp: fromPatternString('x.x..x..x.x..x..'),
  },
  minimal: {
    kick: fromPatternString('x.......x.......'),
    snare: fromPatternString('........x.......'),
    hat: fromPatternString('..x...x...x...x.'),
    bass: fromPatternString('x..x......x.x...'),
    arp: fromPatternString('...x..x.....x...'),
  },
  breakbeat: {
    kick: fromPatternString('x.....x...x.....'),
    snare: fromPatternString('....x.......x.x.'),
    hat: fromPatternString('x.x.x.x.x.x.x.x.'),
    bass: fromPatternString('x..x..x.x..x..x.'),
    arp: fromPatternString('x...x.x...x...x.'),
  },
  empty: createEmptyGrid(),
};

export function clonePreset(presetKey) {
  const source = PRESETS[presetKey] || PRESETS.empty;
  const copy = createEmptyGrid();
  for (const track of TRACKS) {
    const row = source[track.id] || Array(STEPS_PER_BAR).fill(false);
    copy[track.id] = [...row];
  }
  return copy;
}