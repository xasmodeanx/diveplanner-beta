// Original synthesized samples, mono at 24 kHz. No network or microphone.
// Allocate only after opt-in. Each scene cancels the previous effects.
function createCoveSound($) {
  const sr = 24000,
    tau = 2 * Math.PI,
    sin = Math.sin,
    exp = Math.exp,
    hz = (m) => 440 * 2 ** ((m - 69) / 12);
  function score(id) {
    let seed = 87203,
      noise = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2147483648 - 1;
    const seconds = {
      chuckle: 1,
      cheer: 0.95,
      hm: 0.8,
      oh: 0.8,
      bub: 8.8,
      wink: 8.8,
      duo: 8.8,
      shore: 4.5,
      dive: 2.2,
      ok: 0.75,
      fin: 1,
      fanfare: 2.7,
    }[id];
    const out = new Float32Array(sr * seconds);

    function lay(s, d, vol, fn, a = 0.004, r = 0.018, crush = 512, hold = 1) {
      let y = 0,
        off = Math.round(s * sr),
        n = Math.min(Math.round(d * sr), out.length - off);
      for (let i = 0; i < n; i++) {
        if (i % hold === 0) y = Math.round(fn(i / sr, i / n) * crush) / crush;
        out[off + i] += vol * y * Math.min(1, i / (a * sr), (n - 1 - i) / (r * sr));
      }
    }
    function reson(f, b) {
      let k = exp((-Math.PI * b) / sr),
        w = 2 * k * Math.cos((tau * f) / sr),
        a = 0,
        c = 0;
      return (x) => {
        let v = w * a - k * k * c + (1 - k) * x;
        c = a;
        a = v;
        return v;
      };
    }
    function syll(s, d, start, top, end, vowel, vol) {
      let ph = 0;
      let [f, g] = vowel,
        form = reson(f, 155),
        upper = reson(g, 210),
        breath = reson(1200, 540);
      lay(
        s,
        d,
        vol,
        (t, u) => {
          let q = Math.min(1, u / 0.31),
            p = start + (top - start) * q * (2 - q) + ((end - top) * Math.max(0, u - 0.31)) / 0.69;
          ph += (tau / sr) * p * (1 + 0.019 * sin(69 * t) + 0.01 * noise());
          let air = noise(),
            h = Math.min(1, Math.max(0, (u - 0.12) * 8));
          let reed =
            sin(ph) +
            0.51 * sin(ph * 2) +
            0.33 * sin(ph * 3) +
            0.2 * sin(ph * 4) +
            0.14 * sin(ph * 5) +
            0.11 * sin(ph * 6) +
            0.08 * sin(ph * 7) +
            0.07 * sin(ph * 8);
          let input = reed * h + air * (0.8 - 0.68 * h);
          let x = 0.26 * reed * h + 0.42 * form(input) + 0.61 * upper(input) + breath(air) * (0.4 - 0.34 * h);
          return Math.tanh(x * 1.25) * Math.pow(sin(Math.PI * u), 0.67);
        },
        0.006,
        0.022,
        45,
      );
    }
    function voice(s, key, v = 1) {
      let say = (dt, d, x, y, z, vow, k) => syll(s + dt, d, x, y, z, vow, k * v * 0.66);
      if (key === 'chuckle') {
        say(0, 0.19, 126, 194, 136, [525, 1750], 0.46);
        say(0.197, 0.165, 148, 182, 122, [575, 1590], 0.41);
        say(0.393, 0.267, 114, 158, 91, [465, 1210], 0.37);
      } else if (key === 'cheer') {
        say(0, 0.178, 137, 223, 169, [400, 1130], 0.44);
        say(0.165, 0.42, 170, 298, 225, [700, 1560], 0.42);
      } else if (key === 'hm') {
        say(0, 0.157, 208, 257, 219, [330, 1330], 0.33);
        say(0.14, 0.326, 211, 236, 349, [385, 1450], 0.37);
      } else {
        say(0, 0.145, 245, 375, 294, [620, 1640], 0.32);
        say(0.155, 0.36, 325, 441, 213, [413, 1050], 0.32);
      }
    }
    const tri = (x) => 1 - 4 * Math.abs(x - Math.floor(x) - 0.5);
    function note(s, m, d, v, type) {
      let f = hz(m);
      lay(
        s,
        d,
        v,
        (t, u) => {
          let p = t * f + 0.028 * sin(32 * t) * u,
            w = tau * p;
          if (type === 0)
            return (tri(p) * 0.65 + 0.35 * sin(w) + 0.25 * sin(3 * w) * exp(-22 * t)) * exp(-3.9 * t);
          if (type === 1)
            return (
              (0.48 * Math.tanh(2.5 * (sin(w) + 0.32)) - 0.106 + 0.41 * sin(w) + 0.18 * sin(2 * w)) *
              exp(-1.75 * t)
            );
          if (type === 2) return (0.56 * tri(p + 0.25) + 0.57 * sin(w) + 0.24 * sin(2 * w)) * exp(-1.6 * t);
          return (sin(w) + 0.22 * sin(2 * w)) * exp(-5 * t);
        },
        0.005,
        Math.min(0.08, d * 0.36),
        type === 1 ? 24 : 48,
        2,
      );
    }
    function band(s, d, v, f, b, decay = 0, attack = 0.005) {
      let filter = reson(f, b);
      lay(
        s,
        d,
        v,
        (t, u) => filter(noise()) * exp(-decay * t) * (0.93 + 0.07 * sin(t * 22)),
        attack,
        Math.min(0.2, d * 0.31),
        100,
      );
    }
    function music(s, B, W, v, resolve = true) {
      const melody = [
        [0, 74, 1.5],
        [1.5, 78, 0.5],
        [2, 81, 1.5],
        [3.5, 78, 0.5],
        [4, 76, 0.75],
        [5, 74, 0.75],
        [6, 71, 1.4],
        [7.5, 69, 0.5],
        [8, 71, 1],
        [9, 74, 0.5],
        [9.5, 78, 1.5],
        [11, 76, 0.75],
        [12, 73, 1.5],
        [13.5, 71, 0.5],
        [14, 69, 1],
        [15.5, 73, 0.5],
      ];
      const reply = [
        [0.5, 66, 0.6],
        [1.25, 69, 0.35],
        [2, 66, 0.5],
        [2.75, 64, 0.4],
        [3, 62, 0.74],
        [4, 61, 0.7],
        [4.75, 64, 0.3],
        [5.5, 66, 0.45],
        [6, 69, 1.12],
        [7.25, 66, 0.5],
        [8.5, 67, 0.68],
        [9.5, 71, 0.35],
        [10, 69, 0.58],
        [10.75, 67, 0.55],
        [11.5, 64, 0.44],
        [12, 64, 0.43],
        [12.75, 61, 0.35],
        [13, 64, 0.4],
        [14, 66, 0.4],
        [14.5, 64, 0.4],
        [15, 61, 0.86],
      ];
      for (let [at, m, n] of melody)
        if (B) {
          note(s + at * 0.5, m, n * 0.5 + 0.11, 0.19 * v, 0);
          note(s + at * 0.5 + 0.368, m, 0.33, 0.038 * v, 0);
        }
      for (let [at, m, n] of reply) if (W) note(s + at * 0.5, m, n * 0.48, 0.127 * v, 1);
      for (let i = 0; i < 4; i++) {
        let t = s + i * 2,
          b = [38, 35, 31, 33][i],
          ch = [
            [62, 66, 69],
            [59, 62, 66],
            [59, 62, 67],
            [57, 61, 64],
          ][i];
        for (let [a, f] of [
          [0, 0],
          [0.74, 12],
          [1, 7],
          [1.52, 12],
        ])
          note(t + a, b + f, 0.345, v * 0.16, 2);
        for (let j = 0; j < 8; j++) {
          note(t + j * 0.25, ch[[0, 1, 2, 1][j % 4]], 0.215, v * 0.048, 3);
          band(t + j * 0.25, 0.079, (j % 2 ? 0.092 : 0.04) * v, 4870, 2400, 35);
        }
        for (let dt of [0, 1, 1.75])
          lay(t + dt, 0.17, 0.17 * v, (x) => sin(tau * (58 * x + 1.7 * (1 - exp(-65 * x)))) * exp(-19 * x));
        for (let dt of [0.5, 1.5]) {
          band(t + dt, 0.15, 0.2 * v, 1800, 2050, 18);
          note(t + dt, 54, 0.082, 0.07 * v, 0);
        }
      }
      if (resolve) {
        note(s + 8, 38, 0.65, 0.14 * v, 2);
        if (B) note(s + 8, 74, 0.7, 0.21 * v, 0);
        if (W) note(s + 8, 66, 0.53, 0.14 * v, 1);
        note(s + 8, 57, 0.67, 0.064 * v, 3);
      }
    }
    function bubbles(s, d, n, v) {
      for (let j = 0; j < n; j++) {
        const dt = d * (noise() + 1) * 0.5,
          f = (190 + 210 * (1 + noise())) * (0.8 + (0.4 * dt) / d);
        lay(
          s + dt,
          0.06 + 0.046 * (noise() + 1),
          v * (0.65 + 0.31 * noise()),
          (t) => sin(tau * f * (t + 2.45 * t * t)) * exp(-27 * t),
          0.004,
          0.018,
          42,
          2,
        );
      }
    }
    function shore(t, v) {
      band(t, 4.36, 0.047 * v, 630, 520, 0, 0.23);
      for (let dt of [0, 1.52, 2.92]) {
        band(t + dt, 1.25, 0.085 * v, 310, 210, 0.75, 0.24);
        band(t + dt, 0.96, 0.091 * v, 1880, 1260, 1.8, 0.12);
        bubbles(t + dt + 0.18, 0.76, 15, 0.06 * v);
      }
      lay(
        t,
        3.9,
        0.023 * v,
        (x, u) => tri(81 * x + 12 * x * x - 2.7 * x * x * x) * sin(Math.PI * u),
        0.1,
        0.3,
      );
    }
    function dive(t) {
      lamp(t);
      band(t, 1.46, 0.32, 360, 325, 1.45, 0.085);
      band(t, 0.72, 0.46, 1640, 1500, 4, 0.06);
      band(t + 0.35, 1.63, 0.095, 184, 110, 0.8, 0.22);
      bubbles(t + 0.07, 1.55, 106, 0.104);
    }
    function lamp(t) {
      for (let k of [0, 0.085]) {
        band(t + k, 0.085, 0.74, 2370, 2490, 50, 0.001);
        lay(t + k, 0.08, 0.22, (u) => sin(tau * (k ? 721 : 483) * u) * exp(-51 * u), 0.001, 0.012, 20, 2);
      }
    }
    function fin(t) {
      band(t, 0.61, 0.21, 347, 241, 2.3, 0.083);
      band(t + 0.04, 0.32, 0.17, 1116, 723, 4, 0.061);
      bubbles(t + 0.17, 0.35, 9, 0.069);
    }
    function ok(t) {
      note(t, 74, 0.22, 0.18, 0);
      note(t + 0.112, 81, 0.43, 0.169, 0);
    }
    function fanfare(t) {
      for (let [j, m] of [62, 66, 69, 74, 78, 81].entries()) {
        note(t + j * 0.101, m, 0.51, 0.158, 0);
        note(t + j * 0.101 + 0.207, m, 0.45, 0.041, 3);
      }
      for (let [i, m] of [79, 78, 76, 81].entries())
        note(t + 0.83 + i * 0.18, m, i === 3 ? 0.94 : 0.19, 0.145, 0);
      [38, 57, 66, 74].forEach((m, i) =>
        note(t + 1.37, m, 1, [0.21, 0.091, 0.084, 0.09][i], i === 0 ? 2 : 0),
      );
    }
    if (['hm', 'oh', 'chuckle', 'cheer'].includes(id)) voice(0.04, id);
    else if (['duo', 'bub', 'wink'].includes(id)) music(0.04, id !== 'wink', id !== 'bub', 1);
    else ({ shore, dive, ok, fin, fanfare })[id](0.04, 1);
    let lp = 0,
      dc = 0;
    for (let i = 0; i < out.length; i++) {
      dc += 0.009 * (out[i] - dc);
      lp += 0.7 * (out[i] - dc - lp);
      out[i] = 0.83 * Math.tanh(1.48 * lp) * Math.min(1, (out.length - i - 1) / 600);
    }
    return out;
  }
  const listen = $('listen'),
    toggle = $('audio-toggle'),
    musicLevel = $('music-volume'),
    fxLevel = $('fx-volume');
  let audio,
    master,
    bed,
    effects,
    current = null,
    zone = '',
    generation = 0;
  const cache = new Map();
  function restore() {
    try {
      const [enabled, m, f] = JSON.parse(localStorage.getItem('juniper-sound-1'));
      listen.checked = enabled === true;
      if ([m, f].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)) {
        musicLevel.value = m;
        fxLevel.value = f;
      }
    } catch {}
    sync();
  }
  function sync() {
    toggle.textContent = listen.checked ? 'Sound on' : 'Sound off';
    toggle.setAttribute('aria-pressed', listen.checked);
  }
  function remember() {
    sync();
    try {
      localStorage.setItem(
        'juniper-sound-1',
        JSON.stringify([listen.checked, +musicLevel.value, +fxLevel.value]),
      );
    } catch {}
  }
  function retire(node) {
    if (!node) return;
    const t = audio.currentTime;
    node.gain.gain.cancelScheduledValues(t);
    node.gain.gain.setTargetAtTime(0, t, 0.035);
    node.sources.forEach((s) => s.stop(t + 0.18));
  }
  function silence() {
    generation++;
    retire(bed);
    retire(effects);
    bed = effects = null;
    zone = '';
  }
  function bus(value) {
    const gain = audio.createGain();
    gain.gain.value = value;
    gain.connect(master);
    return { gain, sources: [] };
  }
  function sample(bus, key, mult = 1, loop = false, delay = 0) {
    let buf = cache.get(key);
    if (!buf) {
      const data = score(key);
      buf = audio.createBuffer(1, data.length, sr);
      buf.getChannelData(0).set(data);
      cache.set(key, buf);
    }
    const source = audio.createBufferSource(),
      volume = audio.createGain();
    source.buffer = buf;
    source.loop = loop;
    volume.gain.value = mult;
    source.connect(volume);
    volume.connect(bus.gain);
    bus.sources.push(source);
    source.start(audio.currentTime + delay);
  }
  function cue(key, sfx) {
    current = key;
    if (!listen.checked || document.hidden) return;
    try {
      if (!audio) {
        audio = new AudioContext();
        master = audio.createDynamicsCompressor();
        master.threshold.value = -16;
        master.ratio.value = 14;
        master.attack.value = 0.003;
        master.connect(audio.destination);
      }
      const token = ++generation;
      audio
        .resume()
        .then(() => {
          if (token !== generation || document.hidden || !listen.checked) return;
          // Only shore scenes have a looping soundtrack. Underwater, allow
          // individual cues to finish and leave the rest of the scene quiet.
          const next = ['meet', 'pair'].includes(key)
            ? 'bub'
            : [
                  'october',
                  'deal',
                  'catch',
                  'laugh',
                  'inlet',
                  'point',
                  'float',
                  'oct',
                  'punch',
                  'end',
                ].includes(key)
              ? 'duo'
              : null;
          if (zone !== next) {
            retire(bed);
            zone = next;
            bed = null;
            if (zone) {
              bed = bus(0);
              sample(bed, zone, 1, true);
              sample(bed, 'shore', 0.76, true);
            }
          }
          if (bed) {
            const t = audio.currentTime,
              level = musicLevel.value / 100;
            const param = bed.gain.gain;
            param.cancelScheduledValues(t);
            param.setTargetAtTime(sfx ? level * 0.47 : level, t, 0.18);
            if (sfx) param.setTargetAtTime(level, t + 1.1, 0.27);
          }
          retire(effects);
          effects = null;
          if (sfx && sfx !== 'shore') {
            effects = bus(fxLevel.value / 100);
            sample(effects, sfx, sfx === 'fanfare' ? 1.15 : 0.83);
          }
        })
        .catch(() => {
          if (token === generation) denied();
        });
    } catch {
      denied();
    }
  }
  function denied() {
    silence();
    listen.checked = false;
    sync();
    toggle.textContent = 'Retry sound';
  }
  function stop() {
    current = null;
    silence();
  }
  listen.onchange = () => {
    remember();
    if (!listen.checked) silence();
    else if (current !== null) cue(current);
  };
  toggle.onclick = () => {
    listen.checked = !listen.checked;
    listen.onchange();
  };
  musicLevel.oninput = fxLevel.oninput = remember;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) silence();
    else if (current !== null) cue(current);
  });
  window.addEventListener('pagehide', stop);
  restore();
  return { cue, stop };
}
