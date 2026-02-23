/**
 * @module UploadAPI
 * @description 图片上传 API，接收 FormData 格式图片
 * 自动选择存储后端：
 *   - 有 R2_BUCKET 绑定 → 存入 Cloudflare R2
 *   - 有 PICUI_TOKEN 环境变量 → 上传到 picui.cn 图床
 * 客户端已通过 Canvas 缩放 + WebP 转换压缩（通常减少 70-90%）
 */
import { NextRequest, NextResponse } from "next/server";

import { getImageHost } from "@/lib/image-host";
import type { ApiResponse } from "@/types/preset";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const MAX_SIZE = 5 * 1024 * 1024;

/**
 * @function POST
 * @description 接收 FormData 图片文件，通过图床抽象层上传
 */
export const POST = async (request: NextRequest) => {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "未提供文件" },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: `不支持的文件类型: ${file.type}` },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "文件大小超过 5MB" },
        { status: 400 }
      );
    }

    const host = await getImageHost();
    const result = await host.upload(file);

    return NextResponse.json<ApiResponse<{ url: string }>>({
      success: true,
      data: { url: result.url },
    });
  } catch (error) {
    console.error("上传图片失败:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, error: error instanceof Error ? error.message : "上传失败" },
      { status: 500 }
    );
  }
};
