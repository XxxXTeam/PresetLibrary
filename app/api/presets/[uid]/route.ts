/**
 * @module PresetDetailAPI
 * @description 单个提示词预设的操作 API
 * GET - 获取单个预设详情
 * PUT - 更新预设
 * DELETE - 删除预设（需要密码鉴权）
 */
import { NextRequest, NextResponse } from "next/server";

import { queryD1, initDatabase } from "@/lib/d1";
import { getImageHost } from "@/lib/image-host";
import type { Preset, PresetFormData, ApiResponse } from "@/types/preset";

/**
 * @description 删除图片文件（R2 或外部图床）
 * 仅处理本站 R2 图片（/api/img/ 开头），外部 URL 跳过
 */
const deleteImages = async (imageUrls: string[]) => {
  try {
    const host = await getImageHost();
    for (const url of imageUrls) {
      await host.delete(url);
    }
  } catch (err) {
    console.error("删除图片失败:", err);
  }
};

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
 * @description 根据 UID 获取单个预设
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ uid: string }> }
) {
  try {
    await initDatabase();
    const { uid } = await params;

    const result = await queryD1<PresetRow>(
      "SELECT * FROM presets WHERE uid = ?1",
      [uid]
    );

    if (result.results.length === 0) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "预设不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json<ApiResponse<Preset>>({
      success: true,
      data: parsePresetRow(result.results[0]),
    });
  } catch (error) {
    console.error("获取预设详情失败:", error);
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
 * @function PUT
 * @description 更新预设内容
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ uid: string }> }
) {
  try {
    await initDatabase();
    const { uid } = await params;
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

    /* 查询旧数据，用于对比哪些图片被移除 */
    const oldResult = await queryD1<PresetRow>(
      "SELECT preview_images FROM presets WHERE uid = ?1",
      [uid]
    );

    const sql = `
      UPDATE presets
      SET name = ?1,
          keywords = ?2,
          need_image = ?3,
          prompt = ?4,
          preview_images = ?5,
          updated_at = datetime('now')
      WHERE uid = ?6
    `;

    const result = await queryD1(sql, [
      (body.name || "").trim(),
      JSON.stringify(body.keywords),
      body.need_image ? 1 : 0,
      body.prompt.trim(),
      JSON.stringify(body.preview_images || []),
      uid,
    ]);

    if (result.meta.changes === 0) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "预设不存在" },
        { status: 404 }
      );
    }

    /* 对比新旧图片列表，删除被移除的 R2 图片 */
    if (oldResult.results.length > 0) {
      const oldImages: string[] = JSON.parse(oldResult.results[0].preview_images || "[]");
      const newImages = new Set(body.preview_images || []);
      const removedImages = oldImages.filter((url) => !newImages.has(url));
      if (removedImages.length > 0) {
        await deleteImages(removedImages);
      }
    }

    return NextResponse.json<ApiResponse>({
      success: true,
    });
  } catch (error) {
    console.error("更新预设失败:", error);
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
 * @function DELETE
 * @description 删除预设，需要提供管理密码进行鉴权
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ uid: string }> }
) {
  try {
    await initDatabase();
    const { uid } = await params;

    /* 鉴权：从请求头中获取密码并与环境变量中的管理密码比对 */
    const password = request.headers.get("x-delete-password");
    const adminPassword = process.env.DELETE_PASSWORD;

    if (!adminPassword) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "服务端未配置删除密码" },
        { status: 500 }
      );
    }

    if (!password || password !== adminPassword) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "密码错误，无权删除" },
        { status: 403 }
      );
    }

    /* 先查询预设的图片列表，删除后需要清理 R2 */
    const presetResult = await queryD1<PresetRow>(
      "SELECT preview_images FROM presets WHERE uid = ?1",
      [uid]
    );

    const result = await queryD1("DELETE FROM presets WHERE uid = ?1", [uid]);

    if (result.meta.changes === 0) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: "预设不存在" },
        { status: 404 }
      );
    }

    /* 删除成功后清理 R2 中的图片文件 */
    if (presetResult.results.length > 0) {
      const images: string[] = JSON.parse(presetResult.results[0].preview_images || "[]");
      if (images.length > 0) {
        await deleteImages(images);
      }
    }

    return NextResponse.json<ApiResponse>({
      success: true,
    });
  } catch (error) {
    console.error("删除预设失败:", error);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        error: error instanceof Error ? error.message : "未知错误",
      },
      { status: 500 }
    );
  }
}
