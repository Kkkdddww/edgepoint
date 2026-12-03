---
name: manim-scene
description: Write or fix a custom Manim scene for a BANDGAP episode (scenes.py), synced to narration with cue()/play_until(). Use for band diagrams, distributions, device cross-sections and any concept animation.
---

# manim-scene — 내레이션에 맞춘 Manim 장면

## 뼈대
```python
from bandgap.visuals.base import THEME, NarratedScene, eq, ko
from bandgap.visuals.components import band_diagram, energy_axes, fermi_dirac

class MyScene(NarratedScene):          # lecture.yaml: custom: scenes.py:MyScene
    def construct(self):
        ...                            # line 0 동안의 애니메이션
        self.cue(1)                    # line 1 시작까지 대기
        self.play_until(2, anim)       # line 2 시작에 맞춰 끝나도록 늘림
        self.finish()                  # 장면 오디오 끝까지 hold (필수)
```
- 시간은 오디오가 결정한다. `run_time`을 하드코딩해 line을 넘기지 말 것 — QA가 overrun을 잡는다.
- 텍스트: 한국어/영어 문장은 `ko()`, 수식은 `eq()` (LaTeX). MathTex 안에 한글 금지.
- 색 의미 고정: conduction band/전자 = `THEME["cb"]` 파랑, valence band/hole = 빨강, Fermi level = amber.
- 에너지는 세로축 (교재 관례). 단위는 kT 또는 eV로 정하고 상단 주석에 적는다.
- 교재 그림을 재현할 땐 축소 비율 등 교재 캡션의 조건을 그대로 따른다 (예: Fig 7.5 E_g=12kT, p(E)×60).
- 재사용할 만한 그림은 `bandgap/visuals/components.py`로 올린다 (BandDiagram, DOS, FD …).

## 반복 루프
1. `bandgap build <ep> --tts silent --only <scene_id>` (480p, 수 초)
2. 프레임 확인: `ffmpeg -ss <t> -i <mp4> -frames:v 1 /tmp/f.png` → Read로 직접 본다.
   겹침, 잘림, 화면 밖 라벨, 너무 작은 글씨(480p에서 읽히는지)를 확인.
3. 3D가 꼭 필요한 경우(결정 구조, FinFET/GAA 단면)만 `ThreeDScene`; Blender는 별도 에셋 단계(미구현).
