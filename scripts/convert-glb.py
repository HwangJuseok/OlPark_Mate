"""
실감형 콘텐츠 GLB(핸드볼경기장·우리금융아트홀 원본, 수십~수백 MB) → 웹용 단일 메시 GLB(정점색) 경량화 1단계.
  1) GLB 로드(trimesh) → 지오메트리(재질)별로 월드 좌표로 펼침
  2) 정점 병합(법선 무시) — 원본은 삼각형마다 정점이 따로라 그대로는 단순화가 안 됨(gltf-transform optimize 로는 79MB→8MB 에서 멈춤)
  3) 면 수 비율대로 목표 면 수까지 quadric decimation(fast-simplification)
  4) 재질 색(baseColor, 텍스처면 평균색)을 정점색으로 → 하나의 메시로 합쳐 GLB 저장
2단계 압축: npx @gltf-transform/cli quantize + meshopt (scripts/convert-3d.sh 와 같은 방식)

사용: python -I convert-glb.py <input.glb> <out.glb> [target_faces=200000]
"""
import sys, time
import numpy as np
import trimesh
import fast_simplification

src, out = sys.argv[1], sys.argv[2]
target = int(sys.argv[3]) if len(sys.argv) > 3 else 200_000
t0 = time.time()
scene = trimesh.load(src, force="scene", process=False)
print(f"loaded {len(scene.geometry)} geometries in {time.time()-t0:.0f}s", flush=True)


def rep_color(mesh):
    """대표 색: 텍스처 평균색 → baseColorFactor → 회색"""
    vis = mesh.visual
    mat = getattr(vis, "material", None)
    img = getattr(mat, "baseColorTexture", None) if mat is not None else None
    if img is not None:
        try:
            a = np.asarray(img.convert("RGB").resize((32, 32))).reshape(-1, 3).mean(0)
            return np.array([*a, 255], dtype=np.uint8)
        except Exception:
            pass
    f = getattr(mat, "baseColorFactor", None) if mat is not None else None
    if f is not None:
        f = np.asarray(f, dtype=float)
        if f.max() <= 1.0:
            f = f * 255
        return np.clip(np.array([*f[:3], 255]), 0, 255).astype(np.uint8)
    return np.array([180, 180, 180, 255], dtype=np.uint8)


parts = []
for node in scene.graph.nodes_geometry:
    T, gname = scene.graph[node]
    g = scene.geometry[gname]
    if not isinstance(g, trimesh.Trimesh) or len(g.faces) == 0:
        continue
    color = rep_color(g)
    v = trimesh.transformations.transform_points(g.vertices, T)
    m = trimesh.Trimesh(vertices=v, faces=g.faces, process=False)
    m.merge_vertices(merge_tex=True, merge_norm=True)  # 위치만으로 병합
    parts.append((m, color))

total = sum(len(m.faces) for m, _ in parts)
print(f"{len(parts)} parts, {total:,} faces after weld", flush=True)
ratio_keep = min(1.0, target / total)
V, F, C = [], [], []
off = 0
for m, color in parts:
    keep = max(50, int(len(m.faces) * ratio_keep))
    if keep < len(m.faces):
        vv, ff = fast_simplification.simplify(m.vertices.astype(np.float32), m.faces.astype(np.int32), target_count=keep)
    else:
        vv, ff = m.vertices, m.faces
    V.append(vv)
    F.append(ff + off)
    C.append(np.tile(color, (len(vv), 1)))
    off += len(vv)
mesh = trimesh.Trimesh(vertices=np.vstack(V), faces=np.vstack(F), vertex_colors=np.vstack(C), process=False)
print(f"simplified: {len(mesh.faces):,} faces, bounds {mesh.bounds.round(1).tolist()}", flush=True)
mesh.export(out)
print(f"saved {out} in {time.time()-t0:.0f}s", flush=True)
