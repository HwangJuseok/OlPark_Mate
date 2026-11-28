# 공연예술통합전산망(KOPIS) 공연정보 — 올림픽공원 (`kopis`)
- 등급 **X** · 제공 (재)예술경영지원센터 공연예술통합전산망(KOPIS) · 유형 api · 갱신 실시간
- 출처: https://www.kopis.or.kr
- 엔드포인트: `https://www.kopis.or.kr/openApi/restful/pblprfr`
- 키 환경변수: `KOPIS_API_KEY`
- 점검(2026-11-28): **live** · 28건 · 최신 데이터 2027-03-23
- 활용: 다가오는 공연의 포스터·요일별 시작 시각·가격·출연·예매처
## 확인한 필드
근거: 실제 호출(XML), 2026-11-27

```
목록: mt20id, prfnm, prfpdfrom, prfpdto, fcltynm, poster, area, genrenm, openrun, prfstate / 상세: + mt13id, prfcast, prfcrew, prfruntime, prfage, entrpsnm, pcseguidance, sty, dtguidance, styurls, relates(relatenm, relateurl), updatedate, mt10id
```

## 응답 특이사항
- 시설 검색 prfplc?shprfnmfct=올림픽공원 → mt10id FC001247, 공연장 12곳(FC001247-01 KSPO DOME, -02 핸드볼경기장, -03 올림픽홀, -04 뮤즈라이브, -05 우리금융아트홀, -07 88잔디마당, -08 수변무대 …)
- 목록 pblprfr?stdate&eddate&cpage&rows&prfplccd=FC001247 → 2026-11-27~2027-01-31 21건, 전부 포스터 있음
- 상세 pblprfr/{mt20id} → 요일별 시작 시각(dtguidance), 가격(pcseguidance), 출연, 관람 연령, 예매처 링크
- 포스터는 www.kopis.or.kr 이 301 → https://kopis.or.kr 로 바꿔 사용
- 공연정보 통합(perf)과 같은 공연은 공연장+시작일로 합침(제목·종료일 표기가 기관마다 다름)
- 이용 조건: 키 유효 1년, 3개월 미사용 시 승인 취소, KOPIS 활용 시 출처 명시
어댑터: `lib/data/adapters/kopis.ts`
