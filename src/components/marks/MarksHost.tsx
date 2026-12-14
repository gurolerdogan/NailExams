import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Keyboard } from 'react-native';

import {
  registerMarksUi,
  type LogMarksParams,
  type RedoListParams,
} from '../../navigation/marksLauncher';
import LogSheet from './LogSheet';
import RedoList from './RedoList';
import Toast, { type ToastMessage } from './Toast';

export type MarksHostHandle = {
  /**
   * Call before navigating from outside (a notification tap). Puts away what is open and returns
   * true, or returns false when a half-typed log is open: leave the student where they are.
   */
  makeWay: () => boolean;
};

type Open<T> = { params: T; key: number };

/**
 * The logging UI, mounted once next to the navigator. Screens open it through
 * navigation/marksLauncher.ts. Nothing here navigates, so closing always returns the student to the
 * screen they came from. Screens refresh through onMarksChanged(), because no focus event fires.
 */
export default function MarksHost({ ref }: { ref?: React.Ref<MarksHostHandle> }) {
  const [log, setLog] = useState<Open<LogMarksParams> | null>(null);
  const [list, setList] = useState<Open<RedoListParams> | null>(null);
  const [toast, setToast] = useState<{ message: ToastMessage; key: number } | null>(null);
  const counter = useRef(0);
  const dirty = useRef(false);

  const showToast = useCallback((message: ToastMessage | null) => {
    setToast(message && { message, key: ++counter.current });
  }, []);

  useEffect(
    () =>
      registerMarksUi({
        openLogMarks: (params) => {
          if (dirty.current) return; // a log is open already
          Keyboard.dismiss();
          setToast(null);
          setLog({ params, key: ++counter.current });
        },
        openRedoList: (params) => {
          Keyboard.dismiss();
          setList({ params, key: ++counter.current });
        },
      }),
    [],
  );

  useImperativeHandle(
    ref,
    () => ({
      makeWay: () => {
        if (dirty.current) return false;
        setLog(null);
        setList(null);
        return true;
      },
    }),
    [],
  );

  return (
    <>
      {list && (
        <RedoList
          key={list.key}
          params={list.params}
          onClose={() => setList(null)}
          onToast={showToast}
        />
      )}
      {log && (
        <LogSheet
          key={log.key}
          params={log.params}
          onClose={() => {
            dirty.current = false;
            setLog(null);
          }}
          onToast={showToast}
          onDirty={() => {
            dirty.current = true;
          }}
        />
      )}
      {toast && !log && (
        <Toast key={toast.key} toast={toast.message} aboveTabBar={!list} onReplace={showToast} />
      )}
    </>
  );
}
