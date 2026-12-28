import { useEffect, useRef } from 'react';

/* VTuber VRM renderer. three + @pixiv/three-vrm are dynamic-imported
   inside the effect, so they land in a lazy chunk and cost nothing
   (bundle or lag) until a VRM character is actually chosen.
   Idle life: gentle sway/breathing, periodic blink, mouth opens while
   Dot is speaking (companion voice output). Rendering pauses when the
   canvas is offscreen or the tab is hidden. */

export default function VrmCharacter({ url, size, speaking, framing = 'bust', onError }: {
  url: string; size: number; speaking?: boolean;
  framing?: 'bust' | 'full'; onError?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const speakingRef = useRef(!!speaking);
  speakingRef.current = !!speaking;
  const errorRef = useRef(onError);
  errorRef.current = onError;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let raf = 0;
    let visible = true;
    let cleanup: (() => void) | undefined;

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(canvas);

    (async () => {
      try {
        const THREE = await import('three');
        const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
        const { VRMLoaderPlugin, VRMUtils } = await import('@pixiv/three-vrm');
        if (disposed) return;

        const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        renderer.setSize(size, size, false);
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
        scene.add(new THREE.HemisphereLight(0xffffff, 0x334, 1.6));
        const key = new THREE.DirectionalLight(0xffffff, 1.8);
        key.position.set(1.5, 2, 3);
        scene.add(key);

        const loader = new GLTFLoader();
        loader.register((parser) => new VRMLoaderPlugin(parser));
        const gltf = await loader.loadAsync(url);
        if (disposed) { renderer.dispose(); return; }
        const vrm = gltf.userData.vrm;
        if (!vrm) throw new Error('not a VRM');
        VRMUtils.rotateVRM0(vrm);
        scene.add(vrm.scene);

        /* Frame head + shoulders for avatar sizes, most of the body in
           companion mode. */
        const box = new THREE.Box3().setFromObject(vrm.scene);
        const center = box.getCenter(new THREE.Vector3());
        const dims = box.getSize(new THREE.Vector3());
        const visibleH = dims.y * (framing === 'full' ? 0.92 : 0.46);
        const targetY = framing === 'full' ? center.y : box.max.y - dims.y * 0.24;
        const dist = visibleH / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
        camera.position.set(center.x, targetY, center.z + dist + dims.z / 2);
        camera.lookAt(center.x, targetY, center.z);

        const clock = new THREE.Clock();
        let elapsed = 0;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const tick = () => {
          raf = requestAnimationFrame(tick);
          if (!visible || document.hidden) { clock.getDelta(); return; }
          const dt = Math.min(clock.getDelta(), 0.05);
          elapsed += dt;
          if (!reduced) {
            vrm.scene.rotation.y = Math.sin(elapsed * 0.6) * 0.09;
            vrm.scene.position.y = Math.sin(elapsed * 1.6) * 0.008;
          }
          const expr = vrm.expressionManager;
          if (expr) {
            const blinkPhase = elapsed % 3.4;
            expr.setValue('blink', blinkPhase > 3.25 ? Math.sin((blinkPhase - 3.25) / 0.15 * Math.PI) : 0);
            expr.setValue('aa', speakingRef.current
              ? 0.35 + 0.3 * Math.abs(Math.sin(elapsed * 11)) : 0);
          }
          vrm.update(dt);
          renderer.render(scene, camera);
        };
        tick();

        cleanup = () => {
          cancelAnimationFrame(raf);
          VRMUtils.deepDispose(vrm.scene);
          renderer.dispose();
        };
      } catch {
        if (!disposed) errorRef.current?.();
      }
    })();

    return () => { disposed = true; io.disconnect(); cleanup?.(); cancelAnimationFrame(raf); };
  }, [url, size, framing]);

  return <canvas ref={canvasRef} className="vrm-canvas" width={size} height={size}
    style={{ width: size, height: size }} aria-hidden />;
}
