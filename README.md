# 2026 주일 3부 LAST 전체모임 · LOVE ONE ANOTHER 마니또

참가자가 이름 + 개인 확인코드로 본인 확인 후 룰렛을 돌려 자신의 마니또만 확인하는 모바일 웹앱입니다.

- Frontend: React + TypeScript + Tailwind CSS + Framer Motion + canvas-confetti (Vite)
- Backend: Supabase PostgreSQL + Edge Function `manito`
- Hosting: Vercel

## 화면

| 경로 | 내용 |
| --- | --- |
| `/` | 메인 이벤트 페이지 (참여 현황 10초마다 갱신) |
| `/draw` | 본인 확인 → 룰렛 → 마니또 공개 |
| `/admin` | 관리자 페이지 (로그인 필요) |

## Vercel 배포

1. https://vercel.com/new 에서 이 GitHub 저장소를 Import
2. Framework Preset: **Vite** (자동 인식) · Build Command `npm run build` · Output `dist`
3. 환경변수는 `.env.production`에 공개용 값이 들어 있어 추가 설정이 필요 없습니다.
4. Deploy → 발급된 주소가 이벤트 URL, `주소/admin`이 관리자 페이지입니다.

## 메인 이미지 교체

`public/images/main-christmas.jpg` 파일을 넣고 커밋하면 메인 대표 이미지로 적용됩니다 (16:9, 가로 1600px 이상 권장). 파일이 없으면 트리 일러스트가 표시됩니다.

## 행사 운영 순서

1. `/admin` 로그인 → **참가자** 탭에서 명단 등록 (직접 입력 / 붙여넣기 / 엑셀·CSV 업로드). 동명이인은 ‘구분’ 칸으로 구별
2. **코드 명단 CSV**를 내려받아 참가자에게 개인 확인코드(6자리)를 개별 전달
3. **진행 현황** 탭 → **마니또 랜덤 배정** → 배정이 잠김 (명단 추가·삭제 불가)
4. 참가자는 `/` → 마니또 참여하기 → 이름 + 코드 입력 → START
5. 진행 현황 탭에서 실시간(5초) 진행률 확인, **배정 결과** 탭에서 전체 결과 확인·CSV 다운로드

### 초기화 (초기화·설정 탭, 확인 문구 `초기화` 입력 필요)

- **참가자 추첨 상태 초기화**: 배정은 유지, 모두 ‘미추첨’으로 (리허설 후 사용)
- **전체 배정 결과 초기화**: 배정 + 추첨 기록 삭제, 잠금 해제 → 재배정 가능
- **참가자 명단 초기화**: 전부 삭제

## 보안 설계

- 모든 테이블 RLS 적용 + anon/authenticated 권한 전부 회수 → 브라우저에서 테이블·RPC 직접 접근 불가 (테스트로 확인)
- 모든 데이터 접근은 Edge Function `manito`(service role, 서버 전용)를 통해서만 수행. 프런트엔드에는 공개 publishable 키만 포함
- 참가자 응답에는 본인의 마니또 이름만 포함 (다른 참가자 ID·배정 정보 없음). 동명이인일 때만 구분 라벨 포함
- 확인코드는 HMAC-SHA256 해시(조회용) + AES-GCM 암호문(관리자 표시용)으로 저장, 평문 저장 없음
- 이름별 10분 8회 / IP별 10분 40회 실패 시 일시 차단. 관리자 로그인도 동일하게 제한
- 관리자 비밀번호는 bcrypt, 세션 토큰은 SHA-256 해시로 저장 (12시간 만료)
- 배정은 서버에서 암호학적 난수 기반 무작위 Derangement 생성 → DB 함수에서 순열·자기배정 여부를 다시 검증 후 원자적으로 저장 및 잠금
- 결과 공개는 행 잠금으로 원자 처리. 같은 참가자의 동시·중복 요청도 동일 결과 반환, 공개 시각은 최초 1회만 기록

## 로컬 개발

```bash
npm install
npm run dev          # 개발 모드는 기기 내 미리보기(데모) 데이터로 동작. 관리자 admin / love2026
                     # 실서버로 개발하려면 .env.example을 .env.local로 복사해 값 입력
```

DB 스키마: `supabase/migrations/001_manito.sql` · Edge Function: `supabase/functions/manito/index.ts`
