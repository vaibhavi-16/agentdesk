import { useEffect, useRef } from "react";
import * as THREE from "three";

// Procedural 3D alien. mood: idle (walks around) | thinking | talking | alert | approval
export default function Alien({ mood }) {
  const mount = useRef();
  const moodRef = useRef(mood);
  useEffect(() => { moodRef.current = mood; }, [mood]);

  useEffect(() => {
    const el = mount.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 1.9, 8.2);
    camera.lookAt(0, 1.15, 0);

    scene.add(new THREE.AmbientLight(0x8890ff, 0.7));
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 5, 5); scene.add(key);
    const rim = new THREE.PointLight(0xa855f7, 40, 14); rim.position.set(-4, 3, -2); scene.add(rim);
    const fill = new THREE.PointLight(0x22d3ee, 25, 14); fill.position.set(4, 1, 3); scene.add(fill);

    // glowing floor: grid + ring
    const grid = new THREE.GridHelper(14, 28, 0x22d3ee, 0x3b2a8f);
    grid.material.transparent = true; grid.material.opacity = 0.35; scene.add(grid);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.82, 64),
      new THREE.MeshBasicMaterial({ color: 0x5ef2a0, transparent: true, opacity: 0, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; scene.add(ring);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.012; scene.add(shadow);

    const skin = new THREE.MeshStandardMaterial({ color: 0x5ef2a0, roughness: 0.35, metalness: 0.1, emissive: 0x0a5a3a, emissiveIntensity: 0.5 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x05060d, roughness: 0.1, metalness: 0.6 });
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const glow = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2 });

    const alien = new THREE.Group(); scene.add(alien);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.5, 8, 20), skin); body.position.y = 1.0; alien.add(body);
    const head = new THREE.Group(); head.position.y = 1.82; alien.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.52, 32, 24), skin); skull.scale.set(1.2, 0.95, 1.02); head.add(skull);
    const eyes = [];
    for (const s of [-1, 1]) {
      const eye = new THREE.Group(); eye.position.set(s * 0.25, 0.04, 0.38); eye.rotation.z = -s * 0.35;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), dark); ball.scale.set(0.95, 1.5, 0.6); eye.add(ball);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), white); shine.position.set(0.05, 0.12, 0.1); eye.add(shine);
      head.add(eye); eyes.push(eye);
    }
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), dark); mouth.position.set(0, -0.28, 0.45); mouth.scale.set(1.6, 0.25, 0.5); head.add(mouth);
    const tips = [];
    for (const s of [-1, 1]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), skin);
      stalk.position.set(s * 0.22, 0.62, 0); stalk.rotation.z = -s * 0.35; head.add(stalk);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), glow(0xfacc15)); tip.position.set(s * 0.31, 0.82, 0); head.add(tip); tips.push(tip);
    }
    const limb = (len, r, x, y) => {
      const g = new THREE.Group(); g.position.set(x, y, 0);
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), skin); m.position.y = -len / 2 - r; g.add(m); alien.add(g); return g;
    };
    const arms = [limb(0.45, 0.07, -0.38, 1.28), limb(0.45, 0.07, 0.38, 1.28)];
    const legs = [limb(0.5, 0.09, -0.15, 0.72), limb(0.5, 0.09, 0.15, 0.72)];
    for (const l of legs) { const foot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), skin); foot.scale.set(1, 0.6, 1.5); foot.position.set(0, -0.67, 0.05); l.add(foot); }

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(el);

    const clock = new THREE.Clock();
    let x = 0, facing = 0, walk = 1, prevX = 0, raf, ringOp = 0, shake = 0;
    const lerp = (a, b, k) => a + (b - a) * k;
    const angleLerp = (a, b, k) => { let d = ((b - a + Math.PI) % (2 * Math.PI)) - Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const t = clock.getElapsedTime(), dt = Math.min(clock.getDelta() || 0.016, 0.05), m = moodRef.current;
      const idle = m === "idle";
      walk = lerp(walk, idle ? 1 : 0, 0.06);
      const cx = Math.sin(t * 0.45) * 2.6;
      x = lerp(x, idle ? cx : lerp(x, 0, 0.5), idle ? 1 : 0.05);
      const vx = x - prevX; prevX = x;
      const target = idle ? (vx >= 0 ? Math.PI / 2 : -Math.PI / 2) : 0;
      facing = angleLerp(facing, target, 0.08);
      alien.position.x = x; alien.rotation.y = facing;
      shadow.position.x = x;

      const stride = Math.sin(t * 6.5) * 0.7 * walk;
      legs[0].rotation.x = stride; legs[1].rotation.x = -stride;
      const bob = Math.abs(Math.sin(t * 6.5)) * 0.06 * walk + Math.sin(t * 2) * 0.015;
      alien.position.y = bob;
      body.rotation.z = Math.sin(t * 6.5) * 0.04 * walk;
      let ax = -stride * 0.9, bx = stride * 0.9, az = 0.08;
      head.rotation.set(0, Math.sin(t * 0.9) * 0.12 * (1 - walk), 0);
      eyes.forEach((e) => (e.scale.y = 1));
      tips.forEach((tp) => { tp.material.color.set(0xfacc15); tp.material.emissive.set(0xfacc15); tp.scale.setScalar(1 + Math.sin(t * 3) * 0.1); });
      let wantRing = 0; shake = 0;

      if (m === "thinking") {
        ax = -1.9; az = 0.5; bx = Math.sin(t * 2) * 0.1;           // hand to chin
        head.rotation.z = Math.sin(t * 1.5) * 0.12; head.rotation.x = 0.1;
        eyes.forEach((e, i) => (e.position.x = (i ? 1 : -1) * 0.25 + Math.sin(t * 2.2) * 0.05));
        tips.forEach((tp) => tp.scale.setScalar(1 + Math.abs(Math.sin(t * 8)) * 0.8));
      } else if (m === "talking") {
        ax = -2.6 + Math.sin(t * 9) * 0.5; az = 0.4; bx = Math.sin(t * 5) * 0.15;   // waves
        alien.position.y += Math.abs(Math.sin(t * 5)) * 0.12;
        mouth.scale.y = 0.25 + Math.abs(Math.sin(t * 11)) * 0.9;
      } else if (m === "alert") {
        ax = -2.9; bx = -2.9; az = 0.7; shake = 1;
        alien.position.x += Math.sin(t * 60) * 0.03;
        tips.forEach((tp) => { tp.material.color.set(0xef4444); tp.material.emissive.set(0xef4444); tp.scale.setScalar(1.5); });
        eyes.forEach((e) => (e.scale.y = 1.25));
      } else if (m === "approval") {
        ax = -2.7 + Math.sin(t * 3) * 0.2; bx = 0.1; az = 0.3; wantRing = 0.9;
        tips.forEach((tp) => { tp.material.color.set(0x5ef2a0); tp.material.emissive.set(0x5ef2a0); });
        head.rotation.z = Math.sin(t * 2) * 0.08;
      }
      if (m !== "talking") mouth.scale.y = lerp(mouth.scale.y, 0.25, 0.2);
      arms[0].rotation.x = lerp(arms[0].rotation.x, ax, 0.15); arms[1].rotation.x = lerp(arms[1].rotation.x, bx, 0.15);
      arms[0].rotation.z = lerp(arms[0].rotation.z, az, 0.15); arms[1].rotation.z = lerp(arms[1].rotation.z, -0.08, 0.15);
      ringOp = lerp(ringOp, wantRing * (0.6 + Math.sin(t * 4) * 0.4), 0.1);
      ring.material.opacity = ringOp; ring.position.x = x; ring.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
      camera.position.x = Math.sin(t * 0.2) * 0.6; camera.lookAt(0, 1.15, 0);
      renderer.render(scene, camera);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf); ro.disconnect();
      scene.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
      renderer.dispose(); renderer.domElement.remove();
    };
  }, []);

  return <div className="alien" ref={mount} aria-label="Animated alien assistant" />;
}
