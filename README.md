# FC 스카우터 — FC 온라인 상대 분석

매칭된 상대의 닉네임을 넣으면 **2초 안에** 상대 성향을 보여주는 FC 온라인판 OP.GG.
최근 공식경기 N판으로 포메이션, 슛 위치, 득점·실점 시간대, 경계할 선수, 공략법을 뽑는다.

Data based on NEXON Open API.

## 구조

```
web/                         정적 프론트 (GitHub Pages / Cloudflare Pages)
supabase/functions/scout/    Edge Function: GET ?nickname=&limit=20  (API 키를 숨김)
supabase/functions/_shared/  넥슨 API 클라이언트, 캐시 저장소, 분석 로직(순수 함수)
supabase/migrations/         캐시 + 메타 집계 테이블
scripts/dev-server.ts        로컬 개발 서버 (Supabase 없이 메모리 캐시로 동작)
scripts/sync-meta.ts         선수명·시즌 메타데이터를 DB에 올림
docs/api-notes.md            실제 API 응답으로 검증한 코드표와 주의사항
```

캐시 정책: 닉네임→ouid 1일, 경기 목록 1분, 경기 상세 29일(넥슨 약관: 받은 데이터 30일 안에 갱신).
검색될 때마다 경기가 `fc_match`/`fc_match_participant`에 쌓이고, 이후 선수 메타 통계의 원천이 된다.

## 같은 등급 대비 순위 ("상위 몇 %")

1. `npm run collect -- --seed <닉네임> --minutes 5`: 공식경기를 스노우볼로 모은다(`data/`, 커밋 안 함). 다시 돌리면 이어서 모은다.
2. `npm run percentiles`: 유저별 최근 20판 평균으로 등급 구간별 분위수 표(`data/distributions.json`)를 만든다.
3. `npm run dev`가 이 표를 읽어 리포트에 "월드클래스 유저와 비교하면" 섹션을 보여준다.
   운영에서는 같은 표를 `fc_percentile` 테이블(id=`latest`)에 넣는다.

표본은 최근 공식경기 10판 이상인 유저만 쓴다. 등급은 6개 구간(챌린저 이상·마스터·월드클래스·프로·세미프로·유망주)으로 묶는다.

## 로컬 실행 (Node 22.6+)

```bash
echo "발급받은_개발키" > api_key.txt   # 커밋 금지 (.gitignore에 있음)
npm run dev                             # http://localhost:8787
npm test
```

## 배포

```bash
supabase link --project-ref <ref>
supabase db push
supabase secrets set NEXON_API_KEY=<키>
supabase functions deploy scout --no-verify-jwt
SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<키> npm run sync-meta
```

그다음 `web/config.js`의 `apiUrl`을 `https://<ref>.supabase.co/functions/v1/scout`로 바꾸고 `web/`을 정적 호스팅에 올린다.
배포 후 Edge Function에 `ALLOW_ORIGIN` 시크릿으로 실제 도메인을 넣어 CORS를 좁힌다.
