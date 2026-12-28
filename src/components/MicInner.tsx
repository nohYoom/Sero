import { useEffect, useRef, type ReactNode } from 'react';
import { useMicrophone, type UseMicrophoneResult } from 'voice-glow';

/* Real microphone hook, code-split with voice-glow. App renders the
   composer through MicProvider (lazy-fx.tsx) with a stub mic until this
   chunk loads; if the user already tapped the mic by then, autoStart
   starts capture as soon as the real hook mounts. */
export default function MicInner({ autoStart, children }: {
  autoStart: boolean;
  children: (mic: UseMicrophoneResult) => ReactNode;
}) {
  const mic = useMicrophone();
  const started = useRef(false);
  useEffect(() => {
    if (autoStart && !started.current && mic.state === 'idle') {
      started.current = true;
      void mic.start();
    }
  }, [autoStart, mic]);
  return <>{children(mic)}</>;
}
