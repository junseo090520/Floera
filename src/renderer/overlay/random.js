export const randomBetween = (min, max) => min + Math.random() * (max - min);
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const MAX_SAME_SIDE = 2;

// 왼쪽에서 오른쪽(1)이나 오른쪽에서 왼쪽(-1)을 무작위로 고르는 함수를 만든다.
// 같은 쪽만 계속 나오면 무작위로 느껴지지 않으므로 세 번 연속 나오지는 않게 한다.
export function createDirectionPicker() {
  let previous = 0;
  let repeated = 0;
  return () => {
    let direction = Math.random() < 0.5 ? -1 : 1;
    if (direction === previous && repeated >= MAX_SAME_SIDE) direction = -direction;
    repeated = direction === previous ? repeated + 1 : 1;
    previous = direction;
    return direction;
  };
}
