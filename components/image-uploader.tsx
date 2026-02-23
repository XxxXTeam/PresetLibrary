"use client";

/**
 * @component ImageUploader
 * @description 图片选择组件，本地预览模式
 * 选择图片后用 blob URL 立即显示本地预览，不立即上传
 * File 对象通过 onPendingFilesChange 暴露给父组件
 * 表单提交时由父组件统一压缩上传到 R2
 */
import { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@heroui/button";
import { Input } from "@heroui/input";

/**
 * @interface ImageItem
 * @description 图片项：本地文件或远程 URL
 */
export interface ImageItem {
  /** blob URL（本地预览）或远程 URL */
  previewUrl: string;
  /** 本地文件对象，远程 URL 时为 null */
  file: File | null;
}

interface ImageUploaderProps {
  items: ImageItem[];
  onChange: (items: ImageItem[]) => void;
}

export function ImageUploader({ items, onChange }: ImageUploaderProps) {
  const [dragOver, setDragOver] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  /* 组件卸载时释放 blob URL 避免内存泄漏 */
  useEffect(() => {
    return () => {
      items.forEach((item) => {
        if (item.file) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, []);

  /**
   * @function addFile
   * @description 添加本地文件，创建 blob URL 用于预览
   */
  const addFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith("image/")) {
        setError("仅支持图片文件");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setError("文件大小超过 10MB 限制");
        return;
      }
      setError("");
      const previewUrl = URL.createObjectURL(file);
      onChange([...items, { previewUrl, file }]);
    },
    [items, onChange]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (files && files.length > 0) {
        addFile(files[0]);
      }
      e.target.value = "";
    },
    [addFile]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const files = e.dataTransfer.files;
      if (files && files.length > 0) {
        addFile(files[0]);
      }
    },
    [addFile]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const clipItems = e.clipboardData.items;
      for (let i = 0; i < clipItems.length; i++) {
        const item = clipItems[i];
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            addFile(file);
            return;
          }
        }
      }
    },
    [addFile]
  );

  const addUrl = useCallback(() => {
    const url = urlInput.trim();
    if (!url) return;
    try {
      new URL(url);
    } catch {
      setError("请输入有效的 URL");
      return;
    }
    setError("");
    onChange([...items, { previewUrl: url, file: null }]);
    setUrlInput("");
  }, [urlInput, items, onChange]);

  const removeImage = useCallback(
    (index: number) => {
      const item = items[index];
      if (item.file) URL.revokeObjectURL(item.previewUrl);
      onChange(items.filter((_, i) => i !== index));
    },
    [items, onChange]
  );

  return (
    <div className="space-y-3" onPaste={handlePaste}>
      <label className="block text-sm font-medium text-foreground">
        预览图片
      </label>

      {/* 拖拽/点击选择区域 */}
      <div
        className={`relative border-2 border-dashed rounded-xl p-4 sm:p-5 text-center cursor-pointer transition-all duration-200 ${
          dragOver
            ? "border-primary bg-primary-50 dark:bg-primary-900/20 scale-[1.01]"
            : "border-default-300 hover:border-primary-300 hover:bg-default-50"
        }`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          accept="image/jpeg,image/png,image/gif,image/webp"
          className="hidden"
          type="file"
          onChange={handleFileSelect}
        />
        <div className="flex flex-col items-center gap-1.5 py-1">
          <svg
            className="w-7 h-7 text-default-400"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            viewBox="0 0 24 24"
          >
            <path
              d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <p className="text-xs text-default-500">
            <span className="text-primary font-medium">点击选择</span>
            {" "}/ 拖拽 / 粘贴图片
          </p>
          <p className="text-[10px] text-default-400">
            JPG/PNG/GIF/WebP · 最大 10MB · 提交时自动压缩上传
          </p>
        </div>
      </div>

      {/* URL 手动输入 */}
      <div className="flex gap-2">
        <Input
          className="flex-1"
          placeholder="或输入图片链接..."
          size="sm"
          value={urlInput}
          variant="bordered"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addUrl();
            }
          }}
          onValueChange={(val) => {
            setUrlInput(val);
            if (error) setError("");
          }}
        />
        <Button color="primary" size="sm" variant="flat" onPress={addUrl}>
          添加
        </Button>
      </div>

      {error && <p className="text-xs text-danger">{error}</p>}

      {/* 本地预览网格 */}
      <AnimatePresence>
        {items.length > 0 && (
          <motion.div
            className="grid grid-cols-3 sm:grid-cols-4 gap-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {items.map((item, index) => (
              <motion.div
                key={item.previewUrl + index}
                className="relative group/img rounded-lg overflow-hidden border border-default-200 aspect-square"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.2 }}
                layout
              >
                <img
                  alt={`预览图 ${index + 1}`}
                  className="w-full h-full object-cover"
                  src={item.previewUrl}
                />
                {/* 本地文件标记 */}
                {item.file && (
                  <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-[10px] text-center py-0.5">
                    待上传
                  </div>
                )}
                <button
                  className="absolute top-1 right-1 bg-black/60 hover:bg-danger text-white rounded-full w-6 h-6 flex items-center justify-center text-xs sm:opacity-0 opacity-70 group-hover/img:opacity-100 transition-opacity"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeImage(index);
                  }}
                >
                  ×
                </button>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
