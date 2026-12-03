# BANDGAP

교재 PDF → 내레이션 + Manim 애니메이션 + 자막이 동기화된 강의 영상.

```
textbook PDF ─ingest─▶ chNN.md + page PNG
                         │  Claude Code (skills: lecture-script, physics-check)
                         ▼
                   lecture.yaml  ── 장면별 narration · visual · checks (단일 원천)
                         │
   verify ◀──────────────┤  말한 숫자 전부 재현 (FAIL이면 중단)
                         ▼
   narrate  TTS (edge / espeak / silent, 문장 캐시)  → timings.json
                         ▼
   render   Manim 장면별 렌더, 길이 = 내레이션 길이 (cue/play_until)
                         ▼
   subtitles 대본 + 타이밍 → SRT/VTT/chapters  (ASR 불필요)
                         ▼
   assemble ffmpeg: 장면 mux → concat → soft subtitle
                         ▼
   qa       qa.md + contact_sheet.png  → 사람 검수
   notes    lecture.yaml의 notes: → 강의요약노트 PDF (16:9)
```

파일럿: `courses/ch07/ep01_carrier_concentration` (§7.3–7.4, 약 4.5분).
자세한 설계와 다음 단계: `docs/pipeline.md`. 작업 규칙: `CLAUDE.md`.
