import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ProtagonistId } from '../types.ts';
import {
  STUDIO_UPDATED_EVENT,
  buildUnifiedGameCharacter3D,
  type BuiltGameCharacter3D,
} from '../characterStudioBridge.ts';

interface StartScreenHero3DProps {
  activeProtagonist: ProtagonistId;
}

/**
 * Palco 3D compatto sulla schermata iniziale che mostra i nuovi modelli 3D animati
 * di Nira, Aren e Timo in tempo reale in un unico contesto WebGL leggero.
 */
export const StartScreenHero3D: React.FC<StartScreenHero3DProps> = ({
  activeProtagonist,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const activeProtRef = useRef<ProtagonistId>(activeProtagonist);
  activeProtRef.current = activeProtagonist;
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || typeof document === 'undefined') return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = false;
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 200);
    renderer.domElement.className = 'w-full h-full block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      31,
      Math.max(1, container.clientWidth || 640) / Math.max(1, container.clientHeight || 200),
      0.1,
      30
    );
    camera.position.set(0, 1.18, 4.35);
    camera.lookAt(0, 0.88, 0);

    // Illuminazione calda stile studio fantasy per valorizzare volti, capelli e materiali
    const hemi = new THREE.HemisphereLight(0xfff4e0, 0x24344d, 1.25);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff0d4, 1.9);
    key.position.set(3.2, 4.4, 4.0);
    scene.add(key);

    const fill = new THREE.DirectionalLight(0x8bc4ff, 0.9);
    fill.position.set(-3.4, 2.5, 2.2);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xf6c978, 0.85);
    rim.position.set(0, 2.8, -3.5);
    scene.add(rim);

    // Pedana circolare sottile dorata sotto il trio
    const stageDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.88, 0.06, 48),
      new THREE.MeshStandardMaterial({
        color: 0x1a2436,
        roughness: 0.65,
        metalness: 0.35,
      })
    );
    stageDisc.position.y = -0.03;
    scene.add(stageDisc);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.72, 1.78, 64),
      new THREE.MeshBasicMaterial({
        color: 0xe2b15c,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.005;
    scene.add(ring);

    const group = new THREE.Group();
    scene.add(group);

    let actors: {
      nira: BuiltGameCharacter3D | null;
      aren: BuiltGameCharacter3D | null;
      timo: BuiltGameCharacter3D | null;
    } = { nira: null, aren: null, timo: null };

    const disposeActors = () => {
      for (const actor of Object.values(actors)) {
        if (!actor) continue;
        group.remove(actor.group);
        try {
          actor.dispose();
        } catch {
          // Ignora errori durante cleanup
        }
      }
      actors = { nira: null, aren: null, timo: null };
    };

    const loadActors = () => {
      disposeActors();
      const maxAniso = renderer.capabilities.getMaxAnisotropy?.() ?? 2;
      const nira = buildUnifiedGameCharacter3D('nira', 1.68, maxAniso);
      const aren = buildUnifiedGameCharacter3D('aren', 1.76, maxAniso);
      const timo = buildUnifiedGameCharacter3D('timo', 0.62, maxAniso);

      if (nira) {
        nira.group.position.set(-0.78, 0, 0);
        nira.group.rotation.y = 0.22;
        group.add(nira.group);
      }
      if (aren) {
        aren.group.position.set(0.78, 0, 0);
        aren.group.rotation.y = -0.22;
        group.add(aren.group);
      }
      if (timo) {
        timo.group.position.set(0.0, 0, 0.56);
        timo.group.rotation.y = 0.05;
        group.add(timo.group);
      }
      actors = { nira, aren, timo };
    };

    loadActors();

    const onStudioUpdate = () => loadActors();
    window.addEventListener(STUDIO_UPDATED_EVENT, onStudioUpdate);

    let targetMouseX = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      targetMouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.28;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let disposed = false;
    let lastMs = performance.now();

    const animate = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
      lastMs = now;

      // Porta leggermente avanti il protagonista selezionato
      const active = activeProtRef.current;
      if (actors.nira) {
        const targetZ = active === 'nira' ? 0.34 : -0.14;
        actors.nira.group.position.z = THREE.MathUtils.lerp(actors.nira.group.position.z, targetZ, 0.08);
        actors.nira.mixer.update(dt);
      }
      if (actors.aren) {
        const targetZ = active === 'aren' ? 0.34 : -0.14;
        actors.aren.group.position.z = THREE.MathUtils.lerp(actors.aren.group.position.z, targetZ, 0.08);
        actors.aren.mixer.update(dt);
      }
      if (actors.timo) {
        actors.timo.mixer.update(dt);
      }

      // Dolce parallasse + oscillazione vitale
      const idleSway = Math.sin(now * 0.00055) * 0.06;
      group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, targetMouseX + idleSway, 0.06);

      renderer.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener(STUDIO_UPDATED_EVENT, onStudioUpdate);
      disposeActors();
      stageDisc.geometry.dispose();
      (stageDisc.material as THREE.Material).dispose();
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglUnavailable) {
    return null;
  }

  return (
    <div
      data-testid="start-screen-hero-3d"
      aria-label="Anteprima 3D di Nira, Aren e Timo"
      className="relative w-full h-[21cqh] min-h-[115px] max-h-[210px] rounded-[1.6cqh] bg-radial from-slate-800/75 via-slate-900/55 to-slate-950/35 border border-amber-400/25 overflow-hidden shadow-inner"
    >
      <div ref={mountRef} className="w-full h-full" />
      <div className="pointer-events-none absolute bottom-[0.6cqh] left-0 right-0 flex justify-center gap-[1.8cqw] text-[1.45cqh] font-semibold tracking-wide text-amber-200/85">
        <span>Nira</span>
        <span>·</span>
        <span>Timo</span>
        <span>·</span>
        <span>Aren</span>
      </div>
    </div>
  );
};
