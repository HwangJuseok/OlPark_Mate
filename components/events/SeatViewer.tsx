"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type * as THREE from "three";
import {
  ARENA,
  STAGE,
  seatEyeY,
  seatXZ,
  type Row,
  type Section,
} from "@/lib/data/venueSeats";

/**
 * 내 자리 1인칭 시야 — three.js 로 KSPO DOME 3D 모델 위에 무대(가정)를 세우고, 고른 좌석의 앉은 눈높이에서 무대를 본다.
 *  1) 눈높이: 모델 좌석 꼭짓점에서 잰 반경별 의자 높이 + 0.8m(앉은 눈높이), 플로어는 1.2m
 *  2) 보이는 정도: 눈 → 무대·화면 위 15개 지점으로 광선을 쏴 모델 구조물(난간·기둥·지붕 등)에 막히는지 센다
 *  3) 거리·각도: 가수 위치까지 거리, 무대 정면 기준 좌우 각도, 내려다보는 각도, 화면에서 사람이 보이는 크기
 * 드래그로 그 자리에서 둘러볼 수 있다(감도 낮춤). 자동 회전 없음.
 */
export interface SeatReport {
  distance: number;
  sideDeg: number;
  downDeg: number;
  visiblePct: number;
  personPct: number; // 화면 높이 대비 사람(1.75m) 크기 %
  eyeY: number;
  /** 대형 화면을 앞쪽에서 볼 수 있는 자리인지(아니면 무대 옆·뒤 자리) */
  screenFacing: boolean;
}

type Three = typeof THREE;
const FOV = 55;

function buildStage(T: Three): THREE.Group {
  const g = new T.Group();
  const w = STAGE.x1 - STAGE.x0;
  const d = STAGE.zFront - STAGE.zBack;
  const cx = ARENA.cx;
  const cz = (STAGE.zFront + STAGE.zBack) / 2;
  // 무대 단
  const deck = new T.Mesh(
    new T.BoxGeometry(w, STAGE.height, d),
    new T.MeshStandardMaterial({ color: 0x1f2230, roughness: 0.6 }),
  );
  deck.position.set(cx, STAGE.height / 2, cz);
  g.add(deck);
  // 무대 앞 조명 띠
  const strip = new T.Mesh(
    new T.BoxGeometry(w, 0.12, 0.12),
    new T.MeshBasicMaterial({ color: 0xffffff }),
  );
  strip.position.set(cx, STAGE.height + 0.06, STAGE.zFront);
  g.add(strip);
  // 뒤쪽 대형 LED 화면(그라데이션 텍스처)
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
  const screen = new T.Mesh(
    new T.PlaneGeometry(STAGE.screen.w, STAGE.screen.h),
    new T.MeshBasicMaterial({ map: tex }),
  );
  screen.position.set(
    cx,
    STAGE.screen.bottom + STAGE.screen.h / 2,
    STAGE.zBack + 0.2,
  );
  g.add(screen);
  // 양옆 보조 화면
  for (const s of [-1, 1]) {
    const side = new T.Mesh(
      new T.PlaneGeometry(6, 8),
      new T.MeshBasicMaterial({ map: tex }),
    );
    side.position.set(cx + s * (w / 2 + 4), 7, STAGE.zFront - 1);
    side.rotation.y = -s * 0.35;
    g.add(side);
  }
  // 조명 트러스(사각 틀)
  const trussMat = new T.MeshStandardMaterial({
    color: 0x9aa3b5,
    metalness: 0.6,
    roughness: 0.4,
  });
  const top = new T.Mesh(new T.BoxGeometry(w + 2, 0.5, 0.5), trussMat);
  top.position.set(cx, 16, STAGE.zFront - 0.5);
  g.add(top);
  for (const s of [-1, 1]) {
    const leg = new T.Mesh(new T.BoxGeometry(0.5, 16, 0.5), trussMat);
    leg.position.set(cx + s * (w / 2 + 1), 8, STAGE.zFront - 0.5);
    g.add(leg);
  }
  // 조명 빔(반투명 원뿔)
  const colors = [0xff4fd8, 0x4fc3ff, 0xffffff, 0x8b5cf6, 0x4fc3ff, 0xff4fd8];
  colors.forEach((c, i) => {
    const beam = new T.Mesh(
      new T.ConeGeometry(2.2, 14, 24, 1, true),
      new T.MeshBasicMaterial({
        color: c,
        transparent: true,
        opacity: 0.12,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    beam.position.set(STAGE.x0 + 2 + i * ((w - 4) / 5), 9, STAGE.zFront - 2);
    beam.rotation.x = 0.25;
    g.add(beam);
  });
  // 가수(사람 크기 1.75m)
  const body = new T.Mesh(
    new T.CylinderGeometry(0.28, 0.32, 1.45, 16),
    new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0x333333 }),
  );
  const [px, py, pz] = STAGE.performer;
  body.position.set(px, py + 0.72, pz);
  const head = new T.Mesh(
    new T.SphereGeometry(0.17, 16, 12),
    new T.MeshStandardMaterial({ color: 0xffe0c7 }),
  );
  head.position.set(px, py + 1.6, pz);
  g.add(body, head);
  return g;
}

export function SeatViewer({
  src,
  section,
  row,
  onReport,
}: {
  src: string;
  section: Section;
  row: Row;
  onReport: (r: SeatReport | null) => void;
}) {
  const t = useTranslations("event");
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<{
    place: (x: number, eyeY: number, z: number) => SeatReport;
    dispose: () => void;
  } | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  // 장면 만들기(한 번)
  useEffect(() => {
    let disposed = false;
    let raf = 0;
    (async () => {
      try {
        const T = await import("three");
        const { GLTFLoader } =
          await import("three/examples/jsm/loaders/GLTFLoader.js");
        const { OrbitControls } =
          await import("three/examples/jsm/controls/OrbitControls.js");
        const el = box.current!;
        const renderer = new T.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(el.clientWidth, el.clientHeight);
        el.appendChild(renderer.domElement);
        const scene = new T.Scene();
        scene.background = new T.Color(0x0b0e1a);
        scene.add(new T.HemisphereLight(0xdfe8ff, 0x1a1d2b, 1.6));
        const sun = new T.DirectionalLight(0xffffff, 0.8);
        sun.position.set(60, 80, 40);
        scene.add(sun);
        const camera = new T.PerspectiveCamera(
          FOV,
          el.clientWidth / el.clientHeight,
          0.1,
          1000,
        );
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableZoom = false;
        controls.enablePan = false;
        controls.enableDamping = true;
        controls.dampingFactor = 0.12;
        controls.rotateSpeed = 0.3; // 감도 낮춤(기본 1)
        const gltf = await new GLTFLoader().loadAsync(src);
        if (disposed) return;
        const model = gltf.scene;
        model.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh)
            m.material = new T.MeshStandardMaterial({
              vertexColors: true,
              roughness: 0.9,
              side: T.DoubleSide,
            });
        });
        scene.add(model);
        scene.add(buildStage(T));
        model.updateMatrixWorld(true);
        const ray = new T.Raycaster();
        const look = new T.Vector3(
          STAGE.performer[0],
          4.5,
          STAGE.performer[2] - 2,
        ); // 무대 가운데(가수~화면 사이)

        const place = (x: number, eyeY: number, z: number): SeatReport => {
          // 1) 눈 위치: 좌석 높이표(lib/data/venueSeats.ts seatEyeY) — 모델 객석은 의자만 있어 바닥 광선이 경기장 바닥에 닿음
          const eye = new T.Vector3(x, eyeY, z);
          camera.position.copy(eye);
          // 눈 바로 앞을 회전 중심으로 → 그 자리에서 고개를 돌리듯 둘러보기
          const dir = look.clone().sub(eye).normalize();
          controls.target.copy(eye.clone().add(dir.multiplyScalar(0.5)));
          camera.lookAt(look);
          controls.update();
          // 2) 보이는 정도: 화면(위)·무대 앞(아래) 15개 지점
          //    대형 화면은 앞(관객석 쪽, +z)만 보인다 → 화면을 75° 넘게 비스듬히(옆·뒤) 보면 화면 지점은 안 보임으로 센다
          const scr = new T.Vector3(
            ARENA.cx,
            STAGE.screen.bottom + STAGE.screen.h / 2,
            STAGE.zBack,
          );
          const screenFacing =
            (eye.z - scr.z) / eye.distanceTo(scr) >
            Math.cos((75 * Math.PI) / 180);
          let seen = 0;
          let total = 0;
          for (const fx of [0.1, 0.3, 0.5, 0.7, 0.9]) {
            for (const p of [
              new T.Vector3(
                STAGE.x0 + (STAGE.x1 - STAGE.x0) * fx,
                STAGE.screen.bottom + STAGE.screen.h * 0.75,
                STAGE.zBack + 0.3,
              ),
              new T.Vector3(
                STAGE.x0 + (STAGE.x1 - STAGE.x0) * fx,
                STAGE.screen.bottom + STAGE.screen.h * 0.3,
                STAGE.zBack + 0.3,
              ),
              new T.Vector3(
                STAGE.x0 + (STAGE.x1 - STAGE.x0) * fx,
                STAGE.height + 1,
                STAGE.zFront - 1.5,
              ),
            ]) {
              total++;
              if (!screenFacing && p.z < STAGE.zBack + 1) continue; // 화면 옆·뒤
              const to = p.clone().sub(eye);
              const len = to.length();
              ray.set(eye, to.normalize());
              ray.far = len - 0.5;
              ray.near = 1.0; // 내 자리·바로 앞 의자 등받이는 제외(앉으면 눈 아래)
              if (ray.intersectObject(model, true).length === 0) seen++;
            }
          }
          ray.near = 0;
          // 3) 거리·각도
          const perf = new T.Vector3(...STAGE.performer).add(
            new T.Vector3(0, 1.6, 0),
          );
          const v = eye.clone().sub(perf);
          const horiz = Math.hypot(v.x, v.z);
          const distance = v.length();
          const sideDeg = Math.abs((Math.atan2(v.x, v.z) * 180) / Math.PI);
          const downDeg = (Math.atan2(v.y, horiz) * 180) / Math.PI;
          const personPct =
            (1.75 / (2 * distance * Math.tan(((FOV / 2) * Math.PI) / 180))) *
            100;
          return {
            distance: Math.round(distance),
            sideDeg: Math.round(sideDeg),
            downDeg: Math.round(downDeg),
            visiblePct: Math.round((seen / total) * 100),
            personPct: Math.round(personPct * 10) / 10,
            eyeY: Math.round(eye.y * 10) / 10,
            screenFacing,
          };
        };

        const onResize = () => {
          renderer.setSize(el.clientWidth, el.clientHeight);
          camera.aspect = el.clientWidth / el.clientHeight;
          camera.updateProjectionMatrix();
        };
        window.addEventListener("resize", onResize);
        const loop = () => {
          controls.update();
          renderer.render(scene, camera);
          raf = requestAnimationFrame(loop);
        };
        loop();
        api.current = {
          place,
          dispose: () => {
            cancelAnimationFrame(raf);
            window.removeEventListener("resize", onResize);
            controls.dispose();
            renderer.dispose();
            el.removeChild(renderer.domElement);
          },
        };
        setState("ready");
      } catch {
        if (!disposed) setState("error");
      }
    })();
    return () => {
      disposed = true;
      api.current?.dispose();
      api.current = null;
    };
  }, [src]);

  // 좌석이 바뀌면 그 자리로
  useEffect(() => {
    if (state !== "ready" || !api.current) return;
    onReport(null);
    const id = setTimeout(() => {
      const [x, z] = seatXZ(section, row);
      onReport(api.current!.place(x, seatEyeY(section, row), z));
    }, 30);
    return () => clearTimeout(id);
  }, [state, section, row, onReport]);

  return (
    <div className="relative">
      <div
        ref={box}
        className="h-[22rem] w-full overflow-hidden rounded-xl bg-[#0b0e1a] sm:h-[26rem]"
        aria-label={t("seatViewLabel", { seat: section.label })}
        role="img"
      />
      {state !== "ready" && (
        <div className="absolute inset-0 grid place-items-center rounded-xl text-sm text-white">
          {state === "error" ? t("view3dError") : t("loading3d")}
        </div>
      )}
      {state === "ready" && (
        <p className="pointer-events-none absolute top-3 left-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">
          ✋ {t("dragToLook")}
        </p>
      )}
    </div>
  );
}
