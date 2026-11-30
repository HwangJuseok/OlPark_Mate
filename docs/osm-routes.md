# 지도용 도보 경로: OSM 계산 경로(폴백)와 출처

`npx tsx scripts/build-osm-routes.ts` 출력(2026-11-30T16:45:14.263Z). 결과 파일 `data/processed/venue-routes.geojson`(경로 231개).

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
| kspodome | 둔촌오륜 | normal | 1419 | 1277 | +11% |
| kspodome | 둔촌오륜 | stepFree | 1269 | 1122 | +13% |
| kspodome | 한성백제 | normal | 1538 | 1558 | -1% |
| kspodome | 한성백제 | stepFree | 1594 | 1660 | -4% |
| kspodome | 방이 | normal | 1464 | 1651 | -11% |
| kspodome | 방이 | stepFree | 1456 | 1610 | -10% |
| kspodome | 몽촌토성 | normal | 1840 | 2039 | -10% |
| kspodome | 몽촌토성 | stepFree | 1842 | 1902 | -3% |
| arena | 올림픽공원 | normal | 686 | 423 | +62% |
| arena | 올림픽공원 | stepFree | 721 | 463 | +56% |
| arena | 한성백제 | normal | 1135 | 1104 | +3% |
| arena | 한성백제 | stepFree | 1110 | 1206 | -8% |
| arena | 방이 | normal | 1126 | 1360 | -17% |
| arena | 방이 | stepFree | 1617 | 1319 | +23% |
| arena | 몽촌토성 | normal | 1369 | 1585 | -14% |
| arena | 몽촌토성 | stepFree | 1371 | 1448 | -5% |
| arena | 둔촌오륜 | normal | 1673 | 1598 | +5% |
| arena | 둔촌오륜 | stepFree | 1707 | 1444 | +18% |
| olympichall | 올림픽공원 | normal | 629 | 475 | +32% |
| olympichall | 올림픽공원 | stepFree | 671 | 522 | +29% |
| olympichall | 방이 | normal | 1029 | 859 | +20% |
| olympichall | 방이 | stepFree | 1021 | 818 | +25% |
| olympichall | 한성백제 | normal | 1248 | 1298 | -4% |
| olympichall | 한성백제 | stepFree | 1352 | 1400 | -3% |
| olympichall | 둔촌오륜 | normal | 1616 | 1651 | -2% |
| olympichall | 둔촌오륜 | stepFree | 1610 | 1496 | +8% |
| olympichall | 몽촌토성 | normal | 1550 | 1779 | -13% |
| olympichall | 몽촌토성 | stepFree | 1552 | 1642 | -5% |
| muselive | 올림픽공원 | normal | 675 | 531 | +27% |
| muselive | 올림픽공원 | stepFree | 716 | 578 | +24% |
| muselive | 방이 | normal | 1075 | 804 | +34% |
| muselive | 방이 | stepFree | 1067 | 763 | +40% |
| muselive | 한성백제 | normal | 1294 | 1303 | -1% |
| muselive | 한성백제 | stepFree | 1398 | 1406 | -1% |
| muselive | 둔촌오륜 | normal | 1662 | 1707 | -3% |
| muselive | 둔촌오륜 | stepFree | 1656 | 1552 | +7% |
| muselive | 몽촌토성 | normal | 1596 | 1784 | -11% |
| muselive | 몽촌토성 | stepFree | 1598 | 1647 | -3% |
| woori | 올림픽공원 | normal | 648 | 673 | -4% |
| woori | 올림픽공원 | stepFree | 689 | 713 | -3% |
| woori | 한성백제 | normal | 1103 | 1071 | +3% |
| woori | 한성백제 | stepFree | 1207 | 1174 | +3% |
| woori | 몽촌토성 | normal | 1405 | 1552 | -9% |
| woori | 몽촌토성 | stepFree | 1407 | 1416 | -1% |
| woori | 방이 | normal | 1098 | 1454 | -24% |
| woori | 방이 | stepFree | 1090 | 1466 | -26% |
| woori | 둔촌오륜 | normal | 1635 | 1849 | -12% |
| woori | 둔촌오륜 | stepFree | 1628 | 1694 | -4% |
| lawn88 | 올림픽공원 | normal | 1077 | 1006 | +7% |
| lawn88 | 올림픽공원 | stepFree | 1066 | 894 | +19% |
| lawn88 | 한성백제 | normal | 1117 | 1104 | +1% |
| lawn88 | 한성백제 | stepFree | 1092 | 1024 | +7% |
| lawn88 | 몽촌토성 | normal | 1351 | 1467 | -8% |
| lawn88 | 몽촌토성 | stepFree | 1353 | 1331 | +2% |
| lawn88 | 둔촌오륜 | normal | 1969 | 1645 | +20% |
| lawn88 | 둔촌오륜 | stepFree | 1826 | 1729 | +6% |
| lawn88 | 방이 | normal | 1860 | 1792 | +4% |
| lawn88 | 방이 | stepFree | 1857 | 1805 | +3% |
| waterstage | 올림픽공원 | normal | 834 | 1095 | -24% |
| waterstage | 올림픽공원 | stepFree | 823 | 1135 | -27% |
| waterstage | 둔촌오륜 | normal | 1688 | 1592 | +6% |
| waterstage | 둔촌오륜 | stepFree | 1545 | 1438 | +7% |
| waterstage | 한성백제 | normal | 1364 | 1939 | -30% |
| waterstage | 한성백제 | stepFree | 1338 | 1250 | +7% |
| waterstage | 방이 | normal | 1618 | 2032 | -20% |
| waterstage | 방이 | stepFree | 1727 | 1991 | -13% |
| waterstage | 몽촌토성 | normal | 1586 | 2404 | -34% |
| waterstage | 몽촌토성 | stepFree | 1597 | 2283 | -30% |

10% 넘게 다른 쌍 31개: kspodome·둔촌오륜·normal +11%, kspodome·둔촌오륜·stepFree +13%, kspodome·방이·normal -11%, arena·올림픽공원·normal +62%, arena·올림픽공원·stepFree +56%, arena·방이·normal -17%, arena·방이·stepFree +23%, arena·몽촌토성·normal -14%, arena·둔촌오륜·stepFree +18%, olympichall·올림픽공원·normal +32%, olympichall·올림픽공원·stepFree +29%, olympichall·방이·normal +20%, olympichall·방이·stepFree +25%, olympichall·몽촌토성·normal -13%, muselive·올림픽공원·normal +27%, muselive·올림픽공원·stepFree +24%, muselive·방이·normal +34%, muselive·방이·stepFree +40%, muselive·몽촌토성·normal -11%, woori·방이·normal -24%, woori·방이·stepFree -26%, woori·둔촌오륜·normal -12%, lawn88·올림픽공원·stepFree +19%, lawn88·둔촌오륜·normal +20%, waterstage·올림픽공원·normal -24%, waterstage·올림픽공원·stepFree -27%, waterstage·한성백제·normal -30%, waterstage·방이·normal -20%, waterstage·방이·stepFree -13%, waterstage·몽촌토성·normal -34%, waterstage·몽촌토성·stepFree -30%. 출발점이 다르다(TMAP 저장본은 역 대표 좌표, OSM 경로는 가장 가까운 출구)는 점이 가장 큰 이유다.
