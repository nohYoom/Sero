import {
  Suspense, lazy, memo, useEffect, useState,
  type ComponentProps, type ReactNode, type RefObject,
} from 'react';
import type { BorderBeamProps } from 'border-beam';
import type { DistortionWaveHandle, DistortionWaveProps } from 'distortion-waves';
import type { UseMicrophoneResult, VoiceBeamProps } from 'voice-glow';
import type BlurTextType from './vendor/BlurText';
import type CountUpType from './vendor/CountUp';
import type { ToolCallCardProps } from './vendor/tool-call-card';

/* Code-split heavy effects out of the initial chunk.
   Every wrapper renders its children immediately (identical layout, the
   composer/chat is fully usable) and swaps the effect layer in when its
   chunk arrives. preloadFx() pulls the chunks in on idle / first
   interaction, so by the time anything is pressed they are already
   there; on localhost this is a few ms after first paint. Total bytes
   are unchanged — what drops is what the browser must parse/execute
   before first paint. */

const loadDistortionWave = () =>
  import('distortion-waves').then((m) => ({ default: m.DistortionWave }));
const loadBorderBeam = () =>
  import('border-beam').then((m) => ({ default: m.BorderBeam }));
const loadVoiceBeam = () =>
  import('voice-glow').then((m) => ({ default: m.VoiceBeam }));
const loadMetalSendFx = () => import('./MetalSendFx');
const loadMicInner = () => import('./MicInner');
const loadMarkdown = () => import('./Markdown');
const loadToolCallCard = () =>
  import('./vendor/tool-call-card').then((m) => ({ default: m.ToolCallCard }));
const loadBlurText = () => import('./vendor/BlurText');
const loadCountUp = () => import('./vendor/CountUp');

const DistortionWaveLazy = lazy(loadDistortionWave);
const BorderBeamLazy = lazy(loadBorderBeam);
const VoiceBeamLazy = lazy(loadVoiceBeam);
const MetalSendFxLazy = lazy(loadMetalSendFx);
const MicInnerLazy = lazy(loadMicInner);
const MarkdownLazy = lazy(loadMarkdown);
const ToolCallCardLazy = lazy(loadToolCallCard);
const BlurTextLazy = lazy(loadBlurText);
const CountUpLazy = lazy(loadCountUp);

/** Pull every split chunk in without blocking first paint. */
export function preloadFx() {
  void loadDistortionWave();
  void loadBorderBeam();
  void loadVoiceBeam();
  void loadMetalSendFx();
  void loadMicInner();
  void loadMarkdown();
  void loadToolCallCard();
  void loadBlurText();
  void loadCountUp();
}

/** Schedule preloadFx on idle (or first interaction, whichever is first). */
export function usePreloadFx() {
  useEffect(() => {
    // Greeting/sidebar count-up animate on load: fetch motion right after
    // first paint so their animation timing matches the unsplit build.
    void loadBlurText();
    void loadCountUp();
    let done = false;
    const run = () => { if (!done) { done = true; void loadMarkdown(); void loadToolCallCard(); } };
    const ric = (window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    }).requestIdleCallback;
    const idle = ric ? ric(run, { timeout: 2000 }) : window.setTimeout(run, 400);
    const events = ['pointerdown', 'keydown', 'focusin'] as const;
    for (const e of events) window.addEventListener(e, run, { once: true, passive: true });
    return () => {
      if (ric) window.cancelIdleCallback?.(idle); else window.clearTimeout(idle);
      for (const e of events) window.removeEventListener(e, run);
    };
  }, []);
}

export function DistortionWaveFx(props: DistortionWaveProps & {
  ref?: RefObject<DistortionWaveHandle | null>;
}) {
  const { children, ...rest } = props;
  return (
    <Suspense fallback={<>{children}</>}>
      <DistortionWaveLazy {...rest}>{children}</DistortionWaveLazy>
    </Suspense>
  );
}

export function BorderBeamFx(props: BorderBeamProps & { children?: ReactNode }) {
  const { children, ...rest } = props;
  if (!props.active) return <>{children}</>;
  return (
    <Suspense fallback={<>{children}</>}>
      <BorderBeamLazy {...rest}>{children}</BorderBeamLazy>
    </Suspense>
  );
}

export function VoiceBeamFx(props: VoiceBeamProps & { children?: ReactNode }) {
  const { children, ...rest } = props;
  if (!props.stream) return <>{children}</>;
  return (
    <Suspense fallback={<>{children}</>}>
      <VoiceBeamLazy {...rest}>{children}</VoiceBeamLazy>
    </Suspense>
  );
}

export function MetalSendFx({ reflectionTargets, children }: {
  reflectionTargets: RefObject<HTMLElement | null>[];
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<>{children}</>}>
      <MetalSendFxLazy reflectionTargets={reflectionTargets}>{children}</MetalSendFxLazy>
    </Suspense>
  );
}

/* Microphone state for the composer. Renders children with a stub mic
   (idle, no stream) until voice-glow loads; tapping the mic before then
   queues the start, which MicInner honours on mount. The children tree
   keeps its identity across the swap, so textarea value/focus survive. */
export function MicProvider({ children }: {
  children: (mic: UseMicrophoneResult) => ReactNode;
}) {
  const [loaded, setLoaded] = useState(false);
  const [wantStart, setWantStart] = useState(false);
  const loadNow = () => { void loadMicInner().then(() => setLoaded(true)); };
  // voice-glow loads on first mic tap (stub queues the start), not on idle:
  // keeps its chunk + audio graph out of the idle page entirely.
  const stub: UseMicrophoneResult = {
    stream: null,
    state: 'idle',
    error: null,
    supported: true,
    start: async () => { setWantStart(true); loadNow(); return null; },
    stop: () => { setWantStart(false); },
  };
  if (!loaded) return <>{children(stub)}</>;
  return (
    <Suspense fallback={<>{children(stub)}</>}>
      <MicInnerLazy autoStart={wantStart}>{children}</MicInnerLazy>
    </Suspense>
  );
}

export function MarkdownFx({ text }: { text: string }) {
  return (
    <Suspense fallback={<div style={{ whiteSpace: 'pre-wrap' }}>{text}</div>}>
      <MarkdownLazy text={text} />
    </Suspense>
  );
}

export const ToolCallCardFx = memo(function ToolCallCardFx(props: ToolCallCardProps) {
  return (
    <Suspense fallback={null}>
      <ToolCallCardLazy {...props} />
    </Suspense>
  );
});

export function BlurTextFx(props: ComponentProps<typeof BlurTextType>) {
  return (
    <Suspense fallback={<p className={props.className}>{props.text}</p>}>
      <BlurTextLazy {...props} />
    </Suspense>
  );
}

export function CountUpFx(props: ComponentProps<typeof CountUpType>) {
  return (
    <Suspense
      fallback={<span style={{ fontVariantNumeric: 'tabular-nums' }}>{props.to}</span>}>
      <CountUpLazy {...props} />
    </Suspense>
  );
}
