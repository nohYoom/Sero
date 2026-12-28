# Dot UI v3

Companion-first Dot UI for nohYoom's Mac local agent, like OpenAI Dot:
**Dot the character lives top-center as the hero**, with its name and a live
status line beneath it, and the chat flows under it. Messages dissolve
through **progressive-blur edges** — stacked backdrop-filter layers with
gradient masks at the top (under the hero) and bottom (above the composer) —
so scrolling feels like 3D depth. localDot elements stay tasteful:
conversations drawer (top-left), Docker computer panel toggle (top-right,
right side on wide screens, overlay on narrow), tasks, settings.

## The character

Original design (`src/components/DotCharacter.tsx`, pure SVG + CSS): a soft
pearl-lavender mochi-orb with leaf fins, rosy cheeks, glossy blinking eyes,
tiny arms/feet, sparkles, and a glowing antenna orb — the "dot". Animated
states tied to the agent stage: **idle** (breathing, blinking), **thinking**
(eyes up, thought bubbles, antenna races), **working** (arms wave, body
bobs), **composing** (little "o" mouth, sway), **done** (happy arc eyes,
open smile, jump, arms up), **sleeping** (computer off, zzz). The hero
shrinks to a compact header once chatting starts. `prefers-reduced-motion`
is respected.

## Run it on the Mac

Deployed at `~/dot-ui` on the Mac, served at **http://127.0.0.1:5173**
(vite preview, background). Restart after changes:

```bash
cd ~/dot-ui && npm install && npm run build
pkill -f "vite preview"
nohup npm run preview -- --host 127.0.0.1 --port 5173 > ~/dot-ui-server.log 2>&1 &
```

Dev mode: `npm run dev` (also 127.0.0.1:5173). `?demo=1` auto-runs the demo;
`?noaurora=1` swaps the WebGL aurora for a static gradient (low-power).

## Demo vs real

- **Demo (mock)** — default, no model needed. Scripted run synced across
  character, chat, and computer panel: Dot thinks → browser container opens
  the Browser tab → desktop container sorts files (cursor moves, containers
  light up, tool cards tick) → streaming markdown reply → happy jump.
- **Real backend** — ⚙ Settings: OpenClaw gateway `http://127.0.0.1:18789/v1`,
  token from `~/.openclaw/dashboard-token.txt` (browser localStorage only),
  model `openclaw/default`, SSE streaming. Needs a model installed in Ollama.
- **localDot daemon** — the panel probes `http://127.0.0.1:4750` read-only
  status routes. They require localDot auth, so it shows mock container
  state and says so; power toggle is visual only — real computer control
  stays in localDot itself.

## What's inside

| Piece | Source | License |
| --- | --- | --- |
| Dot character (all states) | original, `src/components/DotCharacter.tsx` | — |
| Agent icons: Agent, BrowserAgent, ComputerUse, Mcp, Model, Plan, ToolCall (51-icon set) | `agenticons` npm | MIT |
| BorderBeam (composer glow), ThinkingOrb (phase orb) | libraries.dev npm | MIT |
| Aurora, BlurText, Magnet, SpotlightCard | reactbits.dev copy-in, `src/components/vendor/` | MIT + Commons Clause |
| ToolCallCard, ThinkingLoader | affectui.com free, `src/components/vendor/` | MIT |
| UI icons (monitor, container, power…) | `lucide-react` | ISC |
| Progressive blur | original stacked backdrop-filter + gradient masks | — |

Stack: React 19 + Vite + TypeScript, plain CSS, react-markdown.
(v2 was the localDot-sidebar layout; v1 a generic chat.)

## v4 fix pass (2026-12-27)

From nohYoom's feedback: character reverted to the v2 `bot-avatars` living
Dot with hats (hero top-center + name + status kept); computer panel rebuilt
to look like the real localDot product (OS menu bar, Finder window with real
file names/sizes, browser tabs + address bar, container CPU/MEM text); top
menu is one aligned 40px row with uniform padding; the giant black bar
behind the character removed (it was the top blur's near-opaque dark fade
stretched 100vw); progressive blur fixed — v3 had radius growing away from
the edge and stream padding keeping content clear of it, now strongest at
the edge (28px→1.2px, 6 masked layers), confined to the stream column, no
colour fade, content scrolls beneath; left sidebar is always visible on
wide screens with real content (conversations with timestamps, tasks with
status, Today stats, Docker/model status) and a drawer on narrow; clicking
Dot opens a profile sheet — Today activity timeline, Memories, Customize
(name, hat, glasses, body/accessory colour, headphones, bow tie,
personality toggles; live-applied, localStorage `dot-ui-custom`).
Demo helpers: `?demo=1`, `?scroll=mid`, `?profile=1&tab=today|memories|customize`.

## v5 polish
- Natural ambient gradient: OKLCH mesh fields (indigo/teal/mint + faint warm
  accent) over deep ink, ReactBits Noise grain at 5% — no aurora rectangle.
- Hero Dot floats with no background box; ReactBits GradualBlur top zone
  starts behind the character, bottom zone above the composer, both autoHide.
- Jump headroom: transparent padding + negative margins on the hero face.
- Extra scroll room: top/bottom stream spacers so first/last messages fully
  clear both blur zones.
- Sources used more: libraries.dev metal-fx (send button, reflection on model
  chip) + voice-glow (mic toggle, glow rises with voice, gathered beam while
  processing after voice); ReactBits GradualBlur/GradientText (hero name)/
  CountUp (Today stats)/Noise + existing BlurText/SpotlightCard/ShinyText;
  affectUI ToolCallCard/ThinkingLoader. Licenses: libraries.dev MIT;
  ReactBits MIT + Commons Clause; affectUI free set MIT.

## v6 repair + v7 feedback (2026-12-27)
v5 shipped with styles.css truncated at `.hero` (8,954 bytes) — stream,
composer, computer panel, profile and settings styles were missing, so the
UI rendered unstyled/overlapping ("100 percent broken"). Restored the full
stylesheet (~26.5 KB; CSS bundle 9.9→24.5 kB). Then per feedback: topbar is
now a floating overlay with no nav strip so the top progressive blur runs to
the very top edge, padding tuned, mic uses agenticons `VoiceAgent`, send
button is indigo→teal gradient with white icon (metal-fx kept).

## v7 composer/model pass (2026-12-27)
Bottom GradualBlur moved out of the stream into the stage column at z-index 4,
behind the composer zone (z-index 8), so messages blur behind the chat box
while the box stays crisp. Composer is compact (760px max, 52px min-height,
single-row textarea) with no demo/model pill. Model selection moved to the
floating top bar: Demo / openclaw/default / openclaw/main / openclaw / custom,
wired to the persisted `dot-ui-settings` mode + model; Settings still holds
endpoint/token/custom model name.

## v8 — design-system refactor (2026-12-27)
Applied `DESIGN-SPEC.md` (Apple HIG base; Fluent/Ant/M3/Atlassian/Carbon
inputs, one spacing scale). Tokens in `src/styles.css`; M3 breakpoints only;
44px targets; 12px type floor. libraries.dev/bots (bot-avatars, MIT):
roster shapes per conversation, seed offsets, whirl while working, Body
shape picker in Customize. Live on Mac at http://127.0.0.1:5173/.

## v9 — generation indicators removed, streaming text reveal
- Removed both in-chat generation indicators (thinking orb + phase pill); no spinner/pill badges while generating.
- The animation now lives in the text itself: each newly streamed word rises from below while resolving blur → sharp (640ms ease-out), in demo and real SSE modes. Existing words keep stable DOM nodes and do not re-animate. `prefers-reduced-motion` disables the effect.
- Hero status simplified while busy; tool cards and Dot character state remain.

## v10
- libraries.dev/waves (`distortion-waves`, MIT): ocean-palette distortion wave
  plays from the composer pill on send.
- Curvier language: radius ramp 8/16/20/28, chat bubbles both sides
  (assistant bubble 24/24/24/8, user 24/24/8/24), true-pill composer.
- De-AI chrome: sidebar and computer panel are flat full-height panes with
  hairlines (modelled on localDot's own UI), solid topbar controls, no
  floating glass cards; curvature lives in the conversation.

## v11 — animation pass
- Send morph: typed (or voice-typed) text flies from the composer pill into
  the user bubble pill — FLIP-style clone tracking the bubble's live rect
  during scroll, spring-eased, real bubble revealed on landing. Distortion
  wave softened so the morph is the star. Reduced-motion skips the flight.
- AI bubble smoothly spring-grows (height spring retargeting per word)
  while blur-rise words stream inside; entrance spring from bottom-left.
- Floating navigation returns: detached material pills with shadow +
  hairline, hover lift, staggered float-in. Sidebar/computer panel stay
  flat panes.
- Progressive blur onsets faster: shorter zones (top hero+72px, bottom
  148px), strength 4.4/4.2, ease-out curve, 10 layers, 120ms reveal — full
  blur arrives with much less scroll.
- Voice typing: Web Speech API transcription wired into the voice-glow mic;
  interim words blur-rise into the composer via overlay, send gets the same
  morph. Falls back to mic glow where recognition is unavailable.

## Dynamic / generative UI samples (2026-12-27 night)
Demo mode keyword triggers render generated cards in chat (sample data only,
labelled "Sample", no real data calls or purchases):
- "weather" → weather card (Manila sample: temp, condition, hourly strip,
  humidity/wind/rain)
- "sports" / "match" / "vs" → matchup card (team vs team, score, clock,
  win-probability bar)
- "ticket" / "buy" → selectable ticket options; pick one → Buying… →
  Booked ✓ sample confirmation
Empty-state suggestion cards now prompt these three. `?ask=weather` (or any
text) auto-sends on load for screenshots.

Architecture for real mode (tomorrow): the model/tool layer emits structured
card JSON matching the `DynamicCard` union in `src/App.tsx`
(`{kind:'weather'|'sports'|'tickets', ...}`), the chat renderer draws it
with `DynamicCardView`, and card actions (e.g. ticket select) round-trip as
messages/tool calls. Demo `detectDynamic()` + `DYNAMIC_SAMPLES` stand in for
the model + data sources until then. See `TOMORROW.md` for the checklist
(optimization first, then dynamic-real, send-multiple, liquid-glass send
animation, real backend, cleanup, voice polish).

## v14 (2026-12-28)

One right panel: clicking Dot opens the inspector combining Dot identity, computer + containers, Today, Memories, Customize — all sections open, no tabs/accordions. Declutter pass (whitespace, plain rows, fewer duplicate status elements). Typing effect: composer characters blur-rise in per character. v13 optimization preserved (initial JS ~444KB).

## Android (Capacitor web-app shell)

```bash
npm install
npm run android:apk   # builds web app, syncs Capacitor, Gradle assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Requires JDK 21 + Android SDK (compileSdk 37). Or open `android/` in Android Studio.
App id: `dev.nohyoom.sero`. Debug-signed; not Play Store ready.

## Desktop (Electron web-app shell)

```bash
npm run desktop:mac   # macOS arm64 zip (unsigned — right-click > Open on first launch)
npm run desktop:win   # Windows x64 + arm64 zip (unsigned — SmartScreen: More info > Run anyway)
```

Artifacts land in `release/`. GitHub Actions (`.github/workflows/build.yml`) builds
Android APK + macOS arm64 + Windows x64/arm64 on every push to `main`.
