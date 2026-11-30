# 올림픽공원 공연장 실감형 콘텐츠 (`realistic`)
- 등급 **A** · 제공 한국체육산업개발(주) · 유형 file · 갱신 연간 · 최종수정일 2026-09-22
- 출처: https://www.data.go.kr/data/15127487/fileData.do
- 실시간: odcloud `https://api.odcloud.kr/api/15127487/v1/{uddi}` (Swagger 로 최신 uddi 선택) — serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})
- 키 환경변수: `DATA_GO_KR_KEY`
- 점검(2026-11-30): **live** · 14건
- 활용: 공연장 3D 파일 목록(실시간) + 공연 상세 좌석 시야(KSPO DOME 3D)
## 확인한 필드
근거: odcloud 실제 호출(2026-11-28, DATA_GO_KR_KEY) + KSPO DOME 원본 zip 직접 확인

```
API: 구분, 순번, 장소, 파일명, 홈페이지주소, 확장자 (14행) / 원본: sketchfab(설계용)/source/temp_export.zip → temp_export.dae(COLLADA, SketchUp 22, 475MB, 지오메트리 104,540개, 면 263만 개) + 텍스처
```

## 응답 특이사항
- API 는 3D 파일 목록: KSPO DOME(SKP·DAE), SK핸드볼경기장·우리금융아트홀·88잔디마당·수변무대(SKP·GLB·E57). 파일은 포털 다운로드·한국체육산업개발 홈페이지
- trimesh 로 재질 색상별 병합·간소화(35만 면) → gltf-transform KHR_mesh_quantization → 7.9MB GLB
- 텍스처는 간소화 후 UV 보존이 어려워 평균색으로 대체

## 품질 진단 (원본 14행 → 14건, odcloud 한국체육산업개발주식회사_올림픽공원 공연장 실감형 콘텐츠_20250324)
- GLB 없음: KSPO DOME (SKP·DAE만 제공 → 웹용 변환 필요)
어댑터: `lib/data/adapters/realistic.ts`
