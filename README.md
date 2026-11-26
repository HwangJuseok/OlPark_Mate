# OlPark Agent

올림픽공원 공공데이터(한국체육산업개발)를 하나의 데이터 엔진으로 모아 MCP 서버로 개방하고,
방문객 AI 컨시어지 · 공연 후 출차 예보 · 운영자 대시보드 · 주민 모드를 하나의 PWA로 제공합니다.

> 작성 중 — 마무리 단계(10단계)에서 완성됩니다. 설계 결정은 [docs/decisions.md](docs/decisions.md) 참고.

## 실행

```bash
npm install
cp .env.example .env.local   # 키는 없어도 fixture 로 동작
npm run dev
```
