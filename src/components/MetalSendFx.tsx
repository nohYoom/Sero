import { useRef, type ReactNode, type RefObject } from 'react';
import { MetalFx, useMetalBend } from 'metal-fx';

/* Metal send-button effect, code-split with metal-fx. Same props the
   composer used inline before; the bend hook lives here so metal-fx
   stays out of the initial chunk. */
export default function MetalSendFx({ reflectionTargets, children }: {
  reflectionTargets: RefObject<HTMLElement | null>[];
  children: ReactNode;
}) {
  const sendRef = useRef<HTMLDivElement>(null);
  useMetalBend(sendRef);
  return (
    <MetalFx ref={sendRef} variant="circle" preset="chromatic" theme="dark"
      innerShadow strength={0.9} reflectionTargets={reflectionTargets}>
      {children}
    </MetalFx>
  );
}
