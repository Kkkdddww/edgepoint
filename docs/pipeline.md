# BANDGAP 강의 파이프라인 — 설계 브리핑

## 1. 처음 제안(ChatGPT 안)에서 바꾼 것

| 단계 | 처음 안 | BANDGAP 구현 | 이유 |
|---|---|---|---|
| 대본/스토리보드 | script.md + storyboard.md 따로 | **lecture.yaml 하나** (장면마다 narration + visual + 등장 시점) | 따로 두면 대본·화면·자막이 어긋난다. 장면 단위가 싱크의 기본 단위 |
| 음성 | Kokoro | **플러그인 TTS**: edge(한국어 neural) / espeak / silent → 나중에 강사 음성 클론 | Kokoro에는 한국어 음성이 없다 |
| 수식 애니메이션 | Manim | Manim + `NarratedScene` (cue/play_until) | 오디오 길이가 애니메이션 길이를 결정 → 수동 싱크 0 |
| 3D | Blender | 보류. 필요하면 Manim ThreeDScene, 그다음 Blender 에셋 | 18장 중 3D가 꼭 필요한 곳은 4장(결정), 18장(FinFET/GAA) 정도 |
| 자막 | Whisper | **대본 + TTS 타이밍에서 바로 생성** | 무엇을 언제 말했는지 이미 안다. ASR은 오탈자만 만든다. Whisper는 TTS 발음 검사용(선택)으로만 |
| 조립 | Remotion → FFmpeg | **FFmpeg만** | Manim이 이미 화면 전부를 만든다. Remotion은 브랜딩 인트로나 웹 플레이어가 필요해지면 추가 |
| 최종 검수 | Kdenlive 수동 편집 | **자동 QA 리포트** (physics check, overrun/freeze, contact sheet) + 체크리스트 | 영상을 손으로 고치면 소스와 어긋난다. 고칠 곳은 항상 yaml/scenes.py |
| — | (없음) | **physics verify** | 말한 숫자를 전부 재현. 파일럿에서 실제로 교재 Table 7.2 불일치를 잡았다 |

## 2. 파일럿 결과 (ch07-ep01, §7.3–7.4)

- 9개 장면, 약 4분 40초 (espeak 기준; edge 음성은 조금 더 빠름).
- 장면: 오프닝 → 질문(원자 5×10²² vs 전자 10¹⁰) → Fig 7.5 재현(g·f = n(E)) → n₀ 유도 → N_c 의미(봉우리가 한 층으로 접힘)
  → mass-action 시소(E_F 이동, 로그 막대) → n_i → Q&A → 정리.
- 렌더 시간(4 vCPU): draft 480p ≈ 80초, final 1080p ≈ 수 분.
- Physics checks 6 PASS, 1 WARN:
  **Table 7.2의 N_c=2.8e19, N_v=1.04e19, E_g=1.12 eV로 계산한 n_i ≈ 6.7×10⁹ cm⁻³ ≠ 표의 1.5×10¹⁰.**
  (1.5e10은 고전값, 최근 표준은 9.65e9. N_v=1.04e19 또한 오래된 값.) 교재 수정 후보.

## 3. 제작 루프 (한 에피소드)

1. Claude Code: `lecture-script` 스킬로 절 → lecture.yaml 초안 (+ checks)
2. `bandgap verify` → `bandgap build --tts silent` 로 타이밍·레이아웃 확인
3. Claude Code: `manim-scene` 스킬로 custom 장면 작성, 프레임을 직접 보고 수정
4. `bandgap build -q final` (edge 음성) → qa.md 검토 → 사람 검수 (발음·수식)
5. output/ 의 mp4 + srt + chapters.txt 업로드

## 4. 커리큘럼 매핑 (제안)

| 코스 | 교재 | 에피소드 예상 |
|---|---|---|
| 기초편 | 0부(1–3장, 선택), 4–9장 | ~25 |
| 핵심편 | 10–14장 (pn, MS, MOS-C, MOSFET) | ~22 |
| 심화편 | 15–18장 (SCE, CMOS, Memory, FinFET/GAA) | ~18 |
| 연구편 | 부록 A(공정), C(Python 시뮬레이션) + 논문 리뷰 | ~12 |

에피소드 = 8–15분, 교재 1–2절. 각 장의 Big Picture / Derivation / Q&A / 핵심 식 박스가 그대로 장면 템플릿이 된다.

## 5. 다음 단계 (우선순위)

1. **음성 결정** — edge-tts(무료, 바로 사용) vs 강사 본인 목소리 클론(CosyVoice2 / F5-TTS 한국어, 또는 ElevenLabs).
   브랜드 관점에선 본인 목소리가 가장 큰 차별점. 10–30분 녹음이면 충분.
2. 공용 컴포넌트 확장: pn junction band bending, MOS band diagram(accumulation/depletion/inversion), I–V 곡선, C–V.
   → 10·13·14장 에피소드 속도가 크게 빨라진다.
3. 인트로/아웃트로 브랜딩, 썸네일 자동 생성.
4. (선택) Whisper로 TTS 발음 검사: 합성 음성을 다시 받아써 대본과 비교 → 영어 용어 오독 검출.
5. 플랫폼: 영상 + 자막 + 해당 교재 페이지 + 연습문제를 묶는 웹 플레이어 (chapters.txt/VTT 그대로 사용).
