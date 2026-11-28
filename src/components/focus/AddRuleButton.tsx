"use client";

import { useCallback, useState } from "react";

import { createBlockRule } from "@/app/(app)/focus/actions";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";

import { NEW_RULE_DEFAULTS, RuleForm } from "./RuleForm";

/** "Thêm luật" button that opens the new-rule form in a modal. */
export function AddRuleButton() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Icon name="plus" className="size-4" />
        Thêm luật
      </Button>
      <Modal open={open} onClose={close} title="Thêm luật chặn">
        <RuleForm
          action={createBlockRule}
          initialValues={NEW_RULE_DEFAULTS}
          submitLabel="Lưu luật"
          onCancel={close}
          onSaved={close}
        />
      </Modal>
    </>
  );
}
