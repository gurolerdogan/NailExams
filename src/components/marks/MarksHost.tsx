import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import {
  registerMarksUi,
  type LogMarksParams,
  type RedoListParams,
} from '../../navigation/marksLauncher';
import {
  onReadyTourChanged,
  readyTourState,
  setSheetOpen,
  type LogTourStep,
} from '../../navigation/readyTour';
import LogSheet, { type Reopened } from './LogSheet';
import RedoList from './RedoList';
import Toast, { type ToastMessage } from './Toast';

export type MarksHostHandle = {
  /**
   * Call before navigating from outside (a notification tap). Puts away what is open and returns
   * true, or returns false when a half-typed log is open: leave the student where they are.
   */
  makeWay: () => boolean;
};

const TOUR_PARAMS: LogMarksParams = { entryPoint: 'ready' };
const nothing = () => {};

type Open<T> = { params: T; key: number };

/**
 * The logging UI, mounted once next to the navigator. Screens open it through
 * navigation/marksLauncher.ts. Only "Add subjects" navigates, so closing always returns the student to the
 * screen they came from. Screens refresh through onMarksChanged(), because no focus event fires.
 */
export default function MarksHost({ ref }: { ref?: React.Ref<MarksHostHandle> }) {
  const [log, setLog] = useState<(Open<LogMarksParams> & { reopened?: Reopened }) | null>(null);
  const [list, setList] = useState<Open<RedoListParams> | null>(null);
  const [toast, setToast] = useState<{ message: ToastMessage; key: number } | null>(null);
  const [tour, setTour] = useState<LogTourStep | null>(null);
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

  // The tour walks through an example sheet; it stays away while a real one is open.
  useEffect(() => onReadyTourChanged(() => setTour(readyTourState().logStep)), []);
  const open = !!log || !!list;
  useEffect(() => {
    setSheetOpen(open);
    return () => setSheetOpen(false);
  }, [open]);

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
          reopened={log.reopened}
          onReopen={(params, reopened) => {
            // Undone, so it lives in the sheet only: closing asks before it is lost.
            dirty.current = true;
            setLog({ params, reopened, key: ++counter.current });
          }}
        />
      )}
      {tour && !open && (
        <View
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <LogSheet
            params={TOUR_PARAMS}
            tour={tour}
            onClose={nothing}
            onToast={nothing}
            onDirty={nothing}
            onReopen={nothing}
          />
        </View>
      )}
      {toast && !log && (
        <Toast key={toast.key} toast={toast.message} aboveTabBar={!list} onReplace={showToast} />
      )}
    </>
  );
}
