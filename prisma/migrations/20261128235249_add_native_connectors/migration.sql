-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SocialAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "platform" TEXT NOT NULL,
    "authMode" TEXT NOT NULL DEFAULT 'WEBHOOK',
    "name" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "externalAccountId" TEXT,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "tokenExpiresAt" DATETIME,
    "configJson" TEXT,
    "webhookUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_SocialAccount" ("accessToken", "createdAt", "handle", "id", "isActive", "name", "platform", "webhookUrl") SELECT "accessToken", "createdAt", "handle", "id", "isActive", "name", "platform", "webhookUrl" FROM "SocialAccount";
DROP TABLE "SocialAccount";
ALTER TABLE "new_SocialAccount" RENAME TO "SocialAccount";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
