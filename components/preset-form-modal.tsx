"use client";

/**
 * @component PresetFormModal
 * @description 提示词预设的创建/编辑表单弹窗
 * 支持名称、关键词标签输入（失焦自动添加、逗号/空格批量解析）、
 * 提示词编辑、是否需要图片、预览图片管理
 */
import { useState, useEffect, useCallback } from "react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from "@heroui/modal";
import { Button } from "@heroui/button";
import { Input } from "@heroui/input";
import { Switch } from "@heroui/switch";
import { Chip } from "@heroui/chip";

import { ImageUploader } from "@/components/image-uploader";
import type { ImageItem } from "@/components/image-uploader";
import { compressImage } from "@/lib/image-compress";
import type { Preset, PresetFormData } from "@/types/preset";

interface PresetFormModalProps {
  isOpen: boolean;
  preset: Preset | null;
  isLoading: boolean;
  onClose: () => void;
  onSubmit: (data: PresetFormData, uid?: string) => void;
}

export function PresetFormModal({
  isOpen,
  preset,
  isLoading,
  onClose,
  onSubmit,
}: PresetFormModalProps) {
  const [name, setName] = useState("");
  const [keywords, setKeywords] = useState<string[]>([]);
  const [keywordInput, setKeywordInput] = useState("");
  const [needImage, setNeedImage] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [imageItems, setImageItems] = useState<ImageItem[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploadProgress, setUploadProgress] = useState("");

  const isEditing = !!preset;

  /**
   * @description 编辑模式时填充已有数据
   */
  useEffect(() => {
    if (preset) {
      setName(preset.name || "");
      setKeywords(preset.keywords || []);
      setNeedImage(preset.need_image);
      setPrompt(preset.prompt || "");
      setImageItems(
        (preset.preview_images || []).map((url) => ({ previewUrl: url, file: null }))
      );
    } else {
      resetForm();
    }
  }, [preset, isOpen]);

  const resetForm = useCallback(() => {
    setName("");
    setKeywords([]);
    setKeywordInput("");
    setNeedImage(true);
    setPrompt("");
    setImageItems([]);
    setErrors({});
    setUploadProgress("");
  }, []);

  /**
   * @function parseAndAddKeywords
   * @description 解析输入文本为关键词并批量添加
   * 支持逗号、中文逗号、空格分隔的批量输入
   */
  const parseAndAddKeywords = useCallback(
    (raw: string) => {
      const parts = raw.split(/[,，\s]+/).map((s) => s.trim()).filter(Boolean);
      if (parts.length === 0) return;

      const newKws = parts.filter((kw) => !keywords.includes(kw));
      if (newKws.length > 0) {
        setKeywords((prev) => [...prev, ...newKws]);
      }
      setKeywordInput("");
      setErrors((prev) => {
        const next = { ...prev };
        delete next.keyword;
        delete next.keywords;
        return next;
      });
    },
    [keywords]
  );

  /**
   * @function removeKeyword
   * @description 移除指定关键词
   */
  const removeKeyword = useCallback((index: number) => {
    setKeywords((prev) => prev.filter((_, i) => i !== index));
  }, []);

  /**
   * @function uploadPendingFiles
   * @description 压缩并上传所有待上传的本地文件到 R2
   * @returns 所有图片的最终 URL 列表
   */
  const uploadPendingFiles = async (): Promise<string[]> => {
    const urls: string[] = [];
    const pendingFiles = imageItems.filter((item) => item.file !== null);
    let uploaded = 0;

    for (const item of imageItems) {
      if (!item.file) {
        urls.push(item.previewUrl);
        continue;
      }

      uploaded++;
      setUploadProgress(`压缩上传中 (${uploaded}/${pendingFiles.length})...`);

      const compressed = await compressImage(item.file);
      const formData = new FormData();
      formData.append("file", compressed.blob, "image.webp");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        success: boolean;
        error?: string;
        data?: { url: string };
      };

      if (!data.success) {
        throw new Error(data.error || "图片上传失败");
      }

      urls.push(data.data!.url);
    }

    return urls;
  };

  /**
   * @function handleSubmit
   * @description 验证表单，压缩上传图片，然后提交
   */
  const handleSubmit = async () => {
    /* 提交前先把输入框中未添加的关键词自动添加 */
    if (keywordInput.trim()) {
      parseAndAddKeywords(keywordInput);
    }

    const newErrors: Record<string, string> = {};
    /* 使用提交时的最新关键词（含刚自动添加的） */
    const finalKeywords = keywordInput.trim()
      ? [...keywords, ...keywordInput.split(/[,，\s]+/).map((s) => s.trim()).filter((s) => s && !keywords.includes(s))]
      : keywords;

    if (!name.trim()) {
      newErrors.name = "预设名称不能为空";
    }
    if (finalKeywords.length === 0) {
      newErrors.keywords = "至少需要一个关键词";
    }
    if (!prompt.trim()) {
      newErrors.prompt = "提示词不能为空";
    }
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      const finalUrls = await uploadPendingFiles();
      setUploadProgress("");

      const data: PresetFormData = {
        name: name.trim(),
        keywords: finalKeywords,
        need_image: needImage,
        prompt: prompt.trim(),
        preview_images: finalUrls,
      };

      onSubmit(data, preset?.uid);
    } catch (err) {
      setUploadProgress("");
      alert(err instanceof Error ? err.message : "图片上传失败");
    }
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      scrollBehavior="inside"
      size="2xl"
      classNames={{
        base: "mx-2 sm:mx-auto max-h-[90vh]",
      }}
      onClose={handleClose}
    >
      <ModalContent>
        <ModalHeader className="text-base sm:text-lg pb-2">
          {isEditing ? "编辑预设" : "新建预设"}
        </ModalHeader>
        <ModalBody className="gap-3 sm:gap-4 px-3 sm:px-6">
          {/* 预设名称 */}
          <Input
            errorMessage={errors.name}
            isInvalid={!!errors.name}
            label="预设名称"
            placeholder="为这个预设起个名字"
            size="sm"
            value={name}
            variant="bordered"
            onValueChange={(val) => {
              setName(val);
              if (errors.name) {
                setErrors((prev) => { const n = { ...prev }; delete n.name; return n; });
              }
            }}
          />

          {/* 关键词输入区域 */}
          <div>
            <div className="flex gap-2">
              <Input
                className="flex-1"
                errorMessage={errors.keyword || errors.keywords}
                isInvalid={!!errors.keyword || !!errors.keywords}
                label="关键词"
                placeholder="输入后回车添加，支持逗号/空格批量输入"
                size="sm"
                value={keywordInput}
                variant="bordered"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    parseAndAddKeywords(keywordInput);
                  }
                }}
                onBlur={() => {
                  /* 失焦自动添加 */
                  if (keywordInput.trim()) {
                    parseAndAddKeywords(keywordInput);
                  }
                }}
                onValueChange={(val) => {
                  setKeywordInput(val);
                  if (errors.keyword || errors.keywords) {
                    setErrors((prev) => {
                      const next = { ...prev };
                      delete next.keyword;
                      delete next.keywords;
                      return next;
                    });
                  }
                }}
              />
              <Button
                className="self-start mt-1"
                color="primary"
                size="sm"
                variant="flat"
                onPress={() => parseAndAddKeywords(keywordInput)}
              >
                添加
              </Button>
            </div>
            {keywords.length > 0 && (
              <div className="flex flex-wrap gap-1 sm:gap-1.5 mt-2">
                {keywords.map((kw, index) => (
                  <Chip
                    key={index}
                    className="text-xs"
                    color="primary"
                    size="sm"
                    variant="flat"
                    onClose={() => removeKeyword(index)}
                  >
                    {kw}
                  </Chip>
                ))}
              </div>
            )}
          </div>

          {/* 是否需要图片 */}
          <div className="flex items-center justify-between px-1 py-1">
            <div className="mr-3">
              <p className="text-sm font-medium">需要图片</p>
              <p className="text-[11px] sm:text-xs text-default-400">
                开启后，用户触发此预设时需要提供一张图片
              </p>
            </div>
            <Switch
              size="sm"
              isSelected={needImage}
              onValueChange={setNeedImage}
            />
          </div>

          {/* 提示词文本 */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              提示词
            </label>
            <textarea
              className="w-full min-h-[120px] sm:min-h-[160px] p-3 rounded-lg border-2 border-default-200 bg-default-100 text-sm leading-relaxed resize-y focus:outline-none focus:border-primary transition-colors"
              placeholder="请输入提示词内容..."
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                if (errors.prompt) {
                  setErrors((prev) => {
                    const next = { ...prev };
                    delete next.prompt;
                    return next;
                  });
                }
              }}
            />
            {errors.prompt && (
              <p className="text-xs text-danger mt-1">{errors.prompt}</p>
            )}
          </div>

          {/* 预览图片选择和管理 */}
          <ImageUploader
            items={imageItems}
            onChange={setImageItems}
          />
          {uploadProgress && (
            <p className="text-xs text-primary animate-pulse">{uploadProgress}</p>
          )}
        </ModalBody>
        <ModalFooter className="px-3 sm:px-6 pt-2">
          <Button size="sm" variant="light" onPress={handleClose}>
            取消
          </Button>
          <Button
            color="primary"
            size="sm"
            isLoading={isLoading}
            onPress={handleSubmit}
          >
            {isEditing ? "保存修改" : "创建预设"}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
