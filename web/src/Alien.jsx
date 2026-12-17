import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

/* Full-screen 3D alien. Lives at the right edge, plays hide-and-seek, pops out of the screen to wave and say hi.
   runs TOWARD you out of the screen to say hi. mood: idle | thinking | talking | alert | approval */
export default function Alien({ mood, bubble }) {
  const mount = useRef();
  const bub = useRef();
  const moodRef = useRef(mood);
  const [hi, setHi] = useState("");
  useEffect(() => { moodRef.current = mood; }, [mood]);

  useEffect(() => {
    const el = mount.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120);
    camera.position.set(0, 6, 11);
    const look = new THREE.Vector3(0, 2, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 1.4));
    const key = new THREE.DirectionalLight(0xffffff, 2.6); key.position.set(4, 9, 8); scene.add(key);
    const rim = new THREE.PointLight(0xa855f7, 70, 24); rim.position.set(-6, 5, -3); scene.add(rim);
    const fill = new THREE.PointLight(0x22d3ee, 50, 24); fill.position.set(6, 3, 6); scene.add(fill);

    const grid = { position: { set() {} } }, floorGlow = grid, rocks = [], planet = { rotation: { y: 0 } }, prng = { rotation: { z: 0 } };

    // ---------- the alien: cute chibi, big glossy head, tiny body ----------
    const skin = new THREE.MeshPhysicalMaterial({ color: 0x7dffb0, roughness: 0.18, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0x0b6b45, emissiveIntensity: 0.5 });
    const suit = new THREE.MeshPhysicalMaterial({ color: 0xf2f6ff, roughness: 0.15, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0x2a3a7a, emissiveIntensity: 0.25 });
    const dark = new THREE.MeshPhysicalMaterial({ color: 0x02030a, roughness: 0.02, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0 });
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pink = new THREE.MeshBasicMaterial({ color: 0xff7aa8, transparent: true, opacity: 0.55 });
    const glowMat = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2.4 });

    const alien = new THREE.Group(); scene.add(alien);
    const rig = new THREE.Group(); alien.add(rig);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 32, 24), suit); body.scale.set(0.9, 1.05, 0.8); body.position.y = 0.88; rig.add(body);
    const chest = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 10, 28), glowMat(0x22d3ee)); chest.position.set(0, 0.9, 0.3); rig.add(chest);
    const chestCore = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), glowMat(0x22d3ee)); chestCore.position.set(0, 0.9, 0.31); rig.add(chestCore);
    const head = new THREE.Group(); head.position.y = 1.78; rig.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.72, 48, 36), skin); skull.scale.set(1.1, 1.0, 1.0); head.add(skull);
    const eyes = [];
    for (const s of [-1, 1]) {
      const eye = new THREE.Group(); eye.position.set(s * 0.33, -0.02, 0.63); eye.rotation.z = -s * 0.32; eye.rotation.y = s * 0.28;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.25, 32, 24), dark); ball.scale.set(0.9, 1.35, 0.5); eye.add(ball);
      const sh1 = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), white); sh1.position.set(0.07, 0.17, 0.12); eye.add(sh1);
      const sh2 = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), white); sh2.position.set(-0.08, -0.12, 0.12); eye.add(sh2);
      head.add(eye); eyes.push(eye);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), pink); cheek.scale.set(1.3, 0.7, 0.3); cheek.position.set(s * 0.56, -0.3, 0.52); cheek.rotation.y = s * 0.7; head.add(cheek);
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 24), suit); ear.rotation.z = Math.PI / 2; ear.position.set(s * 0.86, -0.02, 0); head.add(ear);
      const earGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 20), glowMat(0x22d3ee)); earGlow.rotation.z = Math.PI / 2; earGlow.position.set(s * 0.87, -0.02, 0); head.add(earGlow);
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 24, Math.PI), dark); smile.rotation.z = Math.PI; smile.position.set(0, -0.3, 0.665); head.add(smile);
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), dark); mouth.position.set(0, -0.34, 0.65); mouth.scale.set(1.2, 0.2, 0.4); mouth.visible = false; head.add(mouth);
    const tips = [], tipLights = [];
    for (const s of [-1, 1]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.5, 8), skin);
      stalk.position.set(s * 0.26, 0.82, 0); stalk.rotation.z = -s * 0.3; head.add(stalk);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), glowMat(0xfacc15)); tip.position.set(s * 0.37, 1.08, 0); head.add(tip); tips.push(tip);
      const l = new THREE.PointLight(0xfacc15, 3, 4); tip.add(l); tipLights.push(l);
    }
    const limb = (len, r, x, y, mat) => {
      const g = new THREE.Group(); g.position.set(x, y, 0);
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, 14), mat); m.position.y = -len / 2 - r; g.add(m);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(r * 1.45, 16, 12), skin); hand.position.y = -len - r * 1.3; g.add(hand);
      rig.add(g); return g;
    };
    const arms = [limb(0.42, 0.08, -0.4, 1.12, suit), limb(0.42, 0.08, 0.4, 1.12, suit)];
    const legs = [limb(0.12, 0.09, -0.16, 0.5, suit), limb(0.12, 0.09, 0.16, 0.5, suit)];
    for (const l of legs) { l.children[1].scale.set(1, 0.7, 1.5); l.children[1].position.set(0, -0.3, 0.05); }

    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.7, 32), new THREE.MeshBasicMaterial({ color: 0x1e2a50, transparent: true, opacity: 0.5 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; scene.add(shadow);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.05, 64), new THREE.MeshBasicMaterial({ color: 0x5ef2a0, transparent: true, opacity: 0, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; scene.add(ring);
    const shock = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0, side: THREE.DoubleSide }));
    shock.rotation.x = -Math.PI / 2; shock.position.y = 0.03; scene.add(shock);

    // ---------- layout: feet sit ~30% down the screen; compute world X range there ----------
    let W = 1, H = 1, groundY = 2, edge = 9;
    const rayToGround = (ndcX, ndcY) => {
      const v = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(camera).sub(camera.position).normalize();
      const t = -camera.position.z / v.z; return camera.position.clone().addScaledVector(v, t);
    };
    const resize = () => {
      W = window.innerWidth; H = window.innerHeight;
      renderer.setSize(W, H); camera.aspect = W / H; camera.lookAt(look); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      groundY = rayToGround(0, 1 - 2 * Math.min(Math.max(0.46 * H, 330), 400) / H).y;
      edge = Math.abs(rayToGround(1, 0).x);
      grid.position.set(0, groundY, -36); floorGlow.position.set(0, groundY - 0.02, -36);   // floor ends just in front of the alien
    };
    camera.lookAt(look); resize(); window.addEventListener("resize", resize);

    const mouse = { x: 0, y: 0 };
    const onMove = (e) => { mouse.x = (e.clientX / window.innerWidth) * 2 - 1; mouse.y = (e.clientY / window.innerHeight) * 2 - 1; };
    window.addEventListener("mousemove", onMove);

    // ---------- behaviour: lives at the right edge, plays hide & seek, pops out of the screen to wave ----------
    const S = { x: 0, z: -1, y: 0, vy: 0, facing: -0.6, step: 0, until: 0, landed: 0, mode: "hide", jumped: false };
    const SEQ = [["pop", 4.4], ["hide", 0.9], ["peek", 3.4], ["hide", 0.9], ["peek", 3.0], ["hide", 0.9], ["pop", 4.0], ["hide", 1.0]];
    let raf, last = performance.now(), T = 0, hiClear;
    const lerp = (a, b, k) => a + (b - a) * k;
    const angleLerp = (a, b, k) => { const d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * k; };
    const sayHi = (text, ms) => { setHi(text); clearTimeout(hiClear); hiClear = setTimeout(() => setHi(""), ms); };
    S.x = edge + 2.4;
    const enter = () => {
      const [mode, dur] = SEQ[S.step % SEQ.length]; S.mode = mode; S.until = T + dur; S.jumped = false;
      if (mode === "peek") sayHi("Peekaboo! 👋", (dur - 0.5) * 1000);
      if (mode === "pop") sayHi(S.step === 0 ? "Hi! I'm Zorp 👋" : "Hi! 👋 Peek-a-boo!", (dur - 0.6) * 1000);
    };
    enter();
    const head3 = new THREE.Vector3();

    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.05); last = now; T += dt;
      const m = moodRef.current, moodMode = m !== "idle";
      if (!moodMode && T > S.until) { S.step++; enter(); }

      const homeX = edge * 0.5;
      let tx, tz, ty = 0, tf, k = 3;
      if (moodMode) { tx = homeX; tz = 0.6; tf = -0.25; }
      else if (S.mode === "pop") { tx = edge * 0.42; tz = 1.7; tf = -0.15; k = 4; }
      else if (S.mode === "peek") { tx = edge - 2.1; tz = -0.3; tf = -0.3; k = 5; }
      else { tx = edge + 2.6; tz = -1; tf = -0.6; k = 4; }
      S.x = lerp(S.x, tx, Math.min(1, dt * k)); S.z = lerp(S.z, tz, Math.min(1, dt * k));
      if (S.mode === "pop" && !moodMode && !S.jumped && S.until - T < 3.4 && Math.abs(S.x - tx) < 0.5) { S.vy = 6.2; S.jumped = true; }
      if (S.y > 0 || S.vy > 0) { S.vy -= 20 * dt; S.y += S.vy * dt; if (S.y <= 0) { S.y = 0; S.vy = 0; S.landed = T; } }
      const air = S.y > 0.001, sinceLand = T - S.landed;
      const sc = lerp(alien.scale.x, moodMode ? 1.2 : (S.mode === "pop" ? 1.15 : 1.05), 0.1); alien.scale.setScalar(sc);
      S.facing = angleLerp(S.facing, tf, Math.min(1, dt * 6));
      alien.position.set(S.x, groundY + S.y, S.z); alien.rotation.y = S.facing;
      shadow.position.set(S.x, groundY + 0.02, S.z); shadow.scale.setScalar(1.5 * (1 - Math.min(S.y, 2.4) * 0.2)); shadow.material.opacity = 0.22 - Math.min(S.y, 2) * 0.07;
      if (sinceLand < 0.5 && S.landed > 0) { shock.position.set(S.x, groundY + 0.03, S.z); shock.scale.setScalar(1 + sinceLand * 5); shock.material.opacity = 0.8 * (1 - sinceLand / 0.5); } else shock.material.opacity = 0;

      // pose
      let ax = Math.sin(T * 2) * 0.05, bx = -Math.sin(T * 2) * 0.05, az = -0.15, bz = 0.15;
      legs[0].rotation.x = legs[1].rotation.x = 0;
      rig.rotation.set(0, 0, Math.sin(T * 1.6) * 0.03);
      rig.position.y = Math.sin(T * 2.4) * 0.03;                                // idle breathing
      rig.scale.set(1, 1, 1);
      head.rotation.set(0, 0, Math.sin(T * 1.3) * 0.05);
      eyes.forEach((e, i) => { e.scale.y = 1; e.position.x = (i ? 1 : -1) * 0.33; e.position.y = -0.02; });
      tips.forEach((tp, i) => { tp.material.color.set(0xfacc15); tp.material.emissive.set(0xfacc15); tipLights[i].color.set(0xfacc15); tp.scale.setScalar(1 + Math.sin(T * 3 + i) * 0.12); });
      const blink = (T % 4.3) < 0.12; if (blink) eyes.forEach((e) => (e.scale.y = 0.12));
      let wantRing = 0, talk = 0;

      if (air) { ax = bx = 0; az = -2.4; bz = 2.4; legs[0].rotation.x = -0.6; legs[1].rotation.x = -0.3; rig.scale.set(0.93, S.vy > 0 ? 1.12 : 1.05, 0.93); talk = 0.9; }
      else if (sinceLand < 0.18) { const q = 1 - sinceLand / 0.18; rig.scale.set(1 + 0.15 * q, 1 - 0.18 * q, 1 + 0.15 * q); }

      if (!moodMode && S.mode === "pop") { if (!air) { ax = 0; az = -(2.0 + Math.sin(T * 10) * 0.4); head.rotation.z = Math.sin(T * 3) * 0.12; talk = 0.5 + Math.abs(Math.sin(T * 9)) * 0.5; } }
      if (!moodMode && S.mode === "peek") {                                       // hide & seek: curious head tilt, eyes dart, little wave
        head.rotation.z = Math.sin(T * 2.2) * 0.12; head.rotation.y = 0.1;
        eyes.forEach((e, i) => (e.position.x = (i ? 1 : -1) * 0.33 - 0.04 + Math.sin(T * 3) * 0.03));
        ax = 0; az = -(2.0 + Math.sin(T * 9) * 0.4); bx = 0; bz = 2.0 + Math.sin(T * 9 + 2) * 0.4;
      }
      if (moodMode) {
        if (m === "thinking") { ax = -1.9; az = 0.5; bx = Math.sin(T * 2) * 0.1; head.rotation.z = Math.sin(T * 1.5) * 0.14; head.rotation.x = 0.12; eyes.forEach((e, i) => (e.position.x = (i ? 1 : -1) * 0.33 + Math.sin(T * 2.2) * 0.05)); tips.forEach((tp) => tp.scale.setScalar(1 + Math.abs(Math.sin(T * 8)) * 0.9)); }
        else if (m === "talking") { ax = 0; az = -(2.0 + Math.sin(T * 9) * 0.4); bx = Math.sin(T * 5) * 0.15; alien.position.y += Math.abs(Math.sin(T * 5)) * 0.16; talk = 0.25 + Math.abs(Math.sin(T * 11)) * 0.9; }
        else if (m === "alert") { ax = bx = 0; az = -2.6; bz = 2.6; alien.position.x += Math.sin(T * 60) * 0.05; tips.forEach((tp, i) => { tp.material.color.set(0xef4444); tp.material.emissive.set(0xef4444); tipLights[i].color.set(0xef4444); tp.scale.setScalar(1.6); }); eyes.forEach((e) => (e.scale.y = 1.25)); }
        else if (m === "approval") { ax = 0; bx = 0.1; az = -(2.2 + Math.sin(T * 3) * 0.2); wantRing = 0.95; tips.forEach((tp, i) => { tp.material.color.set(0x5ef2a0); tp.material.emissive.set(0x5ef2a0); tipLights[i].color.set(0x5ef2a0); }); head.rotation.z = Math.sin(T * 2) * 0.09; }
      }
      mouth.visible = talk > 0.3; smile.visible = !mouth.visible; mouth.scale.y = 0.2 + talk * 1.2;
      if (moodMode || S.mode === "pop") { head.rotation.y += mouse.x * 0.35; head.rotation.x += -mouse.y * 0.2; }

      arms[0].rotation.x = lerp(arms[0].rotation.x, ax, 0.3); arms[1].rotation.x = lerp(arms[1].rotation.x, bx, 0.3);
      arms[0].rotation.z = lerp(arms[0].rotation.z, az, 0.3); arms[1].rotation.z = lerp(arms[1].rotation.z, bz, 0.3);
      const co = wantRing * (0.65 + Math.sin(T * 4) * 0.35);
      ring.material.opacity = lerp(ring.material.opacity, co, 0.1); ring.position.set(S.x, groundY + 0.03, S.z); ring.scale.setScalar((1 + Math.sin(T * 4) * 0.08) * 1.5);
      chest.rotation.z = T * 2; chestCore.scale.setScalar(1 + Math.sin(T * 5) * 0.25);

      rocks.forEach((r) => { r.rotation.x += r.userData.s * dt; r.rotation.y += r.userData.s * 0.7 * dt; r.position.y += Math.sin(T * r.userData.s + r.userData.p) * 0.004; });
      planet.rotation.y += dt * 0.05; prng.rotation.z += dt * 0.1;

      camera.position.x = lerp(camera.position.x, mouse.x * 1.4, 0.04);       // parallax: the whole scene shifts with your mouse
      camera.position.y = lerp(camera.position.y, 6 - mouse.y * 0.8, 0.04);
      camera.lookAt(look);

      // speech bubble follows the head
      if (bub.current) {
        head.getWorldPosition(head3); head3.project(camera);
        const hx = (head3.x * 0.5 + 0.5) * W, hy = (-head3.y * 0.5 + 0.5) * H, off = 80 * alien.scale.x * (1 + S.z * 0.12);
        const right = hx < W - 340;                                           // bubble sits beside the head, flips near the screen edge
        bub.current.style.transform = `translate(${right ? hx + off : hx - off}px, ${Math.max(hy - 10, 40)}px) translate(${right ? "0" : "-100%"}, -50%)`;
      }
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf); clearTimeout(hiClear);
      window.removeEventListener("resize", resize); window.removeEventListener("mousemove", onMove);
      scene.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
      renderer.dispose(); renderer.domElement.remove();
    };
  }, []);

  const text = bubble || hi;
  return (
    <>
      <div className="alien" ref={mount} aria-label="Animated 3D alien assistant" />
      <div className={"bubble " + (bubble ? mood : "")} ref={bub} style={{ opacity: text ? 1 : 0 }}><span key={text}>{text}</span></div>
    </>
  );
}
