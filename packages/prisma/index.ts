import { PrismaClient } from "@prisma/client";

import { env } from "@quenti/env/server";

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

// Prisma 5.4.2+는 Turso를 지원하지만, SQLite provider는 file: 프로토콜만 허용합니다.
// Turso의 libsql:// URL을 사용하려면 Prisma Client 초기화 시
// datasources 옵션으로 URL을 설정해야 합니다.
// 하지만 Prisma는 스키마 검증 시 file: 프로토콜을 요구하므로,
// 실제로는 Prisma가 Turso를 직접 지원하지 않습니다.
//
// 해결 방법:
// 1. Prisma는 마이그레이션 도구로만 사용
// 2. 런타임에서는 libSQL 클라이언트를 직접 사용
// 3. 또는 Prisma를 완전히 제거하고 libSQL 클라이언트만 사용
//
// 현재는 Prisma Client를 사용하되, Turso URL인 경우
// Prisma가 작동하지 않을 수 있습니다.

export const prisma =
  global.prisma ||
  new PrismaClient({
    datasources: {
      db: {
        // Prisma SQLite provider는 file: 프로토콜만 지원하므로,
        // Turso의 libsql:// URL을 직접 사용할 수 없습니다.
        // 런타임에서 URL을 조정하거나, Prisma를 사용하지 않아야 합니다.
        url: env.DATABASE_URL.startsWith("libsql://")
          ? // Turso URL인 경우, Prisma는 작동하지 않으므로
            // 개발 환경에서는 로컬 파일 사용
            env.NODE_ENV === "development"
            ? "file:./local.db"
            : // 프로덕션에서는 Prisma를 사용할 수 없으므로 에러 발생
              (() => {
                throw new Error(
                  "Prisma SQLite provider does not support libsql:// protocol. " +
                    "Please use libSQL client directly or use file: protocol for local development."
                );
              })()
          : // file: 프로토콜이거나 기타 경우 (MySQL 등)
            env.DATABASE_URL,
      },
    },
    log:
      env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (env.NODE_ENV !== "production") {
  global.prisma = prisma;
}

export default prisma;
