// 媛媛和 dandan 的八音盒。乐谱和音效全部在本地合成。
(() => {
  'use strict';

  // 每小节八个八分音符。首位是和弦根音，旋律从主音 0 起记，- 延音，. 休止。
  const phrases = [
    ['0 2--45-4-', '5 2-0-2---', '3 5-7-54-2', '4 1---4-..'],
    ['0 2-4-79-7', '2 6-4-2---', '1 1-3-5-32', '4 1---4---'],
    ['5 5---72-4', '2 6-4-2-..', '3 3-5-7--5', '4 4---1-..'],
    ['3 7-5-34-5', '1 3-1-3---', '4 4-6-87-6', '0 7-------'],
    ['0 4-2-0--2', '4 1---4-6-', '5 7-5-24-5', '3 3---2-..'],
    ['3 5-3-0--3', '4 4-6-8---', '2 9-6-4--2', '5 5---7-..'],
    ['1 .1-3-5-7', '4 6---4--6', '0 7-42-4-7', '5 5---2-..'],
    ['3 3---5-7-', '4 8--76--4', '0 2-4-2-1-', '0 0-----..'],
    ['5 2---05--', '3 .3-5-7--', '0 4--2-0-2', '4 1---4---'],
    ['0 7-4-2--4', '3 5-32-0--', '1 .1-35--3', '4 4---6-..'],
  ];
  // 主音 MIDI、速度、四段乐句、音色、分解和弦节奏
  const themes = [
    [65, 104, '0143', 'box', 0], [64,  91, '8247', 'flute', 1],
    [67, 112, '4053', 'reed', 2], [65, 118, '9617', 'reed', 0],
    [62,  89, '2853', 'flute', 1], [67, 105, '6913', 'box', 2],
    [65, 115, '5167', 'reed', 2], [69,  86, '8027', 'box', 1],
    [63,  96, '6593', 'flute', 0], [65,  93, '4927', 'flute', 1],
    [67,  88, '2567', 'box', 1], [67, 107, '0953', 'box', 2],
    [65,105,'1957','flute',0], [62,93,'0253','box',1],
    [65,131,'4693','box',2], [62,147,'2546','reed',2],
    [66,119,'3517','flute',0], [63,142,'6485','box',2],
    [64,128,'9351','box',0], [60,155,'6452','reed',2],
    [67,126,'1593','flute',0],[64,146,'6215','reed',2],
    [69,121,'0785','box',0],[65,149,'5713','flute',2],
    [67,130,'4519','flute',0],[62,156,'6352','reed',2],
    [67,102,'1573','box',1],
  ];
  for(let i=15;i<=25;i+=2){
    const [key,bpm,order]=themes[i];
    themes.push([key+2,bpm+18,order.slice(2)+order.slice(0,2),'reed',2]);
  }
  const picking = ['.021.120', '..1.2.1.', '.12.1.20'];
  const scale = [0, 2, 4, 5, 7, 9, 11];
  const pitch = degree => scale[degree % 7] + 12 * Math.floor(degree / 7);
  const hz = midi => 440 * 2 ** ((midi - 69) / 12);
  let context, waves, music, effects;
  let enabled = true, paused = false, theme = 0;
  let tick = 0, next = 0, timer = null;
  const last = Object.create(null);

  function makeWave(partials) {
    if (!context.createPeriodicWave) return null;
    return context.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
  }

  function channel(level) {
    const bus = context.createGain();
    bus.gain.value = level;
    bus.connect(context.destination);
    return bus;
  }

  function fade(bus) {
    if (!bus) return;
    const now = context.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(0, now, 0.009);
    setTimeout(() => bus.disconnect(), 95);
  }

  function note(bus, wave, time, midi, length, volume, attack = 0.008, end = midi) {
    const osc = context.createOscillator();
    const amp = context.createGain();
    if (waves[wave]) osc.setPeriodicWave(waves[wave]);
    else osc.type = wave === 'triangle' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(hz(midi), time);
    if (midi !== end) osc.frequency.exponentialRampToValueAtTime(hz(end), time + length * 0.81);
    const env = amp.gain;
    env.setValueAtTime(0, time);
    env.linearRampToValueAtTime(volume, time + attack);
    env.exponentialRampToValueAtTime(volume * 0.35, time + length * 0.52);
    env.exponentialRampToValueAtTime(0.00005, time + length);
    osc.connect(amp);
    amp.connect(bus);
    osc.onended = () => { osc.disconnect(); amp.disconnect(); };
    osc.start(time);
    osc.stop(time + length + 0.005);
  }

  function score(step, time, beat) {
    const [tonic, , order, lead, pattern] = themes[theme];
    const bar = (step >> 3) % 16;
    const pos = step % 8;
    const line = phrases[order[bar >> 2]][bar % 4];
    const root = +line[0];
    const chord = [0, 2, 4].map(n => (root + n) % 7).sort((a, b) => a - b);
    const melody = line[pos + 2];
    const pluck = picking[pattern][pos];
    if (pos === 0 || (pos === 4 && pattern !== 1)) {
      const bass = tonic - 24 + pitch(root);
      note(music, 'flute', time, pos ? bass + (root < 4 ? 7 : -5) : bass,
        beat * (pattern === 1 ? 6 : 3.5), pos ? 0.034 : 0.055, 0.026);
    }
    if (pluck !== '.') {
      note(music, 'triangle', time + 0.009, tonic - 12 + pitch(chord[pluck]),
        beat * 2.4, 0.023, 0.018);
    }
    if (melody !== '-' && melody !== '.') {
      let count = 1;
      while (line[pos + 2 + count] === '-') count++;
      const duration = beat * (count * 0.89 + 0.73);
      const midi = tonic + pitch(+melody);
      note(music, lead, time, midi, duration, pos % 2 ? 0.042 : 0.053, lead === 'flute' ? 0.024 : 0.008);
      if (count >= 3) note(music, 'sine', time + beat * 1.5, midi, duration * 0.86, 0.009);
    }
  }

  function schedule() {
    const now = context.currentTime;
    const beat = 30 / themes[theme][1];
    // 后台恢复时从下一拍接上，避免把错过的音符同时补播。
    if (next < now) next = now + 0.015;
    while (next < now + 0.19) {
      score(tick, next, beat);
      tick = (tick + 1) % 128;
      next += beat;
    }
  }

  function stopMusic() {
    if (timer !== null) clearInterval(timer);
    timer = null;
    fade(music);
    music = null;
  }

  function sync() {
    if (!context) return;
    if (!enabled || document.hidden) {
      stopMusic();
      fade(effects);
      effects = null;
      return;
    }
    if (!effects) effects = channel(0.81);
    if (paused) { stopMusic(); return; }
    if (music) return;
    music = channel(0.74);
    next = context.currentTime + 0.045;
    schedule();
    timer = setInterval(schedule, 65);
  }

  function unlock() {
    if (!enabled) return;
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio({ latencyHint: window.StarAndroid ? 'balanced' : 'interactive' });
        waves = {
          box: makeWave([0, 1, 0.23, 0.035, 0.055, 0.03]),
          flute: makeWave([0, 1, 0.09, 0.039]),
          reed: makeWave([0, 1, 0.018, 0.16, 0, 0.044, 0, 0.009]),
        };
      }
      if (context.state !== 'running') context.resume().catch(() => {});
      sync();
    } catch (_) {
      // 浏览器禁用音频时仍然可以继续游戏。
    }
  }

  function setTheme(index) {
    if (!Number.isInteger(index)) return;
    const value = Math.max(0, Math.min(themes.length - 1, index));
    if (value === theme) return;
    stopMusic();
    tick = 0;
    theme = value;
    sync();
  }

  function setEnabled(value) {
    enabled = !!value;
    // 读取存档时可能尚无用户手势，等实际输入再创建音频上下文。
    if (enabled && (context || !window.navigator?.userActivation || window.navigator.userActivation.isActive)) unlock();
    else sync();
  }

  function pause(value) {
    paused = !!value;
    sync();
  }

  function fx(name) {
    if (!effects) return;
    const time = context.currentTime + 0.003;
    if (time - last[name] < (name === 'jump' ? 0.08 : 0.045)) return;
    last[name] = time;
    const tonic = themes[theme][0];
    const play = (n, dt, dur, gain, wave = 'box', end = n) =>
      note(effects, wave, time + dt, tonic + n, dur, gain, 0.005, tonic + end);
    const run = (notes, gap, len, vol, timbre) =>
      notes.forEach((n, i) => play(n, gap * i, len, vol, timbre));
    switch (name) {
      case 'chime':run([7,14,19,23],.065,.28,.04,'flute');break;
      case 'rift':run([-12,-5,0,4,7,12,19],.052,.34,.055,'reed');break;
      case 'tide':play(-17,0,.45,.06,'triangle',12);break;
      case 'hurt':
        play(-15,0,.18,.075,'reed',-28);break;
      case 'warn':
        run([-12,-12],.12,.23,.047,'reed');break;
      case 'break':
        run([0,7,12,19],.042,.29,.065,'triangle');break;
      case 'vanish':
        play(4,0,.23,.046,'triangle',-11);break;
      case 'meteor':
        for(let i=0;i<3;i++)play(19-i*3,i*.21,.24,.046,'flute',-9);break;
      case 'dash':
        play(9,0,.13,.038,'flute',-24);play(-7,.03,.12,.02,'reed',-29);break;
      case 'slash':
        play(18,0,.073,.032,'reed',-8);play(7,.018,.115,.025,'triangle',22);break;
      case 'ready':
        run([12,19],.044,.14,.032,'sine');break;
      case 'catch':case 'pass':
        run(name==='pass'?[7,12,19,24]:[12,16,19],.043,.23,.043,'triangle');break;
      case 'slam':
        play(-6,0,.26,.094,'reed',-32);run([19,12,7],.035,.17,.035,'flute');break;
      case 'pluck':
        run([0,7,14],.04,.32,.04,'triangle');break;
      case 'shoot':
        play(9,0,.081,.018,'triangle',16);break;
      case 'jump':
        play(-9, 0, 0.145, 0.067, 'reed', 1);
        break;
      case 'bounce':
        play(-16, 0, 0.23, 0.091, 'reed', 11);
        play(4, 0.12, 0.15, 0.05, 'flute', 12);
        break;
      case 'heart':
        run([4, 12], 0.075, 0.35, 0.082);
        play(7, 0.08, 0.28, 0.043, 'sine');
        break;
      case 'letter':
        run([0, 4, 7, 14, 12], 0.072, 0.49, 0.067);
        break;
      case 'switch':
        run([-12, 0], 0.055, 0.17, 0.079, 'triangle');
        break;
      case 'hug':
        run([-12, -5, 0, 4, 9, 7], 0.09, 0.86, 0.064, 'flute');
        play(12, 0.56, 0.64, 0.047);
        break;
      case 'checkpoint':
        run([-5, 0, 4, 7], 0.102, 0.44, 0.077);
        break;
      case 'fall':
        play(0, 0, 0.35, 0.076, 'flute', -15);
        play(-12, 0.24, 0.24, 0.058, 'triangle', -19);
        break;
      case 'clear':
        run([-12, -5, 0, 4, 7, 12], 0.085, 0.57, 0.081);
        run([7, 9, 12], 0.055, 0.24, 0.025, 'sine');
        [-12, -5, 0, 4, 7, 12].forEach((n, i) => play(n, 0.64 + i * 0.027, 1.16, 0.051, 'flute'));
        break;
      case 'click':
        play(2, 0, 0.08, 0.067, 'triangle', 6);
        break;
      case 'warp':
        run([-5, 0, 4, 7, 12, 7, 4, 0], 0.043, 0.2, 0.054, 'flute');
        break;
      case 'star':
        run([7, 12, 16], 0.055, 0.38, 0.056);
        break;
    }
  }

  document.addEventListener('visibilitychange', sync);
  window.LoveSound = { unlock, setEnabled, setTheme, pause, fx };
})();
