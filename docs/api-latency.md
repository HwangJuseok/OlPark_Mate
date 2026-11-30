# 외부 API 지연 전수 측정 (D-077)

측정: `scripts/measure-latency.ts`(어댑터마다 `loadFresh()` 3회, 문화데이터광장은 호출 사이 5초·한 줄로 차례로, 그 밖은 다른 한 줄) → 표는 `scripts/latency-report.ts` 가 측정 JSON 에서 만든다. 로컬(서울, 2026-11-30), TMAP 제외(별도 1회·저장 금지).
- 전: 2026-11-30T03:45Z · 후: 2026-11-30T04:08Z
- 전 측정의 호출 횟수·바이트는 두 줄이 동시에 돌아 서로 섞였다(어댑터 시작·끝 사이의 모든 fetch 를 셈). 후 측정부터 AsyncLocalStorage 로 어댑터별로 귀속시켰으므로 **크기·호출 횟수는 후 측정 값**을 쓴다(응답 크기는 수정과 무관한 원천 속성). 소요 시간은 전·후 모두 어댑터별 실측이다.

## 전/후 요약
| | 전 | 후 |
|---|---|---|
| 한 번이라도 live 성공한 데이터셋 | 40 | 40 |
| 늘 fixture(샘플)에 갇힌 데이터셋 | 3 (operations, monthlyMembers, tennis) | 3 (operations, monthlyMembers, tennis) |
| 실시간을 시도하지만 늘 file 인 데이터셋 | 3 (poolCourses, bundangCourses, ilsanCourses) | 3 (poolCourses, bundangCourses, ilsanCourses) |

## 데이터셋별 (후 측정 중앙값 내림차순)
| 키 | 배경 | 전 중앙값 | 전 최대 | 전 mode | 후 중앙값 | 후 최대 | 후 mode | 행 수 | 응답(최대) | 호출 횟수(후) | 적용 타임아웃 | 느린 원인 | 조치 | 외부 원인 | 배포 /developers |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| perf | 배경 | 15,003 | 30,004 | file/live/live | 13,606 | 51,732 | live/live/live | 77 | 8,301KB | 2/2/2 | 30초 | 응답이 큼(1,000행×2페이지 8.3MB) + 순차 페이지(호출 제한 5초당 1회) + 연계기관 검색 인자(keyword)를 쓰지 않고 전체를 받아 걸러 냄(59,081건 중 한국체육산업개발 약 32건 — '필터 인자 없음'은 틀린 기록, D-083) | 없음 — 배경 갱신·저장본·6시간 캐시 유지. 실패 1회는 30초 타임아웃(원천 지연) | 예 | live |
| sportsCenter | 배경 | 10,048 | 12,017 | file/live/live | 13,251 | 13,278 | live/live/live | 50 | 34,819KB | 1/1/1 | 30초(전 12초) | 응답이 큼(50건 35.6MB — 본문 HTML 에 이미지가 base64 로 들어 있음) | 타임아웃 12→30초(배경), Next 캐시 no-store(2MB 초과 응답은 캐시 실패 경고에 키가 든 URL 이 남음) | 예 | live |
| inout2025 | 화면 대기 | 5,787 | 5,796 | live/live/live | 5,971 | 6,466 | live/live/live | 1 | 1KB | 1/2/2 | 2.5초 | 재시도·대기(연결 확인 1행 요청이 5초 제한에 걸려 429 → 5.5초 뒤 재시도) | 없음(/developers 상태 점검 전용, 화면 미사용) | 예 | live |
| sportsCourses | 배경 | 445 | 886 | live/live/live | 3,566 | 3,670 | live/live/live | 1,344 | 740KB | 4/3/3 | 20초 | odcloud 2회 호출(Swagger + 데이터) | Next 데이터 캐시(revalidate) 적용 | 아니오 | live |
| lostItems | 배경 | 6,575 | 15,013 | file/live/live | 3,129 | 9,224 | live/live/live | 294 | 4,562KB | 2/1/1 | 30초(전 15초) | 원천 서버 지연(간헐 504·15초 타임아웃) + 첫 페이지만 받아 최신 공고 누락(정렬 인자 없음, 최신은 마지막 페이지) | totalCount 로 마지막 1,000행 구간을 한 번에(numOfRows 1,007) — 2부 유실물 | 예 | live |
| sportsEvents | 배경 | 115 | 272 | live/live/live | 2,858 | 2,902 | live/live/live | 301 | 176KB | 2/1/1 | 20초 | odcloud 2회 호출(Swagger + 데이터) | Next 데이터 캐시(revalidate) 적용 | 아니오 | live |
| events | 배경 | 1,838 | 2,031 | live/live/live | 1,781 | 3,284 | live/live/live | 164 | 4,779KB | 3/3/3 | 20초 | 응답이 큼(1,000행×3페이지 6.7MB) + 순차 페이지(5초당 1회) | 없음 — 배경 갱신·하루 캐시 유지 | 예 | live |
| eventsEn | 화면 대기 | 65 | 386 | live/live/live | 1,679 | 1,866 | live/live/live | 286 | 96KB | 2/1/1 | 2.5초 | odcloud 2회 호출(Swagger + 데이터), 인스턴스마다 첫 요청 | 작은 odcloud 데이터셋에 Next 데이터 캐시(revalidate) 적용 → 인스턴스 간 공유 | 아니오 | live |
| poolCourses | 배경 | 1,540 | 1,618 | file/file/file | 1,520 | 2,483 | file/file/file | 281 | 390KB | 2/1/1 | 20초 | 행 수 상한(5,000) 초과 판정 전까지 5페이지(5.7MB)를 받음 | 첫 페이지 totalCount 로 즉시 중단(1회 호출) | 아니오 | file |
| parkingCongestion | 화면 대기 | 73 | 543 | live/live/live | 1,278 | 1,280 | live/live/live | 699 | 96KB | 2/1/1 | 2.5초 | odcloud 2회 호출(Swagger + 데이터) | Next 데이터 캐시(revalidate) 적용 | 아니오 | live |
| bundangCourses | 배경 | 1,382 | 1,385 | file/file/file | 1,082 | 1,779 | file/file/file | 313 | 337KB | 2/1/1 | 20초 | 행 수 상한 초과 판정 전까지 페이지를 받음 | 첫 페이지에서 중단 | 아니오 | file |
| kmaForecast | 화면 대기 | 993 | 1,023 | live/live/live | 974 | 1,008 | live/live/live | 69 | 110KB | 1/1/1 | 2.5초 | 원천 응답 약 1초(1,000행 JSON) | 없음 — Open-Meteo 와 병렬(D-073) | 예 | live |
| skatingEvents | 배경 | 38 | 280 | live/live/live | 921 | 1,317 | live/live/live | 23 | 16KB | 2/1/1 | 20초 | odcloud 2회 호출(Swagger + 데이터) | Next 데이터 캐시(revalidate) 적용 | 아니오 | live |
| realistic | 화면 대기 | 116 | 273 | live/live/live | 786 | 994 | live/live/live | 14 | 7KB | 2/1/1 | 2.5초 | odcloud 2회 호출(Swagger + 데이터) | Next 데이터 캐시(revalidate) 적용 | 아니오 | live |
| nearbyFacilities | 배경 | 770 | 968 | live/live/live | 762 | 962 | live/live/live | 908 | 1,266KB | 2/2/2 | 20초 | 2페이지(1,628곳, 1.7MB) | 없음 — 배경 갱신·하루 캐시 | 예 | live |
| faq | 화면 대기 | 50 | 454 | live/live/live | 740 | 1,797 | live/live/live | 49 | 38KB | 2/1/1 | 2.5초 | odcloud 2회 호출(Swagger + 데이터) | Next 데이터 캐시(revalidate) 적용 | 아니오 | live |
| monthlyParking | 화면 대기 | 300 | 368 | live/live/live | 701 | 945 | live/live/live | 72 | 12KB | 2/1/1 | 2.5초 | odcloud 2회 호출(Swagger + 데이터) | Next 데이터 캐시(revalidate) 적용 | 아니오 | live |
| lawn | 화면 대기 | 37 | 408 | live/live/live | 630 | 1,063 | live/live/live | 7 | 4KB | 2/1/1 | 2.5초 | odcloud 2회 호출(Swagger + 데이터) | Next 데이터 캐시(revalidate) 적용 | 아니오 | live |
| kopis | 배경 | 7,112 | 7,132 | live/live/live | 565 | 891 | live/live/live | 26 | 26KB | 27/27/27 | 20초/호출 | 순차 상세 호출(목록 1 + 공연별 상세 26회, 150ms 간격) | 상세를 동시 4개로 병렬(mapLimit, KOPIS 동시 4개 이하) | 아니오 | live |
| publicParking | 배경 | 497 | 626 | live/live/live | 547 | 1,335 | live/live/live | 22 | 2,237KB | 4/4/4 | 2.5초 | — | 없음 | — | live |
| ilsan | 화면 대기 | 540 | 1,027 | live/live/live | 535 | 1,124 | live/live/live | 50 | 1,688KB | 1/1/1 | 2.5초 | 응답이 큼(50건 1.7MB) | 없음 — 화면 대기 2.5초 안(중앙값 0.5초) | 예 | live |
| hotNews | 화면 대기 | 75 | 92 | live/live/live | 516 | 2,157 | live/live/live | 126 | 69KB | 2/1/1 | 2.5초 | odcloud 2회 호출(Swagger + 데이터) | Next 데이터 캐시(revalidate) 적용 | 아니오 | live |
| soccer | 배경 | 355 | 528 | live/live/live | 440 | 581 | live/live/live | 50 | 870KB | 1/1/1 | 12초 | — | 없음 | — | live |
| facilities | 화면 대기 | 99 | 338 | live/live/live | 419 | 756 | live/live/live | 161 | 28KB | 2/1/1 | 2.5초 | odcloud 2회 호출(Swagger + 데이터) | Next 데이터 캐시(revalidate) 적용 | 아니오 | live |
| sportsItems | 배경 | 62 | 428 | live/live/live | 381 | 550 | live/live/live | 375 | 57KB | 2/1/1 | 20초 | odcloud 2회 호출(Swagger + 데이터) | Next 데이터 캐시(revalidate) 적용 | 아니오 | live |
| operations | 배경 | 384 | 5,685 | fixture/fixture/fixture | 380 | 4,942 | fixture/fixture/fixture | 36 | 137KB | 1/1/1 | 20초 | 응답 형식 오류(123,808건이 항목명만, 수치 없음) → 늘 샘플 | 없음(원천 문제, docs/data-feedback.md) | 예 | fixture |
| ilsanCourses | 배경 | 1,102 | 1,174 | file/file/file | 361 | 787 | file/file/file | 359 | 399KB | 2/1/1 | 20초 | 행 수 상한 초과 판정 전까지 페이지를 받음 | 첫 페이지에서 중단 | 아니오 | file |
| library | 배경 | 261 | 4,681 | live/live/live | 331 | 4,890 | live/live/live | 100 | 86KB | 1/1/1 | 12초 | 원천 서버 간헐 지연(4.7초 1회) | 없음 — 배경 갱신 | 예 | live |
| rentals | 화면 대기 | 231 | 429 | live/live/live | 272 | 465 | live/live/live | 717 | 455KB | 1/1/1 | 2.5초 | — | 없음 | — | live |
| monthlyMembers | 배경 | 261 | 2,510 | fixture/fixture/fixture | 256 | 3,351 | fixture/fixture/fixture | 144 | 137KB | 1/1/1 | 12초(전 2.5초) | 응답 형식 오류(31,968건 모두 2015 백서 목차, 회원 수 숫자 없음) + 2.5초 타임아웃에 가끔 걸림 | 배경 갱신으로 옮김(긴 타임아웃). 값은 원천에 없어 샘플(예시) 그대로 — 기관 이슈 | 예 | fixture |
| notices | 배경 | 236 | 1,196 | live/live/live | 238 | 1,230 | live/live/live | 50 | 198KB | 1/1/1 | 12초 | — | 없음 | — | live |
| openMeteo | 화면 대기 | 262 | 824 | live/live/live | 226 | 670 | live/live/live | 168 | 7KB | 1/1/1 | 2.5초 | — | 없음 | — | live |
| news | 배경 | 216 | 6,036 | live/live/live | 219 | 6,680 | live/live/live | 50 | 28KB | 1/1/1 | 12초 | 원천 서버 첫 응답 지연(6.0초 → 이후 0.2초) | 없음 — 배경 갱신 | 예 | live |
| bundang | 화면 대기 | 202 | 1,417 | live/live/live | 193 | 1,784 | live/live/live | 50 | 172KB | 1/1/1 | 2.5초 | 첫 응답 1.4초(이후 0.2초) | 없음 — 화면 대기 2.5초 안 | 예 | live |
| photoGallery | 화면 대기 | 174 | 179 | live/live/live | 173 | 233 | live/live/live | 50 | 92KB | 1/1/1 | 2.5초 | — | 없음 | — | live |
| roses | 화면 대기 | 175 | 260 | live/live/live | 172 | 241 | live/live/live | 182 | 156KB | 1/1/1 | 2.5초 | — | 없음 | — | live |
| ecoGallery | 화면 대기 | 174 | 213 | live/live/live | 169 | 244 | live/live/live | 268 | 136KB | 1/1/1 | 2.5초 | — | 없음 | — | live |
| pool | 배경 | 154 | 407 | live/live/live | 162 | 405 | live/live/live | 50 | 66KB | 1/1/1 | 12초 | — | 없음 | — | live |
| roseSquare | 화면 대기 | 162 | 172 | live/live/live | 151 | 173 | live/live/live | 182 | 93KB | 1/1/1 | 2.5초 | — | 없음 | — | live |
| courses | 화면 대기 | 165 | 174 | live/live/live | 130 | 169 | live/live/live | 46 | 88KB | 1/1/1 | 2.5초 | — | 없음 | — | live |
| skating | 배경 | 117 | 118 | live/live/live | 114 | 124 | live/live/live | 11 | 6KB | 1/1/1 | 12초 | — | 없음 | — | live |
| seoulCity | 화면 대기 | 117 | 957 | live/live/live | 95 | 130 | live/live/live | 13 | 73KB | 1/1/1 | 2.5초 | — | 없음 | — | live |
| parkingLive | 화면 대기 | 27 | 104 | live/live/live | 29 | 695 | live/live/live | 1 | 0KB | 1/1/1 | 2.5초 | — | 없음 | — | live |
| seoulSubway | 화면 대기 | 10 | 101 | live/live/live | 10 | 62 | live/live/live | 4 | 3KB | 1/1/1 | 2.5초 | — | 없음 | — | live |
| linked | 화면 대기 | 9 | 12 | file/file/file | 7 | 12 | file/file/file | 7,803 | 0KB | 0/0/0 | 2.5초 | — | 없음 | — | file |
| inout | 화면 대기 | 1 | 6 | file/file/file | 1 | 5 | file/file/file | 31 | 0KB | 0/0/0 | 2.5초 | — | 없음 | — | file |
| ecoPhotos | 화면 대기 | 1 | 1 | file/file/file | 1 | 2 | file/file/file | 233 | 0KB | 0/0/0 | 2.5초 | — | 없음 | — | file |
| tennis | 화면 대기 | 1 | 3 | fixture/fixture/fixture | 1 | 1 | fixture/fixture/fixture | 63 | 0KB | 0/0/0 | 2.5초 | no-key: 키 없음 | 없음 | — | fixture |
| odcloudSwagger | 화면 대기 | 0 | 70 | live/live/live/live/live/live/live/live/live/live/live/live/live/live/live/live | 0 | 37 | live/live/live/live/live/live/live/live/live/live/live/live/live/live/live/live | 1 | 2KB | 0/0/0/0/0/0/0/0/0/0/0/0/0/0/0/1 | 2.5초 | — | 없음 | — | — |

## 오류 종류(전·후에 한 번이라도 난 것)
- perf: no-response: 응답 없음(타임아웃)
- sportsCenter: other: The operation was aborted due to timeout
- lostItems: no-response: 응답 없음(타임아웃)
- poolCourses: bad-response: 행 수(8238)가 실시간 상한(5000) 초과 → 파일 사용
- bundangCourses: bad-response: 행 수(13466)가 실시간 상한(5000) 초과 → 파일 사용
- operations: bad-response: 응답에 수치 필드 없음(항목명만 제공)
- ilsanCourses: bad-response: 행 수(18036)가 실시간 상한(5000) 초과 → 파일 사용
- monthlyMembers: no-response: 응답 없음(타임아웃); bad-response: empty response / bad-response: empty response
- tennis: no-key: 키 없음

## 배포본 /developers (2026-11-30T03:41Z, 페이지 응답 9,224ms)
설계상 저장본을 먼저 주는 데이터도 실시간 확인을 최대 8초 기다리므로, 8초 안에 못 끝난 데이터는 '저장본'으로 표시된다(정직한 표시).
- file 6: linked, inout, ecoPhotos, poolCourses, bundangCourses, ilsanCourses
- live 39: inout2025, parkingLive, parkingCongestion, eventsEn, events, perf, kopis, rentals, lostItems, faq, notices, news, roses, roseSquare, ecoGallery, photoGallery, lawn, hotNews, realistic, skating, skatingEvents, pool, sportsCenter, sportsCourses, bundang, ilsan, sportsEvents, soccer, courses, library, monthlyParking, sportsItems, kmaForecast, facilities, nearbyFacilities, openMeteo, seoulCity, publicParking, seoulSubway
- fixture 4: operations, posters, tennis, monthlyMembers

## odcloud 재측정 (2026-11-30T04:12Z)
후 측정에서 odcloud(data.go.kr 자동변환 API) 데이터셋이 전보다 전반적으로 느렸다(예: eventsEn 65 → 1,679ms). 같은 URL 을 옵션만 바꿔(기본 · no-store · next.revalidate, 각 2회) 재어 보면 47~382ms 로 옵션과 무관했고(코드 변화가 원인이 아님), 그 뒤 odcloud 데이터셋만 다시 재면 아래와 같다 → 측정 시점의 원천 서버 응답 변동.
| 키 | 전 중앙값 | 후 중앙값 | 재측정 중앙값 | 재측정 최대 | 재측정 mode | 호출 횟수 |
|---|---|---|---|---|---|---|
| sportsEvents | 115 | 2,858 | 675 | 4,626 | live/live/live | 2/1/1 |
| sportsCourses | 445 | 3,566 | 438 | 706 | live/live/live | 4/3/3 |
| skatingEvents | 38 | 921 | 353 | 726 | live/live/live | 2/1/1 |
| faq | 50 | 740 | 281 | 416 | live/live/live | 2/1/1 |
| ilsanCourses | 1,102 | 361 | 260 | 458 | file/file/file | 2/1/1 |
| hotNews | 75 | 516 | 192 | 368 | live/live/live | 2/1/1 |
| poolCourses | 1,540 | 1,520 | 183 | 605 | file/file/file | 2/1/1 |
| bundangCourses | 1,382 | 1,082 | 142 | 445 | file/file/file | 2/1/1 |
| eventsEn | 65 | 1,679 | 128 | 359 | live/live/live | 2/1/1 |
| facilities | 99 | 419 | 117 | 196 | live/live/live | 2/1/1 |
| parkingCongestion | 73 | 1,278 | 87 | 710 | live/live/live | 2/1/1 |
| monthlyParking | 300 | 701 | 71 | 338 | live/live/live | 2/1/1 |
| sportsItems | 62 | 381 | 62 | 639 | live/live/live | 2/1/1 |
| lawn | 37 | 630 | 51 | 126 | live/live/live | 2/1/1 |
| realistic | 116 | 786 | 39 | 357 | live/live/live | 2/1/1 |

## 인스턴스별 첫 요청(메모리 캐시 비어 있음)
- Next 데이터 캐시(`next: { revalidate }`)는 인스턴스 간 공유되지만 2MB 를 넘는 응답은 들어가지 않고, 실패 시 Next 가 키가 든 전체 URL 을 경고 로그로 남긴다(실측) → 1,000행 이상 KCISA 페이지·35.6MB 스포츠센터 공지는 `no-store`(공유 안 됨, 이유 기록). 작은 odcloud 데이터셋·Swagger 문서는 이번에 캐시에 넣었다.
- `/api/cron/refresh`(매일 05:00 KST)는 `datasetStatuses()`(어댑터마다 최대 8초 대기)와 날씨를 불러 그 인스턴스의 메모리 캐시를 데운다. 8초를 넘을 수 있는 공연정보(통합)(perf, 첫 호출 12~24초)·유실물(새 적재가 있을 때 2회 호출)은 호출을 시작만 하고 응답은 뒤에서 받아 캐시된다(`after()`).

## D-083: 공연정보(통합)(perf) — keyword 인자로 바꾼 뒤 (2026-12-01, 로컬 서울)
이 절의 숫자는 위 D-077 측정 파일이 아니라 2026-12-01 실측이다(직접 호출 5회 + `scripts/measure-latency.ts <out> 3 perf` 1회 실행 + 어댑터 `loadFresh()` 1회). 위 표의 perf 줄은 바꾸기 전 기록으로 남긴다.

| | 전(필터 없이 1~2페이지) | 후(`keyword=한국체육산업개발(주)` 1페이지) |
|---|---|---|
| 호출 | 2회(사이 5.5초 대기) | 1회 |
| 응답 크기 | 8.5MB(4.69 + 3.81MB, 2026-12-01) · D-077 기록 8.3MB | 3.3MB(3,334,097바이트, 4회 모두 같음) |
| 소요 시간 | 직접 호출 4.5 + 3.1초 + 대기 5.5초 ≈ 13.1초(2026-12-01) · D-077 어댑터 중앙값 13.6초, 최대 51.7초 | 어댑터 3회 24.3 · 2.4 · 2.4초(중앙값 2.4초), 어댑터 1회 12.3초, 직접 호출 18.2 · 2.3 · 2.0초 — 실행마다 첫 호출만 12 ~ 24초 |
| 받는 항목 | 2,000행 중 한국체육산업개발 77건 | 1,000행 전부 한국체육산업개발(주) → 종료일 2024-12-01 이후 281건 |
| 다가오는 공연(2026-12-01 이후 종료) | 21건 | 21건(같은 공연) |

- 정책: 첫 호출이 여전히 12 ~ 24초라 **배경 갱신(저장본을 먼저 보여 줌)·30초 타임아웃·6시간 캐시는 그대로** 둔다. 화면을 막지 않는 구조는 바뀌지 않았다. 페이지 사이 5.5초 대기는 필요 없어져 뺐다.
- 응답이 2MB 를 넘으므로 Next 데이터 캐시는 쓰지 않는다(numOfRows ≥ 500 → `cache: "no-store"`, 키가 든 주소가 경고 로그에 남지 않게).
- 예전 표의 원인 '필터 인자 없음'은 틀렸다 — `keyword`(연계기관명) 인자가 있었다(D-083, docs/data-feedback.md).
