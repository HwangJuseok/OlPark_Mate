# 올림픽수영장 강좌정보 (`poolCourses`)
- 등급: **B** · 제공: 한국체육산업개발(주) · 유형: file · 갱신주기: 연간 · 최종 수정일: 2026-11-24
- 출처: https://www.data.go.kr/data/15101610/fileData.do
- 현재 상태: **file** (data.go.kr 파일데이터 원본 가공)
- 활용: 주민 모드(강좌)
## 확인한 필드
확인 근거: CSV 실제 헤더 + 컬럼정의(영문명 rnum,title,startmonth,lessoncode,lessonname,time,number,day,study_obj,gene_pay,date,url)
```
일련번호, 강좌번호, 강좌서브번호, 시작월, 강좌코드명, 강좌명, 시작종료시간, 정원, 요일, 강습반, 강좌금액, 시작종료일자, 링크주소
```

## 품질 진단 (원본 8238행 → 281건)
- 전체 8238행 중 종료일 9999-12-31(현재 운영) 281행만 저장
어댑터: `lib/data/adapters/poolCourses.ts`
