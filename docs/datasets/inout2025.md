# 올림픽공원 입출차정보(전체구역, 2025, 수집 원본 2,411,225건 / 학습 2,259,594건) (`inout2025`)
- 등급 **S** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-08-11
- 출처: https://www.data.go.kr/data/15159093/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/API_CPM_008/request`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_INOUT2025` (없으면 KCISA_API_KEY)
- 점검(2026-11-30): **live** · 1건
- 활용: 출차 모델 연간 학습(키 승인 시)
## 확인한 필드
근거: 문화데이터광장 명세

```
TITLE, URL, LOCAL_ID, ISSUED_DATE, DESCRIPTION, SUB_DESCRIPTION, COLLECTED_DATE, REG_DT
```

## 응답 특이사항
- data.go.kr 15159093 은 LINK → api.kcisa.kr API_CPM_008. 키 `KCISA_KEY_INOUT2025` 미보유
어댑터: `lib/data/adapters/inout2025.ts`
