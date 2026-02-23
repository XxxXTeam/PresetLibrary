/**
 * @module ImageHost
 * @description 图片存储抽象层，支持多种后端
 * - R2: Cloudflare R2 对象存储（CF Workers 部署）
 * - picui: picui.cn 图床 Lsky Pro（需 Token，国内 CDN 快）
 * - imgbb: imgbb.com 免费图床（需 API Key，国内可访问，全球 CDN）
 *
 * 自动选择优先级：
 *   R2_BUCKET 绑定 → R2
 *   PICUI_TOKEN 环境变量 → picui.cn
 *   IMGBB_KEY 环境变量 → imgbb.com
 */
import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * @interface ImageHostResult
 * @description 图片上传结果
 */
export interface ImageHostResult {
  url: string;
  external: boolean;
}

/**
 * @interface ImageHost
 * @description 图片存储后端接口
 */
export interface ImageHost {
  upload(file: File): Promise<ImageHostResult>;
  delete(url: string): Promise<void>;
}

/* ========== R2 实现 ========== */

const createR2Host = (bucket: R2Bucket): ImageHost => ({
  async upload(file: File) {
    const ext = file.type === "image/webp" ? "webp" : file.name.split(".").pop() || "jpg";
    const key = `img/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    await bucket.put(key, await file.arrayBuffer(), {
      httpMetadata: { contentType: file.type },
    });

    return { url: `/api/img/${key}`, external: false };
  },

  async delete(url: string) {
    if (url.startsWith("/api/img/")) {
      const key = url.replace("/api/img/", "");
      await bucket.delete(key);
    }
  },
});

/* ========== picui.cn (Lsky Pro) 实现 ========== */

/**
 * @description picui.cn 图床适配器
 * 环境变量:
 *   PICUI_TOKEN - API Token（推荐）
 *   PICUI_API_URL - 自定义 API 地址（默认 https://picui.cn）
 *   PICUI_COOKIE + PICUI_CSRF - Cookie 认证方式（备选）
 */
const createPicuiHost = (config: {
  apiUrl: string;
  token?: string;
  cookie?: string;
  csrf?: string;
}): ImageHost => ({
  async upload(file: File) {
    const form = new FormData();
    form.append("file", file, file.name);
    form.append("permission", "0");
    form.append("strategy_id", "0");
    form.append("album_id", "0");

    const headers: Record<string, string> = {
      "Accept": "application/json",
    };

    if (config.token) {
      headers["Authorization"] = `Bearer ${config.token}`;
    } else if (config.cookie && config.csrf) {
      headers["Cookie"] = config.cookie;
      headers["X-CSRF-TOKEN"] = config.csrf;
      headers["X-Requested-With"] = "XMLHttpRequest";
    } else {
      throw new Error("picui.cn 未配置认证信息");
    }

    const res = await fetch(`${config.apiUrl}/upload`, {
      method: "POST",
      headers,
      body: form,
    });

    const data = (await res.json()) as {
      status: boolean;
      message: string;
      data?: { links?: { url?: string } };
    };

    if (!data.status || !data.data?.links?.url) {
      throw new Error(data.message || "picui.cn 上传失败");
    }

    return { url: data.data.links.url, external: true };
  },

  async delete() {
    /* 外部图床不处理删除 */
  },
});

/* ========== imgbb.com 实现 ========== */

/**
 * @description imgbb.com 免费图床适配器
 * 国内可访问，全球 CDN，免费 API Key
 * 注册获取 Key: https://api.imgbb.com/ （1 分钟即可）
 * 上传: POST https://api.imgbb.com/1/upload?key=API_KEY
 * FormData: image = base64 或 文件
 * 限制: 单文件 32MB，支持 jpg/png/gif/bmp/webp
 * 环境变量: IMGBB_KEY
 */
const createImgbbHost = (apiKey: string): ImageHost => ({
  async upload(file: File) {
    /* imgbb API 接受 base64 格式的 image 字段 */
    const buffer = await file.arrayBuffer();
    const base64 = btoa(
      new Uint8Array(buffer).reduce((s, b) => s + String.fromCharCode(b), "")
    );

    const form = new FormData();
    form.append("image", base64);

    const res = await fetch(
      `https://api.imgbb.com/1/upload?key=${apiKey}`,
      { method: "POST", body: form }
    );

    const data = (await res.json()) as {
      success: boolean;
      data?: {
        url?: string;
        display_url?: string;
      };
      error?: { message?: string };
    };

    if (!data.success || !data.data?.url) {
      throw new Error(data.error?.message || "imgbb 上传失败");
    }

    return { url: data.data.display_url || data.data.url, external: true };
  },

  async delete() {
    /* imgbb 免费版不支持 API 删除 */
  },
});

/* ========== 工厂函数 ========== */

/**
 * @function getImageHost
 * @description 根据环境自动选择图片存储后端
 * 优先级: R2_BUCKET → picui.cn → imgbb.com
 */
export const getImageHost = async (): Promise<ImageHost> => {
  const { env } = await getCloudflareContext();
  const e = env as Record<string, string | undefined>;

  /* 优先: R2（CF Workers 部署） */
  const bucket = (env as Record<string, unknown>).R2_BUCKET as R2Bucket | undefined;
  if (bucket) {
    return createR2Host(bucket);
  }

  /* 其次: picui.cn（需要配置 Token） */
  const picuiToken = e.PICUI_TOKEN;
  const cookie = e.PICUI_COOKIE;
  const csrf = e.PICUI_CSRF;
  if (picuiToken || (cookie && csrf)) {
    const apiUrl = e.PICUI_API_URL || "https://picui.cn";
    return createPicuiHost({ apiUrl, token: picuiToken, cookie, csrf });
  }

  /* 兜底: imgbb.com（国内可访问，全球 CDN） */
  const imgbbKey = e.IMGBB_KEY;
  if (imgbbKey) {
    return createImgbbHost(imgbbKey);
  }

  throw new Error(
    "未配置图片存储后端，请设置以下任一环境变量:\n" +
    "  - R2_BUCKET（CF Workers 绑定）\n" +
    "  - PICUI_TOKEN（picui.cn 图床）\n" +
    "  - IMGBB_KEY（imgbb.com 图床，https://api.imgbb.com 免费获取）"
  );
};

/**
 * @function isExternalImageUrl
 * @description 判断是否为外部图片 URL
 */
export const isExternalImageUrl = (url: string): boolean => {
  return url.startsWith("http://") || url.startsWith("https://");
};
