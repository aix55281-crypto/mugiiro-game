// ゲームへは、この<script>の中身だけをコピーする
const ReportBGM = (() => {
  // m=旋律(8分音符×32。"-"は伸ばし、"."は休み) c=1小節ごとの和音(先頭が根音)
  // s=march(軽快な行進) / fan(華やかなファンファーレ)
  const P = [
    {name:"① 商人の行進・改",bpm:112,s:"march",
     c:["D F# A","G B D","A C# E","D F# A"],
     m:"D5 . F#5 A5 D6 - A5 . B5 . G5 B5 D6 - B5 . C#6 . A5 C#6 E6 - C#6 A5 D6 - A5 F#5 D5 - . ."},
    {name:"② 大成功ファンファーレ・改",bpm:132,s:"fan",
     c:["C E G","G# C D#","A# D F","C E G"],
     m:"C5 C5 C5 G5 - E5 G5 C6 C6 - G#5 - D#5 G#5 C6 - D6 - A#5 - F5 A#5 D6 F6 E6 - - C6 E6 - - ."}
  ];

  const SEMI = {C:0,"C#":1,D:2,"D#":3,E:4,F:5,"F#":6,G:7,"G#":8,A:9,"A#":10,B:11};
  const freq = (n, oct) => 440 * Math.pow(2, (SEMI[n] + (oct - 4) * 12 - 9) / 12);
  const api = { list: P.map(p => p.name), volume: 0.5, play, stop, setVolume };
  let ctx, master, compNode, bus, noise, timer;
  let sessionId = 0;
  let resumeBound = false;
  const RESUME_EVENTS = ["pointerdown", "click", "keydown"];

  function scaledVolume(v) {
    const clamped = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5;
    return clamped <= 0.001 ? 0 : Math.pow(clamped, 1.8) * 0.9;
  }

  const STOP_KEY = "__mugiiroStopReportBgm";
  if (typeof globalThis[STOP_KEY] === "function") {
    try { globalThis[STOP_KEY](); } catch {}
  }

  function removeResumeListeners() {
    if (!resumeBound || typeof window === "undefined") return;
    RESUME_EVENTS.forEach(ev => window.removeEventListener(ev, handleResumeGesture, true));
    resumeBound = false;
  }

  function handleResumeGesture() {
    if (!ctx || !master) { removeResumeListeners(); return; }
    if (ctx.state === "running") { removeResumeListeners(); return; }
    ctx.resume().then(() => {
      if (ctx && ctx.state === "running") removeResumeListeners();
    }).catch(() => {});
  }

  function bindResumeListeners() {
    if (resumeBound || typeof window === "undefined") return;
    RESUME_EVENTS.forEach(ev => window.addEventListener(ev, handleResumeGesture, true));
    resumeBound = true;
  }

  // 音源ファイルなしで残響と打楽器を作るための下ごしらえ
  function setup() {
    master = ctx.createGain();
    master.gain.value = scaledVolume(api.volume);
    compNode = ctx.createDynamicsCompressor(); // 重ねた音の音割れ防止
    master.connect(compNode); compNode.connect(ctx.destination);
    bus = ctx.createGain();
    bus.connect(master);
    const rev = ctx.createConvolver(), wet = ctx.createGain();
    const ir = ctx.createBuffer(2, ctx.sampleRate * 1.4, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    }
    rev.buffer = ir; wet.gain.value = 0.25;
    bus.connect(rev); rev.connect(wet); wet.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function disconnectNodes(...nodes) {
    nodes.forEach(n => {
      if (!n) return;
      try { n.disconnect(); } catch {}
    });
  }

  function env(t, dur, vol, atk) {
    const startT = Math.max(t, ctx.currentTime + 0.015);
    const attackT = Math.max(0.006, atk || 0.02);
    const sustainT = startT + Math.max(dur, attackT + 0.02);
    const releaseEnd = sustainT + 0.24;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setValueAtTime(0, startT);
    g.gain.linearRampToValueAtTime(vol, startT + attackT);
    g.gain.linearRampToValueAtTime(vol * 0.62, sustainT);
    g.gain.linearRampToValueAtTime(0, releaseEnd);
    return { g, startT, stopT: releaseEnd + 0.03 };
  }
  function pan(node, x) {
    if (!ctx.createStereoPanner) { node.connect(bus); return null; }
    const p = ctx.createStereoPanner();
    p.pan.value = x; node.connect(p); p.connect(bus);
    return p;
  }

  // 少しずらした2つの波を重ねて厚みを出し、フィルタで角を丸める
  function voice(f, t, dur, vol, o) {
    const { g, startT, stopT } = env(t, dur, vol, o.atk || 0.02);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(o.cut * 1.8, startT);
    lp.frequency.setTargetAtTime(o.cut, startT + 0.03, 0.12);
    lp.connect(g);
    const panNode = pan(g, o.pan || 0);
    let ended = 0;
    const oscs = [-7, 7].map(dt => {
      const osc = ctx.createOscillator();
      osc.type = o.type; osc.frequency.value = f; osc.detune.value = dt;
      osc.connect(lp);
      osc.onended = () => {
        disconnectNodes(osc);
        if (++ended === 2) disconnectNodes(lp, g, panNode);
      };
      osc.start(startT); osc.stop(stopT);
      return osc;
    });
    void oscs;
  }

  function hit(t, type, hz, dur, vol) { // スネア・シンバル
    const startT = Math.max(t, ctx.currentTime + 0.015);
    const attackEnd = startT + 0.005;
    const decayEnd = startT + Math.max(0.02, dur);
    const releaseEnd = decayEnd + 0.018;
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; fl.type = type; fl.frequency.value = hz;
    g.gain.value = 0;
    g.gain.setValueAtTime(0, startT);
    g.gain.linearRampToValueAtTime(vol, attackEnd);
    g.gain.exponentialRampToValueAtTime(0.001, decayEnd);
    g.gain.linearRampToValueAtTime(0, releaseEnd);
    s.connect(fl); fl.connect(g); g.connect(bus);
    s.onended = () => disconnectNodes(s, fl, g);
    s.start(startT); s.stop(releaseEnd + 0.02);
  }
  function kick(t, vol) {
    const startT = Math.max(t, ctx.currentTime + 0.015);
    const attackEnd = startT + 0.005;
    const decayEnd = startT + 0.2;
    const releaseEnd = startT + 0.22;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(140, startT);
    o.frequency.exponentialRampToValueAtTime(45, startT + 0.12);
    g.gain.value = 0;
    g.gain.setValueAtTime(0, startT);
    g.gain.linearRampToValueAtTime(vol, attackEnd);
    g.gain.exponentialRampToValueAtTime(0.001, decayEnd);
    g.gain.linearRampToValueAtTime(0, releaseEnd);
    o.connect(g); g.connect(bus);
    o.onended = () => disconnectNodes(o, g);
    o.start(startT); o.stop(releaseEnd + 0.02);
  }

  // 旋律より3半音以上下で一番近い和音の音を、ハモリに使う
  function under(f, ch) {
    const c = [];
    ch.forEach(n => [3, 4, 5, 6].forEach(o => c.push(freq(n, o))));
    return Math.max(...c.filter(x => x < f / 1.17));
  }

  function step(p, mel, i, t, len) {
    const pos = i % 8, bar = Math.floor(i / 8), fan = p.s === "fan";
    const ch = p.c[bar].split(" ");
    if (mel[i] !== "." && mel[i] !== "-") {
      let hold = 1;
      while (mel[i + hold] === "-") hold++;
      const f = freq(mel[i].slice(0, -1), +mel[i].slice(-1)), d = len * hold * 0.95;
      voice(f, t, d, 0.075, {type: fan ? "sawtooth" : "square", cut: fan ? 3200 : 2400, pan: 0.15});
      voice(under(f, ch), t, d, 0.04, {type:"sawtooth", cut:1800, pan:-0.3});
      voice(f * 2, t, len * 0.8, 0.012, {type:"sine", cut:8000, pan:0.4}); // きらめき
    }
    if (pos % 2 === 0) voice(freq(ch[pos % 4 === 0 ? 0 : 2], 2), t, len * 1.3, 0.13, {type:"triangle", cut:900});
    if (fan) {
      if (pos === 0 || pos === 4) ch.forEach((n, k) =>
        voice(freq(n, 4), t, len * 3.6, 0.025, {type:"sawtooth", cut:1500, atk:0.08, pan:(k - 1) * 0.5}));
    } else if (pos % 2 === 1) {
      ch.forEach((n, k) => voice(freq(n, 4), t, len * 0.6, 0.025, {type:"sawtooth", cut:2000, pan:(k - 1) * 0.5}));
    }
    if (pos % 4 === 0) kick(t, 0.22);
    if (pos % 4 === 2) hit(t, "bandpass", 1800, 0.14, 0.11);
    hit(t, "highpass", 7000, 0.04, pos % 2 ? 0.02 : 0.035);
    if (bar === 3 && pos >= 6) hit(t + len / 2, "bandpass", 1800, 0.08, 0.07); // ループ直前の小ロール
    if (fan && i === 0) hit(t, "highpass", 5000, 1.2, 0.07);
  }

  function play(n) {
    stop();
    sessionId += 1;
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    setup(); // 毎回作り直して、前の曲の残響を持ち越さない
    const p = P[n], mel = p.m.split(" "), len = 30 / p.bpm;
    let i = 0, next = ctx.currentTime + 0.06;
    // setIntervalの揺れを避けるため、少し先の音を予約する
    const tick = () => {
      if (!ctx || !master || ctx.state !== "running") return;
      if (next < ctx.currentTime + 0.02) next = ctx.currentTime + 0.06; // 裏タブ復帰時の音の連打防止
      while (next < ctx.currentTime + 0.35) {
        step(p, mel, i, next, len);
        next += len;
        i = (i + 1) % mel.length;
      }
    };
    timer = setInterval(tick, 35);
    ctx.resume().then(() => {
      if (ctx && ctx.state === "running" && master) {
        removeResumeListeners();
        tick();
      }
    }).catch(() => {
      if (master) bindResumeListeners();
    }); // ブラウザはユーザー操作後でないと音が出ないため
    if (ctx.state !== "running") {
      bindResumeListeners();
    } else {
      tick();
    }
  }

  function stop() {
    sessionId += 1;
    const mySession = sessionId;
    removeResumeListeners();
    clearInterval(timer);
    timer = undefined;
    const old = master;
    const oldBus = bus;
    const oldComp = compNode;
    master = null;
    bus = null;
    compNode = null;
    if (!ctx) return;
    if (!old) {
      if (ctx.state === "running") ctx.suspend().catch(() => {});
      return;
    }
    const now = ctx.currentTime;
    old.gain.cancelScheduledValues(now);
    old.gain.setValueAtTime(old.gain.value, now);
    old.gain.linearRampToValueAtTime(0, now + 0.04); // ブツ切り音を防ぐ
    setTimeout(() => {
      try { oldBus?.disconnect(); } catch {}
      try { old.disconnect(); } catch {}
      try { oldComp?.disconnect(); } catch {}
      if (sessionId === mySession && !master && ctx && ctx.state === "running") {
        ctx.suspend().catch(() => {});
      }
    }, 60);
  }

  function setVolume(v) {
    const clamped = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5;
    api.volume = clamped;
    if (master && ctx) {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(scaledVolume(clamped), now + 0.03);
    }
  }
  globalThis[STOP_KEY] = stop;
  return api;
})();

if (import.meta.hot) {
  import.meta.hot.dispose(() => ReportBGM.stop());
}

export { ReportBGM };
