# 올림픽공원 차량입출차·공연·날씨 연계 데이터 (`linked`)
- 등급: **S** · 제공: 한국체육산업개발(주) · 유형: link · 갱신주기: 실시간 · 최종 수정일: 2026-09-21
- 출처: https://www.data.go.kr/data/15164822/openapi.do
- 엔드포인트: `https://api.kcisa.kr/openapi/API_CPM_009/request`
- 스펙 확인 페이지: https://www.culture.go.kr/data/openapi/openapiView.do?id=675
- 요청 인자: serviceKey(필수), numOfRows, pageNo
- 현재 상태: **fixture** (KCISA_API_KEY 입력 시 live)
- 활용: 출차·수요 예측 모델 학습
## 확인한 필드
확인 근거: 문화데이터광장 상세
```
TITLE, URL, LOCAL_ID, ISSUED_DATE, DESCRIPTION, COLLECTED_DATE, REG_DT
```

## 정규화 매핑
DESCRIPTION 내부 항목 → LinkedHour{date,hour,carsIn,carsOut,eventTitle,tempC,rainMm,humidity}

## 미확인(키 승인 후 검증 필요)
DESCRIPTION 안의 세부 항목(일자·시간대·차량대수·기온·습도·풍향 등, data.go.kr 설명 기준) 표기 형식. 키 승인 후 실제 응답으로 파서 확정 필요.
어댑터: `lib/data/adapters/linked.ts`
