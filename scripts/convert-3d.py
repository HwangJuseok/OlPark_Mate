"""
실감형 콘텐츠(SketchUp → Sketchfab 설계용 COLLADA) → GLB 변환·경량화 1단계.
  1) COLLADA(.dae) 로드 (trimesh + pycollada)
  2) 월드 좌표로 펼친 뒤 재질별로 병합 (지오메트리 10만 개 → 재질 수만큼)
  3) 재질별 면 수 비율대로 목표 면 수까지 quadric decimation (fast-simplification)
  4) 텍스처 최대 1024px 로 축소 후 GLB 저장
2단계(압축)는 gltf-transform CLI (meshopt + webp) — scripts/convert-3d.sh 참고.

사용: python convert-3d.py <input.dae> <out.glb> [target_faces=250000]
"""
import sys, time, collections
import numpy as np
import trimesh
import fast_simplification
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
target = int(sys.argv[3]) if len(sys.argv) > 3 else 250_000
t0 = time.time()
print("loading", src, flush=True)
scene = trimesh.load(src, force="scene", process=False)
print(f"loaded {len(scene.geometry)} geometries in {time.time()-t0:.0f}s", flush=True)

# SketchUp 단위(inch) · Z-up → 미터 · Y-up
to_m = 0.0254
rot = trimesh.transformations.rotation_matrix(-np.pi / 2, [1, 0, 0])

def rep_color(vis):
    """지오메트리의 대표 색: 텍스처 평균색 → 재질 diffuse/baseColor → 정점색 평균 → 회색"""
    mat = getattr(vis, "material", None)
    try:
        img = getattr(mat, "image", None) or getattr(mat, "baseColorTexture", None)
        if img is not None:
            return np.array(img.convert("RGB").resize((4, 4))).reshape(-1, 3).mean(axis=0)
        for attr in ("baseColorFactor", "diffuse", "main_color"):
            c = getattr(mat, attr, None)
            if c is not None:
                c = np.asarray(c, dtype=float).flatten()[:3]
                return c * 255 if c.max() <= 1.0 else c
        if getattr(vis, "kind", None) == "vertex":
            return vis.vertex_colors[:, :3].mean(axis=0)
        if hasattr(vis, "face_colors"):
            return vis.face_colors[:, :3].mean(axis=0)
    except Exception:
        pass
    return np.array([200, 200, 200])

groups: dict = collections.defaultdict(list)
colors: dict = {}
for node in scene.graph.nodes_geometry:
    T, gname = scene.graph[node]
    g = scene.geometry[gname]
    if not isinstance(g, trimesh.Trimesh) or len(g.faces) == 0:
        continue
    m = g.copy()
    m.apply_transform(T)
    c = rep_color(m.visual)
    key = tuple((np.clip(c, 0, 255) // 24).astype(int))  # 색을 약 11단계로 양자화해 그룹
    colors[key] = c
    groups[key].append(m)

total_faces = sum(len(m.faces) for ms in groups.values() for m in ms)
print(f"materials {len(groups)} total faces {total_faces:,}", flush=True)

meshes = []
ratio = min(1.0, target / max(1, total_faces))
for key, ms in groups.items():
    merged = trimesh.util.concatenate(ms)
    merged.apply_scale(to_m)
    merged.apply_transform(rot)
    faces = len(merged.faces)
    keep = max(12, int(faces * ratio))
    if keep < faces and faces > 200:
        try:
            v, f = fast_simplification.simplify(merged.vertices.astype(np.float32), merged.faces.astype(np.int32), target_reduction=1 - keep / faces)
            vis = merged.visual
            simp = trimesh.Trimesh(v, f, process=False)
            # 텍스처 좌표는 간소화 후 보존이 어려워 재질 기본색(평균 색)으로 대체
            color = colors[key]
            simp.visual = trimesh.visual.ColorVisuals(simp, face_colors=np.tile(np.append(np.array(color if color is not None else [200, 200, 200]), 255).astype(np.uint8), (len(f), 1)))
            merged = simp
        except Exception as e:
            print("simplify failed", key, e, flush=True)
    if not isinstance(merged.visual, trimesh.visual.ColorVisuals) or merged.visual.kind != "face":
        merged.visual = trimesh.visual.ColorVisuals(merged, face_colors=np.tile(np.append(np.clip(colors[key], 0, 255), 255).astype(np.uint8), (len(merged.faces), 1)))
    meshes.append(merged)

out_scene = trimesh.Scene(meshes)
print(f"output faces {sum(len(m.faces) for m in meshes):,} in {time.time()-t0:.0f}s", flush=True)
out_scene.export(out)
print("saved", out, flush=True)
