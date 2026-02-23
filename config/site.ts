export type SiteConfig = typeof siteConfig;

export const siteConfig = {
  name: "Preset Library",
  description: "图片提示词预设库 - 管理和分享你的 AI 绘画提示词",
  navItems: [
    {
      label: "提示词库",
      href: "/",
    },
    {
      label: "JSON 导出",
      href: "/export",
    },
  ],
  navMenuItems: [
    {
      label: "提示词库",
      href: "/",
    },
    {
      label: "JSON 导出",
      href: "/export",
    },
  ],
  links: {
    github: "https://github.com",
    twitter: "https://twitter.com",
    docs: "https://heroui.com",
    discord: "https://discord.gg",
    sponsor: "",
  },
};
