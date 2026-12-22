import { FLOOR, PILE } from '../config.js';
import { SnowSurface } from '../snowSurface.js';

// 화면 하단에 쌓인 잎. 아직 녹지 않은 눈이 있으면 그 위에 쌓인다.
export class LeafPile extends SnowSurface {
  constructor({ width, height, surfaces }) {
    super({ x: 0, baseY: height, width, rounded: false, settings: PILE });
    this.surfaces = surfaces;
    this.disturbedFor = Infinity;
  }

  setMaxHeight(maxHeight) {
    super.setMaxHeight(maxHeight);
    // 눈과 마찬가지로 한계가 높을수록 더 빨리 쌓인다.
    this.depositScale = Math.max(1, Math.sqrt(maxHeight / FLOOR.maxHeight));
  }

  topAt(x) {
    return this.surfaces.floor.topAt(x) - this.heightAt(x);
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

  update(dt) {
    super.update(dt);
    this.disturbedFor += dt;
  }

  remove(x, radius, depth) {
    this.disturbedFor = 0;
    return super.remove(x, radius, depth);
  }

  // 계절이 바뀌면 남은 잎이 천천히 사라진다.
  clear(dt) {
    if (this.peak > 0) this.melt(Math.max(PILE.minClearSpeed, this.peak * PILE.clearRate) * dt);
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
