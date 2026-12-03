---
name: video-build
description: Build, review and ship a BANDGAP episode video (TTS → Manim → subtitles → ffmpeg → QA). Use when asked to render, preview, finalize, or debug the pipeline.
---

# video-build

```bash
. .venv/bin/activate
bandgap build courses/ch07/ep01_carrier_concentration --tts silent   # 타이밍/레이아웃 확인 (가장 빠름)
bandgap build <ep> -q draft                                         # 480p + 실제 음성
bandgap build <ep> -q final                                         # 1080p30, 업로드용
bandgap build <ep> -q final --burn                                  # 자막 하드코딩 버전
bandgap build <ep> --only seesaw                                    # 장면 하나만 렌더
```
TTS: `edge`(기본, 무료 한국어 neural — ko-KR-InJoonNeural, 인터넷 필요; 클라우드 세션은 speech.platform.bing.com 허용 필요) · `espeak`(오프라인, 로봇음 — 샌드박스용) · `silent`.
TTS 결과는 `build/tts_cache`에 문장 단위로 캐시 → 수정한 line만 다시 합성.

산출물 `output/`: `<id>.mp4`(soft subtitle), `.srt`, `.vtt`, `chapters.txt`(YouTube 챕터),
`qa.md`, `contact_sheet.png`, `<id>_notes.pdf`(강의요약노트, `bandgap notes <ep>`로 따로 생성 가능).
노트 미리보기 PNG: `build/notes/previews/pNN.png` → Read로 레이아웃 확인.

## 검수 (수동 NLE 대신)
1. `qa.md`: physics FAIL/WARN, overrun(애니메이션이 내레이션보다 김), freeze(2초 이상 정지) 확인.
2. `contact_sheet.png`와 각 장면 마지막 프레임을 Read로 보고 레이아웃 점검.
3. 사람 검수 체크리스트(qa.md 하단): 수식·기호, 영어 용어 발음, cue 타이밍, 자막.
4. 고치는 곳은 항상 소스(lecture.yaml / scenes.py / lexicon.yaml) — 영상 직접 편집 금지.
