import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * データベースマイグレーションを実行
 * 事前にdataDirectoryService.initialize()と環境変数設定が実行されている必要があります
 */
export async function setupElectronDatabase() {
  // データベースマイグレーションを実行（新規作成時も更新時も）
  console.log('Running database migrations...');
  try {
    await runMigrations();
    console.log('Database migrations completed successfully');
  } catch (error) {
    console.error('Database migration failed:', error);
    // マイグレーション失敗時は致命的エラーとして扱う
    const errorMessage = error instanceof Error ? error.message : String(error);
    throw new Error(`Database migration failed: ${errorMessage}`);
  }
}

/**
 * プロジェクトルートディレクトリとスキーマパスを取得
 */
function getProjectPaths() {
  const isPackaged = process.env.NODE_ENV !== 'development' && process.resourcesPath;
  const projectRoot = isPackaged
    ? path.resolve(process.resourcesPath, 'app.asar.unpacked')
    : path.resolve(__dirname, '../../..');

  const schemaPath = path.join(projectRoot, 'prisma/schema.prisma');

  console.log(`Project root directory: ${projectRoot}`);
  console.log(`Schema path: ${schemaPath}`);

  return { projectRoot, schemaPath };
}

/**
 * SQLクエリを複数のステートメントに分割して実行
 */
async function executeSqlStatements(sql, prisma) {
  const statements = sql.split(';').map((s) => s.trim()).filter((s) => s !== '');
  for (const statement of statements) {
    try {
      await prisma.$executeRawUnsafe(statement);
    } catch (error) {
      // テーブルが既に存在する場合などは無視
      if (error && typeof error === 'object' && 'code' in error && error.code === 'P2010') {
        const errorMessage = 'meta' in error && error.meta && typeof error.meta === 'object' && 'message' in error.meta
          ? String(error.meta.message)
          : '';
        if (errorMessage.includes('already exists')) {
          console.log(`Skipping SQL (already exists): ${statement.substring(0, 50)}...`);
          continue;
        }
      }
      // その他のエラーは再スロー
      throw error;
    }
  }
}

/**
 * マイグレーションファイルを読み込んでマイグレーション配列を生成
 */
async function loadMigrations(projectRoot) {
  const migrationsDir = path.join(projectRoot, 'prisma/migrations');
  const migrations = [];

  try {
    const migrationDirs = await fs.readdir(migrationsDir);

    for (const dirName of migrationDirs.sort()) {
      const migrationPath = path.join(migrationsDir, dirName, 'migration.sql');

      try {
        const sql = await fs.readFile(migrationPath, 'utf-8');
        migrations.push({
          id: dirName,
          sql: sql,
        });
        console.log(`Loaded migration: ${dirName}`);
      } catch {
        console.log(`Skipping migration directory without migration.sql: ${dirName}`);
      }
    }
  } catch {
    console.log('No migrations directory found, skipping migration loading');
  }

  return migrations;
}

/**
 * 軽量なマイグレーション実行
 * SQLベースで複雑なPrisma Migrateを回避
 */
async function runMigrations() {
  let prisma = null;

  try {
    const { projectRoot } = getProjectPaths();

    // Prismaクライアントの初期化
    prisma = new PrismaClient();

    console.log('Starting lightweight migration process...');

    // 軽量なマイグレーション履歴テーブルの作成
    await prisma.$executeRaw`CREATE TABLE IF NOT EXISTS _migrations(
      id TEXT PRIMARY KEY NOT NULL
    )`;

    // 既存のPrismaマイグレーション履歴から移行（初回のみ）
    try {
      const prismaMigrations = await prisma.$queryRaw`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY migration_name`;
      if (Array.isArray(prismaMigrations) && prismaMigrations.length > 0) {
        console.log('Migrating from existing Prisma migration history...');
        for (const migration of prismaMigrations) {
          const migrationId = migration.migration_name;
          if (migrationId) {
            try {
              await prisma.$executeRaw`INSERT OR IGNORE INTO _migrations(id) VALUES (${migrationId})`;
              console.log(`Migrated history: ${migrationId}`);
            } catch {
              // Already exists, ignore
            }
          }
        }
      }
    } catch {
      // _prisma_migrations table doesn't exist, which is fine
      console.log('No existing Prisma migration history found');
    }

    // 既に適用されたマイグレーションを取得
    const appliedMigrations = await prisma.$queryRaw`SELECT id FROM _migrations ORDER BY id`;
    const appliedIds = new Set(
      Array.isArray(appliedMigrations) ? appliedMigrations.map((row) => row.id) : [],
    );

    console.log(`Found ${appliedIds.size} applied migrations:`, Array.from(appliedIds));

    // マイグレーションファイルを読み込み
    const migrations = await loadMigrations(projectRoot);

    let appliedCount = 0;

    // 新しいマイグレーションを適用
    for (const { id, sql } of migrations) {
      if (appliedIds.has(id)) {
        console.log(`Migration already applied: ${id}`);
        continue;
      }

      console.log(`Applying migration: ${id}`);

      // SQLを実行
      await executeSqlStatements(sql, prisma);

      // マイグレーション履歴に記録
      await prisma.$executeRaw`INSERT INTO _migrations(id) VALUES (${id})`;

      console.log(`Applied migration: ${id}`);
      appliedCount++;
    }

    if (appliedCount === 0) {
      console.log('No pending migrations to apply.');
    } else {
      console.log(`Applied ${appliedCount} migration(s) successfully.`);
    }

    return migrations.map((m) => m.id).slice(-appliedCount);
  } catch (error) {
    console.error('Lightweight migration failed:', error);
    throw error;
  } finally {
    // Prismaクライアントの接続を閉じる
    if (prisma) {
      try {
        await prisma.$disconnect();
      } catch (error) {
        console.error('Error disconnecting Prisma client:', error);
      }
    }
  }
}
