"use client";

/**
 * @component PresetLibrary
 * @description 提示词库主组件，管理所有预设的展示、搜索、创建、编辑和删除
 * 集成 PresetCard、PresetFormModal 和 DeleteConfirmModal
 */
import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@heroui/button";
import { Input } from "@heroui/input";
import { Spinner } from "@heroui/spinner";
import { Chip } from "@heroui/chip";

import { PresetCard } from "@/components/preset-card";
import { PresetFormModal } from "@/components/preset-form-modal";
import { DeleteConfirmModal } from "@/components/delete-confirm-modal";
import { fetchPresets, createPreset, updatePreset, deletePreset } from "@/lib/api";
import type { Preset, PresetFormData } from "@/types/preset";

export function PresetLibrary() {
  const [presets, setPresets] = useState<Preset[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [error, setError] = useState("");

  /* 表单弹窗状态 */
  const [formOpen, setFormOpen] = useState(false);
  const [editingPreset, setEditingPreset] = useState<Preset | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  /* 删除弹窗状态 */
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingPreset, setDeletingPreset] = useState<Preset | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  /**
   * @function loadPresets
   * @description 加载预设列表，支持关键词搜索
   */
  const loadPresets = useCallback(async (keyword?: string) => {
    try {
      setLoading(true);
      setError("");
      const data = await fetchPresets(keyword);
      setPresets(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPresets();
  }, [loadPresets]);

  /**
   * @function handleSearch
   * @description 搜索预设
   */
  const handleSearch = useCallback(() => {
    loadPresets(searchKeyword || undefined);
  }, [searchKeyword, loadPresets]);

  /**
   * @function handleFormSubmit
   * @description 提交创建/编辑表单
   */
  const handleFormSubmit = useCallback(
    async (data: PresetFormData, uid?: string) => {
      try {
        setFormLoading(true);
        if (uid) {
          await updatePreset(uid, data);
        } else {
          await createPreset(data);
        }
        setFormOpen(false);
        setEditingPreset(null);
        await loadPresets(searchKeyword || undefined);
      } catch (err) {
        alert(err instanceof Error ? err.message : "操作失败");
      } finally {
        setFormLoading(false);
      }
    },
    [loadPresets, searchKeyword]
  );

  /**
   * @function handleDelete
   * @description 执行删除操作
   */
  const handleDelete = useCallback(
    async (uid: string, password: string) => {
      try {
        setDeleteLoading(true);
        await deletePreset(uid, password);
        setDeleteOpen(false);
        setDeletingPreset(null);
        await loadPresets(searchKeyword || undefined);
      } catch (err) {
        alert(err instanceof Error ? err.message : "删除失败");
      } finally {
        setDeleteLoading(false);
      }
    },
    [loadPresets, searchKeyword]
  );

  /**
   * @function openEditForm
   * @description 打开编辑弹窗
   */
  const openEditForm = useCallback((preset: Preset) => {
    setEditingPreset(preset);
    setFormOpen(true);
  }, []);

  /**
   * @function openDeleteConfirm
   * @description 打开删除确认弹窗
   */
  const openDeleteConfirm = useCallback((preset: Preset) => {
    setDeletingPreset(preset);
    setDeleteOpen(true);
  }, []);

  return (
    <div className="w-full">
      {/* 头部区域：标题 + 搜索 + 新建按钮 */}
      <div className="flex flex-col gap-4 mb-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            Preset Library
          </h1>
          <p className="text-sm text-default-500 mt-1">
            图片提示词预设库 · 管理你的 AI 绘画提示词
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end max-w-2xl mx-auto w-full">
          <Input
            className="flex-1"
            placeholder="搜索关键词或提示词内容..."
            startContent={
              <svg
                className="w-4 h-4 text-default-400"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            }
            value={searchKeyword}
            variant="bordered"
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSearch();
            }}
            onValueChange={setSearchKeyword}
            onClear={() => {
              setSearchKeyword("");
              loadPresets();
            }}
            isClearable
          />
          <div className="flex gap-2">
            <Button className="flex-1 sm:flex-none" color="primary" variant="flat" onPress={handleSearch}>
              搜索
            </Button>
            <Button
              className="flex-1 sm:flex-none"
              color="primary"
              startContent={
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M12 4v16m8-8H4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              }
              onPress={() => {
                setEditingPreset(null);
                setFormOpen(true);
              }}
            >
              新建
            </Button>
          </div>
        </div>

        {/* 统计信息 */}
        <div className="flex justify-center gap-3">
          <Chip color="default" size="sm" variant="flat">
            共 {presets.length} 个预设
          </Chip>
        </div>
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="text-center py-8">
          <p className="text-danger text-sm">{error}</p>
          <Button
            className="mt-2"
            color="primary"
            size="sm"
            variant="flat"
            onPress={() => loadPresets()}
          >
            重试
          </Button>
        </div>
      )}

      {/* 加载状态 */}
      <AnimatePresence mode="wait">
        {loading && (
          <motion.div
            key="loading"
            className="flex justify-center py-16"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <Spinner color="primary" label="加载中..." size="lg" />
          </motion.div>
        )}

        {/* 空状态 */}
        {!loading && !error && presets.length === 0 && (
          <motion.div
            key="empty"
            className="text-center py-16"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.svg
              className="w-16 h-16 mx-auto text-default-300 mb-4"
              fill="none"
              stroke="currentColor"
              strokeWidth={1}
              viewBox="0 0 24 24"
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            >
              <path
                d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </motion.svg>
            <p className="text-default-400 text-sm">暂无预设数据</p>
            <Button
              className="mt-4"
              color="primary"
              variant="flat"
              onPress={() => {
                setEditingPreset(null);
                setFormOpen(true);
              }}
            >
              创建第一个预设
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 预设卡片网格 */}
      {!loading && !error && presets.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {presets.map((preset, index) => (
            <PresetCard
              key={preset.uid}
              index={index}
              preset={preset}
              onDelete={openDeleteConfirm}
              onEdit={openEditForm}
            />
          ))}
        </div>
      )}

      {/* 创建/编辑表单弹窗 */}
      <PresetFormModal
        isLoading={formLoading}
        isOpen={formOpen}
        preset={editingPreset}
        onClose={() => {
          setFormOpen(false);
          setEditingPreset(null);
        }}
        onSubmit={handleFormSubmit}
      />

      {/* 删除确认弹窗 */}
      <DeleteConfirmModal
        isLoading={deleteLoading}
        isOpen={deleteOpen}
        preset={deletingPreset}
        onClose={() => {
          setDeleteOpen(false);
          setDeletingPreset(null);
        }}
        onConfirm={handleDelete}
      />
    </div>
  );
}
