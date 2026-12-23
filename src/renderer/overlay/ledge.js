import { WINDOW } from './config.js';
import { SnowSurface } from './snowSurface.js';

// 다른 창의 위쪽 테두리에 쌓인 눈. 창을 옮기면 함께 움직인다.
export class Ledge extends SnowSurface {
  constructor({ id, x, y, width }) {
    super({ x: x + WINDOW.sideInset, baseY: y, width: width - WINDOW.sideInset * 2, rounded: true, settings: WINDOW });
    this.id = id;
    this.movedX = 0;
    // 그려 둔 그림과, 그렸을 때의 높이
    this.picture = null;
    this.painted = null;
  }

  // 창의 새 위치에 맞추고, 움직인 거리를 반환한다.
  moveTo({ x, y, width }) {
    const nextX = x + WINDOW.sideInset;
    const nextWidth = width - WINDOW.sideInset * 2;
    const distance = Math.hypot(nextX - this.x, y - this.baseY);
    if (Math.abs(nextWidth - this.width) > 0.5) this.resizeTo(nextX, nextWidth);
    else this.movedX += nextX - this.x;
    this.x = nextX;
    this.baseY = y;
    return distance;
  }

  // 창의 크기를 바꾸면 눈은 화면에서 있던 자리에 그대로 남는다.
  resizeTo(x, width) {
    const { heights: previous, x: previousX, columnWidth } = this;
    this.width = width;
    this.heights = new Float32Array(Math.max(3, Math.ceil(width / columnWidth) + 1));
    const shift = Math.round((x - previousX) / columnWidth);
    for (let index = 0; index < this.heights.length; index++) this.heights[index] = previous[index + shift] ?? 0;
    this.setMaxHeight(this.maxHeight);
    this.painted = null;
  }

  // 위에 올라간 것들이 이번 프레임에 함께 움직일 거리를 확정한다.
  update(dt) {
    super.update(dt);
    this.frameX = this.movedX;
    this.movedX = 0;
  }

  get area() {
    return this.heights.reduce((sum, height) => sum + height, 0) * this.columnWidth;
  }
}
