import { useEffect, useRef } from "react";

export default function Stars() {
  const ref = useRef();
  useEffect(() => {
    const c = ref.current, g = c.getContext("2d");
    let w, h, raf, stars = [];
    const init = () => {
      w = c.width = innerWidth; h = c.height = innerHeight;
      stars = Array.from({ length: Math.min(220, (w * h) / 7000) }, () => ({
        x: Math.random() * w, y: Math.random() * h, z: Math.random() * 0.9 + 0.1, p: Math.random() * 6 }));
    };
    init(); addEventListener("resize", init);
    const draw = (t) => {
      raf = requestAnimationFrame(draw);
      g.clearRect(0, 0, w, h);
      for (const s of stars) {
        s.y += s.z * 0.15; if (s.y > h) { s.y = 0; s.x = Math.random() * w; }
        g.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(t / 900 + s.p));
        g.fillStyle = s.z > 0.7 ? "#a5f3fc" : "#c4b5fd";
        g.fillRect(s.x, s.y, s.z * 2, s.z * 2);
      }
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", init); };
  }, []);
  return <canvas ref={ref} className="stars" />;
}
