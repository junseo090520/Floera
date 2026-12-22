import { FLOOR, PILE } from '../config.js';
import { SnowSurface } from '../snowSurface.js';

// 화면 하단에 쌓인 잎의 높이
export class LeafPile extends SnowSurface {
  constructor({ width, height }) {
    super({ x: 0, baseY: height, width, rounded: false, settings: PILE });
    this.opacity = 1;
  }

  setMaxHeight(maxHeight) {
    super.setMaxHeight(maxHeight);
    // 눈과 마찬가지로 한계가 높을수록 더 빨리 쌓인다.
    this.depositScale = Math.max(1, Math.sqrt(maxHeight / FLOOR.maxHeight));
  }

  // 자루에서 쏟은 잎. 담았던 양이 그대로 돌아오도록, 찬 자리는 건너뛰고 옆의 빈자리로 퍼진다.
  restore(x, area) {
    const center = this.indexAt(x);
    let left = area / this.columnWidth;
    for (let distance = 0; distance < this.heights.length && left > 0; distance++) {
      for (const index of distance === 0 ? [center] : [center - distance, center + distance]) {
        if (index < 0 || index >= this.heights.length) continue;
        const added = Math.max(0, Math.min(left, PILE.restoreLayer, this.capacity[index] - this.heights[index]));
        this.heights[index] += added;
        left -= added;
      }
    }
  }

  // 계절이 바뀌면 더미가 통째로 옅어지다가 사라진다.
  fade(dt, isActive) {
    // 빈 바닥에 새로 쌓일 때는 처음부터 또렷하게 보인다.
    if (isActive && this.peak === 0) this.opacity = 1;
    this.opacity = Math.min(1, Math.max(0, this.opacity + (isActive ? dt : -dt) / PILE.fadeSeconds));
    if (this.opacity === 0) this.heights.fill(0);
  }

  // 표면 가까이에서만 클릭을 받아 바탕화면 사용을 막지 않는다.
  isNearSurface(x, y) {
    const depth = y - this.topAt(x);
    return this.heightAt(x) >= PILE.minGrabHeight && depth >= -FLOOR.grabMargin && depth <= FLOOR.grabDepth;
  }

  covers(x, y) {
    return this.heightAt(x) >= PILE.minGrabHeight && y > this.topAt(x);
  }
}
