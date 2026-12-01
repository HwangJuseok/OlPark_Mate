# 정제 데이터 공개(CSV)

올팍메이트가 서비스에 쓰려고 정제한 데이터 가운데, 원본의 이용허락이 **'이용허락범위 제한 없음'** 인 것만 CSV 로 내놓았습니다(이용허락 대조: [docs/dataset-titles.md](../../docs/dataset-titles.md)). 다시 만들기: `npx tsx scripts/export-open-data.ts`.

- 형식: UTF-8(BOM 포함 — 엑셀에서 한글이 깨지지 않게), 쉼표 구분, 첫 줄 열 이름.
- 넣지 않은 것: KOPIS(오픈API 약관)·TMAP(서비스 약관)·서울시 도시데이터(별도 조건)에서 온 값이 섞인 파일, 개인정보를 가려야 하는 유실물 공고.
- 2025 입출차 원본의 세 구역 10분 재차·시간별 입차 집계는 [data/validation](../validation/README.md)에 따로 있습니다.

| 파일 | 행 | 원본 데이터(포털 등록 제목) | 제공 | 이용허락 |
|---|---|---|---|---|
| [parking-hour-baseline-2025.csv](parking-hour-baseline-2025.csv) | 48 | [한국체육산업개발주식회사_올림픽공원 입출차정보(전체구역)](https://www.data.go.kr/data/15159093/openapi.do) | 한국체육산업개발(주) | 이용허락범위 제한 없음 |
| [parking-congestion.csv](parking-congestion.csv) | 699 | [한국체육산업개발주식회사_주차장 혼잡도 정보](https://www.data.go.kr/data/15164156/fileData.do) | 한국체육산업개발(주) | 이용허락범위 제한 없음 |
| [monthly-parking.csv](monthly-parking.csv) | 72 | [한국체육산업개발주식회사_월별주차현황](https://www.data.go.kr/data/15131671/fileData.do) | 한국체육산업개발(주) | 이용허락범위 제한 없음 |
| [facilities.csv](facilities.csv) | 161 | [서울올림픽기념국민체육진흥공단_올림픽공원 편의시설 정보](https://www.data.go.kr/data/15089799/fileData.do) | 서울올림픽기념국민체육진흥공단 | 이용허락범위 제한 없음 |

## parking-hour-baseline-2025.csv

- **원본**: 한국체육산업개발주식회사_올림픽공원 입출차정보(전체구역) — https://www.data.go.kr/data/15159093/openapi.do
- **출처 표기**: 출처: 한국체육산업개발(주), 한국체육산업개발주식회사_올림픽공원 입출차정보(전체구역)(공공데이터포털), 가공: 올팍메이트
- **열**: `day_type`(weekday = 평일, weekend = 주말·공휴일) · `hour`(0 ~ 23시) · `days`(집계한 날 수) · `p25`·`median`·`p75`·`p90`(그 시간에 주차해 있던 차 대수의 분위수, 대)
- **가공 내용**: 2025 입출차 기록에서 실시간 주차 API 와 같은 범위인 동2·남2·북2 세 구역 입구만 골라 10분마다 재차(주차 중인 차)를 셈(집계본 `data/validation/occ10-2025.csv`). 원본이 잘린 131일을 빼고 완전한 248일(평일 162 · 주말·공휴일 86)만 썼다. 방법: 완전한 날마다 그 시간의 10분 경계 재차 6개의 평균 → 요일 유형(평일 / 주말·공휴일)별 분위수. 분위수는 calibrate-parking.ts 와 같은 정의(아래 순위). 생성 스크립트 `scripts/build-parking-baseline.ts`.

## parking-congestion.csv

- **원본**: 한국체육산업개발주식회사_주차장 혼잡도 정보 — https://www.data.go.kr/data/15164156/fileData.do
- **출처 표기**: 출처: 한국체육산업개발(주), 한국체육산업개발주식회사_주차장 혼잡도 정보(공공데이터포털), 가공: 올팍메이트
- **열**: `id`(원본 일련번호) · `lot_id`(주차장아이디) · `zone`(주차구역) · `level`(smooth/busy/full) · `level_ko`(원활/혼잡/만차, 원본 값) · `date`(등록일, YYYY-MM-DD) · `hour`(등록시간의 시) · `raw_time`(원본 등록시간)
- **가공 내용**: 원본 열 이름을 영문으로 바꾸고 혼잡도를 영문 코드로 함께 적음. 원본 등록시간의 분:초가 등록일의 월:일과 같은 레코드가 699건 모두라(원본 문제, `docs/datasets/parkingCongestion.md`) 시(`hour`)만 믿을 수 있고, 원본 값은 `raw_time` 에 그대로 둠. 같은 주차구역에 주차장아이디가 여러 개인 경우(P7·P5)도 원본 그대로.

## monthly-parking.csv

- **원본**: 한국체육산업개발주식회사_월별주차현황 — https://www.data.go.kr/data/15131671/fileData.do
- **출처 표기**: 출처: 한국체육산업개발(주), 한국체육산업개발주식회사_월별주차현황(공공데이터포털), 가공: 올팍메이트
- **열**: `year` · `month`(1 ~ 12) · `place`(주차장소, 원본 값) · `cars`(주차대수)
- **가공 내용**: 원본의 '01월' 같은 문자열 월을 숫자로 바꾸고 열 이름을 영문으로 바꿈. 값은 그대로.

## facilities.csv

- **원본**: 서울올림픽기념국민체육진흥공단_올림픽공원 편의시설 정보 — https://www.data.go.kr/data/15089799/fileData.do
- **출처 표기**: 출처: 서울올림픽기념국민체육진흥공단, 서울올림픽기념국민체육진흥공단_올림픽공원 편의시설 정보(공공데이터포털), 가공: 올팍메이트
- **열**: `id`(순번) · `type`(구분: 화장실·음수대·쓰레기통 등) · `place`(위치) · `detail`(상세위치) · `lat`·`lon`(위도·경도, WGS84)
- **가공 내용**: 열 이름을 영문으로 바꾸고 위도·경도를 숫자로. 원본의 `비고` 열은 넣지 않음(2021-09-24 버전의 '코로나19로 사용불가' 등 현재 상태를 알 수 없는 비고 — `docs/datasets/facilities.md`).
