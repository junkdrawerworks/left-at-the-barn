// Sines and angles that come out the same to the last digit in every browser. Math.sin and friends don't have to, and one
// digit's difference is enough to put a windmill where somebody else has a barn. These use only + - * / and Math.sqrt,
// which do. Everything that lays out a county uses them.
const PI = Math.PI, TAU = PI * 2;
export function sin(x) {
  x -= Math.floor(x / TAU + 0.5) * TAU;
  if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x;
  const q = x * x; let term = x, sum = x;
  for (let i = 2; i < 22; i += 2) { term *= -q / (i * (i + 1)); sum += term; }
  return sum;
}
export const cos = x => sin(x + PI / 2);
export const hypot = (x, y) => Math.sqrt(x * x + y * y);
function atan(z) { // z from 0 to 1, halved twice so the series is quick
  for (let i = 0; i < 2; i++) z /= 1 + Math.sqrt(1 + z * z);
  const q = z * z; let term = z, sum = z;
  for (let i = 3; i < 40; i += 2) { term *= -q; sum += term / i; }
  return sum * 4;
}
export function atan2(y, x) {
  const ax = Math.abs(x), ay = Math.abs(y);
  if (!ax && !ay) return 0;
  let a = ax >= ay ? atan(ay / ax) : PI / 2 - atan(ax / ay);
  if (x < 0) a = PI - a;
  return y < 0 ? -a : a;
}
