---
name: lecture-script
description: Write or revise a BANDGAP episode's lecture.yaml (narration + scene plan) from a textbook section. Use when asked to make a new lecture/episode, script a section, or rewrite narration.
---

# lecture-script — 교재 절 → lecture.yaml

## 입력 읽기
1. `bandgap ingest` (한 번만) → `textbook/INDEX.md`, `textbook/sections/chNN.md`.
2. 해당 절을 `textbook/sections/chNN.md`에서 `<!-- pdf page N -->` 기준으로 읽는다.
3. 그림이 중요하면 `bandgap pages <first> <last>` → `textbook/pages/*.png`를 Read로 본다.
   pdftotext는 첨자/분수를 깨뜨리므로 **수식은 반드시 페이지 이미지로 확인**.

## 에피소드 단위
- 1 에피소드 = 8–15분 이하, 하나의 질문에 답하는 단위 (보통 교재 1–2절).
- 각 장의 "The Big Picture", "Derivation", "Q & A", "핵심 식, 우리말로" 박스를 그대로 장면으로 쓴다.

## 장면 구조 (모든 에피소드 공통)
1. `title` (TitleCard)
2. `why` (WhyItMatters) — **이 장을 왜 알아야 하나** (필수). 뒤 챕터 연결 · 소자 의미 · 실무/면접 질문,
   하단 `chain`에 커리큘럼 경로. 교재 각 장의 "The Big Picture"와 "어디로 이어지나"를 근거로 쓴다.
3. `hook` — 질문/숫자로 시작. **현상 먼저** (custom)
4. 현상 시각화 (custom Manim) → 5. 수식 유도 (EquationCard) → 6. 소자·숫자 의미 (custom 또는 KeyPoints)
7. `qna` (QnA, 교재 Q&A 박스) → 8. `summary` (Summary + 다음 에피소드)
Physics → Mathematics → Device Engineering 순서를 지킨다.

## 문체 규칙
- 설명은 한국어, 전문 용어는 영어 그대로 (conduction band, Fermi level, Boltzmann approximation, spin degeneracy …).
- 한 narration line = 1–2 문장, 25–60자. 한 line ↔ 화면 변화 하나.
- 기호/수식이 들어간 line은 `{text: 자막용, say: 읽기용}`으로 분리. say에서는 수식을 말로 푼다
  (예: "n₀ = N_c exp[…]" → "엔 제로는 엔 씨 곱하기 익스포넨셜 …").
- 영어 용어 발음은 `lexicon.yaml`에 추가 (자막엔 영어, TTS는 강사식 발음).
- 내레이터가 말하는 **모든 숫자**는 `checks:`에 재현식을 넣는다 → physics-check 스킬.

## 화면 지정
- 템플릿(코드 불필요): TitleCard, KeyPoints, EquationCard, QnA, Summary — 인자는 `bandgap/visuals/templates.py` docstring.
  요소마다 `at: <line index>`로 등장 시점을 지정.
- 개념 애니메이션은 `custom: scenes.py:ClassName` → manim-scene 스킬.

## 강의요약노트 (`notes:`) — 매 에피소드 필수
같은 lecture.yaml의 `notes:`에 작성 → `bandgap notes <ep>` → `output/<id>_notes.pdf` (16:9).
- 페이지 순서: `cover` → "ChN. 큰 그림"(# 이 챕터를 왜 알아야 하나, # 큰 그림) → 절마다 `divider` + 내용 페이지 1–2장 → "정리".
- 내용 페이지: `title`(절 번호+제목), `topic`(가운데 # 알약), `groups`[{q: 왼쪽 질문 칩, cards: 오른쪽 설명}], `comment`(직관 코멘트).
- 문체: 노트는 **해요체** ("~예요", "~해요"), 질문 칩은 학생 말투 ("왜 단결정이 중요해요?").
- 카드: `**굵게**` 핵심어, `$…$` 인라인 수식, `$$…$$`만 있는 카드는 가운데 정렬 수식 카드.
  YAML 큰따옴표 안에서는 백슬래시를 두 번 (`\\frac`).
- 한 페이지 그룹 2–3개, 카드 4–5개 이하. 넘치면 print 단계가 `WARN overflowing pages`를 출력 → 페이지를 나눈다.
- 영상과 같은 숫자·식만 쓴다 (checks로 검증된 값).

## 끝나면
`bandgap verify <ep>` → `bandgap build <ep> --tts silent` (빠른 타이밍 확인) → video-build 스킬.
