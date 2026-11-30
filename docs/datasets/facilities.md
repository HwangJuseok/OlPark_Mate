# 올림픽공원 편의시설 정보(화장실·음수대 등 좌표) (`facilities`)
- 등급 **X** · 제공 서울올림픽기념국민체육진흥공단 · 유형 file · 최종수정일 2021-09-24
- 출처: https://www.data.go.kr/data/15089799/fileData.do
- 실시간: odcloud `https://api.odcloud.kr/api/15089799/v1/{uddi}` (Swagger 로 최신 uddi 선택) — serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})
- 키 환경변수: `DATA_GO_KR_KEY`
- 점검(2026-11-30): **live** · 161건
- 활용: 편의시설 위치 안내(챗봇·지도 링크)
## 확인한 필드
근거: odcloud 실제 응답

```
순번, 구분, 위치, 상세위치, 위도, 경도, 비고
```

## 응답 특이사항
- 161곳: 쓰레기통 106·자판기 22·화장실 15·음수대 7·간이편의점 6·흡연구역 3·식음료판매점 2
- 2021-09-24 버전, '코로나19로 사용불가' 등 오래된 비고
- 제공: 서울올림픽기념국민체육진흥공단(보조 데이터로 분류)

## 품질 진단 (원본 161행 → 161건, odcloud 서울올림픽기념국민체육진흥공단_올림픽공원 편의시설 정보_20210924)
- 2021-09-24 버전(갱신 없음)
- '코로나19로 사용불가' 비고 1건(현재 상태 불명)
어댑터: `lib/data/adapters/facilities.ts`
