# 지도용 도보 경로: OSM 계산 경로(폴백)와 출처

`npx tsx scripts/build-osm-routes.ts` 출력(2026-11-29T17:28:54.161Z). 결과 파일 `data/processed/venue-routes.geojson`(경로 100개).

## 원자료와 라이선스
- 원자료: `data/raw/osm-pedestrian-2026-11-29.json` — Overpass API로 2026-11-29에 받음(OSM 데이터 기준 시각 2026-11-29T17:19:19Z). 범위 37.5055,127.1080 ~ 37.5265,127.1425.
- **© OpenStreetMap contributors, ODbL 1.0**. 의무: 출처 표시(지도·경로·문서에 'OpenStreetMap 기여자' 표시), 이 데이터에서 파생한 데이터베이스(경로 파일)를 공개 배포할 때 같은 조건(ODbL)으로 제공. 결과 파일에 attribution 과 출처를 넣었고, 저장소가 공개이므로 파생 파일도 함께 공개된다.
- 지도 타일: OSM 표준 타일(tile.openstreetmap.org). [타일 사용 정책](https://operations.osmfoundation.org/policies/tiles/)에 따라 출처를 지도 위에 표시하고, 요청은 사용자 브라우저에서 보통 수준으로만 나간다(대량 사전 내려받기 없음).

## 계산 방법
- 네트워크: highway = footway·path·pedestrian·steps·crossing·corridor·living_street·residential·service·cycleway·unclassified·tertiary. 일반 길은 최단 경로, 계단 없는 길은 `highway=steps`·`wheelchair=no` 구간을 빼고 서울시 엘리베이터·리프트 위치에서 출발.
- 출발점: OSM 지하철 출구 노드(railway=subway_entrance, ref=출구 번호). 도착점: 공연장 건물(OSM building) 외곽에서 가장 가까운 네트워크 노드(88잔디마당은 TMAP 저장 좌표).
- 거리 = 화면에 그리는 선(출발점 → 네트워크 경로 → 공연장 좌표) 자체의 길이. 시간 = 거리 ÷ 80 m/분(반올림, 최소 1분).
- 도구(`get_station_access`·`plan_trip_home`)는 이 파일을 읽지 않는다. 지도 패널에서 TMAP 실시간 경로를 못 받을 때만 쓴다.

## TMAP 저장본과의 거리 비교(가장 짧은 출구 기준)

| 공연장 | 역 | 종류 | OSM m | TMAP m | 차이 |
|---|---|---|---|---|---|
| kspodome | 올림픽공원 | normal | 676 | 713 | -5% |
| kspodome | 올림픽공원 | stepFree | 717 | 753 | -5% |
| kspodome | 한성백제 | normal | 1538 | 1558 | -1% |
| kspodome | 한성백제 | stepFree | 1594 | 1660 | -4% |
| arena | 올림픽공원 | normal | 686 | 423 | +62% |
| arena | 올림픽공원 | stepFree | 721 | 463 | +56% |
| arena | 한성백제 | normal | 1135 | 1104 | +3% |
| arena | 한성백제 | stepFree | 1110 | 1206 | -8% |
| olympichall | 올림픽공원 | normal | 629 | 475 | +32% |
| olympichall | 올림픽공원 | stepFree | 671 | 522 | +29% |
| olympichall | 방이 | normal | 1029 | 859 | +20% |
| olympichall | 방이 | stepFree | 1021 | 818 | +25% |
| muselive | 올림픽공원 | normal | 675 | 531 | +27% |
| muselive | 올림픽공원 | stepFree | 716 | 578 | +24% |
| muselive | 방이 | normal | 1075 | 804 | +34% |
| muselive | 방이 | stepFree | 1067 | 763 | +40% |
| woori | 올림픽공원 | normal | 648 | 673 | -4% |
| woori | 올림픽공원 | stepFree | 689 | 713 | -3% |
| woori | 한성백제 | normal | 1103 | 1071 | +3% |
| woori | 한성백제 | stepFree | 1207 | 1174 | +3% |
| lawn88 | 올림픽공원 | normal | 1077 | 1006 | +7% |
| lawn88 | 올림픽공원 | stepFree | 1066 | 894 | +19% |
| lawn88 | 한성백제 | normal | 1117 | 1104 | +1% |
| lawn88 | 한성백제 | stepFree | 1092 | 1024 | +7% |
| waterstage | 올림픽공원 | normal | 834 | 1095 | -24% |
| waterstage | 올림픽공원 | stepFree | 823 | 1135 | -27% |
| waterstage | 한성백제 | normal | 1364 | 1939 | -30% |
| waterstage | 한성백제 | stepFree | 1338 | 1250 | +7% |

10% 넘게 다른 쌍 14개: arena·올림픽공원·normal +62%, arena·올림픽공원·stepFree +56%, olympichall·올림픽공원·normal +32%, olympichall·올림픽공원·stepFree +29%, olympichall·방이·normal +20%, olympichall·방이·stepFree +25%, muselive·올림픽공원·normal +27%, muselive·올림픽공원·stepFree +24%, muselive·방이·normal +34%, muselive·방이·stepFree +40%, lawn88·올림픽공원·stepFree +19%, waterstage·올림픽공원·normal -24%, waterstage·올림픽공원·stepFree -27%, waterstage·한성백제·normal -30%. 출발점이 다르다(TMAP 저장본은 역 대표 좌표, OSM 경로는 가장 가까운 출구)는 점이 가장 큰 이유다.
