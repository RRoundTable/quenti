# MySQL → Turso 마이그레이션 계획 (Prisma 제거, libSQL 직접 사용)

## 개요
현재 MySQL과 Prisma를 사용하는 코드베이스를 Turso (libSQL)로 마이그레이션하고, Prisma를 완전히 제거하여 libSQL 클라이언트와 Drizzle ORM만 사용하도록 변경합니다.

**중요**: Prisma는 Turso의 `libsql://` 프로토콜을 직접 지원하지 않으므로, Prisma를 제거하고 libSQL 클라이언트를 직접 사용하는 것이 가장 확실한 방법입니다.

## 필수 환경변수

### 추가/변경 필요
- `DATABASE_URL`: Turso 데이터베이스 연결 URL
  - 형식: `libsql://[database-name]-[org-name].turso.io`
  - 또는 로컬 개발용: `file:./local.db` (로컬 SQLite 파일)
- `TURSO_AUTH_TOKEN`: Turso 인증 토큰
  - Turso 대시보드에서 생성한 데이터베이스 토큰
  - 로컬 개발 시에는 필요 없을 수 있음 (file: 프로토콜 사용 시)

### 제거/변경 가능
- `PLANETSCALE`: 더 이상 필요 없음 (Drizzle에서 제거)

## 마이그레이션 단계

### 1. Prisma를 마이그레이션 도구로만 사용 (스키마 생성 및 마이그레이션)

**목적**: Prisma는 런타임에서 제거하되, 스키마 정의와 마이그레이션 생성에는 사용합니다.

**파일**: `packages/prisma/schema.prisma`

- [x] `datasource db`의 `provider`를 `"mysql"`에서 `"sqlite"`로 변경
- [x] `relationMode = "prisma"`는 그대로 유지 (SQLite도 지원)
- [x] `url = env("DATABASE_URL")`은 그대로 유지

**SQLite 제약사항에 맞게 스키마 수정:**

- [x] **Json 타입을 String으로 변경** (7개 필드)
- [x] **Enum을 String으로 변경** (17개 enum)
- [x] **MySQL 특정 타입 어노테이션 제거** (@db.Text, @db.VarChar, @db.Char)
- [x] **Named foreign keys 제거** (map 속성)

**마이그레이션 생성:**

- [ ] Prisma 마이그레이션 생성 (스키마를 SQLite 형식으로 변환):
  ```bash
  bun prisma migrate dev --name init_turso_sqlite
  ```
- [ ] 생성된 마이그레이션 SQL 파일 확인 (`packages/prisma/migrations/`)
- [ ] 마이그레이션 SQL을 Turso에 직접 적용하거나, Drizzle 마이그레이션으로 변환

### 2. libSQL 클라이언트 및 Drizzle ORM 설정

**파일**: `packages/drizzle/index.ts`

- [x] `@planetscale/database` 패키지 제거
- [x] `drizzle-orm/planetscale-serverless` 제거
- [x] `@libsql/client` 패키지 설치
- [x] `drizzle-orm/libsql` 사용으로 변경
- [x] Turso 연결 설정 완료

**파일**: `packages/drizzle/schema.ts`

- [x] `drizzle-orm/mysql-core`에서 import 제거
- [x] `drizzle-orm/sqlite-core`에서 import로 변경
- [x] `mysqlTable` → `sqliteTable`로 변경
- [x] `mysqlEnum` → `text` with enum option으로 변경

### 3. Prisma 런타임 제거 및 libSQL 클라이언트로 대체

**파일**: `packages/prisma/index.ts` → `packages/db/index.ts` (새 파일 생성)

- [ ] Prisma Client 제거
- [ ] libSQL 클라이언트 직접 사용:
  ```typescript
  import { createClient } from "@libsql/client";
  import { env } from "@quenti/env/server";

  declare global {
    var db: ReturnType<typeof createClient> | undefined;
  }

  export const db =
    global.db ||
    createClient({
      url: env.DATABASE_URL,
      authToken: env.TURSO_AUTH_TOKEN,
    });

  if (env.NODE_ENV !== "production") {
    global.db = db;
  }

  export default db;
  ```

**또는 Drizzle만 사용:**

- [ ] `packages/db/index.ts` 생성:
  ```typescript
  export { db } from "@quenti/drizzle";
  export * from "@quenti/drizzle";
  ```

### 4. NextAuth Adapter 커스텀 구현

**문제**: NextAuth는 PrismaAdapter를 사용 중이므로, libSQL 클라이언트를 사용하는 커스텀 어댑터가 필요합니다.

**파일**: `packages/auth/libsql-adapter.ts` (새 파일 생성)

- [ ] NextAuth Adapter 인터페이스 구현:
  ```typescript
  import type { Adapter } from "next-auth/adapters";
  import { db } from "@quenti/db";
  import { users, accounts, sessions, verificationTokens } from "@quenti/drizzle/schema";
  import { eq, and } from "drizzle-orm";

  export function LibSQLAdapter(): Adapter {
    return {
      async createUser(data) {
        // libSQL 클라이언트로 사용자 생성
        const result = await db.execute({
          sql: "INSERT INTO User (...) VALUES (...)",
          args: [...],
        });
        // ...
      },
      async getUser(id) {
        // libSQL 클라이언트로 사용자 조회
      },
      async getUserByEmail(email) {
        // ...
      },
      async getUserByAccount({ providerAccountId, provider }) {
        // ...
      },
      async updateUser(user) {
        // ...
      },
      async linkAccount(account) {
        // ...
      },
      async createSession({ sessionToken, userId, expires }) {
        // ...
      },
      async getSessionAndUser(sessionToken) {
        // ...
      },
      async updateSession({ sessionToken }) {
        // ...
      },
      async deleteSession(sessionToken) {
        // ...
      },
      async createVerificationToken({ identifier, expires, token }) {
        // ...
      },
      async useVerificationToken({ identifier, token }) {
        // ...
      },
    };
  }
  ```

**또는 Drizzle ORM 사용:**

- [ ] Drizzle을 사용한 어댑터 구현:
  ```typescript
  import { db } from "@quenti/drizzle";
  import { users, accounts, sessions, verificationTokens } from "@quenti/drizzle/schema";
  import { eq, and } from "drizzle-orm";

  export function DrizzleAdapter(): Adapter {
    return {
      async createUser(data) {
        const [user] = await db.insert(users).values(data).returning();
        return user;
      },
      async getUser(id) {
        const [user] = await db.select().from(users).where(eq(users.id, id));
        return user || null;
      },
      // ... 나머지 메서드 구현
    };
  }
  ```

**파일**: `packages/auth/next-auth-options.ts`

- [ ] `CustomPrismaAdapter` 제거
- [ ] `LibSQLAdapter` 또는 `DrizzleAdapter` 사용:
  ```typescript
  import { LibSQLAdapter } from "./libsql-adapter";
  // 또는
  import { DrizzleAdapter } from "./drizzle-adapter";

  export const authOptions: NextAuthOptions = {
    adapter: LibSQLAdapter(), // 또는 DrizzleAdapter()
    // ...
  };
  ```

**파일**: `packages/auth/prisma-adapter.ts`

- [ ] 파일 삭제 또는 주석 처리
- [ ] `CustomPrismaAdapter` 함수를 libSQL 어댑터로 대체

### 5. 모든 Prisma 쿼리를 libSQL/Drizzle로 변경

**영향받는 파일**: 약 158개 파일 (378곳에서 Prisma 사용)

**변경 전략:**

1. **Drizzle ORM 사용 (권장)**:
   - Prisma 쿼리를 Drizzle 쿼리로 변환
   - 타입 안정성 유지
   - 예: `prisma.user.findUnique()` → `db.select().from(users).where(eq(users.id, id))`

2. **Raw SQL 사용**:
   - 복잡한 쿼리나 성능이 중요한 경우
   - 예: `prisma.$queryRaw` → `db.execute({ sql: "...", args: [...] })`

**주요 변경 패턴:**

- [ ] `prisma.user.findUnique()` → Drizzle `select().from(users).where()`
- [ ] `prisma.user.findMany()` → Drizzle `select().from(users)`
- [ ] `prisma.user.create()` → Drizzle `insert(users).values()`
- [ ] `prisma.user.update()` → Drizzle `update(users).set().where()`
- [ ] `prisma.user.delete()` → Drizzle `delete(users).where()`
- [ ] `prisma.$transaction()` → `db.transaction()` 또는 `db.batch()`
- [ ] `prisma.$executeRaw` → `db.execute()`
- [ ] `prisma.$queryRaw` → `db.execute()` (SELECT 쿼리)

**파일별 변경 작업:**

- [ ] `packages/trpc/server/trpc.ts` - Prisma → libSQL/Drizzle
- [ ] `packages/auth/next-auth-options.ts` - Prisma → libSQL/Drizzle
- [ ] `packages/trpc/server/routers/**/*.ts` - 모든 라우터 파일 변경 (약 150개 파일)
- [ ] `packages/payments/**/*.ts` - 결제 관련 파일
- [ ] `packages/inngest/functions/**/*.ts` - Inngest 함수들
- [ ] `packages/enterprise/**/*.ts` - 엔터프라이즈 기능들

**변경 예시:**

```typescript
// Before (Prisma)
const user = await prisma.user.findUnique({
  where: { id: userId },
  include: { organization: true },
});

// After (Drizzle)
const [user] = await db
  .select()
  .from(users)
  .leftJoin(organizations, eq(users.organizationId, organizations.id))
  .where(eq(users.id, userId));
```

### 6. Raw SQL 쿼리 수정 (MySQL → SQLite 문법)

**영향받는 파일들:**

- [x] `packages/trpc/server/routers/terms/mutations/update.ts`
- [x] `packages/trpc/server/routers/collab/submit.handler.ts`
- [x] `packages/trpc/server/routers/classes/get.handler.ts`
- [x] `packages/trpc/server/routers/terms/mutations/reorder.ts`
- [x] `packages/trpc/server/routers/container/set-shuffle-learn.handler.ts`
- [x] `packages/trpc/server/routers/collab/common/submission.ts`
- [x] `packages/trpc/server/trpc.ts`

**주요 변경사항:**
- `ON DUPLICATE KEY UPDATE` → `INSERT ... ON CONFLICT(column) DO UPDATE SET ...`
- `NOW()` → `datetime('now')`
- MySQL 특정 함수들을 SQLite 호환 함수로 변경

### 7. 타입 정의 생성

**문제**: Prisma Client가 생성하던 타입 정의가 필요합니다.

**해결 방법:**

1. **Drizzle Kit으로 타입 생성**:
   ```bash
   bun drizzle-kit generate
   ```

2. **수동 타입 정의**:
   - Drizzle 스키마에서 타입 추출
   - `packages/drizzle/types.ts` 생성

3. **Zod 스키마 사용**:
   - Drizzle 스키마와 Zod 스키마를 함께 사용
   - 런타임 검증 및 타입 추론

**파일**: `packages/types/db.ts` (새 파일 생성)

- [ ] Drizzle 스키마에서 타입 추출:
  ```typescript
  import type { InferSelectModel, InferInsertModel } from "drizzle-orm";
  import * as schema from "@quenti/drizzle/schema";

  export type User = InferSelectModel<typeof schema.users>;
  export type UserInsert = InferInsertModel<typeof schema.users>;
  // ... 모든 모델에 대해 반복
  ```

### 8. 환경변수 설정 변경

**파일**: `packages/env/server/server.mjs`

- [x] `PLANETSCALE` 환경변수 스키마 제거
- [x] `TURSO_AUTH_TOKEN` 환경변수 스키마 추가
- [ ] `DATABASE_URL` 검증은 그대로 유지 (URL 형식)

### 9. 의존성 패키지 변경

**파일**: `packages/prisma/package.json`

- [ ] `@prisma/client` 제거 (런타임 의존성)
- [ ] `prisma` 유지 (마이그레이션 도구로만 사용)
- [ ] `zod-prisma` 제거 (Prisma Client 없이 사용 불가)

**파일**: `packages/drizzle/package.json`

- [x] `@planetscale/database` 제거
- [x] `@libsql/client` 추가
- [ ] `drizzle-kit` 추가 (마이그레이션 도구):
  ```json
  {
    "devDependencies": {
      "drizzle-kit": "^0.20.0"
    }
  }
  ```

**파일**: `packages/auth/package.json`

- [ ] `@next-auth/prisma-adapter` 제거
- [ ] `@quenti/prisma` 의존성 제거 (또는 devDependency로 변경)

**루트 `package.json`**

- [ ] Prisma 관련 스크립트 확인 및 업데이트:
  ```json
  {
    "scripts": {
      "db:migrate": "bunx drizzle-kit migrate",
      "db:generate": "bunx drizzle-kit generate",
      "db:push": "bunx drizzle-kit push",
      "db:studio": "bunx drizzle-kit studio"
    }
  }
  ```

### 10. 마이그레이션 도구 변경 (Prisma → Drizzle Kit)

**파일**: `drizzle.config.ts` (새 파일 생성)

- [ ] Drizzle Kit 설정:
  ```typescript
  import type { Config } from "drizzle-kit";
  import { env } from "./packages/env/server/server.mjs";

  export default {
    schema: "./packages/drizzle/schema.ts",
    out: "./packages/drizzle/migrations",
    driver: "turso",
    dbCredentials: {
      url: env.DATABASE_URL,
      authToken: env.TURSO_AUTH_TOKEN,
    },
  } satisfies Config;
  ```

**마이그레이션 생성:**

- [ ] 기존 Prisma 마이그레이션을 Drizzle 마이그레이션으로 변환:
  ```bash
  # Prisma 마이그레이션 SQL 추출
  bun prisma migrate diff --from-schema-datamodel packages/prisma/schema.prisma --to-schema-datasource packages/prisma/schema.prisma --script > migration.sql

  # Drizzle 마이그레이션으로 변환 (수동 또는 스크립트)
  ```

- [ ] 또는 Drizzle Kit으로 새 마이그레이션 생성:
  ```bash
  bun drizzle-kit generate
  bun drizzle-kit migrate
  ```

### 11. 데이터 마이그레이션 (기존 데이터 이전)

- [ ] 기존 MySQL 데이터베이스에서 데이터 백업
- [ ] 데이터 마이그레이션 스크립트 작성:
  - MySQL에서 데이터 추출
  - Turso 형식에 맞게 변환 (Json → String, Enum → String)
  - Turso에 데이터 삽입 (libSQL 클라이언트 사용)
- [ ] 데이터 검증 및 테스트

**데이터 변환 작업:**

- [ ] Json 필드 변환 (7개 필드)
- [ ] Enum 값 변환 (17개 enum)

### 12. 개발 환경 정리

**파일**: `docker-compose.mysql.yml`

- [ ] 로컬 개발에서 더 이상 MySQL이 필요하지 않으면 파일 제거 또는 주석 처리
- [ ] README.md에서 MySQL 관련 설정 제거

**파일**: `packages/prisma/`

- [ ] `packages/prisma/index.ts` 제거 또는 주석 처리
- [ ] `packages/prisma/client/` 디렉토리 제거 (Prisma Client 생성물)
- [ ] `packages/prisma/schema.prisma`는 유지 (마이그레이션 참조용)

### 13. 테스트 및 검증

- [ ] 모든 데이터베이스 쿼리 테스트 (Drizzle)
- [ ] NextAuth 세션 관리 테스트
- [ ] 관계(relations) 동작 확인
- [ ] 트랜잭션 동작 확인
- [ ] 인덱스 및 성능 확인
- [ ] Raw SQL 쿼리 테스트 (7곳)

## 주의사항

### Prisma 제거로 인한 영향

1. **타입 안정성**:
   - Prisma Client의 자동 타입 생성 기능 손실
   - Drizzle의 타입 추론으로 대체 가능하지만, 수동 작업 필요

2. **쿼리 빌더**:
   - Prisma의 직관적인 쿼리 API 손실
   - Drizzle의 SQL-like 쿼리로 대체 (학습 곡선 존재)

3. **마이그레이션**:
   - Prisma Migrate 대신 Drizzle Kit 사용
   - 마이그레이션 파일 형식 변경

4. **NextAuth 통합**:
   - PrismaAdapter 사용 불가
   - 커스텀 어댑터 구현 필요

### SQLite/Turso 제약사항 및 해결방법

1. **Json 타입 미지원**: 
   - 해결: String으로 변경 후 JSON.stringify/parse 사용
   - 영향: 저장/읽기 시 직렬화/역직렬화 오버헤드 발생 (미미함)

2. **Enum 미지원**: 
   - 해결: String으로 변경
   - 영향: 타입 안정성은 TypeScript로 보완 가능

3. **트랜잭션**: 
   - Turso는 분산 데이터베이스이므로 트랜잭션 동작이 다를 수 있음
   - libSQL 클라이언트의 `transaction()` 메서드 사용

4. **Raw SQL 문법 차이**: 
   - MySQL 문법을 SQLite 문법으로 변경
   - 7곳 수정 완료

### 마이그레이션 전략

1. **단계적 마이그레이션**:
   - 먼저 Drizzle 스키마 완성
   - NextAuth 어댑터 구현
   - 주요 라우터부터 순차적으로 변경
   - 테스트하면서 점진적으로 확장

2. **스테이징 환경에서 먼저 테스트**
3. **데이터 백업 필수**
4. **롤백 계획 수립**

## 체크리스트 요약

### 필수 작업

#### 1단계: 스키마 및 도구 준비
- [x] Prisma schema.prisma provider 변경 (mysql → sqlite)
- [x] Json 타입을 String으로 변경 (7개 필드)
- [x] Enum을 String으로 변경 (17개 enum)
- [x] MySQL 특정 타입 어노테이션 제거
- [x] Named foreign keys 제거
- [x] Drizzle schema.ts 변경 (mysql → sqlite)
- [x] Drizzle index.ts 연결 로직 변경
- [x] Raw SQL 쿼리 수정 (7곳: MySQL → SQLite 문법)

#### 2단계: 런타임 Prisma 제거
- [ ] libSQL 클라이언트 직접 사용 설정
- [ ] NextAuth 커스텀 어댑터 구현 (libSQL/Drizzle)
- [ ] Prisma Client 의존성 제거
- [ ] `packages/prisma/index.ts` 제거 또는 대체

#### 3단계: 쿼리 마이그레이션
- [ ] 모든 Prisma 쿼리를 Drizzle/Raw SQL로 변경 (약 158개 파일)
- [ ] 타입 정의 생성 (Drizzle에서 추출)
- [ ] 트랜잭션 로직 변경

#### 4단계: 마이그레이션 도구 변경
- [ ] Drizzle Kit 설정
- [ ] Prisma 마이그레이션을 Drizzle 마이그레이션으로 변환
- [ ] 마이그레이션 스크립트 업데이트

#### 5단계: 테스트 및 검증
- [ ] 모든 데이터베이스 쿼리 테스트
- [ ] NextAuth 세션 관리 테스트
- [ ] 데이터 마이그레이션 (Json/Enum 변환 포함)
- [ ] 성능 테스트

### 선택 작업
- [ ] 개발 환경 정리 (docker-compose.mysql.yml)
- [ ] 문서 업데이트
- [ ] Prisma 스키마 파일 유지 여부 결정 (참조용)

## 예상 작업량

- **스키마 변경**: 완료 ✅
- **NextAuth 어댑터 구현**: 1-2일
- **Prisma 쿼리 → Drizzle 변환**: 5-10일 (158개 파일)
- **테스트 및 버그 수정**: 3-5일
- **총 예상 기간**: 2-3주

## 참고 자료

- [Drizzle ORM 문서](https://orm.drizzle.team/)
- [libSQL 클라이언트 문서](https://docs.turso.tech/sdk/ts)
- [NextAuth Adapter 문서](https://next-auth.js.org/tutorials/creating-a-database-adapter)
- [Turso 문서](https://docs.turso.tech/)
