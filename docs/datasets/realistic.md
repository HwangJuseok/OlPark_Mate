# 올림픽공원 공연장 실감형 콘텐츠 (`realistic`)
- 등급 **A** · 제공 한국체육산업개발(주) · 유형 file · 최종수정일 2025-03-24
- 출처: https://www.data.go.kr/data/15127487/fileData.do
- 키 환경변수: `—`
- 점검(2026-11-26): **file** · 1건
- 활용: 공연 상세 3D 미리보기
## 확인한 필드
근거: 원본 zip 직접 확인

```
sketchfab(설계용)/source/temp_export.zip → temp_export.dae(COLLADA, SketchUp 22, 475MB, 지오메트리 104,540개, 면 263만 개) + 텍스처
```

## 응답 특이사항
- trimesh 로 재질 색상별 병합·간소화(35만 면) → gltf-transform KHR_mesh_quantization → 7.9MB GLB
- 텍스처는 간소화 후 UV 보존이 어려워 평균색으로 대체
어댑터: `lib/data/adapters/realistic.ts`
