# 해브잇 (Haveit)

집에 있는 물건의 소비기한을 알려주고, 있는 걸 또 사지 않게 도와주는 앱이에요.
휴대폰 홈 화면에 추가해서 앱처럼 쓰는 웹앱(PWA)이에요.

## 들어 있는 것

| 파일 | 하는 일 |
|---|---|
| `index.html`, `app.js` | 앱 화면 |
| `store.js` | 저장, 가족과 실시간 공유, 사진 읽기 요청 |
| `config.js` | 서버 주소 (Supabase URL과 anon 키만) |
| `sw.js`, `manifest.webmanifest`, `icons/` | 홈 화면 설치와 인터넷 없이 열기 |
| `supabase/schema.sql` | 데이터베이스 (한 번 붙여넣고 실행) |
| `supabase/functions/ask/index.ts` | 사진을 Claude에게 보내 읽는 서버 함수 |

`config.js`가 비어 있으면 서버 없이 이 휴대폰에만 저장하는 시험판으로 동작해요.

## 서버 연결하기 (한 번만)

### 1. Supabase 프로젝트
1. supabase.com 에서 새 프로젝트를 만들어요 (지역: Northeast Asia (Seoul)).
2. **SQL Editor** → `supabase/schema.sql` 내용을 전부 붙여넣고 **Run**.
3. **Authentication → Sign In / Providers** → **Allow anonymous sign-ins** 켜기.
4. **Project Settings → API**에서 `Project URL`과 `anon public` 키를 `config.js`에 넣어요.
   이 두 값은 공개돼도 괜찮아요. `service_role` 키는 절대 넣지 마세요.

### 2. 사진 읽기 함수
1. console.anthropic.com 에서 API 키를 만들어요.
2. Supabase **Edge Functions → Secrets**에 `ANTHROPIC_API_KEY`라는 이름으로 키를 넣어요.
   (키는 여기에만 넣어요. 채팅이나 코드에 붙여넣지 마세요.)
3. **Edge Functions → Deploy a new function → Via Editor**, 이름 `ask`, 내용은
   `supabase/functions/ask/index.ts`를 붙여넣고 Deploy.

사진 읽기는 한 사람당 하루 40번으로 막아 두었어요(`schema.sql`의 `use_ai`에서 바꿀 수 있어요).

### 3. 인터넷에 올리기
GitHub 저장소의 **Settings → Pages**에서 `main` 브랜치, `/ (root)`로 켜면
`https://<아이디>.github.io/<저장소>/` 주소가 생겨요. 이 주소를 가족에게 보내면 돼요.

## 가족과 함께 쓰기
더보기 → **가족과 함께 쓰기** → **초대 링크 보내기**. 링크를 연 사람은 같은 물건, 장보기,
아낀 돈을 실시간으로 함께 봐요. 코드를 모르는 사람은 볼 수 없어요.
새 휴대폰으로 바꿀 때도 이 코드를 넣으면 기록을 그대로 볼 수 있어요.

## 아직 없는 것 (다음 단계)
- 휴대폰 알림(푸시): 지금은 앱을 열면 홈 맨 위에 보여줘요.
- 앱스토어/플레이스토어 출시
