export type StrumType =
  | "linear"
  | "exp"
  | "easeIn"
  | "easeOut"
  | "easeInOut"
  | "bounce";

export function strumPosition(index: number, count: number, shape: StrumType): number {
  if (count <= 1) return 0;

  const t = index / (count - 1); // 0 to 1

  switch (shape) {
    case "linear":
      return t;

    case "exp":
    case "easeIn":
      // Faster build, slower start
      return t * t;

    case "easeOut":
      // Faster start, slower end
      return 1 - (1 - t) * (1 - t);

    case "easeInOut": {
      // Smooth in and out (cubic Hermite)
      return t < 0.5
        ? 2 * t * t
        : 1 - 2 * (1 - t) * (1 - t);
    }

    case "bounce": {
      // Bounce-out style (Robert Penner style)
      const n1 = 7.5625;
      const d1 = 2.75;
      let x = t;

      if (x < 1 / d1) {
        return n1 * x * x;
      } else if (x < 2 / d1) {
        x -= 1.5 / d1;
        return n1 * x * x + 0.75;
      } else if (x < 2.5 / d1) {
        x -= 2.25 / d1;
        return n1 * x * x + 0.9375;
      } else {
        x -= 2.625 / d1;
        return n1 * x * x + 0.984375;
      }
    }

    default:
      return t;
  }
}