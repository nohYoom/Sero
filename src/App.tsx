import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BotAvatar, type BotAvatarGlasses, type BotAvatarHat, type BotAvatarType } from 'bot-avatars';
import {
  Agent, BrowserAgent, ComputerUse, Mcp, Model, Plan, VoiceAgent,
} from 'agenticons';
import {
  ArrowUp, Brain, CalendarClock, Check, ChevronDown, Container, FileText,
  FolderOpen, Globe, History, Lock, Monitor, Pencil, Plus, Power, RotateCw,
  CloudRain, CloudSun, MapPin, Search, Settings2, Sparkles, SquarePen, Sun, Ticket, Trophy, Upload, Volume2, VolumeX, Wifi, Wind, Droplets, X,
} from 'lucide-react';
import GradualBlur from './components/vendor/GradualBlur';
import Noise from './components/vendor/Noise';
import { LANGS, STRINGS, type Lang, type Strings } from './i18n';
import VrmCharacter from './components/VrmCharacter';
import { clearCharacterFile, loadCharacterFile, saveCharacterFile, type CharSource } from './character-store';
import type { DistortionWaveHandle } from 'distortion-waves';
import {
  BlurTextFx, BorderBeamFx, CountUpFx, DistortionWaveFx, MarkdownFx,
  MetalSendFx, MicProvider, ToolCallCardFx, VoiceBeamFx,
  preloadFx, usePreloadFx,
} from './components/lazy-fx';

/* Dot UI v5 — polish pass. Natural OKLCH mesh gradient + grain (no aurora
   rectangle), hero floats with ReactBits GradualBlur starting behind Dot,
   jump headroom, extra scroll room past both blur zones, libraries.dev
   metal-fx send + voice-glow mic, ReactBits GradientText/CountUp/Noise.
   v4 base:
   Character: back to the v2 bot-avatars living Dot (hats), hero top-center
   with name + status. Clicking Dot opens a profile sheet (Today / Memories /
   Customize). Left sidebar carries real content on wide screens. Computer
   panel modelled on the real localDot product. Progressive blur fixed:
   strongest blur AT the edge, layers confined to the stream column, no dark
   fade bar, content actually scrolls beneath it. */

type Tool = {
  name: string; summary: string; status: 'running' | 'success' | 'error';
  args?: unknown; result?: unknown; startedAt?: number; duration?: number;
};
type DynamicCard =
  | { kind: 'weather'; location: string; temp: number; condition: string; high: number; low: number;
      hourly: { time: string; temp: number; icon: 'sun' | 'cloud-sun' | 'rain' }[];
      humidity: number; wind: number; rainChance: number }
  | { kind: 'sports'; league: string; home: string; away: string; homeShort: string; awayShort: string;
      homeScore: number; awayScore: number; clock: string; venue: string; homeWin: number }
  | { kind: 'tickets'; event: string; when: string; venue: string;
      options: { id: string; label: string; detail: string; price: string; tag?: string }[] };
type Msg = { id: number; role: 'user' | 'assistant'; text: string; tools?: Tool[]; card?: DynamicCard };
type Settings = { base: string; token: string; model: string; mode: 'mock' | 'real'; language: Lang; voiceOut: boolean };
type Stage = 'idle' | 'thinking' | 'browser' | 'desktop' | 'writing' | 'done';
type DaemonState = 'probing' | 'live' | 'mock';
type Custom = {
  name: string; shape: BotAvatarType; hat: BotAvatarHat; glasses: BotAvatarGlasses;
  headphones: boolean; bowTie: boolean; color: string; accessoryColor: string;
  proactive: boolean; concise: boolean; playful: boolean;
};

const DEFAULTS: Settings = {
  base: 'http://127.0.0.1:18789/v1', token: '', model: 'openclaw/default', mode: 'mock', language: 'en', voiceOut: true,
};
const CUSTOM_DEFAULTS: Custom = {
  name: 'Dot', shape: 'circle', hat: 'party', glasses: 'none', headphones: false, bowTie: false,
  color: '#f2f0ea', accessoryColor: '#f59e0b',
  proactive: true, concise: false, playful: true,
};
const LOCALDOT = 'http://127.0.0.1:4750';

function load<T>(key: string, fallback: T): T {
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) || '{}') }; }
  catch { return fallback; }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let nextId = 1;

const CONVERSATIONS = [
  { title: 'ok', preview: 'Computer is ready — say the word', time: 'Now', type: 'circle' as BotAvatarType, hat: 'party' as BotAvatarHat, color: '#f2f0ea' },
  { title: 'hi, reply with exactly: dot-ok', preview: 'I see — I was missing required fields…', time: '7:38 PM', type: 'clover' as BotAvatarType, hat: 'beret' as BotAvatarHat, color: '#e8e4f5' },
  { title: 'Local agent setup', preview: 'OpenClaw + Ollama verified end to end', time: 'Dec 20', type: 'star' as BotAvatarType, hat: 'none' as BotAvatarHat, color: '#e2f0e9' },
  { title: 'Downloads cleanup', preview: 'Sorted 14 files into folders', time: 'Dec 20', type: 'flower' as BotAvatarType, hat: 'beanie' as BotAvatarHat, color: '#fdeeda' },
];
const TASKS = [
  { label: 'Tidy my Downloads folder', icon: FolderOpen, status: 'Done today · 8:04 PM' },
  { label: 'Fill in a spreadsheet from a PDF', icon: Plan, status: 'Ready to start' },
  { label: 'Find a table for two on Friday', icon: BrowserAgent, status: 'Needs a model' },
];
const TODAY = [
  { time: '8:04 PM', icon: FolderOpen, title: 'Tidied Downloads', detail: 'Sorted 14 files into Documents, Images and Installers on Dot’s desktop.' },
  { time: '7:52 PM', icon: Monitor, title: 'Computer turned on', detail: 'Docker Desktop started all four containers — desktop, browser, brain, gate.' },
  { time: '7:41 PM', icon: Globe, title: 'Browsed for you', detail: 'Opened the browser container and read the page you asked about.' },
  { time: '7:38 PM', icon: Sparkles, title: 'Said hello', detail: 'First chat after the reinstall. “hi, reply with exactly: dot-ok”.' },
  { time: '6:57 PM', icon: Container, title: 'Reinstalled', detail: 'localDot 0.1.0-rc.58 restored; old conversations kept, computer rebuilt fresh.' },
];
const MEMORIES = [
  { cat: 'Preferences', text: 'Likes the bot-avatar Dot with hats better than the mochi character.' },
  { cat: 'Preferences', text: 'UI should feel like Muse + Dot — modern, fluent, progressive blur.' },
  { cat: 'Setup', text: 'Mac mini (M4, 16 GB). Docker Desktop runs Dot’s computer.' },
  { cat: 'Setup', text: 'No local model installed right now — demo mode until one is picked.' },
  { cat: 'Habits', text: 'Works in Edge; After Effects and YouTube often open alongside.' },
  { cat: 'Habits', text: 'Short messages, switches between Korean and English by task.' },
];
const FILES = [
  { name: 'CrushFacts-pilot1-final.mp4', size: '18.4 MB', kind: 'Video' },
  { name: 'dsh-go-macos-arm64-2.3.0.dmg', size: '96 MB', kind: 'Disk image' },
  { name: 'whale-girl.zip', size: '4.6 MB', kind: 'Archive' },
  { name: 'SCRIPT_ep2.txt', size: '2 KB', kind: 'Text' },
  { name: 'dot-ui-src.tar.gz', size: '212 KB', kind: 'Archive' },
];

const MOCK_REPLY = `Done — I used my computer for that one:

- **Browser** opened in the Docker desktop and checked the page for you.
- **Desktop** container tidied Downloads: 14 files sorted into Documents, Images and Installers.
- **Docker Desktop** is running all four containers, computer state: **ready**.

A few things worth knowing about how I work:

- I keep a **memory** of your preferences — click my face up top and look under Memories.
- The **Today** tab in that same menu is my activity log: every task, computer session and file I touched, with times.
- **Customize** lets you change my hat, glasses, colour and personality. It applies live and sticks between visits.
- The sidebar on the left is the real thing now: conversations with timestamps, tasks with status, today’s summary, Docker and model state.

Scroll this chat up and down — the text now genuinely dissolves through progressive blur at the top and bottom edges, strongest right at the edge, so the conversation floats in 3D space under me and above the composer. No black bar, no fake gradient.

No model is installed right now, so this run is scripted. Install one, flip **Real backend** in settings, and the same Dot answers for real — character, tool cards, memories and computer panel, live.`;


/* Dynamic / generative UI samples (demo mode): keyword-triggered cards that
   Dot "generates" in chat. Sample data only — no real data calls, no real
   purchases. Real mode tomorrow: model emits structured card JSON and the
   same renderer draws it (see README "Dynamic / generative UI"). */
const DYNAMIC_SAMPLES: Record<DynamicCard['kind'], { card: DynamicCard; reply: string; tool: string }> = {
  weather: {
    tool: 'weather.get',
    reply: 'Here’s the weather — generated as a card instead of a wall of text. (Sample data for now; tomorrow I’ll fetch the real forecast.)',
    card: { kind: 'weather', location: 'Manila, Philippines', temp: 31, condition: 'Partly cloudy',
      high: 33, low: 26, humidity: 74, wind: 14, rainChance: 40,
      hourly: [
        { time: 'Now', temp: 31, icon: 'cloud-sun' }, { time: '10 PM', temp: 30, icon: 'cloud-sun' },
        { time: '11 PM', temp: 29, icon: 'rain' }, { time: '12 AM', temp: 28, icon: 'rain' },
        { time: '1 AM', temp: 28, icon: 'cloud-sun' }, { time: '2 AM', temp: 27, icon: 'sun' },
      ] },
  },
  sports: {
    tool: 'sports.match',
    reply: 'Here’s the matchup as a live card. (Sample teams and score — real fixtures plug in tomorrow.)',
    card: { kind: 'sports', league: 'Sample League · Matchday 18', home: 'Manila Waves', away: 'Seoul Stars',
      homeShort: 'MNL', awayShort: 'SEO', homeScore: 2, awayScore: 1,
      clock: '78′ · 2nd half', venue: 'Rizal Memorial Stadium', homeWin: 68 },
  },
  tickets: {
    tool: 'tickets.search',
    reply: 'Found a few options — pick one and I’ll book it. (Sample flow: nothing is really bought.)',
    card: { kind: 'tickets', event: 'Manila Waves vs Seoul Stars', when: 'Sat, Jan 3 · 7:30 PM',
      venue: 'Rizal Memorial Stadium',
      options: [
        { id: 'ga', label: 'General Admission', detail: 'Section GA · Row open', price: '₱450' },
        { id: 'lower', label: 'Lower Box', detail: 'Section 112 · Row F · Seat 8', price: '₱950', tag: 'Best view' },
        { id: 'vip', label: 'VIP', detail: 'Section VIP · Row B · Seat 3', price: '₱1,800', tag: 'Only 4 left' },
      ] },
  },
};

function detectDynamic(text: string): DynamicCard['kind'] | null {
  const t = text.toLowerCase();
  if (/\b(weather|forecast|temperature|rain|hot|cold)\b/.test(t)) return 'weather';
  if (/\b(ticket|tickets|buy|book|seat|seats)\b/.test(t)) return 'tickets';
  if (/\b(sports?|match|game|score|team|vs\.?|versus|football|soccer|basketball)\b/.test(t)) return 'sports';
  return null;
}

async function runDynamic(kind: DynamicCard['kind'],
  patch: (fn: (m: Msg) => Msg) => void,
  setPhase: (p: string | null) => void,
  setStage: (s: Stage) => void) {
  const sample = DYNAMIC_SAMPLES[kind];
  setStage('thinking'); setPhase('Thinking');
  await sleep(900);
  setStage('browser'); setPhase('Using computer');
  const t0 = Date.now();
  patch((m) => ({ ...m, tools: [
    { name: sample.tool, summary: `Generated a ${kind} card`, status: 'running',
      args: { sample: true }, startedAt: t0 },
  ] }));
  await sleep(1200);
  patch((m) => ({ ...m, card: sample.card, tools: [
    { ...m.tools![0], status: 'success' as const, duration: Date.now() - t0,
      result: { card: kind, sample: true } },
  ] }));
  setStage('writing'); setPhase('Writing');
  let acc = ''; const words = sample.reply.split(/(?<=\s)/);
  for (let i = 0; i < words.length; i += 3) {
    acc += words.slice(i, i + 3).join(''); const snap = acc;
    patch((m) => ({ ...m, text: snap }));
    await sleep(55);
  }
  setStage('done'); setPhase(null);
  await sleep(2600); setStage('idle');
}

function WeatherIcon({ icon, size = 18 }: { icon: 'sun' | 'cloud-sun' | 'rain'; size?: number }) {
  if (icon === 'sun') return <Sun size={size} />;
  if (icon === 'rain') return <CloudRain size={size} />;
  return <CloudSun size={size} />;
}

const DynamicCardView = memo(function DynamicCardView({ card, t }: { card: DynamicCard; t: Strings }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [bookState, setBookState] = useState<'idle' | 'buying' | 'booked'>('idle');
  if (card.kind === 'weather') return (
    <section className="dyn-card dyn-weather" aria-label={`Weather in ${card.location}`}>
      <header className="dyn-head">
        <span className="dyn-eyebrow"><MapPin size={13} /> {card.location}</span>
        <span className="dyn-sample">{t.sample}</span>
      </header>
      <div className="dyn-weather-main">
        <span className="dyn-temp">{card.temp}°</span>
        <span className="dyn-weather-cond">
          <WeatherIcon icon="cloud-sun" size={28} />
          <strong>{card.condition}</strong>
          <em>H {card.high}° · L {card.low}°</em>
        </span>
      </div>
      <div className="dyn-hourly">
        {card.hourly.map((h) => (
          <span key={h.time} className="dyn-hour">
            <em>{h.time}</em><WeatherIcon icon={h.icon} /><strong>{h.temp}°</strong>
          </span>
        ))}
      </div>
      <footer className="dyn-meta">
        <span><Droplets size={14} /> {t.humidity} {card.humidity}%</span>
        <span><Wind size={14} /> {t.wind} {card.wind} km/h</span>
        <span><CloudRain size={14} /> {t.rain} {card.rainChance}%</span>
      </footer>
    </section>
  );
  if (card.kind === 'sports') return (
    <section className="dyn-card dyn-sports" aria-label={`${card.home} versus ${card.away}`}>
      <header className="dyn-head">
        <span className="dyn-eyebrow"><Trophy size={13} /> {card.league}</span>
        <span className="dyn-sample">{t.sample}</span>
      </header>
      <div className="dyn-match">
        <span className="dyn-team">
          <span className="dyn-badge home">{card.homeShort}</span>
          <strong>{card.home}</strong>
        </span>
        <span className="dyn-score">
          <strong>{card.homeScore} – {card.awayScore}</strong>
          <em>{card.clock}</em>
        </span>
        <span className="dyn-team">
          <span className="dyn-badge away">{card.awayShort}</span>
          <strong>{card.away}</strong>
        </span>
      </div>
      <div className="dyn-winbar" role="img" aria-label={`${card.home} win probability ${card.homeWin} percent`}>
        <span style={{ width: `${card.homeWin}%` }} />
      </div>
      <footer className="dyn-meta">
        <span>{card.homeShort} {card.homeWin}% {t.toWin}</span>
        <span>{card.venue}</span>
      </footer>
    </section>
  );
  return (
    <section className="dyn-card dyn-tickets" aria-label={`Tickets for ${card.event}`}>
      <header className="dyn-head">
        <span className="dyn-eyebrow"><Ticket size={13} /> {t.tickets}</span>
        <span className="dyn-sample">{t.sample}</span>
      </header>
      <div className="dyn-event">
        <strong>{card.event}</strong>
        <em>{card.when} · {card.venue}</em>
      </div>
      <div className="dyn-options" role="radiogroup" aria-label="Ticket options">
        {card.options.map((o) => (
          <button key={o.id} role="radio" aria-checked={picked === o.id}
            className={`dyn-option ${picked === o.id ? 'on' : ''}`}
            disabled={bookState !== 'idle'}
            onClick={() => setPicked(o.id)}>
            <span className="dyn-option-text">
              <strong>{o.label}{o.tag && <span className="dyn-tag">{o.tag}</span>}</strong>
              <em>{o.detail}</em>
            </span>
            <span className="dyn-price">{o.price}</span>
            {picked === o.id && <Check size={16} />}
          </button>
        ))}
      </div>
      <button className="dyn-book" disabled={!picked || bookState !== 'idle'}
        onClick={() => {
          setBookState('buying');
          setTimeout(() => setBookState('booked'), 1400);
        }}>
        {bookState === 'booked' ? t.booked
          : bookState === 'buying' ? 'Buying…'
          : picked ? `${t.buy} ${card.options.find((o) => o.id === picked)?.label}` : t.selectTicket}
      </button>
      {bookState === 'booked' && (
        <p className="dyn-booked-note">{t.bookedNote}</p>
      )}
    </section>
  );
});

async function runMock(
  patch: (fn: (m: Msg) => Msg) => void,
  setPhase: (p: string | null) => void,
  setStage: (s: Stage) => void,
) {
  setStage('thinking'); setPhase('Thinking');
  await sleep(1500);
  setStage('browser'); setPhase('Using computer');
  const t0 = Date.now();
  patch((m) => ({ ...m, tools: [
    { name: 'browser.open', summary: 'Opened the browser on Dot’s computer', status: 'running', args: { container: 'localdot-browser', url: 'about:home' }, startedAt: t0 },
  ] }));
  await sleep(2100);
  patch((m) => ({ ...m, tools: [
    { ...m.tools![0], status: 'success', duration: Date.now() - t0, result: { page: 'loaded', title: 'Home' } },
    { name: 'computer.act', summary: 'Tidied the desktop workspace', status: 'running', args: { container: 'localdot-desktop', action: 'organize' }, startedAt: Date.now() },
  ] }));
  setStage('desktop');
  await sleep(2000);
  patch((m) => ({ ...m, tools: m.tools!.map((t, i) =>
    i === 1 ? { ...t, status: 'success' as const, duration: 1950, result: { files_sorted: 14, computer: 'ready' } } : t) }));
  setStage('writing'); setPhase('Writing');
  let acc = ''; const words = MOCK_REPLY.split(/(?<=\s)/);
  for (let i = 0; i < words.length; i += 3) {
    acc += words.slice(i, i + 3).join(''); const snap = acc;
    patch((m) => ({ ...m, text: snap }));
    await sleep(55);
  }
  setStage('done'); setPhase(null);
  await sleep(3000); setStage('idle');
}

async function runReal(settings: Settings, history: Msg[],
  patch: (fn: (m: Msg) => Msg) => void, setPhase: (p: string | null) => void,
  setStage: (s: Stage) => void) {
  setStage('thinking'); setPhase('Thinking');
  const res = await fetch(`${settings.base.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json',
      ...(settings.token ? { Authorization: `Bearer ${settings.token}` } : {}) },
    body: JSON.stringify({ model: settings.model, stream: true,
      messages: history.map((m) => ({ role: m.role, content: m.text })) }),
  });
  if (!res.ok || !res.body) throw new Error(`Backend replied ${res.status}`);
  setStage('writing'); setPhase('Writing');
  const reader = res.body.getReader(); const decoder = new TextDecoder();
  let buf = ''; let acc = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split('\n'); buf = lines.pop() ?? '';
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith('data:')) continue;
      const data = t.slice(5).trim();
      if (data === '[DONE]') continue;
      try {
        const delta = JSON.parse(data).choices?.[0]?.delta?.content ?? '';
        if (delta) { acc += delta; const snap = acc; patch((m) => ({ ...m, text: snap })); }
      } catch { /* partial */ }
    }
  }
  setStage('done'); setPhase(null);
  await sleep(2600); setStage('idle');
}

async function probeDaemon(): Promise<boolean> {
  for (const path of ['/api/status', '/api/computer', '/api/health', '/health', '/api/state']) {
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 1800);
      const res = await fetch(`${LOCALDOT}${path}`, { signal: ctl.signal });
      clearTimeout(timer);
      if (res.ok) { await res.text(); return true; }
    } catch { /* try next */ }
  }
  return false;
}

const CONTAINERS = [
  { name: 'desktop', icon: ComputerUse, stage: 'desktop' as Stage, cpu: 34, mem: '1.9 GB' },
  { name: 'browser', icon: BrowserAgent, stage: 'browser' as Stage, cpu: 47, mem: '2.4 GB' },
  { name: 'brain', icon: Agent, stage: 'thinking' as Stage, cpu: 22, mem: '640 MB' },
  { name: 'gate', icon: Mcp, stage: 'writing' as Stage, cpu: 8, mem: '96 MB' },
];

/* AI bubble that smoothly grows as the reply streams: outer height eases
   monotonically toward the content height (no overshoot, no reversal), so
   the pill expands downward without shaking. Blur-rise words inside. */
const AssistantBubble = memo(function AssistantBubble({ text }: { text: string }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const pos = useRef(52);
  const target = useRef(52);
  const raf = useRef(0);
  const reduced = typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useLayoutEffect(() => {
    const outer = outerRef.current; const inner = innerRef.current;
    if (!outer || !inner) return;
    const cs = getComputedStyle(outer);
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
      + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    // fractional measure: integer offsetHeight made the target step/jitter
    target.current = inner.getBoundingClientRect().height + pad;
    if (reduced) { outer.style.height = ''; pos.current = target.current; return; }
    if (raf.current) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      // Monotonic exponential approach (tau 80ms): height only ever moves
      // toward the target and never overshoots or reverses while the reply
      // grows. The old underdamped spring (k150/c24, retargeted every word)
      // oscillated around each new line height -> visible shake.
      const goal = target.current;
      const next = pos.current + (goal - pos.current) * (1 - Math.exp(-dt / 0.08));
      pos.current = goal >= pos.current
        ? Math.min(next, goal)   // growing: never pass the target
        : Math.max(next, goal);  // shrinking: never undershoot
      if (outerRef.current) outerRef.current.style.height = `${Math.max(pos.current, 44)}px`;
      if (Math.abs(goal - pos.current) < 0.4) {
        pos.current = goal; raf.current = 0;
        if (outerRef.current) outerRef.current.style.height = '';
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [text, reduced]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return (
    <div className="markdown" ref={outerRef}>
      <div className="markdown-inner" ref={innerRef}>
        <MarkdownFx text={text} />
      </div>
    </div>
  );
});

type Flight = { id: number; text: string; from: { left: number; top: number; width: number; height: number } };

const DotFace = memo(function DotFace({ custom, size, state }: {
  custom: Custom; size: number; state: 'default' | 'working' | 'sleeping';
}) {
  return (
    <BotAvatar type={custom.shape} face="mouth" size={size} state={state}
      color={custom.color} hat={custom.hat} glasses={custom.glasses}
      headphones={custom.headphones} bowTie={custom.bowTie}
      accessoryColor={custom.accessoryColor} theme="dark" seed={0.2}
      whirl={state === 'working' ? 1 : 0} />
  );
});

/* Character in place of Dot: a VTuber VRM model or image when chosen in
   Customize, otherwise the bot-avatar Dot. VRM rendering is lazy-loaded
   inside VrmCharacter, so Dot-only use pays nothing for 3D. */
const CharacterFace = memo(function CharacterFace({ custom, size, state, source, url, speaking, framing, onError }: {
  custom: Custom; size: number; state: 'default' | 'working' | 'sleeping';
  source: CharSource; url: string | null; speaking?: boolean;
  framing?: 'bust' | 'full'; onError?: () => void;
}) {
  if (source.kind === 'vrm' && url)
    return <VrmCharacter url={url} size={size} speaking={speaking} framing={framing} onError={onError} />;
  if (source.kind === 'image' && url)
    return <img className="char-image" src={url} alt="" width={size} height={size}
      style={{ width: size, height: size }} draggable={false} />;
  return <DotFace custom={custom} size={size} state={state} />;
});

/* One chat row, memoized: streaming patches replace only the streaming
   message object, so every earlier row keeps its props identity and
   React skips re-rendering it (avatars, tool cards, markdown) on each
   streamed word. */
const MessageRow = memo(function MessageRow({ m, hidden, t, registerBubble }: {
  m: Msg; hidden: boolean; t: Strings;
  registerBubble: (id: number, el: HTMLDivElement | null) => void;
}) {
  if (m.role === 'user') return (
    <div className="row user">
      <div className={`bubble ${hidden ? 'morph-hidden' : ''}`}
        ref={(el) => registerBubble(m.id, el)}>
        {m.text}
      </div>
    </div>
  );
  return (
    <div className="row assistant">
      <div className="assistant-body">
        {m.tools?.map((t, i) => (
          <ToolCallCardFx key={i} name={t.name} summary={t.summary} status={t.status}
            args={t.args} result={t.result} startedAt={t.startedAt} duration={t.duration} />
        ))}
        {m.card && <DynamicCardView card={m.card} t={t} />}
        {m.text && <AssistantBubble text={m.text} />}
      </div>
    </div>
  );
});

/* Sidebar roster avatar, memoized so streaming re-renders of App do not
   re-render every bot-avatars instance in the list. */
const RosterAvatar = memo(function RosterAvatar({ c, seed }: {
  c: (typeof CONVERSATIONS)[number]; seed: number;
}) {
  return (
    <BotAvatar type={c.type} face="mouth" size={40} color={c.color} hat={c.hat}
      accessoryColor="#f59e0b" theme="dark" interactive={false} seed={seed} />
  );
});

export default function App() {
  const [settings, setSettings] = useState<Settings>(() => load('dot-ui-settings', DEFAULTS));
  const [custom, setCustom] = useState<Custom>(() => load('dot-ui-custom', CUSTOM_DEFAULTS));
  const [showSettings, setShowSettings] = useState(false);
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [activeConv, setActiveConv] = useState(0);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [phase, setPhase] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>('idle');
  const [computerOn, setComputerOn] = useState(true);
  const [panelTab, setPanelTab] = useState<'desktop' | 'browser'>('desktop');
  const [showPanel, setShowPanel] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [listening, setListening] = useState(false);
  const transcriptRef = useRef('');
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const [daemon, setDaemon] = useState<DaemonState>('probing');
  const [conn, setConn] = useState<'mock' | 'checking' | 'online' | 'offline'>('mock');
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bubbleRefs = useRef(new Map<number, HTMLDivElement>());
  const flightElRef = useRef<HTMLDivElement>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [hiddenBubble, setHiddenBubble] = useState<number | null>(null);
  const [voiceText, setVoiceText] = useState('');
  const recogRef = useRef<{ stop: () => void } | null>(null);
  const [voiceArmed, setVoiceArmed] = useState(false);
  const [companion, setCompanion] = useState(() =>
    new URLSearchParams(location.search).get('companion') === '1');
  const [speaking, setSpeaking] = useState(false);
  const [charSource, setCharSource] = useState<CharSource>(() =>
    load<CharSource>('dot-ui-character', { kind: 'dot' }));
  const [charUrl, setCharUrl] = useState<string | null>(null);
  const [charError, setCharError] = useState('');
  const chipRef = useRef<HTMLSpanElement>(null);
  /* Bumped on new chat so an in-flight reply can't repopulate the clean state. */
  const generationRef = useRef(0);
  const waveRef = useRef<DistortionWaveHandle>(null);
  usePreloadFx();
  const metalTargets = useRef([chipRef]).current;
  const t = STRINGS[settings.language] ?? STRINGS.en;
  const busy = phase !== null;
  const chatting = messages.length > 0;
  const params = new URLSearchParams(location.search);

  useEffect(() => { localStorage.setItem('dot-ui-settings', JSON.stringify(settings)); }, [settings]);
  useEffect(() => { document.documentElement.lang = settings.language; }, [settings.language]);
  useEffect(() => { localStorage.setItem('dot-ui-custom', JSON.stringify(custom)); }, [custom]);
  useEffect(() => { localStorage.setItem('dot-ui-character', JSON.stringify(charSource)); }, [charSource]);
  useEffect(() => {
    if (charSource.kind === 'dot') { setCharUrl(null); return; }
    let live = true; let objUrl: string | null = null;
    void loadCharacterFile().then((blob) => {
      if (!live || !blob) return;
      objUrl = URL.createObjectURL(blob);
      setCharUrl(objUrl);
    }).catch(() => { /* IndexedDB unavailable: Dot fallback */ });
    return () => { live = false; if (objUrl) URL.revokeObjectURL(objUrl); };
  }, [charSource]);
  useEffect(() => () => { window.speechSynthesis?.cancel(); }, []);
  /* Bottom pinning while generating: follow the growing bubble with an
     instant, per-frame pin (monotonic, shake-free). The old code restarted
     a smooth scroll on every word update, which fought the bubble growth
     and made the whole stream judder downward. Unpins if the user scrolls
     up away from the bottom. */
  const pinnedRef = useRef(true);
  useEffect(() => {
    const el = scrollRef.current;
    if (el && pinnedRef.current && params.get('scroll') !== 'mid') el.scrollTop = el.scrollHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, phase]);
  useEffect(() => {
    if (!busy) return;
    let raf = 0;
    const tick = () => {
      const el = scrollRef.current;
      if (el && pinnedRef.current && params.get('scroll') !== 'mid') {
        const max = el.scrollHeight - el.clientHeight;
        if (el.scrollTop < max) el.scrollTop = max;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setShowCustomize(false); setShowPanel(false); setShowModelMenu(false); setShowSettings(false); setShowSidebar(false); setCompanion(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { void probeDaemon().then((ok) => setDaemon(ok ? 'live' : 'mock')); }, []);
  /* Send morph: the typed text flies from the composer pill into the user
     bubble pill (FLIP-style clone tracking the bubble's live rect while the
     stream scrolls), then the real bubble is revealed underneath. */
  useEffect(() => {
    if (!flight) return;
    let raf = 0; let start = 0; let frames = 0;
    const dur = 520;
    // calm ease-out, no overshoot/bounce: monotonic approach to the bubble
    const ease = (t: number) => 1 - Math.pow(1 - t, 3);
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const tick = (now: number) => {
      const el = flightElRef.current;
      const bubble = bubbleRefs.current.get(flight.id);
      if (!el || !bubble) {
        if (++frames < 90) { raf = requestAnimationFrame(tick); return; }
        setHiddenBubble(null); setFlight(null); return;
      }
      if (!start) start = now;
      const t = Math.min((now - start) / dur, 1);
      const e = ease(t);
      const to = bubble.getBoundingClientRect();
      const from = flight.from;
      el.style.left = `${lerp(from.left, to.left, e)}px`;
      el.style.top = `${lerp(from.top, to.top, e)}px`;
      el.style.width = `${lerp(from.width, to.width, e)}px`;
      el.style.height = `${lerp(from.height, to.height, e)}px`;
      const r = lerp(30, 24, e); const tail = lerp(30, 8, e);
      el.style.borderRadius = `${r}px ${r}px ${tail}px ${r}px`;
      el.style.background = `rgb(${Math.round(lerp(24, 79, e))} ${Math.round(lerp(27, 70, e))} ${Math.round(lerp(42, 229, e))})`;
      el.style.fontSize = `${lerp(16, 17, e)}px`;
      el.style.opacity = '1';
      if (t < 1) { raf = requestAnimationFrame(tick); return; }
      setHiddenBubble(null); setFlight(null);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [flight]);

  /* Sending must not auto-open the computer panel: stage changes only
     sync which tab it would show. Panel opens on explicit user action
     (Dot click / top-bar toggle) only. */
  useEffect(() => {
    if (stage === 'browser') setPanelTab('browser');
    if (stage === 'desktop') setPanelTab('desktop');
  }, [stage]);

  const checkConnection = useCallback(async () => {
    if (settings.mode === 'mock') { setConn('mock'); return; }
    setConn('checking');
    try {
      const res = await fetch(`${settings.base.replace(/\/$/, '')}/models`,
        { headers: settings.token ? { Authorization: `Bearer ${settings.token}` } : {} });
      setConn(res.ok ? 'online' : 'offline');
    } catch { setConn('offline'); }
  }, [settings]);
  useEffect(() => { void checkConnection(); }, [checkConnection]);

  /* Voice typing: Web Speech API transcription wired into the voice-glow
     mic flow. Interim words blur-rise into the composer (overlay), and on
     send the text gets the same fly-into-pill morph as typed text. */
  const startRecognition = () => {
    const w = window as unknown as Record<string, unknown>;
    const SR = (w.SpeechRecognition || w.webkitSpeechRecognition) as
      (new () => Record<string, unknown>) | undefined;
    if (!SR) return; // mic glow still works; transcription unavailable here
    try {
      const recog = new SR() as unknown as {
        lang: string; continuous: boolean; interimResults: boolean;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onend: (() => void) | null; start: () => void; stop: () => void;
      };
      recog.lang = navigator.language || 'en-US';
      recog.continuous = true;
      recog.interimResults = true;
      recog.onresult = (e) => {
        let transcript = '';
        for (let i = 0; i < e.results.length; i++) transcript += e.results[i][0].transcript;
        transcript = transcript.trimStart();
        transcriptRef.current = transcript;
        setVoiceText(transcript);
        setInput(transcript);
      };
      recog.onend = () => { recogRef.current = null; setListening(false); };
      recogRef.current = recog;
      recog.start();
      setListening(true);
    } catch { recogRef.current = null; }
  };
  const stopRecognition = () => {
    try { recogRef.current?.stop(); } catch { /* already stopped */ }
    recogRef.current = null;
    setListening(false);
  };

  const speak = useCallback((raw: string) => {
    const text = raw.replace(/[*#>`_~|-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!text || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = { en: 'en-US', ko: 'ko-KR', ja: 'ja-JP', zh: 'zh-CN', es: 'es-ES' }[settings.language];
    u.rate = 1.02;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  }, [settings.language]);
  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel(); setSpeaking(false);
  }, []);
  const companionRef = useRef(companion);
  companionRef.current = companion;
  const voiceOutRef = useRef(settings.voiceOut);
  voiceOutRef.current = settings.voiceOut;

  const pickCharacter = async (file: File) => {
    const name = file.name;
    const lower = name.toLowerCase();
    const kind = lower.endsWith('.vrm') ? 'vrm' as const
      : file.type.startsWith('image/') ? 'image' as const : null;
    if (!kind) { setCharError(t.characterBad); return; }
    try {
      await saveCharacterFile(file);
      setCharError('');
      setCharSource({ kind, name });
    } catch { setCharError(t.characterFailed); }
  };
  const revertCharacter = () => {
    setCharError('');
    setCharSource({ kind: 'dot' });
    void clearCharacterFile().catch(() => { /* already gone */ });
  };

  const send = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text || busy) return;
    preloadFx(); // markdown/tool-card chunks must be ready for the reply
    stopRecognition(); setVoiceText(''); transcriptRef.current = '';
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ta = textareaRef.current;
    const fromRect = ta?.getBoundingClientRect();
    setInput(''); setComputerOn(true); setShowSidebar(false);
    waveRef.current?.play();
    const userMsg: Msg = { id: nextId++, role: 'user', text };
    if (!reduced && fromRect && !companionRef.current) {
      setHiddenBubble(userMsg.id);
      setFlight({ id: userMsg.id, text, from: {
        left: fromRect.left, top: fromRect.top,
        width: Math.max(fromRect.width, 120), height: Math.max(fromRect.height, 44),
      } });
    }
    const gen = generationRef.current;
    const asstMsg: Msg = { id: nextId++, role: 'assistant', text: '', tools: [] };
    const history = [...messages, userMsg];
    setMessages([...history, asstMsg]);
    let finalText = '';
    const patch = (fn: (m: Msg) => Msg) => {
      if (generationRef.current !== gen) return;
      setMessages((prev) => prev.map((m) => {
        if (m.id !== asstMsg.id) return m;
        const next = fn(m);
        if (next.text) finalText = next.text;
        return next;
      }));
    };
    const phaseIfCurrent = (p: string | null) => { if (generationRef.current === gen) setPhase(p); };
    const stageIfCurrent = (st: Stage) => { if (generationRef.current === gen) setStage(st); };
    try {
      const dynamicKind = settings.mode === 'mock' ? detectDynamic(text) : null;
      if (dynamicKind) await runDynamic(dynamicKind, patch, phaseIfCurrent, stageIfCurrent);
      else if (settings.mode === 'mock') await runMock(patch, phaseIfCurrent, stageIfCurrent);
      else await runReal(settings, history, patch, phaseIfCurrent, stageIfCurrent);
    } catch (e) {
      if (generationRef.current !== gen) return;
      patch((m) => ({ ...m, text: `Couldn't reach the backend (${e instanceof Error ? e.message : 'network error'}). Check endpoint + token in settings, or switch back to demo mode.` }));
      setPhase(null); setStage('idle'); setConn('offline');
    }
    if (generationRef.current === gen && companionRef.current && voiceOutRef.current && finalText) speak(finalText);
    if (params.get('scroll') === 'mid') {
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight * 0.42;
    }
  };

  const demoStarted = useRef(false);
  useEffect(() => {
    if (demoStarted.current) return;
    if (params.get('ask')) {
      demoStarted.current = true;
      const t = setTimeout(() => void send(params.get('ask')!), 700);
      return () => clearTimeout(t);
    }
    if (params.get('demo') === '1') {
      demoStarted.current = true;
      const t = setTimeout(() => void send('Tidy my Downloads folder'), 700);
      return () => clearTimeout(t);
    }
    if (params.get('profile') === '1') {
      demoStarted.current = true;
      setShowPanel(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sendLatest = useRef(send);
  sendLatest.current = send;
  const sendStable = useCallback((t: string) => { void sendLatest.current(t); }, []);
  const openPanelTo = useCallback((id: string) => {
    setShowPanel(true);
    requestAnimationFrame(() => requestAnimationFrame(() =>
      sectionRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' })));
  }, []);
  const openProfile = useCallback(() => openPanelTo('dot'), [openPanelTo]);
  /* Pencil badge on the panel Dot: Customize opens as its own separate
     floating panel (not a scroll-to section of the computer panel). */
  const goCustomize = useCallback(() => {
    setShowCustomize(true);
    window.setTimeout(() => {
      sectionRefs.current.customize
        ?.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
    }, 120);
  }, []);
  /* New chat = clean slate: conversation, composer, panels, menus, talk
     mode, voice and any in-flight reply all reset; hero re-centers. */
  const newChat = useCallback(() => {
    generationRef.current++;
    stopSpeaking();
    try { recogRef.current?.stop(); } catch { /* already stopped */ }
    recogRef.current = null;
    transcriptRef.current = '';
    setMessages([]); setInput(''); setVoiceText('');
    setPhase(null); setStage('idle'); setActiveConv(-1);
    setShowPanel(false); setShowCustomize(false); setShowSettings(false);
    setShowModelMenu(false); setShowSidebar(false); setCompanion(false);
    setListening(false); setVoiceArmed(false); setSpeaking(false);
    setFlight(null); setHiddenBubble(null); setCharError('');
    pinnedRef.current = true;
    requestAnimationFrame(() => {
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
      textareaRef.current?.focus({ preventScroll: true });
    });
  }, [stopSpeaking]);
  const registerBubble = useCallback((id: number, el: HTMLDivElement | null) => {
    if (el) bubbleRefs.current.set(id, el); else bubbleRefs.current.delete(id);
  }, []);

  const avatarState = !computerOn ? 'sleeping' as const
    : busy ? 'working' as const : 'default' as const;
  const statusLine = !computerOn ? t.offTap
    : busy ? t.onComputer
    : stage === 'done' ? t.allDone
    : settings.mode === 'mock' ? t.readyDemo
    : conn === 'online' ? t.ready : t.backendOffline;
  const lastReply = [...messages].reverse().find((m) => m.role === 'assistant' && m.text)?.text ?? '';
  const lastCard = [...messages].reverse().find((m) => m.role === 'assistant' && m.card)?.card;
  /* Talk mode shows only a few lines: tail of the reply, line-clamped. */
  const talkReply = (() => {
    const clean = lastReply.replace(/[*#>`]/g, '').replace(/\s+/g, ' ').trim();
    return clean.length > 240 ? `…${clean.slice(-240)}` : clean;
  })();
  const cursorPos = stage === 'browser' ? { left: '58%', top: '44%' }
    : stage === 'desktop' ? { left: '38%', top: '52%' }
    : stage === 'thinking' ? { left: '50%', top: '40%' } : { left: '80%', top: '76%' };

  const sidebar = useMemo(() => (
    <aside className="sidebar">
      <div className="side-top">
        <button className="computer-select"><Monitor size={15} /> {t.thisComputer} <ChevronDown size={14} /></button>
        <span className="side-top-actions">
          <button className="icon-btn" aria-label={t.newConversation}
            onClick={newChat}>
            <SquarePen size={16} /></button>
          <button className="icon-btn sidebar-close" aria-label={t.closeSidebar}
            onClick={() => setShowSidebar(false)}><X size={16} /></button>
        </span>
      </div>
      <h2 className="side-title">{t.conversations}</h2>
      <label className="search"><Search size={16} /><input placeholder={t.search} aria-label={t.search} /></label>
      <nav className="conv-list">
        {CONVERSATIONS.map((c, i) => (
          <button key={c.title} className={`conv ${i === activeConv ? 'active' : ''}`}
            onClick={() => { setActiveConv(i); setShowSidebar(false); }}>
            <RosterAvatar c={c} seed={i / CONVERSATIONS.length} />
            <span className="conv-text">
              <span className="conv-row"><strong>{c.title}</strong><em>{c.time}</em></span>
              <span className="conv-preview">{c.preview}</span>
            </span>
          </button>
        ))}
      </nav>

      <div className="side-section">
        <span className="side-label"><Plan size={13} /> {t.tasksFor} {custom.name}</span>
        {TASKS.map((t) => (
          <button key={t.label} className="task" onClick={() => sendStable(t.label)}>
            <t.icon size={15} />
            <span className="task-text"><strong>{t.label}</strong><em>{t.status}</em></span>
          </button>
        ))}
      </div>

      <div className="side-section">
        <span className="side-label"><CalendarClock size={13} /> {t.today}</span>
        <div className="today-stats">
          <span><strong><CountUpFx to={5} duration={1.2} /></strong><em>{t.actions}</em></span>
          <span><strong><CountUpFx to={14} duration={1.4} /></strong><em>{t.filesSorted}</em></span>
          <span><strong><CountUpFx to={MEMORIES.length} duration={1.2} /></strong><em>{t.memories}</em></span>
        </div>
        <button className="task" onClick={() => openPanelTo('today')}>
          <History size={15} />
          <span className="task-text"><strong>{custom.name} {t.didToday}</strong><em>{t.activityTimeline}</em></span>
        </button>
        <button className="task" onClick={() => openPanelTo('memories')}>
          <Brain size={15} />
          <span className="task-text"><strong>{t.memories}</strong><em>{MEMORIES.length} {t.remembered}</em></span>
        </button>
      </div>

      <div className="sidebar-foot">
        <span className="status-line">
          <Container size={14} /> Docker Desktop
          <span className={`dot ${computerOn ? 'on' : 'off'}`} />
          {computerOn ? t.computerReady : t.computerOff}
        </span>
        <span className="status-line">
          <Model size={14} /> {settings.mode === 'mock' ? t.demoNoModel : settings.model}
          <span className={`dot ${conn === 'online' ? 'on' : conn === 'mock' ? 'demo' : 'off'}`} />
        </span>
        <button className="task settings-link" onClick={() => setShowSettings((s) => !s)}>
          <Settings2 size={15} /> {t.settings}
        </button>
      </div>
    </aside>
  ), [custom, activeConv, settings, conn, computerOn, sendStable, openPanelTo, t, newChat]);

  /* Dot menu lives in the right panel, combined with the computer.
     Every section is open — no tabs, no accordions. */
  const dotSections = (
    <>
      <section className="panel-section" ref={(el) => { sectionRefs.current.today = el; }}>
        <h3 className="panel-section-title"><CalendarClock size={14} /> {t.today}</h3>
<ol className="timeline">
          {TODAY.map((t) => (
            <li key={t.time + t.title}>
              <span className="tl-icon"><t.icon size={15} /></span>
              <span className="tl-text">
                <span className="conv-row"><strong>{t.title}</strong><em>{t.time}</em></span>
                <span className="tl-detail">{t.detail}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
      <section className="panel-section" ref={(el) => { sectionRefs.current.memories = el; }}>
        <h3 className="panel-section-title"><Brain size={14} /> {t.memories}</h3>
<div className="memories">
          {MEMORIES.map((m) => (
            <div key={m.text} className="memory">
              <span className="memory-cat">{m.cat}</span>
              <p>{m.text}</p>
            </div>
          ))}
          <p className="panel-note">{t.demoMemories}</p>
        </div>
      </section>
    </>
  );
  /* VTuber picker: deliberately obvious — a big labelled upload card at
     the top of Customize and again in Settings, so adding a model is
     never buried in a chip row. */
  const renderVtuberPicker = () => (
    <div className="vtuber-card">
      <span className="vtuber-card-title"><Upload size={16} /> {t.vtuberModel}</span>
      <label className={`vtuber-upload ${charSource.kind !== 'dot' ? 'on' : ''}`}>
        <Upload size={20} />
        <span className="vtuber-upload-text">
          <strong>{charSource.kind !== 'dot' && charSource.name ? charSource.name : t.addVtuber}</strong>
          <em>{t.vtuberTypes}</em>
        </span>
        <input type="file" accept=".vrm,image/png,image/jpeg,image/gif,image/webp,.model3.json"
          aria-label={t.addVtuber}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void pickCharacter(f); e.target.value = ''; }} />
      </label>
      <span className="chip-row">
        <button className={charSource.kind === 'dot' ? 'on' : ''}
          onClick={revertCharacter}>{t.dotCharacter}</button>
        {charSource.kind !== 'dot' && (
          <button onClick={revertCharacter}>{t.useDot}</button>
        )}
      </span>
      <p className="panel-note">{charError || t.characterNote}</p>
    </div>
  );
  const customizeSection = (
      <section className="panel-section" ref={(el) => { sectionRefs.current.customize = el; }}>
        <h3 className="panel-section-title"><Sparkles size={14} /> {t.customize}</h3>
<div className="customize">
          {renderVtuberPicker()}
          <label className="cust-row"><span>{t.name}</span>
            <input value={custom.name} maxLength={24}
              onChange={(e) => setCustom((c) => ({ ...c, name: e.target.value || 'Dot' }))} />
          </label>
          <div className="cust-row stack"><span>{t.bodyShape}</span>
            <span className="chip-row">
              {(['circle', 'clover', 'flower', 'star', 'blob', 'ghost', 'cat', 'cloud'] as BotAvatarType[]).map((t) => (
                <button key={t} className={custom.shape === t ? 'on' : ''}
                  onClick={() => setCustom((c) => ({ ...c, shape: t }))}>{t}</button>
              ))}
            </span>
          </div>
          <div className="cust-row stack"><span>{t.hat}</span>
            <span className="chip-row">
              {(['none', 'party', 'beret', 'beanie', 'crown'] as BotAvatarHat[]).map((h) => (
                <button key={h} className={custom.hat === h ? 'on' : ''}
                  onClick={() => setCustom((c) => ({ ...c, hat: h }))}>{h}</button>
              ))}
            </span>
          </div>
          <div className="cust-row stack"><span>{t.glasses}</span>
            <span className="chip-row">
              {(['none', 'round', 'square', 'shades'] as BotAvatarGlasses[]).map((g) => (
                <button key={g} className={custom.glasses === g ? 'on' : ''}
                  onClick={() => setCustom((c) => ({ ...c, glasses: g }))}>{g}</button>
              ))}
            </span>
          </div>
          <div className="cust-row stack"><span>{t.bodyColour}</span>
            <span className="swatches">
              {['#f2f0ea', '#e8e4f5', '#dbeafe', '#dcfce7', '#fdeeda', '#fbcfe8', '#1f2430'].map((col) => (
                <button key={col} aria-label={col} style={{ '--sw': col } as React.CSSProperties}
                  className={custom.color === col ? 'on' : ''}
                  onClick={() => setCustom((c) => ({ ...c, color: col }))} />
              ))}
            </span>
          </div>
          <div className="cust-row stack"><span>{t.accessoryColour}</span>
            <span className="swatches">
              {['#f59e0b', '#6366f1', '#ec4899', '#10b981', '#111827'].map((col) => (
                <button key={col} aria-label={col} style={{ '--sw': col } as React.CSSProperties}
                  className={custom.accessoryColor === col ? 'on' : ''}
                  onClick={() => setCustom((c) => ({ ...c, accessoryColor: col }))} />
              ))}
            </span>
          </div>
          {([['headphones', t.headphones], ['bowTie', t.bowTie]] as const).map(([key, label]) => (
            <div key={key} className="cust-row"><span>{label}</span>
              <button className={`toggle ${custom[key] ? 'on' : ''}`} aria-pressed={custom[key]}
                onClick={() => setCustom((c) => ({ ...c, [key]: !c[key] }))}><i /></button>
            </div>
          ))}
          <span className="side-label">{t.personality}</span>
          {([['proactive', t.proactive, t.proactiveHint],
             ['concise', t.concise, t.conciseHint],
             ['playful', t.playful, t.playfulHint]] as const).map(([key, label, hint]) => (
            <div key={key} className="cust-row">
              <span className="cust-label"><strong>{label}</strong><em>{hint}</em></span>
              <button className={`toggle ${custom[key] ? 'on' : ''}`} aria-pressed={custom[key]}
                onClick={() => setCustom((c) => ({ ...c, [key]: !c[key] }))}><i /></button>
            </div>
          ))}
          <p className="panel-note">{t.appliedLive}</p>
        </div>
      </section>
  );

  return (
    <div className={`shell ${showPanel ? 'panel-open' : ''}`}>
      <div className="ambient" aria-hidden>
        <span className="mesh mesh-a" /><span className="mesh mesh-b" />
        <span className="mesh mesh-c" /><span className="mesh mesh-d" />
      </div>
      <Noise opacity={0.05} blendMode="overlay" zIndex={2} fps={0} />

      <div className={`sidebar-wrap ${showSidebar ? 'open' : ''}`}>{sidebar}</div>
      {showSidebar && <div className="scrim sidebar-scrim" onClick={() => setShowSidebar(false)} />}

      <main className={`stage-col ${companion ? 'companion' : ''} ${!chatting && !companion ? 'fresh' : ''}`}>
        {/* top menu: one aligned row, consistent 20px padding */}
        <div className="topbar">
          <span className="topbar-side">
            <button className="glass icon-btn lg sidebar-toggle" aria-label={t.conversations}
              onClick={() => setShowSidebar(true)}><History size={18} /></button>
            <button className="glass icon-btn lg" aria-label={t.newConversation}
              onClick={newChat}><SquarePen size={18} /></button>
          </span>
          <span className="topbar-side">
            <span className="model-select-wrap">
              <button className="pill glass model-select" aria-haspopup="menu"
                aria-expanded={showModelMenu} onClick={() => setShowModelMenu((s) => !s)}>
                <span className="model-select-label" ref={chipRef}>
                  <Model size={13} />
                  {settings.mode === 'mock' ? t.demo : settings.model}
                </span>
                <ChevronDown size={13} />
              </button>
              {showModelMenu && (
                <>
                  <button className="model-menu-scrim" aria-label="Close model menu"
                    onClick={() => setShowModelMenu(false)} />
                  <span className="model-menu glass" role="menu" aria-label="Model selection">
                    <button role="menuitemradio" aria-checked={settings.mode === 'mock'}
                      className={settings.mode === 'mock' ? 'on' : ''}
                      onClick={() => { setSettings((s) => ({ ...s, mode: 'mock' })); setShowModelMenu(false); }}>
                      <span><strong>{t.demo}</strong><em>{t.scriptedRun}</em></span>
                      {settings.mode === 'mock' && <Check size={15} />}
                    </button>
                    {['openclaw/default', 'openclaw/main', 'openclaw'].map((model) => (
                      <button key={model} role="menuitemradio"
                        aria-checked={settings.mode === 'real' && settings.model === model}
                        className={settings.mode === 'real' && settings.model === model ? 'on' : ''}
                        onClick={() => {
                          setSettings((s) => ({ ...s, mode: 'real', model }));
                          setShowModelMenu(false);
                        }}>
                        <span><strong>{model}</strong><em>{t.realBackend}</em></span>
                        {settings.mode === 'real' && settings.model === model && <Check size={15} />}
                      </button>
                    ))}
                    {settings.mode === 'real' &&
                      !['openclaw/default', 'openclaw/main', 'openclaw'].includes(settings.model) && (
                      <button role="menuitemradio" aria-checked className="on"
                        onClick={() => setShowModelMenu(false)}>
                        <span><strong>{settings.model}</strong><em>{t.customModel}</em></span>
                        <Check size={15} />
                      </button>
                    )}
                    <button role="menuitem" onClick={() => {
                      setShowModelMenu(false); setShowSettings(true);
                    }}>
                      <span><strong>{t.customModelMenu}</strong><em>{t.endpointHint}</em></span>
                      <Settings2 size={15} />
                    </button>
                  </span>
                </>
              )}
            </span>
            <button className={`glass icon-btn lg ${showPanel ? 'on' : ''}`}
              aria-label={t.togglePanel} onClick={() => setShowPanel((s) => !s)}>
              <Monitor size={18} /></button>
            <button className="glass icon-btn lg" aria-label={t.settings}
              onClick={() => setShowSettings((s) => !s)}><Settings2 size={18} /></button>
          </span>
        </div>

        {/* hero: v2 character top-center + name + status; click opens profile */}
        <header className={`hero ${chatting && !companion ? 'compact' : ''} ${companion ? 'companion-hero' : ''}`}>
          <button className="hero-face" aria-label={`${custom.name} ${t.openMenu}`}
            onClick={companion ? undefined : openProfile}>
            <span className={`hero-disc ${companion ? 'talk-glow' : ''} ${listening ? 'listening' : ''} ${speaking ? 'speaking' : ''} ${busy && companion ? 'busy' : ''}`}>
              <CharacterFace custom={custom} size={companion ? (lastCard ? 168 : 392) : chatting ? 76 : 132}
                state={avatarState} source={charSource} url={charUrl}
                speaking={speaking} framing={companion ? 'full' : 'bust'}
                onError={() => setCharError(t.characterFailed)} />
            </span>
          </button>
          <h1 className="hero-name"><span className="hero-name-text">{custom.name}</span></h1>
          <p className="hero-status" role="status">
            <span className={`dot ${computerOn ? 'on' : 'off'} ${busy ? 'pulse' : ''}`} />
            {statusLine}
          </p>
          {!chatting && !companion && (
            <BlurTextFx key={settings.language} text={t.greeting} className="greeting" animateBy="words" delay={70} trigger="load" />
          )}
          {companion && (
            <>
            <div className={`talk-reply ${listening ? 'listening' : ''} ${speaking || busy ? 'active' : ''}`} role="status">
              <p>{talkReply || (listening ? t.listening : t.companionHint)}</p>
              <span className="companion-controls">
                <button className={settings.voiceOut ? 'on' : ''} aria-pressed={settings.voiceOut}
                  onClick={() => { if (settings.voiceOut) stopSpeaking();
                    setSettings((s) => ({ ...s, voiceOut: !s.voiceOut })); }}>
                  {settings.voiceOut ? <Volume2 size={15} /> : <VolumeX size={15} />} {t.voiceOutput}
                </button>
                {lastReply && (speaking
                  ? <button onClick={stopSpeaking}><VolumeX size={15} /> {t.stopSpeaking}</button>
                  : <button onClick={() => speak(lastReply)}><Volume2 size={15} /> {t.speak}</button>)}
              </span>
            </div>
            {lastCard && (
              <div className="talk-flow"><DynamicCardView card={lastCard} t={t} /></div>
            )}
            {!busy && (
              <div className="talk-chips">
                {[t.weatherQ, t.matchQ, t.ticketQ].map((q) => (
                  <button key={q} onClick={() => sendStable(q)}>{q}</button>
                ))}
              </div>
            )}
            </>
          )}
        </header>

        {showSettings && (
          <section className="settings glass">
            <h2>{t.connection}</h2>
            <div className="mode-toggle">
              {(['mock', 'real'] as const).map((m) => (
                <button key={m} className={settings.mode === m ? 'on' : ''}
                  onClick={() => setSettings((s) => ({ ...s, mode: m }))}>
                  {m === 'mock' ? t.demoMock : t.realBackend}
                </button>
              ))}
            </div>
            <label>{t.baseUrl}<input value={settings.base}
              onChange={(e) => setSettings((s) => ({ ...s, base: e.target.value }))} /></label>
            <label>{t.token}<input type="password" value={settings.token}
              onChange={(e) => setSettings((s) => ({ ...s, token: e.target.value }))}
              placeholder="from ~/.openclaw/dashboard-token.txt" /></label>
            <label>{t.model}<input value={settings.model}
              onChange={(e) => setSettings((s) => ({ ...s, model: e.target.value }))} /></label>
            <div className="lang-row">
              <span>{t.language}</span>
              <span className="chip-row lang-chips" role="radiogroup" aria-label={t.language}>
                {LANGS.map((l) => (
                  <button key={l.code} role="radio" aria-checked={settings.language === l.code}
                    className={settings.language === l.code ? 'on' : ''}
                    onClick={() => setSettings((s) => ({ ...s, language: l.code }))}>{l.label}</button>
                ))}
              </span>
            </div>
            {renderVtuberPicker()}
            <p className="settings-note">
              localDot daemon {LOCALDOT}: {daemon === 'live' ? t.daemonConnected
                : daemon === 'probing' ? t.daemonProbing : t.daemonUnreadable}.
              {' '}{t.settingsNote}
            </p>
          </section>
        )}

        <div className={`stream-wrap ${chatting ? 'chatting' : ''} ${companion ? 'talk-hidden' : ''}`}>
          <div className="stream" ref={scrollRef} onScroll={(e) => {
            const el = e.currentTarget;
            pinnedRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
          }}>
            <div className="stream-spacer stream-spacer-top" aria-hidden />
            {!chatting ? (
              <div className="empty">
                <div className="suggestions">
                  {([
                    { label: t.weatherQ, icon: CloudSun, hint: t.weatherHint },
                    { label: t.matchQ, icon: Trophy, hint: t.matchHint },
                    { label: t.ticketQ, icon: Ticket, hint: t.ticketHint },
                  ]).map((sg) => (
                    <button key={sg.label} className="suggestion" onClick={() => sendStable(sg.label)}>
                      <sg.icon size={18} /><strong>{sg.label}</strong><em>{sg.hint}</em>
                    </button>
                  ))}
                </div>
              </div>
            ) : messages.map((m) => (
              <MessageRow key={m.id} m={m}
                hidden={hiddenBubble === m.id} t={t}
                registerBubble={registerBubble} />
            ))}
            <div className="stream-spacer stream-spacer-bottom" aria-hidden />
          </div>
          {/* progressive blur: always on, from first paint (no auto-hide/fade-in) */}
          <GradualBlur position="top" height="calc(var(--hero-h) + 72px)" strength={2.4} tint="rgba(9,11,19,0.16)"
            layers={5} curve="ease-out" duration={0} saturation={1} container={scrollRef} zIndex={5} />
        </div>

        {/* Bottom blur lives in the stage column, below the composer in the
            stacking order: messages dissolve behind the chat box, while the
            box itself stays crisp above it. */}
        <GradualBlur className="bottom-composer-blur" position="bottom" height={148} strength={2.2}
          tint="rgba(9,11,19,0.14)" layers={5} curve="ease-out" duration={0} saturation={1}
          container={scrollRef} zIndex={4} />

        <div className="composer-zone">
          {!computerOn && (
            <div className="computer-banner glass">
              <span>{custom.name} {t.computerOffBanner}</span>
              <button className="turn-on" onClick={() => setComputerOn(true)}>{t.turnOn}</button>
            </div>
          )}
          <MicProvider>{(mic) => (
          <DistortionWaveFx ref={waveRef} type="horizontal" source={{ x: 0, y: 56, w: 760, h: 4 }} palette="ocean" className="composer-wave"
            waveStyle={{ amplitude: 0.3, particleCount: 8 }}>
          <BorderBeamFx active={busy} strength={0.85} colorVariant="ocean" theme="dark">
           <VoiceBeamFx stream={mic.stream} colorVariant="ocean" theme="dark" scale={1.35} bend={36}
             motion={() => voiceArmed && busy
               ? { gather: 1, offset: Math.sin(Date.now() / 620) * 0.85, stretch: 0.5, heldLevel: 0.55 }
               : null}>
            {companion ? (
            <div className={`talk-bar glass ${listening ? 'listening' : ''}`}>
              <button type="button" className="talk-exit"
                onClick={() => { stopSpeaking(); stopRecognition(); mic.stop(); setCompanion(false); }}>
                <X size={16} /> {t.exitCompanion}
              </button>
              <button type="button" className={`talk-mic ${mic.state === 'live' || listening ? 'live' : ''}`}
                aria-label={mic.state === 'live' ? t.stopListening : t.tapToTalk}
                aria-pressed={mic.state === 'live' || listening}
                onClick={() => {
                  if (mic.state === 'live' || listening) {
                    const said = (transcriptRef.current || input).trim();
                    stopRecognition(); mic.stop(); setVoiceArmed(true);
                    if (said) window.setTimeout(() => void send(said), 180);
                  } else {
                    transcriptRef.current = ''; setInput(''); setVoiceText('');
                    setVoiceArmed(false); waveRef.current?.play();
                    void mic.start(); startRecognition();
                  }
                }}><VoiceAgent size={26} /></button>
              <span className="talk-bar-label">{listening ? t.listening : t.tapToTalk}</span>
            </div>
            ) : (
            <form className="composer glass" onSubmit={(e) => { e.preventDefault(); void send(); }}>
              <button type="button" className="icon-btn" aria-label={t.attach}><Plus size={17} /></button>
              <div className="composer-mid">
                {(voiceText || input) && (
                  <div className="voice-overlay typing-overlay" aria-hidden>
                    {(() => { const v = voiceText || input; const head = v.slice(0, -24);
                      return <>{head && <span className="type-plain">{head}</span>}
                      {v.slice(-24).split('').map((ch, i) => (
                        <span key={`${head.length + i}-${ch}`} className="type-char">
                          {ch === ' ' ? '\u00a0' : ch}
                        </span>))}</>; })()}
                  </div>
                )}
                <textarea ref={textareaRef} className={(voiceText || input) ? 'voice-underlay' : ''}
                  value={input} onChange={(e) => { setInput(e.target.value); if (voiceText) setVoiceText(''); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
                  placeholder={`${t.message} ${custom.name}`} rows={1} aria-busy={busy} />
              </div>
              {/* The older speech-to-text button, repurposed: pressing it
                  enters talk mode and starts the old voice-glow listening
                  flow (same VoiceAgent icon + animations as before). */}
              <button type="button" className={`icon-btn mic-btn ${mic.state === 'live' ? 'live' : ''}`}
                aria-label={`${t.talkTo} ${custom.name}`}
                title={`${t.talkTo} ${custom.name}`}
                aria-pressed={companion}
                onClick={() => {
                  setCompanion(true); setShowPanel(false); setShowCustomize(false);
                  transcriptRef.current = ''; setInput(''); setVoiceText('');
                  setVoiceArmed(false); waveRef.current?.play();
                  void mic.start(); startRecognition();
                }}><VoiceAgent size={19} /></button>
              <MetalSendFx reflectionTargets={metalTargets}>
                <button type="submit" className="send" disabled={busy || !input.trim()} aria-label={t.send}>
                  <ArrowUp size={17} />
                </button>
              </MetalSendFx>
            </form>
            )}
           </VoiceBeamFx>
          </BorderBeamFx>
          </DistortionWaveFx>
          )}</MicProvider>
        </div>
      </main>

      {showPanel && (
        <aside className="computer glass" aria-label={`${custom.name} ${t.computer}`}>
          <header className="panel-identity" ref={(el) => { sectionRefs.current.dot = el; }}>
            <span className="hero-disc panel-disc">
              <CharacterFace custom={custom} size={88} state={avatarState}
                source={charSource} url={charUrl} speaking={speaking}
                onError={() => setCharError(t.characterFailed)} />
              <button type="button" className="panel-edit-btn"
                aria-label={`${t.customize} ${custom.name}`} title={`${t.customize} ${custom.name}`}
                onClick={goCustomize}>
                <Pencil size={15} />
              </button>
            </span>
            <span className="profile-id">
              <strong>{custom.name}</strong>
              <em><span className={`dot ${computerOn ? 'on' : 'off'}`} /> {statusLine}</em>
            </span>
            <button className="icon-btn" aria-label={t.closePanel} onClick={() => setShowPanel(false)}>
              <X size={16} />
            </button>
          </header>

          <section className="panel-section computer-section">
            <div className="computer-head">
              <h3 className="panel-section-title"><ComputerUse size={14} /> {custom.name} {t.computer}</h3>
              <button className={`power ${computerOn ? 'on' : ''}`}
                onClick={() => setComputerOn((s) => !s)} aria-pressed={computerOn}>
                <Power size={13} /> {computerOn ? t.on : t.off}
              </button>
            </div>
            <p className="panel-sub">{daemon === 'live' ? t.daemonLive : t.mockState}</p>

          <div className="panel-tabs" role="tablist">
            {(['desktop', 'browser'] as const).map((tab) => (
              <button key={tab} role="tab" aria-selected={panelTab === tab}
                className={panelTab === tab ? 'on' : ''} onClick={() => setPanelTab(tab)}>
                {tab === 'desktop' ? <Monitor size={14} /> : <BrowserAgent size={14} />}
                {tab === 'desktop' ? t.desktop : t.browser}
                {stage === tab && <span className="dot on pulse" />}
              </button>
            ))}
            <span className="panel-live"><Wifi size={13} /> {computerOn ? t.readyWord : t.off}</span>
          </div>

          {/* Screen modelled on the real localDot computer: flat dark OS,
              proper window chrome, real file names — no gradient mush. */}
          <div className={`screen ${computerOn ? '' : 'off'}`}>
            <div className="os-menubar">
              <span className="os-app">{panelTab === 'desktop' ? 'Finder' : 'Browser'}</span>
              <span className="os-menu">File&nbsp;&nbsp;Edit&nbsp;&nbsp;View&nbsp;&nbsp;Window</span>
              <span className="os-clock">Sun 27 Dec&nbsp;&nbsp;8:04 PM</span>
            </div>
            {panelTab === 'desktop' ? (
              <div className="os-desktop">
                <div className="os-window finder">
                  <div className="os-titlebar">
                    <span className="win-bar"><i /><i /><i /></span>
                    <strong>Downloads</strong>
                    <span className="os-titlebar-right">{stage === 'desktop' ? 'Sorting…' : '14 items'}</span>
                  </div>
                  <div className="finder-body">
                    <nav className="finder-side">
                      {['Recents', 'Downloads', 'Documents', 'Images', 'Installers'].map((f) => (
                        <span key={f} className={f === 'Downloads' ? 'on' : ''}>
                          <FolderOpen size={12} /> {f}
                        </span>
                      ))}
                    </nav>
                    <div className="finder-files">
                      <div className="file-head"><span>Name</span><span>Size</span><span>Kind</span></div>
                      {FILES.map((f) => (
                        <div key={f.name} className={`file-row ${stage === 'desktop' ? 'moving' : ''}`}>
                          <span className="file-name"><FileText size={13} /> {f.name}</span>
                          <span>{f.size}</span><span>{f.kind}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="os-statusbar">
                    {stage === 'desktop' ? 'Moving 14 items into folders…' : '14 items · 212 MB available'}
                  </div>
                </div>
                <div className="os-dock">
                  <span className="dock-app finder-app"><FolderOpen size={16} /></span>
                  <span className="dock-app browser-app"><Globe size={16} /></span>
                  <span className="dock-app notes-app"><FileText size={16} /></span>
                  <span className="dock-sep" />
                  <span className="dock-dot"><DotFace custom={custom} size={34} state={avatarState} /></span>
                </div>
              </div>
            ) : (
              <div className="os-browser">
                <div className="browser-tabs">
                  <span className="btab on"><Globe size={11} /> Home <X size={10} /></span>
                  <span className="btab">localDot <X size={10} /></span>
                  <Plus size={12} className="btab-plus" />
                </div>
                <div className="browser-bar">
                  <RotateCw size={12} />
                  <span className="url-pill"><Lock size={11} /> {stage === 'browser' ? 'reading page…' : 'about:home'}</span>
                </div>
                <div className="browser-page">
                  <strong>{stage === 'browser' ? 'Reading the page for you' : 'Home'}</strong>
                  <p>{stage === 'browser'
                    ? 'Extracting the main content and checking it against your request. Links, headings and tables are captured for the reply.'
                    : 'Dot’s browser start page. Ask Dot to look something up and watch this tab work.'}</p>
                  <p className="page-dim">localdot-browser · Chromium · isolated in Docker</p>
                  {stage === 'browser' && <span className="extracting"><Check size={12} /> Extracting…</span>}
                </div>
              </div>
            )}
            {computerOn && <span className="cursor" style={cursorPos} aria-hidden />}
            {!computerOn && <span className="screen-off">Computer is off</span>}
          </div>

          <div className="containers">
            <span className="side-label"><Container size={13} /> {t.dockerContainers}</span>
            {CONTAINERS.map((c) => {
              const active = computerOn && stage === c.stage;
              return (
                <div key={c.name} className={`container-chip ${active ? 'active' : ''}`}>
                  <c.icon size={17} />
                  <span className="container-text">
                    <span className="conv-row">
                      <strong>localdot-{c.name}</strong>
                      <em>{!computerOn ? t.stopped : active ? t.working : t.up}</em>
                    </span>
                    <span className="container-meta">
                      CPU {computerOn ? c.cpu + (active ? 26 : 0) : 0}% · MEM {computerOn ? c.mem : '0 B'}
                    </span>
                    <span className="bars">
                      <i style={{ width: `${computerOn ? c.cpu + (active ? 26 : 0) : 0}%` }} />
                    </span>
                  </span>
                  <span className={`dot ${computerOn ? 'on' : 'off'} ${active ? 'pulse' : ''}`} />
                </div>
              );
            })}
            <p className="panel-note">
              {daemon === 'live' ? t.daemonLiveNote : t.daemonNote}
            </p>
          </div>
          </section>

          {dotSections}

          <footer className="panel-host">
            <span className={`dot ${computerOn ? 'on' : 'off'}`} />
            <span>{t.thisComputer}</span>
            <em>{computerOn ? t.dockerReady : t.computerOff}</em>
          </footer>
        </aside>
      )}

      {showCustomize && (
        <aside className="customize-panel glass" role="dialog" aria-label={`${t.customize} ${custom.name}`}>
          <header className="customize-panel-head">
            <span className="hero-disc panel-disc">
              <CharacterFace custom={custom} size={64} state={avatarState}
                source={charSource} url={charUrl} speaking={speaking}
                onError={() => setCharError(t.characterFailed)} />
            </span>
            <strong>{custom.name}</strong>
            <button className="icon-btn" aria-label={t.closeCustomize}
              onClick={() => setShowCustomize(false)}><X size={16} /></button>
          </header>
          {customizeSection}
        </aside>
      )}

      {flight && (
        <div ref={flightElRef} className="send-flight" aria-hidden
          style={{ left: flight.from.left, top: flight.from.top,
            width: flight.from.width, height: flight.from.height }}>
          {flight.text}
        </div>
      )}

    </div>
  );
}
