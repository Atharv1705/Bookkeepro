import { useState, useCallback } from 'react';

const DEFAULT_STATE = {
  isOpen: false,
  title: '',
  message: '',
  confirmText: 'Confirm',
  isDestructive: false,
  onConfirm: () => {},
};

export function useConfirmModal() {
  const [confirmConfig, setConfirmConfig] = useState(DEFAULT_STATE);

  const closeConfirm = useCallback(() => {
    setConfirmConfig((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const openConfirm = useCallback(
    ({ title, message, confirmText = 'Confirm', isDestructive = false, onConfirm }) => {
      setConfirmConfig({
        isOpen: true,
        title,
        message,
        confirmText,
        isDestructive,
        onConfirm: async () => {
          setConfirmConfig((prev) => ({ ...prev, isOpen: false }));
          if (onConfirm) await onConfirm();
        },
      });
    },
    [],
  );

  return {
    confirmConfig,
    openConfirm,
    closeConfirm,
    modalProps: {
      ...confirmConfig,
      onCancel: closeConfirm,
    },
  };
}
