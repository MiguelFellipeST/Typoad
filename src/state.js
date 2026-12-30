const STAGES = [
  {name: 'Egg', at: 0},
  {name: 'Tadpole', at: 500},
  {name: 'Toad', at: 1000},
];
const LETTERS_PER_FLY = 60;
const MAX_FLIES = 20;
const MAX_PER_EDIT = 5; // colar
const MAX_PER_BLOCK = 500; // colar com os blocos ligados
const MAX_REPEAT = 6; // segurar tecla
const MAX_OFFLINE_MIN = 8 * 60;
const FLOOR = 10;

const clamp = (n, min = FLOOR, max = 100) => Math.min(max, Math.max(min, n));

function fresh(now = Date.now()) {
  return {
    name: 'Typoad',
    food: 80,
    mood: 80,
    energy: 90,
    typed: 0,
    flies: 3,
    toFly: 0,
    lastChar: '',
    repeat: 0,
    lastSeen: now,
  };
}

function stage(typed) {
  let i = 0;
  while (i + 1 < STAGES.length && typed >= STAGES[i + 1].at) i++;
  return i;
}

function progress(typed) {
  const i = stage(typed);
  if (i === STAGES.length - 1) return 1;
  return (typed - STAGES[i].at) / (STAGES[i + 1].at - STAGES[i].at);
}

// save e tempo fora
function load(saved, now = Date.now()) {
  const base = fresh(now);
  const s = {...base};
  for (const k of Object.keys(base)) if (saved && saved[k] !== undefined) s[k] = saved[k];
  const away = Math.min(MAX_OFFLINE_MIN, Math.max(0, (now - s.lastSeen) / 60000));
  s.food = clamp(s.food - away * 0.08);
  s.mood = clamp(s.mood - away * 0.05);
  s.energy = clamp(s.energy + away * 0.5);
  s.lastChar = '';
  s.repeat = 0;
  s.lastSeen = now;
  return s;
}

function tick(s, minutes, sleeping, now = Date.now()) {
  s.food = clamp(s.food - minutes * (sleeping ? 0.1 : 0.4));
  s.mood = clamp(s.mood - minutes * (sleeping ? 0 : 0.25));
  s.energy = clamp(s.energy + minutes * (sleeping ? 3 : -0.3));
  s.lastSeen = now;
}

// digitar
function type(s, text, blocks = false) {
  if (!text) return '';
  if (text.length <= 2) {
    s.repeat = text === s.lastChar ? s.repeat + 1 : 1;
    s.lastChar = text;
    if (s.repeat > MAX_REPEAT) return '';
  }
  const line = /\n/.test(text);
  const visible = [...text.replace(/\s/g, '')];
  const count = Math.min(blocks ? MAX_PER_BLOCK : MAX_PER_EDIT, visible.length || 1);
  s.typed += count;
  s.food = clamp(s.food + count * 0.04);
  s.toFly += count;
  while (s.toFly >= LETTERS_PER_FLY) {
    s.toFly -= LETTERS_PER_FLY;
    s.flies = Math.min(MAX_FLIES, s.flies + 1);
  }
  return visible.slice(0, MAX_PER_EDIT).join('') || (line ? '↵' : '');
}

function feed(s, at = stage(s.typed)) {
  if (at <= 1) return 'eggFeed';
  if (s.flies < 1) return 'noFlies';
  s.flies--;
  s.food = clamp(s.food + 15);
  s.mood = clamp(s.mood + 8);
  return 'feed';
}

function play(s) {
  if (s.energy <= 20) return 'tired';
  s.mood = clamp(s.mood + 12);
  s.energy = clamp(s.energy - 4);
  s.food = clamp(s.food - 2);
  return 'play';
}

function pet(s) {
  s.mood = clamp(s.mood + 4);
  return 'pet';
}

function saved(s) {
  s.mood = clamp(s.mood + 1);
}

function errorsFixed(s) {
  s.mood = clamp(s.mood + 8);
}

// carinhas
function face(s, sleeping) {
  if (stage(s.typed) === 0) return sleeping ? '( . . ) zzz' : '( . . )';
  if (sleeping) return '(- ‿ -) zzz';
  if (s.food < 30 || s.mood < 30) return '(o ︵ o)';
  return '(o ‿ o)';
}

const BLOCK_MIN = 12;
const isBlock = text => text.replace(/\s/g, '').length >= BLOCK_MIN;

module.exports = {
  STAGES,
  isBlock,
  fresh,
  load,
  stage,
  progress,
  tick,
  type,
  feed,
  play,
  pet,
  saved,
  errorsFixed,
  face,
};
