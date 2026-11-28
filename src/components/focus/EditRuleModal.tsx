"use client";

import { useMemo } from "react";

import { deleteBlockRule, updateBlockRule } from "@/app/(app)/focus/actions";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { Modal } from "@/components/ui/Modal";
import { notifyExtension } from "@/lib/focus/extensionSignal";
import { formatTime } from "@/lib/focus/rules";
import type { BlockRule } from "@/types/blockRule";

import { RuleForm } from "./RuleForm";

type EditRuleModalProps = {
  rule: BlockRule;
  open: boolean;
  onClose: () => void;
};

/** "Sửa luật" modal: the shared rule form pre-filled, plus a confirmed delete button. */
export function EditRuleModal({ rule, open, onClose }: EditRuleModalProps) {
  const save = useMemo(() => updateBlockRule.bind(null, rule.id), [rule.id]);

  return (
    <Modal open={open} onClose={onClose} title="Sửa luật chặn">
      <div className="flex flex-col gap-4">
        <RuleForm
          action={save}
          initialValues={{
            domain: rule.domain,
            days: rule.days_of_week.join(","),
            startTime: formatTime(rule.start_time),
            endTime: formatTime(rule.end_time),
          }}
          submitLabel="Lưu thay đổi"
          onCancel={onClose}
          onSaved={onClose}
        />
        <div className="border-t border-line pt-4">
          <ConfirmDeleteButton
            label="Xóa luật"
            question={`Xóa luật chặn ${rule.domain}? Không thể hoàn tác.`}
            onConfirm={() => deleteBlockRule(rule.id)}
            onDeleted={() => {
              notifyExtension();
              onClose();
            }}
          />
        </div>
      </div>
    </Modal>
  );
}
