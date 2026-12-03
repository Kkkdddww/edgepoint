# BANDGAP — 반도체 소자 물리 강의 영상 파이프라인

교재(textbook/*.pdf, 「Lecture Notes on Semiconductor Device Physics」, 18장 + 부록)를
장면 단위 강의 영상으로 만든다. 이 저장소의 현재 제품은 이것이다.

## 원칙
- `courses/chNN/epXX_*/lecture.yaml` 이 에피소드의 단일 원천. 대본·스토리보드·자막·검증이 모두 여기서 나온다.
- 오디오가 먼저다: TTS 길이 → Manim 장면 길이 → 자막 타이밍. 수동 싱크 없음.
- 말하는 숫자는 `checks:`로 재현한다. 물리 FAIL이면 빌드가 멈춘다.
- 설명은 한국어, 전문 용어는 영어 (Fermi level, conduction band …). TTS 발음은 `lexicon.yaml`.
- 순서: 왜 중요한가 → Physics(현상) → Mathematics(수식) → Device Engineering(소자 의미).
- 매 에피소드 = 영상 + 강의요약노트(16:9 PDF, 해요체, 질문 칩 + 설명 카드 + 직관 코멘트).

## 구조
- `bandgap/` 파이프라인: ingest → verify → narrate(tts/) → render(Manim) → subtitles → assemble(ffmpeg) → qa → notes(강의요약노트 PDF)
- `bandgap/visuals/` 테마, `NarratedScene`(cue/play_until/finish), 템플릿, 공용 컴포넌트
- `courses/` 에피소드 (lecture.yaml + scenes.py). build/, output/ 은 git 제외
- `.claude/skills/` lecture-script, manim-scene, physics-check, video-build

## 명령
```bash
uv venv .venv && . .venv/bin/activate && uv pip install -e '.[edge]' && npm install   # npm: KaTeX for notes
bandgap ingest                     # textbook/sections/*.md, textbook/INDEX.md
bandgap verify <ep>
bandgap build <ep> --tts silent    # 빠른 확인
bandgap build <ep> -q final        # 1080p
```
시스템 의존성: Node + Playwright(Chromium, 노트 PDF), ffmpeg, LaTeX(texlive-latex-extra, dvisvgm), cairo/pango, Noto Sans CJK KR, poppler-utils.
