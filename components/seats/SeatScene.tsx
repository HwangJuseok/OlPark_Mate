"use client";

import { useEffect, useRef, useState } from "react";
import type * as THREE from "three";
import {
  eyeOf,
  focusOf,
  type BuiltStage,
  type Layout,
  type Seat,
  type VenueDef,
  type ViewClass,
} from "@/lib/seatview";

/**
 * 공연장 3D — three.js
 *  전체 보기: 지붕을 잘라 낸 공연장 위에서 좌석을 시야 등급 색으로 칠해 보여 주고, 좌석을 누르면 그 자리로 들어간다.
 *  내 자리: 앉은(일어선) 눈높이에서 무대 위 사람을 바라본다. 끌어서 둘러보기(감도 낮춤), 확대 없음.
 * 무대가 없는 경기장형(KSPO DOME·핸드볼경기장)은 무대(단·LED 화면·트러스·조명·사람)를 세우고, 돌출무대는 길과 끝 원형을 더한다.
 */
export const CLASS_COLOR: Record<ViewClass, string> = {
  good: "#22c55e",
  slight: "#facc15",
  much: "#f97316",
  poor: "#ef4444",
};

type Three = typeof THREE;
export type SceneState = "loading" | "ready" | "error";

interface Ctx {
  T: Three;
  camera: THREE.PerspectiveCamera;
  controls: import("three/examples/jsm/controls/OrbitControls.js").OrbitControls;
  seatMesh: THREE.InstancedMesh;
  marker: THREE.Mesh;
  thrust: THREE.Group | null;
  performer: THREE.Group;
  clip: THREE.Plane;
  /** 카메라 이동 애니메이션(전체 보기 ↔ 내 자리를 순간 이동 대신 날아가듯) */
  anim: { cur: Fly | null };
}
interface Fly {
  from: THREE.Vector3;
  to: THREE.Vector3;
  fromT: THREE.Vector3;
  toT: THREE.Vector3;
  t0: number;
  dur: number;
  done: () => void;
}
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function screenTexture(T: Three) {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 256;
  const ctx = cv.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, "#3b2bff");
  grad.addColorStop(0.5, "#b026ff");
  grad.addColorStop(1, "#1aab55");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = "bold 64px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("STAGE", 256, 150);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/** 무대 — 로컬 좌표(+z 가 객석 쪽, 원점 = 무대 단 가운데 바닥)로 만들고 facing 방향으로 돌린다 */
function buildStage(T: Three, s: BuiltStage) {
  const g = new T.Group();
  const deckMat = new T.MeshStandardMaterial({ color: 0x1f2230, roughness: 0.6 });
  const deck = new T.Mesh(new T.BoxGeometry(s.w, s.deck, s.d), deckMat);
  deck.position.set(0, s.deck / 2, 0);
  const strip = new T.Mesh(new T.BoxGeometry(s.w, 0.12, 0.12), new T.MeshBasicMaterial({ color: 0xffffff }));
  strip.position.set(0, s.deck + 0.06, s.d / 2);
  g.add(deck, strip);
  const tex = screenTexture(T);
  const screen = new T.Mesh(new T.PlaneGeometry(22, 10), new T.MeshBasicMaterial({ map: tex }));
  screen.position.set(0, 9, -s.d / 2 + 0.2);
  g.add(screen);
  for (const k of [-1, 1]) {
    const side = new T.Mesh(new T.PlaneGeometry(6, 8), new T.MeshBasicMaterial({ map: tex }));
    side.position.set(k * (s.w / 2 + 4), 7, s.d / 2 - 1);
    side.rotation.y = -k * 0.35;
    g.add(side);
  }
  const trussMat = new T.MeshStandardMaterial({ color: 0x9aa3b5, metalness: 0.6, roughness: 0.4 });
  const top = new T.Mesh(new T.BoxGeometry(s.w + 2, 0.5, 0.5), trussMat);
  top.position.set(0, 16, s.d / 2 - 0.5);
  g.add(top);
  for (const k of [-1, 1]) {
    const leg = new T.Mesh(new T.BoxGeometry(0.5, 16, 0.5), trussMat);
    leg.position.set(k * (s.w / 2 + 1), 8, s.d / 2 - 0.5);
    g.add(leg);
  }
  [0xff4fd8, 0x4fc3ff, 0xffffff, 0x8b5cf6, 0x4fc3ff, 0xff4fd8].forEach((c, i) => {
    const beam = new T.Mesh(
      new T.ConeGeometry(2.2, 14, 24, 1, true),
      new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.12, side: T.DoubleSide, depthWrite: false }),
    );
    beam.position.set(-s.w / 2 + 2 + i * ((s.w - 4) / 5), 9, s.d / 2 - 2);
    beam.rotation.x = 0.25;
    g.add(beam);
  });
  // 돌출무대: 폭 3m 길 + 끝 원형(반경 3m)
  const thrust = new T.Group();
  const run = new T.Mesh(new T.BoxGeometry(3, s.deck, s.thrustLen), deckMat);
  run.position.set(0, s.deck / 2, s.d / 2 + s.thrustLen / 2);
  const tip = new T.Mesh(new T.CylinderGeometry(3, 3, s.deck, 40), deckMat);
  tip.position.set(0, s.deck / 2, s.d / 2 + s.thrustLen - 3);
  const edge = new T.Mesh(new T.TorusGeometry(3, 0.06, 6, 48), new T.MeshBasicMaterial({ color: 0xffffff }));
  edge.rotation.x = Math.PI / 2;
  edge.position.set(0, s.deck + 0.02, s.d / 2 + s.thrustLen - 3);
  thrust.add(run, tip, edge);
  thrust.visible = false;
  g.add(thrust);
  g.position.set(s.center[0], s.floorY, s.center[1]);
  g.rotation.y = Math.atan2(s.facing[0], s.facing[1]);
  return { group: g, thrust };
}

function buildPerformer(T: Three) {
  const g = new T.Group();
  const body = new T.Mesh(new T.CylinderGeometry(0.28, 0.32, 1.45, 16), new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0x333333 }));
  body.position.y = 0.72;
  const head = new T.Mesh(new T.SphereGeometry(0.17, 16, 12), new T.MeshStandardMaterial({ color: 0xffe0c7 }));
  head.position.y = 1.6;
  g.add(body, head);
  return g;
}

export function SeatScene({
  venue,
  seats,
  classes,
  layout,
  selected,
  mode,
  standing,
  onPick,
  onState,
  label,
}: {
  venue: VenueDef;
  seats: Seat[];
  classes: (ViewClass | null)[];
  layout: Layout;
  selected: number | null;
  mode: "overview" | "seat";
  standing: boolean;
  onPick: (i: number) => void;
  onState: (s: SceneState) => void;
  label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const ctx = useRef<Ctx | null>(null);
  const last = useRef<{ key: string; standing: boolean } | null>(null);
  const [ready, setReady] = useState(0); // 장면이 준비될 때마다 증가 → 아래 효과들이 다시 적용
  const pickRef = useRef(onPick);
  const stateRef = useRef(onState);
  useEffect(() => {
    pickRef.current = onPick;
    stateRef.current = onState;
  });

  // 장면 만들기(공연장이 바뀔 때마다)
  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    stateRef.current("loading");
    (async () => {
      try {
        const T = await import("three");
        const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
        const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
        const { MeshoptDecoder } = await import("three/examples/jsm/libs/meshopt_decoder.module.js");
        const el = box.current;
        if (!el || disposed) return;
        const renderer = new T.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(el.clientWidth, el.clientHeight);
        renderer.localClippingEnabled = true;
        el.appendChild(renderer.domElement);
        const scene = new T.Scene();
        scene.background = new T.Color(0x0b0e1a);
        scene.add(new T.HemisphereLight(0xdfe8ff, 0x1a1d2b, 1.6));
        const sun = new T.DirectionalLight(0xffffff, 0.8);
        sun.position.set(60, 80, 40);
        scene.add(sun);
        const camera = new T.PerspectiveCamera(55, el.clientWidth / el.clientHeight, 0.1, 1500);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enablePan = false;
        controls.enableDamping = true;
        controls.dampingFactor = 0.12;

        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);
        const gltf = await loader.loadAsync(venue.src);
        if (disposed) {
          renderer.dispose();
          el.removeChild(renderer.domElement);
          return;
        }
        const clip = new T.Plane(new T.Vector3(0, -1, 0), venue.clipY);
        gltf.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh)
            m.material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: T.DoubleSide, clippingPlanes: [clip] });
        });
        scene.add(gltf.scene);
        let thrust: THREE.Group | null = null;
        if (venue.stage) {
          const st = buildStage(T, venue.stage);
          scene.add(st.group);
          thrust = st.thrust;
        }
        const performer = buildPerformer(T);
        scene.add(performer);
        if (!venue.stage && venue.fixedFocus) {
          // 극장(실제 무대): 모델 무대가 검은 박스라 무대 위 조명 하나
          const [fx, fy, fz] = venue.fixedFocus;
          const spot = new T.SpotLight(0xfff1dc, 4, 0, 0.7, 0.6, 0);
          spot.position.set(fx - 3, fy + 9, fz);
          spot.target.position.set(fx, fy, fz);
          scene.add(spot, spot.target);
        }

        // 좌석(시야 색) — 의자 등받이 끝(앉은 눈높이 0.45m 아래) 작은 상자
        const seatMesh = new T.InstancedMesh(new T.BoxGeometry(0.46, 0.3, 0.46), new T.MeshBasicMaterial({ color: 0xffffff }), seats.length);
        const m4 = new T.Matrix4();
        seats.forEach((s, i) => {
          m4.makeTranslation(s.eye[0], s.eye[1] - 0.45, s.eye[2]);
          seatMesh.setMatrixAt(i, m4);
          seatMesh.setColorAt(i, new T.Color(0x888888));
        });
        scene.add(seatMesh);
        const marker = new T.Mesh(new T.SphereGeometry(0.9, 20, 14), new T.MeshBasicMaterial({ color: 0xffffff }));
        marker.visible = false;
        scene.add(marker);

        // 좌석 누르기(끌기와 구분: 5px 안에서 떼면 누름)
        const ray = new T.Raycaster();
        let down: [number, number] | null = null;
        const onDown = (e: PointerEvent) => (down = [e.clientX, e.clientY]);
        const onUp = (e: PointerEvent) => {
          if (!down || !seatMesh.visible) return;
          const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
          down = null;
          if (moved > 5) return;
          const r = renderer.domElement.getBoundingClientRect();
          ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
          const hit = ray.intersectObject(seatMesh)[0];
          if (hit?.instanceId !== undefined) pickRef.current(hit.instanceId);
        };
        renderer.domElement.addEventListener("pointerdown", onDown);
        renderer.domElement.addEventListener("pointerup", onUp);

        const ro = new ResizeObserver(() => {
          renderer.setSize(el.clientWidth, el.clientHeight);
          camera.aspect = el.clientWidth / el.clientHeight;
          camera.updateProjectionMatrix();
        });
        ro.observe(el);
        let raf = 0;
        const anim: { cur: Fly | null } = { cur: null };
        const loop = () => {
          const f = anim.cur;
          if (f) {
            const k = f.dur <= 0 ? 1 : Math.min(1, (performance.now() - f.t0) / f.dur);
            const e = ease(k);
            camera.position.lerpVectors(f.from, f.to, e);
            controls.target.lerpVectors(f.fromT, f.toT, e);
            camera.lookAt(controls.target);
            if (k >= 1) {
              anim.cur = null;
              controls.enabled = true;
              f.done();
            }
          }
          if (!anim.cur) controls.update();
          renderer.render(scene, camera);
          raf = requestAnimationFrame(loop);
        };
        loop();
        ctx.current = { T, camera, controls, seatMesh, marker, thrust, performer, clip, anim };
        cleanup = () => {
          cancelAnimationFrame(raf);
          ro.disconnect();
          renderer.domElement.removeEventListener("pointerdown", onDown);
          renderer.domElement.removeEventListener("pointerup", onUp);
          controls.dispose();
          scene.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh) {
              m.geometry.dispose();
              (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
            }
          });
          renderer.dispose();
          el.removeChild(renderer.domElement);
        };
        setReady((n) => n + 1);
        stateRef.current("ready");
      } catch {
        if (!disposed) stateRef.current("error");
      }
    })();
    return () => {
      disposed = true;
      cleanup();
      ctx.current = null;
    };
  }, [venue, seats]);

  // 좌석 색·배치(돌출무대에 걸리는 플로어 좌석은 숨김)
  useEffect(() => {
    const c = ctx.current;
    if (!c) return;
    const { T, seatMesh } = c;
    const m4 = new T.Matrix4();
    const zero = new T.Matrix4().makeScale(0, 0, 0);
    const col = new T.Color();
    seats.forEach((s, i) => {
      const k = classes[i];
      if (!k) seatMesh.setMatrixAt(i, zero);
      else {
        seatMesh.setMatrixAt(i, m4.makeTranslation(s.eye[0], s.eye[1] - 0.45, s.eye[2]));
        seatMesh.setColorAt(i, col.set(CLASS_COLOR[k]));
      }
    });
    seatMesh.instanceMatrix.needsUpdate = true;
    if (seatMesh.instanceColor) seatMesh.instanceColor.needsUpdate = true;
    seatMesh.computeBoundingSphere();
    if (c.thrust) c.thrust.visible = layout === "thrust";
    const f = focusOf(venue, layout);
    c.performer.position.set(f[0], f[1], f[2]);
  }, [ready, seats, classes, layout, venue]);

  // 카메라: 전체 보기 ↔ 내 자리
  useEffect(() => {
    const c = ctx.current;
    if (!c) return;
    const { T, camera, controls, seatMesh, marker, clip } = c;
    const seat = selected !== null ? seats[selected] : null;
    const key = `${ready}-${venue.id}-${mode}-${selected}-${layout}`;
    const prev = last.current;
    last.current = { key, standing };
    if (mode === "seat" && seat && prev?.key === key && prev.standing !== standing) {
      // 자세만 바꿈 → 보던 방향은 그대로 두고 눈높이만 올리고 내린다
      const dy = eyeOf(seat, standing ? "stand" : "sit")[1] - eyeOf(seat, standing ? "sit" : "stand")[1];
      camera.position.y += dy;
      controls.target.y += dy;
      controls.update();
      return;
    }
    // 처음 그릴 때(공연장을 새로 불러옴)는 바로, 그 뒤 자리·모드가 바뀌면 날아가듯 이동(움직임 줄이기 설정이면 바로)
    const instant = !prev || !prev.key.startsWith(`${ready}-${venue.id}-`) || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fly = (to: THREE.Vector3, toT: THREE.Vector3, dur: number, done: () => void) => {
      c.anim.cur = null;
      controls.enabled = false;
      c.anim.cur = { from: camera.position.clone(), to, fromT: controls.target.clone(), toT, t0: performance.now(), dur: instant ? 0 : dur, done };
    };
    if (mode === "seat" && seat) {
      const eye = new T.Vector3(...eyeOf(seat, standing ? "stand" : "sit"));
      const f = focusOf(venue, layout);
      const look = new T.Vector3(f[0], f[1] + 1.2, f[2]);
      const target = eye.clone().add(look.clone().sub(eye).normalize().multiplyScalar(0.5));
      const fromOverview = prev?.key.includes("-overview-");
      if (selected !== null) {
        marker.position.set(seat.eye[0], seat.eye[1] + 0.4, seat.eye[2]);
        marker.visible = !!fromOverview;
      }
      fly(eye, target, fromOverview ? 1100 : 700, () => {
        controls.minDistance = 0;
        controls.maxDistance = Infinity;
        controls.enableZoom = false;
        controls.rotateSpeed = 0.3; // 그 자리에서 고개를 돌리듯(감도 낮춤)
        controls.minPolarAngle = 0;
        controls.maxPolarAngle = Math.PI;
        seatMesh.visible = false; // 도착하면 좌석 색 상자·표시를 치우고 지붕까지 그린다
        marker.visible = false;
        clip.constant = 1e6;
        controls.update();
      });
    } else {
      const [tx, ty, tz] = venue.overviewTarget;
      const R = venue.overviewRadius;
      const [fx, fz] = venue.facing;
      // 떠날 때 바로 지붕을 자르고 좌석 색을 다시 보여 준다
      seatMesh.visible = true;
      clip.constant = venue.clipY;
      if (seat) {
        marker.position.set(seat.eye[0], seat.eye[1] + 0.4, seat.eye[2]);
        marker.visible = true;
      } else marker.visible = false;
      controls.minDistance = 0;
      controls.maxDistance = Infinity;
      fly(new T.Vector3(tx + fx * R * 0.6, ty + R * 0.8, tz + fz * R * 0.6), new T.Vector3(tx, ty, tz), 1100, () => {
        controls.enableZoom = true;
        controls.zoomSpeed = 0.6;
        controls.rotateSpeed = 0.5;
        controls.minDistance = R * 0.3;
        controls.maxDistance = R * 1.5;
        controls.minPolarAngle = 0;
        controls.maxPolarAngle = 1.35;
        controls.update();
      });
    }
  }, [ready, mode, selected, standing, layout, venue, seats]);

  return <div ref={box} role="img" aria-label={label} className="absolute inset-0 overflow-hidden rounded-2xl" />;
}
