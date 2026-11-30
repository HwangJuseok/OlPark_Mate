# 올림픽공원 차량입출차, 공연, 날씨정보 등 연계 데이터 (`linked`)
- 등급 **S** · 제공 한국체육산업개발(주) · 유형 link · 갱신 실시간 · 최종수정일 2026-09-21
- 출처: https://www.data.go.kr/data/15164822/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/API_CPM_009/request`
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_LINKED` (없으면 KCISA_API_KEY)
- 점검(2026-11-30): **file** → file 폴백 · 7803건 · 최신 데이터 2025-07-28
- 활용: 출차·수요 예측 모델 학습
## 확인한 필드
근거: 실제 호출(XML) 7,803건 전량

```
TITLE, URL, LOCAL_ID, ISSUED_DATE, DESCRIPTION, COLLECTED_DATE, REG_DT
```

## 응답 특이사항
- DESCRIPTION: `주차대수:331,방문객:1655, 기온:-5.2, 풍향:2.5, 강수량:0.0, 습도:77,휴일:구정 연휴`
- TITLE: `공연명:<공연1>\n, <공연2>\n,공연관람객수:5152` (공연명 안 쉼표·줄바꿈)
- **JSON 응답에서는 DESCRIPTION 이 7,803건 모두 null** → XML 로 수집
- 호출 제한 5초당 1회(429)
- 방문객 = 주차대수×3(평일)·×5(주말·휴일) 100% → 추정치, 미사용
- 2025-01-01~12-31 중 957시간 누락(11~12월 926시간)
어댑터: `lib/data/adapters/linked.ts`
