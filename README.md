# Sero

Sero is a companion-first local AI agent UI: a character (Dot, or your own
VTuber model) lives top-center as the hero, chat flows under it through
progressive-blur edges, and a floating right panel shows the agent's
computer, containers, today, and memories.

## Features

- **Companion talk mode** — press the speech button on the chat bar: the
  character grows big with a glowing speech halo, you talk, and replies are
  spoken aloud in a few-line Apple Intelligence-style box. When a reply
  generates a widget (weather, match, tickets), the character shrinks and
  the widget flows in live.
- **VTuber character** — Customize → VTuber model: load a `.vrm` model or
  an image/GIF to replace Dot (hero, panel, and talk mode; idle sway,
  blink, speaking mouth). 3D lazy-loads only when a VRM is chosen.
  Live2D is not supported yet.
- **Dynamic cards** — weather, sports, and ticket widgets with
  confirm-before-buy; demo samples included.
- **Floating menu** — combined computer + Today + Memories panel, all
  sections open; separate Customize panel from the pencil badge.
- **Languages** — English, 한국어, 日本語, 中文, Español in Settings.
- **Optimized** — lazy-loaded effects, memoized message rows, capped
  blur-rise spans; initial JS ~455KB.

## Run

```bash
npm install
npm run build
npm run preview -- --host 127.0.0.1 --port 5173
```

Then open http://127.0.0.1:5173/ — demo mode works with no model
(`?demo=1` auto-runs the scripted demo, `?companion=1` opens talk mode).

Dev mode: `npm run dev` (also 127.0.0.1:5173).

## Real backend

Settings → real mode targets an OpenClaw gateway at
`http://127.0.0.1:18789/v1` (model `openclaw/default`); paste the gateway
token in Settings — it stays in browser localStorage only. The computer
panel shows localDot container state (mock until daemon auth is wired).

## Design

See `DESIGN-SPEC.md` (Apple HIG base, one 4/8px spacing scale).
