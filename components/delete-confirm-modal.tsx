"use client";

/**
 * @component DeleteConfirmModal
 * @description 删除确认弹窗，需要输入管理密码才能执行删除操作
 * 双重保护：隐藏在下拉菜单 + 密码鉴权
 */
import { useState } from "react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from "@heroui/modal";
import { Button } from "@heroui/button";
import { Input } from "@heroui/input";

import type { Preset } from "@/types/preset";

interface DeleteConfirmModalProps {
  isOpen: boolean;
  preset: Preset | null;
  isLoading: boolean;
  onClose: () => void;
  onConfirm: (uid: string, password: string) => void;
}

export function DeleteConfirmModal({
  isOpen,
  preset,
  isLoading,
  onClose,
  onConfirm,
}: DeleteConfirmModalProps) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleConfirm = () => {
    if (!password.trim()) {
      setError("请输入管理密码");
      return;
    }
    setError("");
    if (preset) {
      onConfirm(preset.uid, password);
    }
  };

  const handleClose = () => {
    setPassword("");
    setError("");
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose}>
      <ModalContent>
        <ModalHeader className="flex flex-col gap-1">
          <span className="text-danger">确认删除预设</span>
        </ModalHeader>
        <ModalBody>
          <p className="text-sm text-default-600">
            你正在删除预设{" "}
            <span className="font-mono text-xs bg-default-100 px-1.5 py-0.5 rounded">
              {preset?.uid}
            </span>
          </p>
          <div className="flex flex-wrap gap-1.5 my-1">
            {preset?.keywords.map((kw, i) => (
              <span
                key={i}
                className="text-xs bg-danger-50 text-danger-600 dark:bg-danger-900/20 dark:text-danger-400 px-2 py-0.5 rounded-full"
              >
                {kw}
              </span>
            ))}
          </div>
          <p className="text-xs text-warning-600 dark:text-warning-400 mt-2">
            此操作不可撤销，请输入管理密码确认删除。
          </p>
          <Input
            autoFocus
            label="管理密码"
            placeholder="请输入删除密码"
            type="password"
            value={password}
            variant="bordered"
            errorMessage={error}
            isInvalid={!!error}
            onValueChange={(val) => {
              setPassword(val);
              if (error) setError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleConfirm();
            }}
          />
        </ModalBody>
        <ModalFooter>
          <Button variant="light" onPress={handleClose}>
            取消
          </Button>
          <Button
            color="danger"
            isLoading={isLoading}
            onPress={handleConfirm}
          >
            确认删除
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
