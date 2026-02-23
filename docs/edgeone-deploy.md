# 腾讯云 EdgeOne 部署指南

## 概述

本项目已内置多后端支持，可直接部署到腾讯云 EdgeOne 边缘函数。

| 功能 | Cloudflare Workers | EdgeOne 边缘函数 |
|------|-------------------|-----------------|
| 运行时 | Workers Runtime | V8 Runtime |
| 数据库 | D1 (SQLite) | **EdgeOne KV**（2GB，API 与 CF KV 兼容） |
| 图片存储 | R2 | **picui.cn / imgbb.com**（免费图床） |
| 部署工具 | Wrangler CLI | EdgeOne CLI / 控制台 |

## 架构对比

```
Cloudflare 部署:  Next.js → CF Workers → D1 + R2
EdgeOne 部署:     Next.js → EdgeOne 边缘函数 → EdgeOne KV + picui.cn 图床
```

项目已内置的抽象层会**自动检测环境**选择后端：
- `lib/storage.ts` — 有 `PRESET_KV` 绑定时使用 KV，否则使用 D1
- `lib/image-host.ts` — R2 → picui.cn → imgbb.com（按优先级自动选择）

---

## 1. 数据库：EdgeOne KV

EdgeOne KV 与 Cloudflare Workers KV API 完全兼容，限制 2GB 存储空间。

项目中 `lib/storage.ts` 已实现 KV 存储适配：

- `presets:index` → `string[]`（uid 列表，按创建时间倒序）
- `presets:{uid}` → `Preset JSON`

**配置方式：** 在 EdgeOne 控制台创建 KV 命名空间，绑定为 `PRESET_KV`。

---

## 2. 图片存储：picui.cn 图床

部署在 EdgeOne 时，没有 R2 对象存储可用。项目已内置 `picui.cn`（Lsky Pro）图床适配。

上传后图片 URL 示例：
```
https://youke.xn--y7xa690gmna.cn/s1/2026/02/23/699c24e46e90b.webp
```

### 获取 API Token（推荐）

picui.cn 是 Lsky Pro 实例，支持 API Token 认证：

```bash
curl -X POST https://picui.cn/api/v1/tokens \
  -H "Content-Type: application/json" \
  -d '{"email": "你的邮箱", "password": "你的密码"}'
```

返回：
```json
{
  "status": true,
  "data": { "token": "Bearer 1|xxxxxxxxxxxxxxxx" }
}
```

### 环境变量配置

```bash
# 必需
DELETE_PASSWORD=你的管理密码
PICUI_TOKEN=1|xxxxxxxxxxxxxxxx

# 可选（如果用自建 Lsky Pro 实例）
PICUI_API_URL=https://picui.cn
```

### Cookie 认证方式（备选）

如果无法获取 API Token，也支持 Cookie 方式：

```bash
PICUI_COOKIE="XSRF-TOKEN=xxx; lsky_pro_session=xxx"
PICUI_CSRF=vw1ePggH1yf2MH5XWSytnNHQp5UP2qYgHfn8iLh1
```

> ⚠️ Cookie 认证会过期，需要定期刷新。推荐使用 API Token 方式。

### 备选：imgbb.com 图床

如果不想用 picui.cn，也可以使用 imgbb.com（国内可访问，全球 CDN）。

**获取免费 API Key（1 分钟）：**

1. 访问 https://imgbb.com 注册账号
2. 访问 https://api.imgbb.com 获取 API Key

```bash
IMGBB_KEY=你的API_Key
```

特点：
- 32MB/文件，支持 jpg/png/gif/bmp/webp
- 图片永久存储，全球 CDN
- 国内可正常访问

---

## 3. 部署步骤

### 3.1 准备工作

1. 注册 [picui.cn](https://picui.cn) 账号并获取 API Token
2. 在 EdgeOne 控制台创建 KV 命名空间

### 3.2 构建

```bash
npm run build
```

### 3.3 EdgeOne 控制台配置

1. **创建边缘函数**，上传构建产物
2. **绑定 KV 命名空间**，变量名设为 `PRESET_KV`
3. **设置环境变量**：

| 变量名 | 值 | 说明 |
|--------|-----|------|
| `DELETE_PASSWORD` | 你的密码 | 删除预设时的鉴权密码 |
| `PICUI_TOKEN` | `1\|xxx` | picui.cn API Token |
| `PICUI_API_URL` | `https://picui.cn` | 可选，默认值即此 |

4. **配置域名和 HTTPS**

---

## 4. 注意事项

- EdgeOne KV API 与 CF KV 兼容，`get/put/delete` 方法签名一致
- picui.cn 免费账户有上传限制，大量图片建议升级或自建 Lsky Pro
- 外部图床图片删除预设时**不会同步删除**（与 R2 模式不同）
- 客户端压缩（Canvas + WebP）在所有部署模式下都生效，减少图床流量

## 相关资源

- [EdgeOne 边缘函数文档](https://cloud.tencent.com/document/product/1552/84079)
- [EdgeOne KV 文档](https://cloud.tencent.com/document/product/1552/84082)
- [Lsky Pro API 文档](https://docs.lsky.pro/api/v1/)
- [picui.cn](https://picui.cn)
