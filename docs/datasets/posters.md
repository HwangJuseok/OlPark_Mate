# 공연 포스터 정보 (`posters`)
- 등급 **A** · 제공 한국체육산업개발(주) · 유형 link · 최종수정일 2024-04-04
- 출처: http://www.culture.go.kr/info/apiGuideB.do
- 요청: serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)
- 키 환경변수: `KCISA_KEY_POSTERS` (없으면 KCISA_API_KEY)
- 점검(2026-11-28): **어댑터 없음** · 0건
- 활용: 공연 카드 이미지
## 확인한 필드
근거: data.go.kr 목록 링크

```
링크(culture.go.kr/info/apiGuideB.do)가 404 오류 페이지
```

## 응답 특이사항
- 공연 카드 이미지는 영문 공연정보의 공연이미지로 대체
어댑터: `lib/data/adapters/posters.ts`
