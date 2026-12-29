(() => {
  const $ = id => document.getElementById(id), $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const root = document.documentElement;
  const { games, contact, peakCcu } = window.ASTRON, stats = window.ASTRON_STATS;
  const fmt = new Intl.NumberFormat('en-GB');
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = t => t * t * (3 - 2 * t);
  let still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.toggle('still', still);

  games.forEach(g => Object.assign(g, stats.games[g.universe]));
  const sum = key => games.reduce((n, g) => n + g[key], 0);
  const total = sum('visits');
  // Short numbers for the cards. They are cut, never rounded up, so "7.3M+" is always true.
  const short = n => n >= 1e6 ? Math.floor(n / 1e5) / 10 + 'M' : n >= 1e5 ? Math.floor(n / 1e3) + 'K' : n >= 1e4 ? Math.floor(n / 100) / 10 + 'K' : fmt.format(n);

  /* ---------- Entrances ----------
     A part that has not played yet has the class "wait". reveal() swaps that for "enter", which
     carries the start delay in --d, and the stylesheet does the rest. */
  let begun = still; // false until the loading screen lifts
  const held = [];
  const hide = el => { if (!still) el.classList.add('wait'); return el; };
  function reveal(el, delay = 0, life = 3200) {
    if (!el.classList.contains('wait')) return;
    el.style.setProperty('--d', delay + 'ms');
    el.classList.add('enter'); el.classList.remove('wait');
    setTimeout(() => el.classList.remove('enter'), delay + life);
  }
  // Runs fn the first time el is scrolled to, but never while the loading screen is still up.
  const seen = (el, fn, part = .15) => new IntersectionObserver((entries, io) => {
    if (!entries.some(e => e.isIntersecting)) return;
    io.disconnect(); begun ? fn(0) : held.push(fn);
  }, { threshold: part, rootMargin: '0px 0px -8% 0px' }).observe(el);
  // Numbers run up from zero.
  function runUp(el, ms, delay = 0) {
    if (still) return;
    const els = $$('[data-count]', el).filter(e => +e.dataset.count > 9);
    const put = k => els.forEach(e => { const v = Math.round(e.dataset.count * k); e.textContent = 'short' in e.dataset ? short(v) : fmt.format(v); });
    put(0);
    setTimeout(() => {
      const t0 = performance.now();
      const tick = at => { const t = clamp((at - t0) / ms, 0, 1); put(1 - Math.pow(1 - t, 4)); if (t < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }, delay);
  }
  // Headings are cut into words so each word can rise on its own. Words joined by a
  // non-breaking space stay on one line together.
  function split(el) {
    let i = 0;
    const word = text => {
      const w = document.createElement('span'), s = document.createElement('span');
      w.className = 'w'; s.textContent = text; s.style.setProperty('--i', i++); w.append(s); return w;
    };
    (function walk(node) {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 1) return walk(n);
        if (n.nodeType !== 3) return;
        const out = document.createDocumentFragment();
        n.data.split(/([ \t\n]+)/).forEach(bit => {
          if (!bit) return;
          if (!bit.trim() && !bit.includes('\u00a0')) return out.append(' ');
          const parts = bit.split('\u00a0');
          if (parts.length === 1) return out.append(word(bit));
          const keep = document.createElement('span'); keep.className = 'nb';
          parts.forEach((p, k) => { if (k) keep.append('\u00a0'); if (p) keep.append(word(p)); });
          out.append(keep);
        });
        n.replaceWith(out);
      });
    })(el);
    el.classList.add('split');
  }

  /* ---------- Copy that depends on the numbers ---------- */
  // Each headline number is built as columns of digits, so every digit can roll into place.
  // A figure counted by Roblox is cut short and marked with a plus; one typed in by hand is shown just as it was given.
  const stat = (id, n, counted = true) => {
    const el = $(id), text = short(n), plus = counted && n >= 1e4;
    if (plus) el.title = fmt.format(n);
    el.removeAttribute('data-plus');
    el.innerHTML = `<span class="sr">${text}${plus ? '+' : ''}</span><span class="roll" aria-hidden="true">` + [...text].map((ch, i) => {
      if (!/\d/.test(ch)) return `<span class="ch">${ch}</span>`;
      const stop = 10 * (1 + i % 2) + +ch; // one or two full turns, then on to the digit
      return `<span class="col" style="--i:${i}"><span class="strip" style="--n:${stop}">${Array.from({ length: stop + 1 }, (_, d) => `<i>${d % 10}</i>`).join('')}</span></span>`;
    }).join('') + (plus ? '<span class="ch plus">+</span>' : '') + '</span>';
  };
  $('hero-total').textContent = (Math.floor(total / 1e5) / 10) + ' million';
  stat('n-visits', total); stat('n-favs', sum('favourites')); stat('n-ccu', peakCcu, false);
  $('sky-count').textContent = fmt.format(window.Stars.counts.reduce((a, b) => a + b, 0)) + ' stars';
  $('updated').dateTime = stats.updated;
  $('updated').textContent = new Date(stats.updated + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  // A way to reach us: a link where there is an address to open, a button that copies the name where
  // there is only a name (a Discord username), and a dashed placeholder where nothing has been filled in.
  const way = (text, url, copy) => {
    const li = document.createElement('li'), el = document.createElement(url ? 'a' : copy ? 'button' : 'span');
    el.className = 'btn' + (url || copy ? '' : ' slot'); el.textContent = text;
    if (url) { el.href = url; if (url.startsWith('http')) { el.target = '_blank'; el.rel = 'noopener'; } }
    else if (copy) {
      el.type = 'button'; el.title = 'Copy our Discord username'; el.setAttribute('aria-live', 'polite');
      let back = 0;
      el.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(copy); el.textContent = 'Copied: ' + copy; } catch (e) { el.textContent = 'Add us on Discord: ' + copy; } // where copying is not allowed, the name is at least spelt out
        clearTimeout(back); back = setTimeout(() => { el.textContent = text; }, 2000);
      });
    }
    li.append(el); $('ways').append(li);
  };
  const discord = contact.discord;
  discord.url ? way(discord.label || 'Discord', discord.url) : discord.label ? way('Discord: ' + discord.label, '', discord.label) : way('Your Discord goes here');
  contact.email ? way(contact.email, 'mailto:' + contact.email) : way('Your email goes here');

  /* ---------- Headings and the numbers panel ---------- */
  $$('h1, .head h2').forEach(split);
  $$('[data-rise]').forEach(el => { hide(el); seen(el, base => reveal(el, base)); });
  const panel = $('totals');
  hide(panel); seen(panel, base => reveal(panel, base));
  $$('div', panel).forEach((cell, k) => {
    hide(cell);
    seen(cell, base => {
      const d = base + (innerWidth > 760 ? k * 170 : 0); // side by side they go one after another
      reveal(cell, d, 4600);
      setTimeout(() => cell.querySelector('dd').classList.add('done'), d + 2100);
    }, .5);
  });

  /* ---------- Games: the most played one as a wide banner, the rest as cards in a row that slides ---------- */
  // In the single-file copy of the site the pictures are packed into the page and looked up here.
  const packed = window.ASTRON_FILES || {};
  const shot = (g, i) => { const path = `assets/${g.id}-${i + 1}.webp`; return packed[path] || path; };
  const ARROW = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 11.5l7-7M5.5 4.5h6v6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  const fact = (label, n) => `<div><dd data-count="${n}" data-short${n >= 1e4 ? ' data-plus' : ''} title="${fmt.format(n)}">${short(n)}</dd><dt>${label}</dt></div>`;
  // The game that gained the most visits between the last two readings from Roblox.
  const riser = games.reduce((a, g) => g.gain > 9999 && (!a || g.gain > a.gain) ? g : a, null);
  const cards = games.map((g, i) => {
    const a = document.createElement('a'), top = i === 0, tag = top ? 'Most played' : g === riser ? 'Fastest growing' : '';
    a.className = 'game' + (top ? ' feature' : ''); a.href = g.url; a.target = '_blank'; a.rel = 'noopener';
    a.setAttribute('aria-label', `${g.name}: ${fmt.format(g.visits)} visits. Play on Roblox`);
    // the banner sets its screenshot on a blurred copy of itself, so the picture is never cropped
    a.innerHTML = `<div class="art">${top ? `<img class="back" src="${shot(g, 0)}" alt="" aria-hidden="true">` : ''}<div class="screen"><img src="${shot(g, 0)}" width="768" height="432" alt="${g.alt[0]}"><img class="over" src="${shot(g, 0)}" width="768" height="432" alt="" aria-hidden="true"><i class="wipe"></i>` +
      `<span class="pill live"><i></i>Live</span>${tag ? `<span class="pill tag">${tag}</span>` : ''}<div class="bars">${'<i></i>'.repeat(g.alt.length)}</div></div></div>` +
      `<div class="info"><div class="name"><h3>${g.name}</h3>${top ? '' : `<span class="go">${ARROW}</span>`}</div><p class="line">${g.line}</p>` +
      `<dl class="facts">${fact('Visits', g.visits)}${fact('Favourites', g.favourites)}${top ? fact('Likes', g.likes) : ''}</dl>` +
      `${top ? `<span class="play">Play on Roblox ${ARROW}</span>` : ''}</div>`;
    if (top) $('grid').append(a);
    else { // a card in the row rides in a holder, which is what slides; the card keeps its own tilt and entrance
      const slot = document.createElement('div');
      slot.className = 'slot'; slot.append(a); $('rail').append(slot);
    }
    return { el: a, g, shot: 0, t: -i * 1.15, run: 0, on: false, keyed: false, seen: false, screen: a.querySelector('.screen'), under: a.querySelector('.screen img'), over: a.querySelector('.over'), back: a.querySelector('.back'), wipe: a.querySelector('.wipe'), bars: [...a.querySelectorAll('.bars i')] };
  });

  // Each card glows faintly in the main colour of the picture it is showing.
  const tones = new Map(), dot = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  dot.canvas.width = dot.canvas.height = 8;
  function tone(img) {
    const key = img.getAttribute('src');
    if (!tones.has(key)) {
      let rgb = '120 170 220';
      try {
        dot.drawImage(img, 0, 0, 8, 8);
        const d = dot.getImageData(0, 0, 8, 8).data, c = [0, 0, 0];
        for (let i = 0; i < d.length; i += 4) { c[0] += d[i]; c[1] += d[i + 1]; c[2] += d[i + 2]; }
        const m = (c[0] + c[1] + c[2]) / 192;
        rgb = c.map(v => Math.round(clamp(m + (v / 64 - m) * 1.9, 0, 255))).join(' '); // pushed away from grey
      } catch (e) {}
      tones.set(key, rgb);
    }
    return tones.get(key);
  }

  // The next screenshot is wiped across the old one, the way these games clean a surface.
  const WIPE = 'cubic-bezier(.65,0,.2,1)';
  async function show(c, si) {
    const src = shot(c.g, si), run = ++c.run;
    c.shot = si; c.t = 0;
    c.bars.forEach((b, k) => b.classList.toggle('on', k === si));
    const next = new Image(); next.src = src;
    await next.decode().catch(() => {});
    if (run !== c.run) return;
    [c.over, c.wipe].forEach(el => el.getAnimations().forEach(a => a.cancel()));
    c.under.src = c.over.src; c.over.src = src; c.under.alt = c.g.alt[si];
    if (c.back) c.back.src = src;
    c.el.style.setProperty('--glow', tone(next));
    if (still) return;
    const opts = { duration: 620, easing: WIPE };
    c.over.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], opts);
    c.wipe.animate([{ left: '0%', opacity: 1 }, { left: '100%', opacity: 1 }], opts);
  }
  const canHover = matchMedia('(hover: hover)').matches; // false on a phone, which has no mouse to rest on a card
  cards.forEach((c, i) => {
    c.bars[0].classList.add('on');
    const first = () => c.el.style.setProperty('--glow', tone(c.under));
    c.under.complete && c.under.naturalWidth ? first() : c.under.addEventListener('load', first, { once: true });
    const flat = () => { c.el.style.setProperty('--rx', '0deg'); c.el.style.setProperty('--ry', '0deg'); };
    c.el.addEventListener('pointerleave', flat);
    // a card reached with the keyboard shows its pictures the way one under the mouse does
    c.el.addEventListener('focus', () => { c.keyed = c.el.matches(':focus-visible'); });
    c.el.addEventListener('blur', () => { c.keyed = false; flat(); });
    // the card leans towards the cursor, and a light follows it
    c.el.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || still) return;
      const b = c.el.getBoundingClientRect(), px = (e.clientX - b.left) / b.width, py = (e.clientY - b.top) / b.height, k = i ? 4.5 : 2.2;
      c.el.style.setProperty('--rx', ((.5 - py) * k).toFixed(2) + 'deg'); c.el.style.setProperty('--ry', ((px - .5) * k).toFixed(2) + 'deg');
      c.el.style.setProperty('--gx', (px * 100).toFixed(1) + '%'); c.el.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
    });
    new IntersectionObserver(e => { c.seen = e[0].isIntersecting; }, { threshold: .3 }).observe(c.el);
    // The card tips up into place, its picture is wiped in, then its numbers run up.
    hide(c.el);
    c.enter = d => {
      const waiting = c.el.classList.contains('wait');
      reveal(c.el, d, 2800);
      if (still || !waiting) return;
      const opts = { duration: 1000, delay: d + 160, easing: WIPE, fill: 'backwards' };
      c.screen.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], opts);
      c.wipe.animate([{ left: '0%', opacity: 1 }, { left: '100%', opacity: 1 }], opts);
      runUp(c.el, 1600, d + 480);
    };
  });
  seen(cards[0].el, cards[0].enter);

  /* The other games pass by in a row that never stops: it slides slowly to the left and comes
     round again, two games in view on a wide screen, one and a bit on a phone. It can be pulled
     along with the mouse or a finger and pushed with the arrows, and it holds still for the keyboard. */
  const rail = $('rail'), slots = [...rail.children], track = $('track');
  // the cards in the row come up one after another the first time the row is reached
  seen(rail, base => cards.slice(1).forEach((c, k) => c.enter(base + k * 150)));
  const mod = (v, m) => (v % m + m) % m;
  // one card and the gap beside it, the width of the row, its faded edges, and the speed it slides at
  let step = 0, wide = 0, bleed = 0, pace = 0, loops = false;
  let offset = 0, vel = 0, glide = null, drag = null, dragged = false, shown = false;
  const lap = () => slots.length * step; // once round
  const end = () => Math.max(0, lap() - (step - slots[0].offsetWidth) - (wide - 2 * bleed)); // as far as a row too short to go round can be pulled
  const inView = () => Math.max(1, Math.floor((wide - 2 * bleed + 23) / step)); // whole cards across; the 23 is the gap after the last one, and a pixel to spare
  // Where a card stands now. One that has left on the left comes back in on the right, changing sides out of sight.
  const spot = i => loops ? mod(i * step - offset + step + bleed, lap()) - step - bleed : i * step - offset;
  function place() {
    if (!step) return;
    if (!loops) offset = clamp(offset, 0, end()); else if (!glide && !drag) offset = mod(offset, lap());
    slots.forEach((el, i) => {
      const x = (spot(i) - i * step).toFixed(2);
      if (el.x !== x) { el.x = x; el.style.transform = `translate3d(${x}px, 0, 0)`; }
    });
    const at = (mod(offset, lap()) / lap()).toFixed(4);
    if (track.at !== at) { track.at = at; track.style.setProperty('--at', at); }
  }
  if (slots.length) new ResizeObserver(() => {
    const was = step;
    step = slots.length > 1 ? slots[1].offsetLeft - slots[0].offsetLeft : slots[0].offsetWidth;
    wide = rail.clientWidth; bleed = parseFloat(getComputedStyle(rail).paddingLeft) || 0;
    if (!step) return;
    loops = lap() >= wide + step; pace = clamp(step / 16, 18, 48); // a card takes sixteen seconds to pass
    if (was) { const k = step / was; offset *= k; if (glide) { glide.from *= k; glide.by *= k; } if (drag) drag.from *= k; }
    track.style.setProperty('--part', clamp((wide - 2 * bleed) / lap(), .1, 1).toFixed(4));
    place();
  }).observe(rail);
  new IntersectionObserver(e => { shown = e[0].isIntersecting; }).observe(rail);
  rail.addEventListener('scroll', () => { rail.scrollLeft = 0; }); // only the cards move, never the row itself

  // Called every frame. Left alone the row keeps its slow pace; after a pull or a push it eases back to it.
  function drift(dt) {
    if (!step || !shown && !glide && !drag) return;
    if (glide) {
      glide.t += dt;
      const k = still ? 1 : clamp(glide.t / glide.dur, 0, 1);
      offset = glide.from + glide.by * ease(k);
      if (k >= 1) { glide = null; vel = 0; }
    } else if (!drag || !drag.live) {
      // it waits under a pressed finger or button, and while someone is moving through the cards with the keyboard
      const free = loops && begun && !drag && !document.hidden && !rail.querySelector(':focus-visible');
      vel = still ? 0 : vel + ((free ? pace : 0) - vel) * (1 - Math.exp(-dt * 2.4));
      offset += vel * dt;
    }
    place();
  }

  // The arrows push the row on by what is in view, and leave it square on a card.
  function turn(dir) {
    if (!step) return;
    const q = (glide ? glide.from + glide.by : offset) / step, n = inView();
    let to = (dir > 0 ? Math.ceil(q + .25) + n - 1 : Math.floor(q - .25) - n + 1) * step;
    if (!loops) to = clamp(to, 0, end());
    glide = { from: offset, by: to - offset, t: 0, dur: .85 }; wake();
  }
  [$('prev'), $('next')].forEach((b, k) => b.addEventListener('click', () => turn(k ? 1 : -1)));
  // A card reached with the keyboard is brought round to the front, the shorter way.
  rail.addEventListener('focusin', e => {
    const i = slots.indexOf(e.target.closest('.slot'));
    if (i < 0 || !step || !e.target.matches(':focus-visible')) return;
    const at = spot(i);
    if (at > -1 && at + slots[i].offsetWidth < wide - 2 * bleed + 1) return;
    let by = loops ? mod(i * step - offset, lap()) : clamp(i * step, 0, end()) - offset;
    if (loops && by > lap() / 2) by -= lap();
    glide = { from: offset, by, t: 0, dur: .6 }; wake();
  });
  rail.addEventListener('keydown', e => {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, i = slots.indexOf(document.activeElement.closest('.slot'));
    if (dir && i >= 0) { e.preventDefault(); slots[mod(i + dir, slots.length)].firstElementChild.focus(); }
  });
  // a sideways swipe on a trackpad moves it too
  rail.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault(); glide = null; offset += e.deltaX * (e.deltaMode ? 16 : 1); wake();
  }, { passive: false });

  // Pulled with the mouse or a finger, the row follows the hand, then coasts and settles back to its own pace.
  rail.addEventListener('dragstart', e => e.preventDefault());
  rail.addEventListener('pointerdown', e => {
    if (e.isPrimary && e.button === 0) drag = { id: e.pointerId, x: e.clientX, from: offset, live: false, lx: e.clientX, lt: e.timeStamp, v: 0 };
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.live) {
      if (Math.abs(e.clientX - drag.x) < 8) return;
      drag.live = true; drag.x = e.clientX; drag.from = offset; glide = null; rail.classList.add('dragging');
    }
    const ms = e.timeStamp - drag.lt;
    if (ms > 0) { drag.v = lerp(drag.v, (drag.lx - e.clientX) / ms * 1000, .5); drag.lx = e.clientX; drag.lt = e.timeStamp; }
    offset = drag.from - (e.clientX - drag.x); wake();
  });
  const drop = e => {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    drag = null;
    if (!d.live) return;
    rail.classList.remove('dragging');
    dragged = true; setTimeout(() => { dragged = false; }, 60); // the click that ends a pull must not open the game
    vel = e.type === 'pointerup' && e.timeStamp - d.lt < 90 ? clamp(d.v, -2600, 2600) : 0; // let go while moving, it coasts
    wake();
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  rail.addEventListener('click', e => { if (dragged) { e.preventDefault(); e.stopPropagation(); } }, true);

  /* ---------- Star field ---------- */
  const field = $('field'), labels = $('field-labels');
  const sky = { mix: 0, want: 0, hover: -1, mx: -999, my: -999, seen: false, born: still, birth: still ? 1 : 0 };
  const tags = games.map((g, i) => {
    const li = document.createElement('li');
    li.style.setProperty('--i', i);
    li.innerHTML = `${g.name}<span data-count="${g.visits}">${fmt.format(g.visits)}</span>`;
    labels.append(li); return li;
  });
  const arrange = byGame => {
    const first = !sky.seen;
    sky.seen = true; sky.want = byGame ? 1 : 0; if (still) sky.mix = sky.want;
    field.classList.toggle('all', !byGame);
    $('mode-all').setAttribute('aria-pressed', !byGame); $('mode-game').setAttribute('aria-pressed', byGame);
    if (first && byGame && !still) { // the first time, the names follow their stars in one by one
      field.classList.add('first'); setTimeout(() => field.classList.remove('first'), 3000);
      runUp(labels, 1500, 1100);
    }
    wake();
  };
  $('mode-all').addEventListener('click', () => arrange(false));
  $('mode-game').addEventListener('click', () => arrange(true));
  let discs = [];
  field.addEventListener('pointermove', e => {
    const b = field.getBoundingClientRect(); sky.mx = e.clientX - b.left; sky.my = e.clientY - b.top;
    sky.hover = sky.want ? discs.findIndex(d => Math.hypot(d.x - sky.mx, d.y - sky.my) < d.r + 22) : -1;
    tags.forEach((t, i) => { t.style.opacity = sky.want && sky.hover >= 0 && sky.hover !== i ? .35 : ''; });
    wake();
  });
  field.addEventListener('pointerleave', () => { sky.mx = sky.my = -999; sky.hover = -1; tags.forEach(t => { t.style.opacity = ''; }); wake(); });
  // The stars spiral in as one galaxy, then sort themselves into one disc per game.
  if (!still) { field.classList.add('all'); $('mode-all').setAttribute('aria-pressed', 'true'); $('mode-game').setAttribute('aria-pressed', 'false'); }
  seen(field, base => {
    setTimeout(() => { sky.born = true; wake(); }, base);
    setTimeout(() => { if (!sky.seen) arrange(true); }, base + 1700);
  }, .3);

  /* ---------- What we do ---------- */
  const offers = $$('.card');
  offers.forEach((el, i) => { hide(el); seen(el, base => reveal(el, base + (innerWidth > 760 ? i * 140 : 0))); });

  /* ---------- Pointer, pulse and small touches ---------- */
  const pointer = { x: 0, y: 0, at: -1e9, mouse: false, inside: false };
  const point = e => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now(); pointer.mouse = e.pointerType === 'mouse'; pointer.inside = true; wake(); };
  addEventListener('pointermove', point, { passive: true });
  ['pointerleave', 'mouseleave'].forEach(name => root.addEventListener(name, () => { pointer.inside = false; })); // the mouse has left the page
  const pulse = { at: 9, power: 0 };
  addEventListener('pointerdown', e => {
    point(e);
    if (!e.target.closest('a,button') && !still) { pulse.at = 0; pulse.power = 1; }
  }, { passive: true });

  // buttons lean a little towards the cursor
  $$('a.btn, button.btn, .nav-cta').forEach(el => {
    el.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || still) return;
      const b = el.getBoundingClientRect();
      el.style.setProperty('--mx', ((e.clientX - b.left - b.width / 2) * .2).toFixed(1) + 'px');
      el.style.setProperty('--my', ((e.clientY - b.top - b.height / 2) * .3).toFixed(1) + 'px');
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--mx', '0px'); el.style.setProperty('--my', '0px'); });
  });
  // a soft light follows the cursor across the numbers panel and the three cards
  [panel, ...offers].forEach(el => el.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const b = el.getBoundingClientRect();
    el.style.setProperty('--gx', ((e.clientX - b.left) / b.width * 100).toFixed(1) + '%'); el.style.setProperty('--gy', ((e.clientY - b.top) / b.height * 100).toFixed(1) + '%');
  }));
  // Shooting stars cross the sky behind the page: one now and then at the top, more of them further
  // down, and a few together the first time each part of the page comes up.
  const comets = Array.from({ length: 5 }, () => { const el = document.createElement('i'); el.className = 'shoot'; el.setAttribute('aria-hidden', 'true'); document.body.append(el); return el; });
  let nextComet = 1e9, cometNo = 0;
  function shoot(deg, wait = 0) {
    if (still || document.hidden) return;
    // at the top of the page it keeps to the left, clear of the planet, which it would otherwise pass in front of
    const top = scrollY < H * .8, el = comets[cometNo++ % comets.length], big = Math.random();
    if (!deg || top) deg = !top && Math.random() < .5 ? 22 + Math.random() * 16 : 158 - Math.random() * 16;
    const rad = deg * Math.PI / 180, far = 360 + Math.random() * 340 + big * 260, len = Math.round(120 + big * 200);
    // x and y are where its tail starts; its head is one length further along
    const x = W * (top ? .2 + Math.random() * .32 : .06 + Math.random() * .88) + 160 - len, y = H * (.04 + Math.random() * (top ? .42 : .6));
    el.style.rotate = deg + 'deg'; el.style.width = len + 'px'; el.style.height = big > .66 ? '2px' : '1px';
    const lit = .6 + big * .4;
    el.animate([{ translate: `${x}px ${y}px`, opacity: 0 }, { opacity: lit, offset: .2 }, { opacity: lit, offset: .55 },
      { translate: `${x + Math.cos(rad) * far}px ${y + Math.sin(rad) * far}px`, opacity: 0 }], { duration: 850 + Math.random() * 500 + big * 300, delay: wait, easing: 'cubic-bezier(.3,0,.7,1)' });
  }
  // several at once fly the same way, like a real shower
  function shower(n) {
    const deg = Math.random() < .5 ? 24 + Math.random() * 12 : 156 - Math.random() * 12;
    for (let k = 0; k < n; k++) shoot(deg + (Math.random() - .5) * 5, k * (170 + Math.random() * 260));
  }
  $$('main > section:not(.hero):not(.sky)').forEach(el => seen(el, base => setTimeout(() => shower(Math.random() < .35 ? 3 : 2), base + 300), .1));

  const motion = $('motion');
  const label = () => { motion.setAttribute('aria-pressed', still); motion.textContent = still ? 'Play motion' : 'Pause motion'; };
  motion.addEventListener('click', () => {
    still = !still; root.classList.toggle('still', still); label();
    if (still) { // everything that was still waiting to play is simply shown
      sky.mix = sky.want = sky.seen ? sky.want : 1; sky.seen = sky.born = true; sky.birth = dawn = 1;
      field.classList.toggle('all', !sky.want); $('mode-all').setAttribute('aria-pressed', !sky.want); $('mode-game').setAttribute('aria-pressed', !!sky.want);
      $$('.wait').forEach(el => el.classList.remove('wait'));
    }
    wake();
  });

  /* ---------- Scene: one planet in the hero, its horizon behind the footer ---------- */
  const nav = $('nav'), hero = $('hero'), foot = $('contact');
  const links = $$('.nav nav a').map(a => ({ a, el: document.querySelector(a.hash), top: 0, end: 0 }));
  const serif = $$('h1 em .w');
  // things that move with the scroll position while they are on screen
  const scrubs = [panel, ...offers].map(el => ({ el, on: false }));
  scrubs.forEach(s => new IntersectionObserver(e => { s.on = e[0].isIntersecting; }).observe(s.el));
  let W = innerWidth, H = innerHeight, tall = 1, dawn = still ? 1 : 0;
  function measure() {
    W = innerWidth; H = innerHeight;
    tall = Math.max(1, root.scrollHeight - H);
    window.Space.resize();
    const f = field.getBoundingClientRect();
    window.Stars.resize(f.width, f.height);
    discs = window.Stars.layout(f.width, f.height);
    tags.forEach((t, i) => { t.style.transform = `translate(${discs[i].x}px,${discs[i].label}px)`; });
    links.forEach((l, i) => { l.top = l.el.offsetTop; l.end = l.top + l.el.offsetHeight; if (i) links[i - 1].end = l.top; });
    // the colour runs once across each line of the serif words, not once per word
    const rows = new Map();
    serif.forEach(w => rows.set(w.offsetTop, [...(rows.get(w.offsetTop) || []), w]));
    rows.forEach(row => {
      const x0 = Math.min(...row.map(w => w.offsetLeft)), x1 = Math.max(...row.map(w => w.offsetLeft + w.offsetWidth));
      row.forEach(w => { w.firstChild.style.backgroundSize = `${x1 - x0}px 100%`; w.firstChild.style.backgroundPosition = `${x0 - w.offsetLeft}px 0`; });
    });
    wake();
  }
  function scene() {
    const small = W <= 760, top = 1 - scrollY / (H * .9);
    if (top > 0) {
      const r = small ? W * .36 : Math.min(H * .36, W * .24);
      const x = small ? W * .8 : W * .88, y = (small ? 150 : H * .3) - scrollY * .85;
      return { kind: 'hero', x, y, r, ring: 1, k: .28, key: 1, level: ease(clamp(top * 1.4, 0, 1)), glint: small ? .75 : .85, big: small ? .42 : .55,
        rest: [x - r * 1.12, y + r * .42], keep: small ? [W * .1, -H, W, y + r * 1.15] : [W * .5, -H, W, H * 2] };
    }
    const b = foot.getBoundingClientRect();
    if (b.top < H) {
      const r = Math.max(W * 1.7, 1100);
      return { kind: 'foot', x: W / 2, y: b.bottom - b.height * .3 + r, r, ring: 0, k: .28, key: 0, level: .62 * ease(clamp((H - b.top) / (b.height * .7), 0, 1)), glint: .8, big: .5 };
    }
    const f = field.getBoundingClientRect(), over = sky.mx > -900 && f.bottom > 0 && f.top < H;
    return { kind: 'field', x: W * 3, y: -H * 3, r: 10, ring: 0, k: .28, key: 0, level: 0, glint: over ? .7 : 0, big: .4 };
  }

  /* ---------- Frame loop ---------- */
  const star = { x: 0, y: 0, z: -.7, glint: 0, kind: '' };
  let time = 12, last = 0, queued = false, lastY = scrollY, speed = 0;
  const wake = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  const set = (el, name, value) => { const key = 'v' + name; if (el[key] !== value) { el[key] = value; el.style.setProperty(name, value); } };

  function frame(at) {
    queued = false;
    const gap = at - last, dt = clamp(gap / 1000, 0, .05); last = at;
    if (!still) { time += dt; if (begun) dawn = Math.min(1, dawn + clamp(gap, 0, 400) / 2000); window.Space.pace && window.Space.pace(gap); } else dawn = 1;
    const y = scrollY, v = scene(), soft = k => still ? 1 : 1 - Math.exp(-dt * k);
    // how fast the page is being scrolled: it pulls the background stars into streaks
    speed = lerp(speed, dt > 0 ? (y - lastY) / dt : 0, soft(9)); lastY = y;
    const since = performance.now() - pointer.at;
    const grip = still ? (since < 1e8 ? 1 : 0) : ease(clamp(1 - (since - 5000) / 2500, 0, 1));

    let tx, ty;
    if (v.kind === 'hero') {
      // At rest the star hangs off the planet's lower left; the pointer pulls it around.
      const rx = v.rest[0] + Math.sin(time * .21) * v.r * .1, ry = v.rest[1] + Math.cos(time * .17) * v.r * .12;
      tx = clamp(lerp(rx, lerp(v.x, pointer.x, .6), grip), v.keep[0], v.keep[2]);
      ty = clamp(lerp(ry, lerp(v.y, pointer.y, .85), grip), v.keep[1], v.keep[3]);
    } else if (v.kind === 'foot') {
      tx = lerp(W * (.5 + .22 * Math.sin(time * .14)), clamp(pointer.x, W * .08, W * .92), grip);
      const dx = (tx - v.x) / v.r; ty = v.y - v.r * Math.sqrt(1 - dx * dx) - 16;
    } else { tx = pointer.x; ty = pointer.y; }
    if (star.kind !== v.kind) { star.kind = v.kind; star.x = tx; star.y = ty; star.glint = 0; }
    const s = soft(5); star.x = lerp(star.x, tx, s); star.y = lerp(star.y, ty, s);
    star.glint = lerp(star.glint, v.glint, soft(4));
    const off = Math.hypot(star.x - v.x, star.y - v.y) / v.r;
    star.z = lerp(star.z, v.kind === 'hero' ? -.7 + 2.3 * ease(clamp((1.06 - off) / .4, 0, 1)) : -.7, soft(7));
    pulse.at += dt * 3.2; pulse.power *= Math.exp(-dt * 1.1);
    const on = ease(dawn), shown = v.kind === 'field' ? 1 : v.level;
    // The sky fills with stars below the top of the page, and thins out again behind the stars that are being counted.
    const fb = field.getBoundingClientRect(), cover = clamp((Math.min(fb.bottom, H) - Math.max(fb.top, 0)) / Math.min(H, fb.height || H), 0, 1);
    const deep = lerp(.3, 1, ease(clamp(y / (H * .85), 0, 1))) * (1 - .8 * ease(cover));
    window.Space.draw({ time, x: v.x, y: v.y, r: v.r, ring: v.ring, k: v.k, key: v.key, glint: star.glint * shown * on, big: v.big,
      fade: v.level * (.08 + .92 * on), sky: ease(clamp(dawn * 1.7, 0, 1)), warp: still ? 0 : clamp(Math.abs(speed) / 1500, 0, 1) * 3.2,
      drift: y / H, deep, sx: star.x, sy: star.y, sz: star.z, pulseAt: pulse.at, pulse: pulse.power });

    // A card flips through its screenshots only while the mouse rests on it, or the keyboard is on it.
    // Which card that is gets asked every frame, because the row slides along under a mouse that is not
    // moving. A touch screen has no mouse to rest anywhere, so there the pictures change by themselves.
    if (!still && !document.hidden) {
      const at = pointer.mouse && pointer.inside ? document.elementFromPoint(pointer.x, pointer.y) : null, hot = at && at.closest('.game');
      cards.forEach(c => {
        const on = c.el === hot || c.keyed;
        if (on && !c.on) c.t = Math.max(c.t, .9); // the first change comes quickly
        c.on = on;
        if (!on && (canHover || !c.seen)) return;
        c.t += dt;
        if (c.t > (on ? 1.5 : 5.4)) show(c, (c.shot + 1) % c.g.alt.length);
      });
    }
    drift(dt);
    if (fb.bottom > 0 && fb.top < H) {
      if (sky.born && sky.birth < 1) sky.birth = still ? 1 : Math.min(1, sky.birth + dt / 1.9);
      sky.mix = still ? sky.want : clamp(sky.mix + Math.sign(sky.want - sky.mix) * dt / 2.1, 0, 1);
      if (Math.abs(sky.want - sky.mix) < .012) sky.mix = sky.want;
      window.Stars.draw({ time, mix: sky.mix, mx: sky.mx, my: sky.my, hover: sky.hover, birth: sky.birth });
    }
    if (begun && !still && !document.hidden && time > nextComet) {
      const top = y < H * .8;
      nextComet = time + (top ? 6 + Math.random() * 9 : cover > .5 ? 5 + Math.random() * 6 : 2.6 + Math.random() * 4.2);
      top || Math.random() > .25 ? shoot() : shower(2);
    } else if (y >= H * .8 && nextComet - time > 7) nextComet = time + 2 + Math.random() * 3; // a long wait set at the top is cut short further down

    // Everything below writes to the page, so it comes after all the measuring above.
    const moved = scrubs.filter(sc => sc.on).map(sc => { const b = sc.el.getBoundingClientRect(); return [sc.el, clamp((H - b.top) / (H + b.height), 0, 1).toFixed(3)]; });
    moved.forEach(([el, p]) => set(el, '--p', p));
    nav.classList.toggle('solid', y > 24);
    set(nav, '--scroll', clamp(y / tall, 0, 1).toFixed(4));
    set(hero, '--hs', clamp(y / (H * .75), 0, 1).toFixed(3));
    const here = y + H * .4;
    links.forEach(l => { const now = here >= l.top && here < l.end; if (l.now !== now) { l.now = now; now ? l.a.setAttribute('aria-current', 'true') : l.a.removeAttribute('aria-current'); } });
    if (!still) wake();
  }

  /* ---------- Start: the loading screen first, then the top of the page builds itself ---------- */
  hide(nav); hide(hero);
  function begin() {
    if (begun) return;
    begun = true; nextComet = time + 5;
    reveal(nav, 100); reveal(hero, 180, 4200);
    held.splice(0).forEach(fn => fn(750));
    wake();
  }
  const fonts = Promise.race([document.fonts ? document.fonts.ready : 0, new Promise(done => setTimeout(done, 3500))]);
  if (!still && !(window.Intro && window.Intro.play({ count: window.Stars.counts.reduce((a, b) => a + b, 0), ready: fonts, onRelease: begin }))) {
    root.classList.remove('loading', 'locked');
    fonts.then(begin);
  }

  if (still) { sky.mix = sky.want = 1; sky.seen = true; }
  label(); measure();
  addEventListener('resize', measure);
  addEventListener('load', measure);
  fonts.then(measure);
  new ResizeObserver(() => { if (document.body.offsetHeight !== measure.h) { measure.h = document.body.offsetHeight; measure(); } }).observe(document.body);
  addEventListener('scroll', wake, { passive: true });
})();
