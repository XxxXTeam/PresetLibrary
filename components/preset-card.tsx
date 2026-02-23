"use client";

/**
 * @component PresetCard
 * @description 提示词预设卡片组件，展示关键词标签、预览图片和提示词摘要
 * 编辑按钮可见，删除按钮隐藏在下拉菜单中并需要密码鉴权
 * 包含 framer-motion 入场/hover 动画和移动端触摸支持
 */
import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardBody, CardFooter, CardHeader } from "@heroui/card";
import { Chip } from "@heroui/chip";
import { Button } from "@heroui/button";
import { Tooltip } from "@heroui/tooltip";
import {
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
} from "@heroui/dropdown";

import type { Preset } from "@/types/preset";

interface PresetCardProps {
  preset: Preset;
  index: number;
  onEdit: (preset: Preset) => void;
  onDelete: (preset: Preset) => void;
}

export function PresetCard({ preset, index, onEdit, onDelete }: PresetCardProps) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [imgDirection, setImgDirection] = useState(1);

  const images = preset.preview_images || [];
  const hasImages = images.length > 0;

  const handleNextImage = useCallback(() => {
    if (images.length > 1) {
      setImgDirection(1);
      setCurrentImageIndex((prev) => (prev + 1) % images.length);
    }
  }, [images.length]);

  const handlePrevImage = useCallback(() => {
    if (images.length > 1) {
      setImgDirection(-1);
      setCurrentImageIndex(
        (prev) => (prev - 1 + images.length) % images.length
      );
    }
  }, [images.length]);

  /* 触摸滑动支持 */
  const [touchStartX, setTouchStartX] = useState(0);
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    const diff = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(diff) > 50) {
      if (diff > 0) handlePrevImage();
      else handleNextImage();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.06, ease: "easeOut" }}
      whileHover={{ y: -4 }}
    >
      <Card
        className="group relative border border-default-200 dark:border-default-100 hover:border-primary-300 dark:hover:border-primary-500 transition-all duration-300 hover:shadow-xl hover:shadow-primary-200/40 dark:hover:shadow-primary-900/20"
        shadow="sm"
      >
        <CardHeader className="flex flex-col items-start gap-1.5 pb-1 px-3 sm:px-4">
          {/* 预设名称和标签 */}
          <div className="flex items-center justify-between w-full">
            <h3 className="text-sm sm:text-base font-semibold text-foreground truncate flex-1 mr-2">
              {preset.name || "未命名预设"}
            </h3>
            <div className="flex items-center gap-1 shrink-0">
              {preset.need_image && (
                <Chip
                  className="text-[10px]"
                  color="secondary"
                  size="sm"
                  variant="flat"
                >
                  需图片
                </Chip>
              )}
            </div>
          </div>
          {/* 关键词标签 */}
          <div className="flex flex-wrap gap-1 sm:gap-1.5">
            {preset.keywords.map((keyword, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.06 + i * 0.04 }}
              >
                <Chip
                  className="text-[11px]"
                  color="primary"
                  size="sm"
                  variant="flat"
                >
                  {keyword}
                </Chip>
              </motion.div>
            ))}
          </div>
        </CardHeader>

        <CardBody className="pt-2 pb-2 px-3">
          {hasImages ? (
            <div
              className="relative rounded-lg overflow-hidden bg-default-100 aspect-[4/3]"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.img
                  key={currentImageIndex}
                  src={images[currentImageIndex]}
                  alt={`预览图 ${currentImageIndex + 1}`}
                  className="absolute inset-0 w-full h-full object-cover"
                  initial={{ opacity: 0, x: imgDirection * 60 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -imgDirection * 60 }}
                  transition={{ duration: 0.3 }}
                />
              </AnimatePresence>

              {/* 图片计数指示器 */}
              <div className="absolute top-2 left-2 z-10 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full backdrop-blur-sm">
                {currentImageIndex + 1}/{images.length}
              </div>

              {/* 图片切换按钮 - 桌面端 hover 显示，移动端始终半透明 */}
              {images.length > 1 && (
                <>
                  <button
                    className="absolute left-1.5 top-1/2 -translate-y-1/2 z-10 bg-black/40 hover:bg-black/60 active:bg-black/70 text-white rounded-full w-8 h-8 sm:w-7 sm:h-7 flex items-center justify-center sm:opacity-0 opacity-50 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => { e.stopPropagation(); handlePrevImage(); }}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path d="M15 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <button
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 z-10 bg-black/40 hover:bg-black/60 active:bg-black/70 text-white rounded-full w-8 h-8 sm:w-7 sm:h-7 flex items-center justify-center sm:opacity-0 opacity-50 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => { e.stopPropagation(); handleNextImage(); }}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </>
              )}

              {/* 图片指示器小圆点 */}
              {images.length > 1 && (
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 flex gap-1">
                  {images.map((_, i) => (
                    <button
                      key={i}
                      className={`w-1.5 h-1.5 rounded-full transition-all ${i === currentImageIndex ? "bg-white w-3" : "bg-white/50"}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setImgDirection(i > currentImageIndex ? 1 : -1);
                        setCurrentImageIndex(i);
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="w-full aspect-[4/3] rounded-lg bg-default-100 dark:bg-default-50/5 flex flex-col items-center justify-center gap-2">
              <svg
                className="w-10 h-10 text-default-300"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                viewBox="0 0 24 24"
              >
                <path
                  d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0022.5 18.75V5.25A2.25 2.25 0 0020.25 3H3.75A2.25 2.25 0 001.5 5.25v13.5A2.25 2.25 0 003.75 21z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="text-xs text-default-400">暂无预览图</span>
            </div>
          )}
          <p className="mt-2 text-xs text-default-500 line-clamp-2 leading-relaxed">
            {preset.prompt}
          </p>
        </CardBody>

        <CardFooter className="pt-0 pb-2 px-3 flex justify-between items-center">
          <span className="text-[10px] text-default-400 font-mono truncate max-w-[80px] sm:max-w-[120px]">
            {preset.uid}
          </span>
          <div className="flex gap-1">
            <Tooltip content="编辑" delay={500}>
              <Button
                isIconOnly
                className="text-default-400 hover:text-primary"
                size="sm"
                variant="light"
                onPress={() => onEdit(preset)}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path
                    d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Button>
            </Tooltip>

            {/* 删除操作隐藏在下拉菜单中，防止误触 */}
            <Dropdown>
              <DropdownTrigger>
                <Button
                  isIconOnly
                  className="text-default-400 hover:text-default-600"
                  size="sm"
                  variant="light"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path
                      d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </Button>
              </DropdownTrigger>
              <DropdownMenu aria-label="操作菜单">
                <DropdownItem
                  key="copy-uid"
                  startContent={
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  }
                  onPress={() => navigator.clipboard.writeText(preset.uid)}
                >
                  复制 UID
                </DropdownItem>
                <DropdownItem
                  key="copy-prompt"
                  startContent={
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  }
                  onPress={() => navigator.clipboard.writeText(preset.prompt)}
                >
                  复制提示词
                </DropdownItem>
                <DropdownItem
                  key="delete"
                  className="text-danger"
                  color="danger"
                  startContent={
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  }
                  onPress={() => onDelete(preset)}
                >
                  删除预设
                </DropdownItem>
              </DropdownMenu>
            </Dropdown>
          </div>
        </CardFooter>
      </Card>
    </motion.div>
  );
}
