/**
 * @description 提示词预设数据类型定义
 */
export interface Preset {
  id?: number;
  uid: string;
  name: string;
  keywords: string[];
  need_image: boolean;
  prompt: string;
  preview_images: string[];
  created_at?: string;
  updated_at?: string;
}

/**
 * @description 创建/更新预设的请求体
 */
export interface PresetFormData {
  name: string;
  keywords: string[];
  need_image: boolean;
  prompt: string;
  preview_images: string[];
}

/**
 * @description JSON 导出格式
 */
export interface PresetExportItem {
  name: string;
  keywords: string[];
  needImage: boolean;
  prompt: string;
  uid: string;
}

/**
 * @description API 通用响应格式
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
