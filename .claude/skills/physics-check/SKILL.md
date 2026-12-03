---
name: physics-check
description: Add or audit numerical physics checks in a BANDGAP lecture.yaml so every number spoken in narration is reproducible. Use when a script states a value, ratio, approximation error, or rule of thumb.
---

# physics-check — 말한 숫자는 전부 재현한다

`checks:` 항목:
```yaml
- name: "Si N_c(300 K) = 2.8×10¹⁹ cm⁻³"
  expr: "2*(2*pi*1.08*m0*k*300/h**2)**1.5 * 1e-6"   # SI, bandgap/physics/constants.py
  expect: 2.8e19
  rtol: 0.02
  level: error      # error = build 중단, warn = 리포트만
  note: "..."
```
사용 가능: constants(q, k, h, hbar, m0, eps0, kB_eV, kT300), numpy(np), exp/log/sqrt/pi,
`gamma`, `quad(f,a,b)`, `fd_half(eta)` (= 2/√π F_1/2, 즉 n₀/N_c).

규칙
- narration의 모든 수치·비율·"약 N%"·"N배"마다 하나씩. 교재 값을 expect로, 물리식을 expr로.
- 교재 내부 불일치를 발견하면 `level: warn` + note로 남기고 사용자에게 보고한다 (교재 수정 후보).
  예: Table 7.2 의 N_c·N_v·E_g 로 계산한 n_i ≈ 6.7×10⁹ ≠ 표의 1.5×10¹⁰.
- 부호·단위(cm⁻³ vs m⁻³, eV vs J) 확인을 위해 expr 단위를 주석으로 남긴다.
- `bandgap verify <ep>` 는 빠르다 — 스크립트 수정할 때마다 실행.
