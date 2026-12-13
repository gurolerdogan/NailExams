// Minimal typings for react-test-renderer (ships with jest-expo, no @types package installed).
// Test-only: covers what the screen tests use.
declare module 'react-test-renderer' {
  import type { ReactElement, ElementType } from 'react';

  export interface ReactTestInstance {
    type: ElementType | string;
    props: Record<string, any>;
    parent: ReactTestInstance | null;
    children: (ReactTestInstance | string)[];
    findAllByType(type: ElementType): ReactTestInstance[];
    findAll(
      predicate: (node: ReactTestInstance) => boolean,
      options?: { deep: boolean },
    ): ReactTestInstance[];
    findByProps(props: Record<string, any>): ReactTestInstance;
  }

  export interface ReactTestRenderer {
    root: ReactTestInstance;
    unmount(): void;
    update(element: ReactElement): void;
  }

  export function create(element: ReactElement): ReactTestRenderer;
  export function act(callback: () => void | Promise<void>): Promise<void>;

  const TestRenderer: { create: typeof create; act: typeof act };
  export default TestRenderer;
}
