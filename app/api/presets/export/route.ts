/**
 * @module PresetsExportAPI
 * @description 导出所有预设为 JSON 格式，与截图中的格式一致
 * 返回格式: [{ keywords, needImage, prompt, uid }, ...]
 */
import { NextResponse } from "next/server";

import { queryD1, initDatabase } from "@/lib/d1";
import type { PresetExportItem, ApiResponse } from "@/types/preset";

interface PresetRow {
  uid: string;
  name: string;
  keywords: string;
  need_image: number;
  prompt: string;
}

/**
 * @function GET
 * @description 获取所有预设的 JSON 导出数据
 */
export async function GET() {
  try {
    await initDatabase();

    const result = await queryD1<PresetRow>(
      "SELECT uid, name, keywords, need_image, prompt FROM presets ORDER BY created_at DESC"
    );

    const exportData: PresetExportItem[] = result.results.map((row) => ({
      name: row.name || "",
      keywords: JSON.parse(row.keywords || "[]"),
      needImage: row.need_image === 1,
      prompt: row.prompt,
      uid: row.uid,
    }));

    return NextResponse.json<ApiResponse<PresetExportItem[]>>({
      success: true,
      data: exportData,
    });
  } catch (error) {
    console.error("导出预设失败:", error);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        error: error instanceof Error ? error.message : "未知错误",
      },
      { status: 500 }
    );
  }
}
