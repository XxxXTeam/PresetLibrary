/**
 * @module ExportRoute
 * @description /export 路由，直接返回所有预设的 JSON 数组
 * 不包装在 {success, data} 中，直接返回原始数组格式
 */
import { NextResponse } from "next/server";

import { queryD1, initDatabase } from "@/lib/d1";
import type { PresetExportItem } from "@/types/preset";

interface PresetRow {
  uid: string;
  name: string;
  keywords: string;
  need_image: number;
  prompt: string;
}

/**
 * @function GET
 * @description 直接返回预设 JSON 数组，格式: [{ keywords, needImage, prompt, uid }, ...]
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

    return NextResponse.json(exportData);
  } catch (error) {
    console.error("导出预设失败:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "导出失败" },
      { status: 500 }
    );
  }
}
