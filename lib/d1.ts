/**
 * @module D1Client
 * @description Cloudflare D1 数据库客户端
 * 通过 @opennextjs/cloudflare 的 getCloudflareContext 获取绑定
 */
import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * @function getDB
 * @description 获取 D1 数据库绑定实例
 */
async function getDB(): Promise<D1Database> {
  const { env } = await getCloudflareContext();
  const db = (env as Record<string, unknown>).DB as D1Database | undefined;

  if (!db) {
    throw new Error("D1 数据库绑定未配置，请检查 wrangler.toml 中的 [[d1_databases]] 配置");
  }

  return db;
}

/**
 * @interface D1QueryResult
 * @description D1 查询结果，与之前的接口保持一致方便上层代码使用
 */
interface D1QueryResult<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: {
    changed_db: boolean;
    changes: number;
    duration: number;
    last_row_id: number;
    rows_read: number;
    rows_written: number;
    size_after: number;
  };
}

/**
 * @function queryD1
 * @description 执行 D1 SQL 查询（使用绑定方式）
 * @param sql - SQL 语句
 * @param params - 参数化查询的参数列表
 * @returns 查询结果
 */
export async function queryD1<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<D1QueryResult<T>> {
  const db = await getDB();

  const stmt = db.prepare(sql);
  const bound = params.length > 0 ? stmt.bind(...params) : stmt;

  const result = await bound.all<T>();

  return {
    results: result.results ?? [],
    success: result.success,
    meta: {
      changed_db: result.meta?.changed_db ?? false,
      changes: result.meta?.changes ?? 0,
      duration: result.meta?.duration ?? 0,
      last_row_id: result.meta?.last_row_id ?? 0,
      rows_read: result.meta?.rows_read ?? 0,
      rows_written: result.meta?.rows_written ?? 0,
      size_after: result.meta?.size_after ?? 0,
    },
  };
}

/**
 * @function initDatabase
 * @description 初始化数据库表结构，如果表不存在则创建
 */
export async function initDatabase(): Promise<void> {
  const db = await getDB();

  await db.prepare(`
    CREATE TABLE IF NOT EXISTS presets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      keywords TEXT NOT NULL DEFAULT '[]',
      need_image INTEGER NOT NULL DEFAULT 1,
      prompt TEXT NOT NULL DEFAULT '',
      preview_images TEXT NOT NULL DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `).run();
  try {
    await db.prepare("ALTER TABLE presets ADD COLUMN name TEXT NOT NULL DEFAULT ''").run();
  } catch {
    /* 列已存在则忽略 */
  }
}

/**
 * @function generateUid
 * @description 生成唯一的预设 ID，格式: preset_ + 随机十六进制字符串
 */
export function generateUid(): string {
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(6)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `preset_${hex}`;
}
