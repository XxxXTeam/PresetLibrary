/**
 * @module Storage
 * @description 抽象存储层，支持 D1（SQL）和 KV 两种后端
 * 通过环境变量 STORAGE_TYPE 切换：'d1'（默认）或 'kv'
 * D1 模式：使用 Cloudflare D1 SQL 数据库
 * KV 模式：使用 Cloudflare Workers KV，数据以 JSON 存储
 *
 * KV 存储结构:
 *   - presets:index -> string[]（uid 列表，按创建时间倒序）
 *   - presets:{uid} -> Preset JSON
 */
import { getCloudflareContext } from "@opennextjs/cloudflare";

import type { Preset } from "@/types/preset";

/**
 * @interface PresetStorage
 * @description 预设存储接口，D1 和 KV 各自实现
 */
export interface PresetStorage {
  init(): Promise<void>;
  listAll(keyword?: string): Promise<Preset[]>;
  getByUid(uid: string): Promise<Preset | null>;
  create(preset: Preset): Promise<void>;
  update(uid: string, data: Partial<Preset>): Promise<boolean>;
  remove(uid: string): Promise<Preset | null>;
}

/* ========== D1 实现 ========== */

interface PresetRow {
  id: number;
  uid: string;
  name: string;
  keywords: string;
  need_image: number;
  prompt: string;
  preview_images: string;
  created_at: string;
  updated_at: string;
}

const rowToPreset = (row: PresetRow): Preset => ({
  id: row.id,
  uid: row.uid,
  name: row.name || "",
  keywords: JSON.parse(row.keywords || "[]"),
  need_image: row.need_image === 1,
  prompt: row.prompt,
  preview_images: JSON.parse(row.preview_images || "[]"),
  created_at: row.created_at,
  updated_at: row.updated_at,
});

const createD1Storage = (db: D1Database): PresetStorage => ({
  async init() {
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
    } catch { /* 列已存在 */ }
  },

  async listAll(keyword?: string) {
    let sql = "SELECT * FROM presets ORDER BY created_at DESC";
    const params: unknown[] = [];

    if (keyword) {
      sql = "SELECT * FROM presets WHERE name LIKE ?1 OR keywords LIKE ?1 OR prompt LIKE ?1 ORDER BY created_at DESC";
      params.push(`%${keyword}%`);
    }

    const stmt = db.prepare(sql);
    const bound = params.length > 0 ? stmt.bind(...params) : stmt;
    const result = await bound.all<PresetRow>();

    return (result.results ?? []).map(rowToPreset);
  },

  async getByUid(uid: string) {
    const result = await db.prepare("SELECT * FROM presets WHERE uid = ?1").bind(uid).all<PresetRow>();
    if (!result.results || result.results.length === 0) return null;
    return rowToPreset(result.results[0]);
  },

  async create(preset: Preset) {
    await db.prepare(`
      INSERT INTO presets (uid, name, keywords, need_image, prompt, preview_images)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6)
    `).bind(
      preset.uid,
      preset.name || "",
      JSON.stringify(preset.keywords),
      preset.need_image ? 1 : 0,
      preset.prompt,
      JSON.stringify(preset.preview_images || []),
    ).run();
  },

  async update(uid: string, data: Partial<Preset>) {
    const fields: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (data.name !== undefined) { fields.push(`name = ?${idx}`); values.push(data.name); idx++; }
    if (data.keywords !== undefined) { fields.push(`keywords = ?${idx}`); values.push(JSON.stringify(data.keywords)); idx++; }
    if (data.need_image !== undefined) { fields.push(`need_image = ?${idx}`); values.push(data.need_image ? 1 : 0); idx++; }
    if (data.prompt !== undefined) { fields.push(`prompt = ?${idx}`); values.push(data.prompt); idx++; }
    if (data.preview_images !== undefined) { fields.push(`preview_images = ?${idx}`); values.push(JSON.stringify(data.preview_images)); idx++; }

    fields.push("updated_at = datetime('now')");

    const sql = `UPDATE presets SET ${fields.join(", ")} WHERE uid = ?${idx}`;
    values.push(uid);

    const result = await db.prepare(sql).bind(...values).run();
    return (result.meta?.changes ?? 0) > 0;
  },

  async remove(uid: string) {
    const preset = await this.getByUid(uid);
    if (!preset) return null;
    await db.prepare("DELETE FROM presets WHERE uid = ?1").bind(uid).run();
    return preset;
  },
});

/* ========== KV 实现 ========== */

const INDEX_KEY = "presets:index";
const presetKey = (uid: string) => `presets:${uid}`;

const createKVStorage = (kv: KVNamespace): PresetStorage => ({
  async init() { /* KV 无需初始化表结构 */ },

  async listAll(keyword?: string) {
    const indexJson = await kv.get(INDEX_KEY);
    const uids: string[] = indexJson ? JSON.parse(indexJson) : [];

    const presets: Preset[] = [];
    for (const uid of uids) {
      const json = await kv.get(presetKey(uid));
      if (json) {
        const p: Preset = JSON.parse(json);
        if (!keyword) {
          presets.push(p);
        } else {
          const kw = keyword.toLowerCase();
          const match = (p.name || "").toLowerCase().includes(kw)
            || p.keywords.some((k) => k.toLowerCase().includes(kw))
            || p.prompt.toLowerCase().includes(kw);
          if (match) presets.push(p);
        }
      }
    }

    return presets;
  },

  async getByUid(uid: string) {
    const json = await kv.get(presetKey(uid));
    return json ? JSON.parse(json) : null;
  },

  async create(preset: Preset) {
    const now = new Date().toISOString();
    const data = { ...preset, created_at: now, updated_at: now };
    await kv.put(presetKey(preset.uid), JSON.stringify(data));

    /* 更新索引 */
    const indexJson = await kv.get(INDEX_KEY);
    const uids: string[] = indexJson ? JSON.parse(indexJson) : [];
    uids.unshift(preset.uid);
    await kv.put(INDEX_KEY, JSON.stringify(uids));
  },

  async update(uid: string, data: Partial<Preset>) {
    const existing = await this.getByUid(uid);
    if (!existing) return false;

    const updated = { ...existing, ...data, updated_at: new Date().toISOString() };
    await kv.put(presetKey(uid), JSON.stringify(updated));
    return true;
  },

  async remove(uid: string) {
    const preset = await this.getByUid(uid);
    if (!preset) return null;

    await kv.delete(presetKey(uid));

    /* 更新索引 */
    const indexJson = await kv.get(INDEX_KEY);
    const uids: string[] = indexJson ? JSON.parse(indexJson) : [];
    const newUids = uids.filter((u) => u !== uid);
    await kv.put(INDEX_KEY, JSON.stringify(newUids));

    return preset;
  },
});

/* ========== 工厂函数 ========== */

/**
 * @function getStorage
 * @description 根据环境变量和绑定自动选择存储后端
 * 优先检查 KV 绑定，如果有 PRESET_KV 则使用 KV 模式
 * 否则使用 D1 模式
 */
export const getStorage = async (): Promise<PresetStorage> => {
  const { env } = await getCloudflareContext();
  const e = env as Record<string, unknown>;

  /* 优先检查是否有 KV 绑定 */
  if (e.PRESET_KV) {
    return createKVStorage(e.PRESET_KV as KVNamespace);
  }

  /* 默认使用 D1 */
  const db = e.DB as D1Database | undefined;
  if (!db) {
    throw new Error("未配置存储后端，请在 wrangler.toml 中绑定 D1 (DB) 或 KV (PRESET_KV)");
  }

  return createD1Storage(db);
};
