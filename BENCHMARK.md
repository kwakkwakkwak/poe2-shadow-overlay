# PoE2 액트 오버레이 비교 · 2026-12-08
공개 문서·릴리스 기준 기능 비교입니다. 설치·인게임 성능을 비교한 것은 아니고, 확인 가능한 대표 앱을 살폈습니다.

| 앱 / 제작자 자료 | 참고할 부분 | 우리 앱의 선택 |
|---|---|---|
| [저먼스플랙스 v8.9.2](https://github.com/german2339/poe2_act1_4_overlay/releases/tag/v8.9.2) | 한글 지형 힌트, 특수 타일 개념도, 수동 A/B, 접기·투과 | 자체 개념도·수동 반전, 한 줄 보기·투과 유지 |
| [레임 오버레이](https://reim.kr/poe1/act-guide) · [레임의 실제 개발 영상](https://www.youtube.com/watch?v=mp4phnW5RXQ) | 별도 설정에서 위치·크기·투명도, 진행 확인과 메모 | 별도 설정 창·구역 메모, 타이머는 이번 범위 제외 |
| [POE2WAY](https://www.poe2way.com/overlay?lang=ko) | Windows 메인 앱과 인게임 액트 가이드 분리, 바 형태 | 일반 창에서 설정, 인게임에서는 표시만 간단히 |
| [Lailloken Exile UI · Act-Decoder](https://github.com/Lailloken/Exile-UI/wiki/Act%E2%80%90Decoder) | 미러·회전, 단서 대조, 새 시즌은 레이아웃 변경 가능 | 실제 구역의 씨드를 판독한다고 표시하지 않음 |
| [XileHUD](https://github.com/XileHUD/poe_overlay/blob/main/README.md) | Normal/Minimal/Ultra-Minimal, 가이드를 PoB와 함께 확인 | 표시 모드만 참고, 공식 .build 연동과 혼동하지 않음 |
| [Hindukash](https://github.com/Hindukash/poe2-leveling-overlay) | 옵션 항목·힌트·배율·글꼴 관련 조절, 로그 추적 | 옵션별 표시와 즉시 적용 |
| [Path of Levelling 2](https://kami-guru.github.io/path-of-levelling-2/) | 구역 노트·젬 구성별 설정, 창 모드 요구 | 읽기 전용 로그를 쓰되 계정·패시브 연동은 분리 |
| [ExileXP](https://github.com/andreins/ExileXP) | 로그 자동 전환과 수동 전환, 클래스별 프로필 | 로그 연결 여부·자동/수동을 화면에 바로 표시 |
| [ExileCompass](https://github.com/juddisjudd/exilecompass) | 접히는 체크리스트와 완주 보상 정리 | 보상 위주 프리셋, 보상 획득을 자동 단정하지 않음 |
| [P4wnyhof PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion) | 영구 보상 중심 경로와 타이머 | 우선 보상·길찾기만, 타이머·시세 미포함 |
| [UmbraMalik Act Companion](https://github.com/UmbraMalik/poe2-act-companion-overlay/releases) · [시연](https://www.youtube.com/watch?v=-7vTEI6enmU) | 조작이 분리된 Companion Panel, 예시 진행 도식 | 별도 제어 창 및 미리보기, 도식은 예시임을 명시 |

## 실제 테스트 경계
- 66개 구역, 154개 체크 단계, 예시 도식 21개. 1~4장만.
- 실제 Windows/PoE2 1.0에서 확인할 것: 카카오 및 스팀 로그 형식, 게임 실행 중 투과/잠금, 창모드 전체화면 최상단, 알트탭 복원, 듀얼 모니터 DPI 차이, 구역별 1.0 지형/보상.
- 타사 코드와 그래픽을 복제하지 않았고 계정 로그인/화면 OCR/게임 입력을 사용하지 않습니다.
