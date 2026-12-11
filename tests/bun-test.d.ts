// Ambient declarations for Bun's test module so `tsc --noEmit` passes.
// Bun ships its own test types at runtime; this is only for type-checking.
declare module "bun:test" {
  export function describe(name: string, fn: () => void): void;
  export function it(name: string, fn: () => void | Promise<void>): void;
  export function test(name: string, fn: () => void | Promise<void>): void;

  interface Expect<T> {
    toBe(expected: T): void;
    toEqual(expected: T): void;
    toContain(expected: string): void;
    not: {
      toBe(expected: T): void;
      toEqual(expected: T): void;
      toContain(expected: string): void;
    };
    toMatch(regexp: RegExp): void;
    toBeDefined(): void;
    toBeGreaterThan(expected: number): void;
    toBeLessThan(expected: number): void;
  }

  export function expect<T>(actual: T): Expect<T>;
}
