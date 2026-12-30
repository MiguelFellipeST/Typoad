(() => {
  const vscode = acquireVsCodeApi();
  const $ = id => document.getElementById(id);
  const scene = $('scene');
  const canvas = $('stage');
  const ctx = canvas.getContext('2d');
  const bubble = $('bubble');
  const ARTES = JSON.parse($('artes').textContent);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // sprites
  const CELL = 32;
  const ART = 64;
  // medidas de cada fase
  const BODY = Object.keys(ARTES.fases).map(fase => {
    const a = ARTES.ajustes[fase];
    return {
      top: CELL - a.topo,
      mx: a.bocaX - CELL / 2,
      my: CELL - a.bocaY,
      lip: CELL - a.labioY,
      wide: a.larguraBoca / 2,
    };
  });
  const art = {};

  const loadArt = () =>
    Promise.all(
      Object.entries(ARTES.imagens).map(async ([key, url]) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        art[key] = img;
      }),
    );

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

  function emptyRows(img) {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let last = d.length - 1;
    while (last > 0 && d[last] === 0) last -= 4;
    return c.height - 1 - Math.floor(last / 4 / c.width);
  }

  // olhos fechados
  const IRIS = ['#d99420', '#f1ab33', '#754831'];
  const hex = (d, i) => `#${[0, 1, 2].map(k => d[i + k].toString(16).padStart(2, '0')).join('')}`;

  function eyelid(data) {
    const total = {};
    for (let i = 0; i < data.length; i += 4) {
      const color = hex(data, i);
      if (data[i + 3] && !IRIS.includes(color)) total[color] = (total[color] || 0) + 1;
    }
    const order = Object.keys(total).sort((a, b) => total[b] - total[a]);
    return rgb(order[1] || order[0] || '#b98752');
  }

  function closedEyes() {
    const c = document.createElement('canvas');
    c.width = c.height = ART;
    const g = c.getContext('2d');
    g.drawImage(art['sapo/sapo_normal'], 0, 0);
    for (const [x, y, w, h] of ARTES.ajustes.sapo.olhos) {
      g.clearRect(x, y, w, h);
      g.drawImage(art['sapo/sapo_triste'], x, y, w, h, x, y, w, h);
      const d = g.getImageData(x, y, w, h);
      const skin = eyelid(d.data);
      for (let i = 0; i < d.data.length; i += 4) if (IRIS.includes(hex(d.data, i))) d.data.set(skin, i);
      g.putImageData(d, x, y);
    }
    return c;
  }

  // quadros
  const FRAMES = Object.values(ARTES.fases);
  let sheet = null;
  function buildSheet() {
    if (art['sapo/sapo_normal'] && art['sapo/sapo_triste']) {
      art['sapo/olhos_fechados'] = closedEyes();
      FRAMES[2].push('olhos_fechados');
    }
    sheet = document.createElement('canvas');
    sheet.width = ART * 5;
    sheet.height = ART * FRAMES.length;
    const g = sheet.getContext('2d');
    g.imageSmoothingEnabled = false;
    Object.keys(ARTES.fases).forEach((fase, row) => {
      const first = FRAMES[row].map(nome => art[`${fase}/${nome}`]).find(Boolean);
      if (!first) return;
      const drop = (emptyRows(first) * ART) / first.height;
      FRAMES[row].forEach((nome, col) =>
        g.drawImage(art[`${fase}/${nome}`] || first, col * ART, row * ART + drop, ART, ART),
      );
    });
  }

  // inclinar o sprite
  const PAD = 12;
  const posed = document.createElement('canvas');
  posed.width = posed.height = ART + PAD * 2;
  const px = posed.getContext('2d');
  function applyPose(src, col, row, {lean, tint}) {
    px.clearRect(0, 0, posed.width, posed.height);
    for (let y = 0; y < ART; y++) {
      const dx = Math.round((lean * (ART - 1 - y)) / ART);
      px.drawImage(src, col * ART, row * ART + y, ART, 1, PAD + dx, PAD + y, ART, 1);
    }
    if (tint) {
      px.globalCompositeOperation = 'source-atop';
      px.globalAlpha = tint;
      px.fillStyle = '#ffe27a';
      px.fillRect(0, 0, posed.width, posed.height);
      px.globalAlpha = 1;
      px.globalCompositeOperation = 'source-over';
    }
  }

  // letras
  const FONTE = "16px 'Typoad Minecraft', 'Typoad Acentos', monospace";
  const glyphs = new Map();
  function glyph(ch) {
    if (glyphs.has(ch)) return glyphs.get(ch);
    const N = 28;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d', {willReadFrequently: true});
    g.font = FONTE;
    g.fillText(ch, Math.round((N - g.measureText(ch).width) / 2), 20);
    const d = g.getImageData(0, 0, N, N).data;
    const dots = [];
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3] > 120) dots.push([(x - N / 2) / 2, (N / 2 - y) / 2]);
    if (glyphs.size > 300) glyphs.clear();
    glyphs.set(ch, dots);
    return dots;
  }

  // bloco
  const CAIXA = {largura: 52, margem: 5, linha: 9, minimo: 11, maximo: 15};
  function makeBlock(text) {
    const CORES = ['#fff6d6', '#ff8ac4', '#8fd3ff', '#fff6d6', '#ffc266', '#9be08a'];
    const {largura, margem, linha, minimo, maximo} = CAIXA;
    const c = document.createElement('canvas');
    c.width = largura;
    c.height = maximo * linha + margem * 2;
    const g = c.getContext('2d', {willReadFrequently: true});
    g.font = FONTE.replace('16px', '8px');
    const words = text.trim().split(/\s+/);
    let x = margem,
      row = 0;
    for (let i = 0; i < 400; i++) {
      if (i >= words.length && row >= minimo - 1) break;
      g.fillStyle = CORES[i % CORES.length];
      for (const ch of words[i % words.length].slice(0, 24)) {
        const w = Math.max(2, Math.round(g.measureText(ch).width));
        if (x + w > largura - margem + 1) {
          x = margem;
          row++;
        }
        if (row >= maximo) break;
        g.fillText(ch, x, margem + row * linha + 7);
        x += w;
      }
      x += 3;
      if (row >= maximo) break;
    }
    const height = Math.min(maximo, row + 1) * linha + margem * 2 - 2;
    const d = g.getImageData(0, 0, largura, height);
    c.height = height;
    g.putImageData(d, 0, 0);
    g.globalCompositeOperation = 'destination-over';
    const box = (color, n) => {
      g.fillStyle = color;
      g.fillRect(n, n, largura - n * 2, height - n * 2);
    };
    box('#2a2f45', 4);
    box('#fff6d6', 2);
    box('#1d1b26', 0);
    return c;
  }

  function letterColor(ch) {
    if (/\d/.test(ch)) return '#ffb03b';
    if (/\p{L}/u.test(ch)) return '#fff6d6';
    return '#ff8ac4';
  }

  // estado

  let st = {
    name: 'Typoad',
    food: 80,
    mood: 80,
    energy: 80,
    flies: 0,
    stage: 0,
    progress: 0,
    sleeping: false,
    errors: 0,
    talk: true,
  };
  let seen = false;
  let W = 70,
    H = 50;
  let K = 4,
    S = 4;
  let floor = 0;
  const pet = {
    x: 45,
    y: 0,
    vx: 0,
    vy: 0,
    dir: -1,
    held: false,
    goal: null,
    wait: 1.5,
    crouch: 0,
    squash: 0,
    emote: null,
    emoteT: 0,
  };
  const queue = [];
  const letters = [];
  const blocks = [];
  let block = null;
  let spawnT = 0,
    gulpT = 0,
    chewT = 0,
    swallowT = 0,
    glowT = 0,
    knockT = 0;
  let ball = null,
    fly = null,
    tongue = null,
    evolve = null;
  const bits = [];
  let clock = 0,
    zzzT = 0,
    dropT = 0;

  const G = 170;
  const HALF = 17;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const inside = (x, m = HALF) => Math.max(Math.min(m, W / 2), Math.min(Math.max(W - m, W / 2), x));
  const body = () => BODY[st.stage] || BODY[0];
  const isEgg = () => st.stage <= 1;
  const growth = () => Math.min(3, Math.floor(st.progress * 4));
  const isSad = () => pet.emote === 'sad' || (!pet.emote && (st.errors > 0 || st.food < 30 || st.mood < 30));
  const eating = () =>
    block !== null ||
    blocks.length > 0 ||
    queue.length > 0 ||
    letters.length > 0 ||
    gulpT > 0 ||
    chewT > 0 ||
    swallowT > 0;

  // falas
  const LINES = {
    pet: ['hrrrrrnnng', 'brrrRRRrrr', '*leg starts kicking*', '*melts into puddle*', 'mlem', '*happy wet noises*'],
    noFlies: ['*licks empty jar*', 'NO FLY?! *screams*', '*stares at you. hungrily.*'],
    fly: ['THWAP! *gulp*', '*crunch crunch* bzz-- *gulp*', 'mlem. leg stuck in teeth.', 'SHLORP'],
    tired: ['*flops over*', '*is now a rock*', 'hrrngh... no.'],
    save: ['ribbit!', '*approving blink*', 'BWOMP', '*blinks one eye, then the other*'],
    error: ['HISSSS!', '*puffs up angrily*', 'BUG?! WHERE?! *licks screen*', '*screams in toad*'],
    fixed: ['*ate it. it was spicy.*', 'BWAAAARK!', '*victory butt wiggle*', 'CRONCH. no more bug.'],
    wake: ['*snrk* HUH?! WHA?!', '*unsticks tongue from floor*', 'bwuh?', '*one eye opens. judges you.*'],
    break: ['BWARK! *sits on keyboard* Break time. Drink water!'],
    caught: ['*BONK*', 'BOING! hehe. ribbit.', '*tries to eat ball*', 'MINE. MINE. MINE.'],
    banquet: ['BUUUUUUURRRP', '*belly makes whale noises*', '*unhinges jaw* MORE.', 'CTRL+V! CTRL+V! CTRL+V!'],
    yum: ['nyom', '*crunch* mmm, vowels', 'blep', 'glorp', '*burps a semicolon*'],
    hungry: ['*belly: GRRROOOWL*', '*chews own foot*', '*eyes your fingers*'],
    drop: ['AAAAAAAA-- *splat*', 'WEEEEEE-bit!', '*lands on face*', 'BWOING'],
    evolve: ['BWAAAAAAARK!!!', '*discovers legs* AAAAAA!', '*immediately falls over*'],
  };
  const TADPOLE = ['blub', 'blublublub', '*bonks on egg*', '*spins*', 'bloop?', '*drinks the egg*'];
  let bubbleT = 0;
  function say(key, force) {
    if (!st.talk || st.stage === 0 || (!force && (bubbleT > 0 || eating()))) return;
    bubble.textContent = pick(isEgg() ? TADPOLE : LINES[key]);
    bubble.hidden = false;
    bubbleT = 2.8;
  }
  function note(text, secs = 3) {
    bubble.textContent = text;
    bubble.hidden = false;
    bubbleT = secs;
  }

  function emote(face, secs) {
    pet.emote = face;
    pet.emoteT = secs;
  }
  function hop(v = 40) {
    if (!pet.held && pet.y === 0 && !calm.matches) pet.vy = isEgg() ? v * 0.5 : v;
  }
  function burst(kind, n) {
    const h = body().top;
    for (let i = 0; i < n; i++)
      bits.push({
        kind,
        x: pet.x - 2 + ((i + 0.5) / n - 0.5) * 36,
        y: pet.y + h * 0.6 + rand(0, 12),
        vx: rand(-5, 5),
        vy: rand(8, 16),
        life: rand(0.8, 1.4),
      });
  }

  // eventos do editor

  const ON = {
    pet() {
      emote('happy', 1.6);
      burst('heart', 4);
      say('pet');
      if (isEgg()) glowT = 0.8;
    },
    feed() {
      fly = {x: pet.x > W / 2 ? -4 : W + 4, y: H * 0.7, t: 0, side: pet.x > W / 2 ? -1 : 1};
      pet.goal = null;
    },
    eggFeed() {
      note('Still in the egg. Type to hatch it!');
    },
    noFlies() {
      emote('sad', 2);
      say('noFlies', true);
    },
    play() {
      const side = pet.x > W / 2 ? 1 : -1;
      ball = {x: side > 0 ? W - 5 : 5, y: H * 0.5, vx: -side * rand(35, 60), vy: 30, age: 0};
    },
    tired() {
      emote('sad', 2);
      say('tired', true);
    },
    newFly() {
      $('feed').animate(
        [{transform: 'scale(1)'}, {transform: 'scale(1.08)'}, {transform: 'scale(1)'}],
        calm.matches ? 0 : 300,
      );
    },
    save() {
      if (!eating()) hop(32);
      emote('happy', 1);
      say('save');
    },
    error() {
      emote('sad', 3);
      say('error', true);
    },
    fixed() {
      hop(50);
      emote('happy', 2.5);
      burst('star', 8);
      say('fixed', true);
    },
    wake() {
      hop();
      say('wake', true);
    },
    sleep() {
      pet.goal = null;
    },
    break() {
      emote('happy', 4);
      if (st.talk) note(LINES.break[0], 9);
    },
  };

  window.addEventListener('message', ({data}) => {
    if (data.type === 'event') ON[data.name] && ON[data.name]();
    if (data.type === 'letters') {
      for (const ch of data.text) if (queue.length < 10) queue.push(ch);
    }
    if (data.type === 'block' && blocks.length < 3) blocks.push(makeBlock(data.text));
    if (data.type !== 'state') return;
    if (seen && data.stage !== st.stage) {
      evolve = {from: st.stage, t: 0};
      queue.length = letters.length = blocks.length = 0;
      block = null;
      fly = tongue = ball = null;
      pet.goal = null;
      gulpT = chewT = swallowT = 0;
    }
    const grew = seen && data.stage === st.stage && data.stage <= 1 && Math.floor(data.progress * 4) > growth();
    if (!seen || data.talk !== st.talk) {
      bubble.hidden = true;
      bubbleT = 0;
    }
    seen = true;
    const resized = data.size !== st.size;
    st = data;
    if (resized) resize();
    if (grew) {
      glowT = 0.8;
      hop(45);
      burst('star', 6);
    }
    $('flies').textContent = st.flies;
    for (const k of ['food', 'mood', 'energy']) $(k).value = st[k];
    $('stageName').textContent = st.stageName;
    $('growth').value = st.progress;
    $('growthText').textContent = st.progressText;
    canvas.setAttribute('aria-label', `${st.name}, ${st.stageName}, ${st.sleeping ? 'asleep' : 'awake'}`);
  });

  for (const id of ['pet', 'feed', 'play']) $(id).addEventListener('click', () => vscode.postMessage({type: id}));

  // mouse

  const at = e => {
    const r = canvas.getBoundingClientRect();
    return {x: (e.clientX - r.left) / S, y: H - (e.clientY - r.top) / S};
  };
  const over = m => Math.abs(m.x - pet.x) < 14 && m.y > pet.y - 1 && m.y < pet.y + body().top;
  let grab = null;

  canvas.addEventListener('pointerdown', e => {
    const m = at(e);
    if (!over(m) || evolve) return;
    canvas.setPointerCapture(e.pointerId);
    grab = {dx: pet.x - m.x, dy: pet.y - m.y, sx: m.x, sy: m.y, moved: false, lx: m.x, lt: performance.now(), vx: 0};
  });
  canvas.addEventListener('pointermove', e => {
    const m = at(e);
    canvas.style.cursor = grab && grab.moved ? 'grabbing' : over(m) ? 'grab' : 'default';
    if (!grab) return;
    if (Math.hypot(m.x - grab.sx, m.y - grab.sy) > 2) grab.moved = pet.held = true;
    if (!pet.held) return;
    const now = performance.now();
    if (now > grab.lt) grab.vx = 0.6 * grab.vx + 0.4 * ((m.x - grab.lx) / ((now - grab.lt) / 1000));
    grab.lx = m.x;
    grab.lt = now;
    pet.x = inside(m.x + grab.dx);
    pet.y = Math.max(0, Math.min(Math.max(0, H - body().top), m.y + grab.dy));
    pet.vy = 0;
  });
  const release = e => {
    if (!grab) return;
    if (grab.moved) {
      pet.held = false;
      const still = performance.now() - grab.lt > 80;
      pet.vx = still ? 0 : Math.max(-80, Math.min(80, grab.vx));
      if (pet.y > 5) say('drop');
    } else if (e.type === 'pointerup') {
      vscode.postMessage({type: 'pet'});
    }
    grab = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  // simulacao

  function hopTo(x, dt, hurry) {
    const d = x - pet.x;
    if (Math.abs(d) < 1.5) return true;
    if (calm.matches) {
      pet.x = x;
      return true;
    }
    pet.dir = Math.sign(d);
    if (pet.crouch > 0) {
      if ((pet.crouch -= dt) <= 0) {
        pet.vy = 40;
        const air = (2 * pet.vy) / G;
        pet.vx = (Math.sign(d) * Math.min(Math.abs(d), 15)) / air;
      }
    } else if ((pet.wait -= dt) <= 0) {
      pet.crouch = 0.12;
      pet.wait = hurry ? 0.03 : st.energy < 30 ? 1.1 : 0.5;
    }
    return false;
  }

  // comer
  function updateLetters(dt) {
    const b = body();
    if ((spawnT -= dt) <= 0 && queue.length && !evolve && !block) {
      const spread = Math.max(1, b.wide - 4);
      letters.push({
        ch: queue.shift(),
        x: b.mx + rand(-spread, spread),
        y: Math.max(H + 4, pet.y + b.my + 20),
        vy: -25,
      });
      spawnT = queue.length > 5 ? 0.05 : 0.09;
    }
    for (let i = letters.length - 1; i >= 0; i--) {
      const l = letters[i];
      l.vy -= G * dt;
      l.y += l.vy * dt;
      if (l.y < pet.y + b.lip - 6) {
        letters.splice(i, 1);
        if (isEgg()) {
          glowT = 0.35;
          continue;
        }
        gulpT = 0.1;
        chewT = 0.85;
        swallowT = 0;
        if (Math.random() < 0.5)
          bits.push({
            kind: 'crumb',
            c: letterColor(l.ch),
            x: pet.x + b.mx + pick([-1, 1]) * b.wide,
            y: pet.y + b.my,
            vx: rand(-14, 14),
            vy: rand(14, 24),
            g: 90,
            life: 0.5,
          });
      }
    }
    gulpT -= dt;
    if (!letters.length && !queue.length && !block && gulpT <= 0) {
      if (chewT > 0 && (chewT -= dt) <= 0) {
        swallowT = 0.35;
        if (Math.random() < 0.15) setTimeout(() => say('yum'), 400);
      } else if (swallowT > 0) swallowT -= dt;
    }
  }

  // comer bloco
  const MORDIDA = 0.26;
  function updateBlock(dt) {
    if (!block) {
      if (!blocks.length || evolve || letters.length || queue.length) return;
      const img = blocks.shift();
      block = {img, h: img.height / 4, y: H + 4, vy: 0, t: 0, biting: false};
    }
    const b = body();
    const mouth = pet.y + (isEgg() ? b.top : b.my + 3);
    if (!block.biting) {
      block.vy -= G * 0.5 * dt;
      block.y += block.vy * dt;
      if (block.y > mouth) return;
      block.y = mouth;
      block.biting = true;
    }
    const before = Math.floor(block.t / MORDIDA);
    block.t += dt;
    if (isEgg()) {
      block.y -= 18 * dt;
      glowT = 0.2;
    } else {
      block.y = Math.min(block.y, mouth + 3);
      if (Math.floor(block.t / MORDIDA) > before) {
        block.y -= 4;
        for (let i = 0; i < 3; i++)
          bits.push({
            kind: 'crumb',
            c: pick(['#fff6d6', '#ff8ac4', '#8fd3ff', '#ffb03b']),
            x: pet.x + b.mx + rand(-7, 7),
            y: pet.y + b.my,
            vx: rand(-24, 24),
            vy: rand(16, 32),
            g: 90,
            life: 0.6,
          });
      }
    }
    if (block.y + block.h > pet.y + b.lip) return;
    block = null;
    if (isEgg()) return;
    chewT = 1.1;
    swallowT = 0;
    if (!blocks.length) say('banquet', true);
  }

  function update(dt) {
    clock += dt;
    pet.emoteT -= dt;
    glowT -= dt;
    knockT -= dt;
    pet.squash *= Math.exp(-9 * dt);
    if (pet.emoteT <= 0) pet.emote = null;
    if (bubbleT > 0 && (bubbleT -= dt) <= 0) bubble.hidden = true;

    if (evolve && (evolve.t += dt) > 2) {
      evolve = null;
      emote('happy', 3);
      burst('star', 12);
      hop(50);
      say('evolve', true);
    }

    updateLetters(dt);
    updateBlock(dt);

    if (ball) {
      ball.age += dt;
      ball.vy -= G * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (ball.y < 0) {
        ball.y = 0;
        ball.vy = Math.abs(ball.vy) > 12 ? -ball.vy * 0.68 : 0;
        ball.vx *= 0.88;
      }
      if (ball.x < 2 || ball.x > W - 2) {
        ball.x = Math.max(2, Math.min(W - 2, ball.x));
        ball.vx *= -0.8;
      }
      if (isEgg()) {
        const side = Math.sign(ball.x - pet.x) || 1;
        if (Math.abs(ball.x - pet.x) < 14 && ball.y < pet.y + body().top && side * ball.vx < 0) {
          ball.vx *= -0.9;
          ball.vy = 30;
          knockT = 0.9;
        }
        if (ball.age > 5) ball = null;
      }
    }

    // mosca
    if (fly && !tongue) {
      fly.t += dt;
      const tx = Math.max(8, Math.min(W - 8, pet.x + fly.side * 27)) + Math.sin(clock * 5) * 3;
      const ty = pet.y + body().my + 12 + Math.sin(clock * 8) * 3;
      const k = 1 - Math.exp(-3 * dt);
      fly.x += (tx - fly.x) * k;
      fly.y += (ty - fly.y) * k;
      if (fly.t > 1.5 && !block && !letters.length && !queue.length && pet.y === 0 && !pet.held) tongue = {t: 0};
    }
    if (tongue && fly) {
      tongue.t += dt;
      const b = body();
      if (tongue.t > 0.1) {
        const k = Math.min(1, (tongue.t - 0.1) / 0.14);
        tongue.from = tongue.from || {x: fly.x, y: fly.y};
        fly.x = tongue.from.x + (pet.x + b.mx - tongue.from.x) * k;
        fly.y = tongue.from.y + (pet.y + b.my - tongue.from.y) * k;
        if (k >= 1) {
          fly = tongue = null;
          gulpT = 0.15;
          chewT = 0.9;
          burst('heart', 2);
          say('fly', true);
        }
      }
    }

    if (!pet.held) {
      if (pet.y > 0 || pet.vy > 0) {
        pet.vy -= G * dt;
        pet.y += pet.vy * dt;
        pet.x = inside(pet.x + pet.vx * dt);
        if (pet.y <= 0) {
          pet.squash = Math.min(0.28, -pet.vy / 220);
          pet.y = 0;
          pet.vy = pet.vx = 0;
        }
      } else if (evolve || isEgg() || eating() || fly) {
        pet.crouch = 0;
      } else if (ball) {
        hopTo(inside(ball.x), dt, true);
        if (Math.abs(ball.x - pet.x) < 14 && ball.y < 12 && ball.age > 0.8) {
          ball = null;
          emote('happy', 2);
          hop(48);
          burst('star', 5);
          say('caught', true);
        }
      } else if (!st.sleeping && !pet.emote && !calm.matches) {
        if (pet.goal === null) {
          if ((pet.wait -= dt) <= 0) {
            pet.goal = inside(rand(0, W));
            if (st.food < 30) say('hungry');
          }
        } else if (hopTo(pet.goal, dt)) {
          pet.goal = null;
          pet.wait = rand(3, 8);
        }
      } else {
        pet.crouch = 0;
      }
    }

    if (st.sleeping && !pet.held && !evolve && (zzzT -= dt) <= 0) {
      zzzT = 1.6;
      bits.push({kind: 'z', x: pet.x + 10, y: pet.y + body().top - 2, vx: 2.5, vy: 6, life: 1.8});
    }
    if (isSad() && !isEgg() && !st.sleeping && !eating() && !evolve && (dropT -= dt) <= 0) {
      dropT = 1.8;
      bits.push({kind: 'drop', x: pet.x + 9, y: pet.y + body().top - 4, vx: 3, vy: 6, g: 40, life: 0.9});
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      if (b.g) b.vy -= b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if ((b.life -= dt) <= 0) bits.splice(i, 1);
    }
  }

  // pose
  function poseNow() {
    const p = {frame: 'sapo_normal', dw: 0, dh: 0, lean: 0, tint: 0};
    if (isEgg()) poseEgg(p);
    else poseFrog(p);
    if (calm.matches) Object.assign(p, {dw: 0, dh: 0, lean: 0});
    p.dw += Math.round(pet.squash * 32);
    p.dh -= Math.round(pet.squash * 64);
    return p;
  }

  const beat = speed => Math.floor(clock * speed) % 2;

  const nextLetter = () => (letters.length ? Math.min(...letters.map(l => l.y)) - (pet.y + body().my) : Infinity);

  function poseEgg(p) {
    const step = growth();
    p.frame = FRAMES[st.stage][step];
    p.dh = -beat(st.sleeping ? 0.8 : 1.6);
    if (glowT > 0) {
      p.tint = 0.35;
      p.dw = 3;
      p.dh = -3;
    }
    const hatching = st.stage === 1 && step === 3;
    if (pet.held) p.lean = Math.sin(clock * 14) * 7;
    else if (knockT > 0) p.lean = Math.sin(knockT * 22) * knockT * 9;
    else if (hatching && clock % 2 < 0.9) p.lean = Math.sin(clock * 40) * 4;
    else if (!st.sleeping && clock % 5 < 1) p.lean = Math.sin(clock * 12) * (st.stage === 1 ? 6 : 4);
  }

  function poseFrog(p) {
    const next = nextLetter();
    if (tongue) p.frame = 'sapo_comendo';
    else if (block) {
      if (!block.biting || block.t % MORDIDA < MORDIDA * 0.6) p.frame = 'sapo_comendo';
      else {
        p.dw = 4;
        p.dh = -4;
      }
    } else if (gulpT > 0 && next > 9) {
      p.dw = 2;
      p.dh = -2;
    } else if (next < 26) p.frame = 'sapo_comendo';
    else if (letters.length || queue.length) p.dh = 2;
    else if (chewT > 0) {
      p.dw = beat(8) * 4;
      p.dh = -beat(8) * 4;
    } else if (swallowT > 0) {
      p.frame = 'olhos_fechados';
      p.dw = 4;
      p.dh = -6;
    } else if (pet.held) {
      p.dh = 4;
      p.dw = -4;
      p.lean = Math.sin(clock * 10) * 4;
    } else if (pet.y > 0) {
      p.dh = 4;
      p.dw = -4;
    } else if (pet.crouch > 0) {
      p.dh = -8;
      p.dw = 6;
    } else if (st.sleeping && !ball && !fly) {
      p.frame = 'olhos_fechados';
      p.dw = 2;
      p.dh = -4 - beat(0.8) * 2;
    } else if (isSad()) {
      p.frame = 'sapo_triste';
      p.dw = 2;
      p.dh = -4;
    } else if (pet.emote === 'happy') {
      p.frame = 'sapo_feliz';
      p.dh = -beat(6) * 4;
      p.dw = beat(6) * 2;
    } else {
      if (clock % 4.3 < 0.13) p.frame = 'olhos_fechados';
      p.dh = -beat(1.6) * 2;
    }
  }

  const SHAPES = {
    heart: {c: '#ff5d7a', r: ['.x.x.', 'xxxxx', '.xxx.', '..x..']},
    star: {c: '#ffc21a', r: ['.x.', 'xxx', '.x.']},
    z: {c: '#7fa8d8', r: ['xxxx', '..x.', '.x..', 'xxxx']},
    crumb: {r: ['x']},
    drop: {c: '#6ec3f0', r: ['.x.', 'xxx', 'xxx']},
  };

  // cenario
  function drawScenery() {
    const total = canvas.height;
    const back = art['cenario/fundo'];
    if (back) {
      const w = (back.width * K) / 2,
        h = (back.height * K) / 2;
      const x0 = Math.round((canvas.width - w) / 2);
      const side = Math.max(0, Math.ceil(x0 / w));
      for (let i = -side; i <= side; i++) {
        ctx.save();
        ctx.translate(x0 + i * w + (i % 2 ? w : 0), 0);
        ctx.scale(i % 2 ? -1 : 1, 1);
        ctx.drawImage(back, 0, total - h, w, h);
        if (h < total) ctx.drawImage(back, 0, 0, back.width, 1, 0, 0, w, total - h);
        ctx.restore();
      }
    }
    const ground = art['cenario/chao'];
    if (ground)
      for (let x = 0; x < canvas.width; x += (ground.width * K) / 2)
        ctx.drawImage(ground, x, total - (ground.height * K) / 2, (ground.width * K) / 2, (ground.height * K) / 2);
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    const snap = v => Math.round(v * 2) * (K / 2);
    const r = (x, y, w, h, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(snap(x), snap(H - y - h), w * K, h * K);
    };
    const b = body();
    drawScenery();

    const flip = pet.dir > 0 ? -1 : 1;
    const bmx = b.mx * flip;
    const put = (row, p) => {
      applyPose(sheet, Math.max(0, FRAMES[row].indexOf(p.frame)), row, p);
      const D = K / 2;
      const tall = Math.min(ART + PAD, BODY[row].top * 2 + PAD);
      const w = posed.width + p.dw,
        h = tall + p.dh;
      ctx.save();
      ctx.translate(snap(pet.x), snap(H - pet.y));
      ctx.scale(flip, 1);
      ctx.drawImage(posed, 0, PAD + ART - tall, posed.width, tall, -Math.floor(w / 2) * D, -h * D, w * D, h * D);
      ctx.restore();
    };
    const still = {frame: '', dw: 0, dh: 0, lean: 0, tint: 0};
    if (evolve) {
      // evolucao
      const t = evolve.t / 2;
      let row = t > 0.85 || Math.sin(t * t * 40) <= 0 ? st.stage : evolve.from;
      if (t < 0.12) row = evolve.from;
      if (calm.matches) row = t < 0.5 ? evolve.from : st.stage;
      const quadros = FRAMES[row];
      const pose = {...still, frame: row === evolve.from && row <= 1 ? quadros[3] : quadros[0]};
      if (calm.matches || t < 0.12) put(row, pose);
      else put(row, {...pose, tint: 1});
    } else {
      put(st.stage, poseNow());
    }

    if (tongue && fly) {
      const k = Math.min(1, tongue.t / 0.1);
      const x0 = pet.x + bmx,
        y0 = pet.y + b.my - 2;
      const n = Math.ceil(Math.hypot(fly.x - x0, fly.y - y0));
      for (let i = 0; i <= n * k; i++) r(x0 + ((fly.x - x0) * i) / n - 1, y0 + ((fly.y - y0) * i) / n, 2, 2, '#f0708a');
    }
    if (fly) {
      const img = art[`objetos/mosca${1 + beat(16)}`] || art['objetos/mosca1'];
      if (img) {
        ctx.save();
        ctx.translate(snap(fly.x), snap(H - fly.y - 1));
        ctx.scale(fly.x < pet.x ? -1 : 1, 1);
        ctx.drawImage(img, (-img.width * K) / 4, (-img.height * K) / 4, (img.width * K) / 2, (img.height * K) / 2);
        ctx.restore();
      }
    }

    if (letters.length || block) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, canvas.width, snap(H - pet.y - b.lip));
      ctx.clip();
      if (block) {
        const {img, h} = block;
        if (isEgg() && block.biting)
          ctx.globalAlpha = Math.max(0.15, (block.y + h - pet.y - b.lip) / (h + b.top - b.lip));
        ctx.imageSmoothingEnabled = K < 4;
        ctx.drawImage(img, snap(pet.x + bmx - img.width / 8), snap(H - block.y) - h * K, (img.width * K) / 4, h * K);
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 1;
      }
      for (const l of letters) {
        const c = letterColor(l.ch);
        const dots = glyph(l.ch);
        if (isEgg()) ctx.globalAlpha = Math.max(0, Math.min(1, (l.y - pet.y - b.lip + 4) / 12));
        // contorno
        for (const [dx, dy] of dots) {
          r(pet.x + l.x * flip + dx - 0.5, l.y + dy, 1.5, 0.5, '#1d1b26');
          r(pet.x + l.x * flip + dx, l.y + dy - 0.5, 0.5, 1.5, '#1d1b26');
        }
        for (const [dx, dy] of dots) r(pet.x + l.x * flip + dx, l.y + dy, 0.5, 0.5, c);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    if (ball) {
      r(ball.x - 1, ball.y, 3, 5, '#e0405e');
      r(ball.x - 2, ball.y + 1, 5, 3, '#e0405e');
      r(ball.x - 1, ball.y + 3, 1, 1, '#ffd3da');
    }
    for (const p of bits) {
      const s = SHAPES[p.kind];
      ctx.globalAlpha = Math.min(1, p.life * 2);
      s.r.forEach((row, y) => [...row].forEach((ch, x) => ch === 'x' && r(p.x + x, p.y - y, 1, 1, p.c || s.c)));
      ctx.globalAlpha = 1;
    }

    if (!bubble.hidden) {
      const bw = bubble.offsetWidth,
        bh = bubble.offsetHeight;
      const right = scene.clientWidth - bw - 6;
      const left = eating() ? (pet.x > W / 2 ? 6 : right) : Math.max(6, Math.min(right, pet.x * S - bw / 2));
      const top = Math.max(4, scene.clientHeight - (floor + pet.y + b.top + 2) * S - bh);
      bubble.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    }
  }

  const SIZES = ['small', 'medium', 'large'];
  function resize() {
    const dpr = devicePixelRatio;
    const zoom = n => Math.max(1, Math.round(n * dpr));
    let z = zoom({small: 1, large: 3}[st.size] || 2);
    // tamanho auto
    if (!SIZES.includes(st.size)) while (z > 1 && (scene.clientHeight * dpr) / (z * 2) < 46) z--;
    K = z * 2;
    S = K / dpr;
    W = Math.max(32, Math.ceil(scene.clientWidth / S));
    floor = art['cenario/chao'] ? art['cenario/chao'].height / 4 : 0;
    H = Math.max(34, Math.ceil(scene.clientHeight / S) - floor);
    canvas.width = W * K;
    canvas.height = (H + floor) * K;
    canvas.style.width = `${W * S}px`;
    canvas.style.height = `${(H + floor) * S}px`;
    pet.x = inside(pet.x);
    if (pet.goal !== null) pet.goal = inside(pet.goal);
  }

  Promise.all([loadArt(), document.fonts.load(FONTE, 'aá').catch(() => {})]).then(() => {
    buildSheet();
    new ResizeObserver(resize).observe(scene);
    resize();
    pet.x = W / 2;
    let last = performance.now();
    (function frame(now) {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      update(dt);
      render();
      requestAnimationFrame(frame);
    })(last);
    vscode.postMessage({type: 'ready'});
  });
})();
