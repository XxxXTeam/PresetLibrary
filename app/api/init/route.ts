/**
 * @module InitAPI
 * @description 数据库初始化 API，用于创建表结构
 */
import { NextResponse } from "next/server";

import { initDatabase } from "@/lib/d1";
import type { ApiResponse } from "@/types/preset";

/**
 * @function POST
 * @description 初始化数据库表结构
 */
export async function POST() {
  try {
    await initDatabase();
    return NextResponse.json<ApiResponse>({
      success: true,
    });
  } catch (error) {
    console.error("初始化数据库失败:", error);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        error: error instanceof Error ? error.message : "未知错误",
      },
      { status: 500 }
    );
  }
}
