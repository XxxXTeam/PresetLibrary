/**
 * @module ApiClient
 * @description 前端 API 请求工具，封装所有与后端的通信逻辑
 */
import type {
  Preset,
  PresetFormData,
  PresetExportItem,
  ApiResponse,
} from "@/types/preset";

const BASE_URL = "/api";

/**
 * @function fetchPresets
 * @description 获取所有提示词预设，可选关键词过滤
 */
export async function fetchPresets(keyword?: string): Promise<Preset[]> {
  const params = keyword
    ? `?keyword=${encodeURIComponent(keyword)}`
    : "";
  const res = await fetch(`${BASE_URL}/presets${params}`);
  const data: ApiResponse<Preset[]> = await res.json();

  if (!data.success) throw new Error(data.error || "获取预设失败");
  return data.data || [];
}

/**
 * @function fetchPreset
 * @description 根据 UID 获取单个预设详情
 */
export async function fetchPreset(uid: string): Promise<Preset> {
  const res = await fetch(`${BASE_URL}/presets/${uid}`);
  const data: ApiResponse<Preset> = await res.json();

  if (!data.success) throw new Error(data.error || "获取预设失败");
  return data.data!;
}

/**
 * @function createPreset
 * @description 创建新的提示词预设
 */
export async function createPreset(
  formData: PresetFormData
): Promise<string> {
  const res = await fetch(`${BASE_URL}/presets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(formData),
  });
  const data: ApiResponse<{ uid: string }> = await res.json();

  if (!data.success) throw new Error(data.error || "创建预设失败");
  return data.data!.uid;
}

/**
 * @function updatePreset
 * @description 更新指定 UID 的预设
 */
export async function updatePreset(
  uid: string,
  formData: PresetFormData
): Promise<void> {
  const res = await fetch(`${BASE_URL}/presets/${uid}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(formData),
  });
  const data: ApiResponse = await res.json();

  if (!data.success) throw new Error(data.error || "更新预设失败");
}

/**
 * @function deletePreset
 * @description 删除指定 UID 的预设，需要管理密码
 */
export async function deletePreset(
  uid: string,
  password: string
): Promise<void> {
  const res = await fetch(`${BASE_URL}/presets/${uid}`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      "x-delete-password": password,
    },
  });
  const data: ApiResponse = await res.json();

  if (!data.success) throw new Error(data.error || "删除预设失败");
}

/**
 * @function fetchExportData
 * @description 获取导出格式的 JSON 数据
 */
export async function fetchExportData(): Promise<PresetExportItem[]> {
  const res = await fetch(`${BASE_URL}/presets/export`);
  const data: ApiResponse<PresetExportItem[]> = await res.json();

  if (!data.success) throw new Error(data.error || "导出数据失败");
  return data.data || [];
}
