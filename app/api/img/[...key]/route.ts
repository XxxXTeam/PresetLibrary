/**
 * @module ImageServeAPI
 * @description 通过 R2 绑定读取并返回图片
 * R2 中存储的是 gzip 压缩的 WebP 数据
 * 返回时设置 Content-Encoding: gzip，浏览器自动解压显示
 * 设置强缓存头减少 B 类操作次数（R2 免费额度有限）
 */
import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * @function GET
 * @description 从 R2 读取 gzip 压缩图片并返回，浏览器自动解压
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ key: string[] }> }
) {
  try {
    const { key } = await params;
    const objectKey = key.join("/");

    const { env } = await getCloudflareContext();
    const bucket = (env as Record<string, unknown>).R2_BUCKET as R2Bucket | undefined;

    if (!bucket) {
      return NextResponse.json({ error: "R2 未配置" }, { status: 500 });
    }

    const object = await bucket.get(objectKey);

    if (!object) {
      return NextResponse.json({ error: "图片不存在" }, { status: 404 });
    }

    const headers = new Headers();

    headers.set("Content-Type", object.httpMetadata?.contentType || "image/webp");
    /* 缓存 30 天，减少重复 B 类操作 */
    headers.set("Cache-Control", "public, max-age=2592000, immutable");

    return new NextResponse(object.body as ReadableStream, { headers });
  } catch (error) {
    console.error("读取图片失败:", error);
    return NextResponse.json({ error: "读取失败" }, { status: 500 });
  }
}
