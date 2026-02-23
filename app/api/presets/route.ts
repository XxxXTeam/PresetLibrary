/**
 * @module PresetsAPI
 * @description 提示词预设 CRUD API 路由
 * GET - 获取所有预设列表
 * POST - 创建新预设
 */
import { NextRequest, NextResponse } from "next/server";

import { queryD1, initDatabase, generateUid } from "@/lib/d1";
import type { Preset, PresetFormData, ApiResponse } from "@/types/preset";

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

/**
 * @function parsePresetRow
 * @description 将数据库行数据转换为 Preset 类型
 */
function parsePresetRow(row: PresetRow): Preset {
  return {
    id: row.id,
    uid: row.uid,
    name: row.name || "",
    keywords: JSON.parse(row.keywords || "[]"),
    need_image: row.need_image === 1,
    prompt: row.prompt,
    preview_images: JSON.parse(row.preview_images || "[]"),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/**
 * @function GET
 * @description 获取所有预设，支持通过关键词搜索
 */
export async function GET(request: NextRequest) {
  try {
    await initDatabase();

    const { searchParams } = new URL(request.url);
    const keyword = searchParams.get("keyword");

    let sql = "SELECT * FROM presets ORDER BY created_at DESC";
    const params: unknown[] = [];

    if (keyword) {
      sql =
        "SELECT * FROM presets WHERE name LIKE ?1 OR keywords LIKE ?1 OR prompt LIKE ?1 ORDER BY created_at DESC";
      params.push(`%${keyword}%`);
    }

    const result = await queryD1<PresetRow>(sql, params);
    const presets = result.results.map(parsePresetRow);

    return NextResponse.json<ApiResponse<Preset[]>>({
      success: true,
      data: presets,
    });
  } catch (error) {
    console.error("获取预设失败:", error);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        error: error instanceof Error ? error.message : "未知错误",
      },
      { status: 500 }
    );
  }
}

/**
 * @function POST
 * @description 创建新的提示词预设
 */
export async function POST(request: NextRequest) {
  try {
    await initDatabase();

    const body: PresetFormData = await request.json();

    if (!body.keywords || body.keywords.length === 0) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "关键词不能为空" },
        { status: 400 }
      );
    }

    if (!body.prompt || body.prompt.trim() === "") {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "提示词不能为空" },
        { status: 400 }
      );
    }

    const uid = generateUid();

    const sql = `
      INSERT INTO presets (uid, name, keywords, need_image, prompt, preview_images)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6)
    `;

    await queryD1(sql, [
      uid,
      (body.name || "").trim(),
      JSON.stringify(body.keywords),
      body.need_image ? 1 : 0,
      body.prompt.trim(),
      JSON.stringify(body.preview_images || []),
    ]);

    return NextResponse.json<ApiResponse<{ uid: string }>>({
      success: true,
      data: { uid },
    });
  } catch (error) {
    console.error("创建预设失败:", error);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        error: error instanceof Error ? error.message : "未知错误",
      },
      { status: 500 }
    );
  }
}
